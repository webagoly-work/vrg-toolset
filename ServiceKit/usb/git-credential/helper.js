// helper.js — git-credential-kulcstarto's logic (PLAN-USB K-4), with everything outside injected:
//   run(op, inputText, { vault, prompter, now, env }) -> { stdout, stderr: [lines], code }
//
//   get    the token picker: the vault's tokens for this host (and repo, when git sends the path) are offered,
//          expired ones never; the chosen one is released after the PIN and answered to git from memory.
//   store  ignored: git offers back what it got, but the vault is the only place a token lives.
//   erase  ignored, with a note: git calls it when the host refused the token, usually because it expired or
//          was revoked. A vault entry is never deleted on git's word.
//
// Nothing here writes a file, a log, an environment variable or the clipboard. Console text is ASCII.
'use strict';
const P = require('./protocol');
const T = require('../keyring/tokens');

function row(c, i) {
  const left = c.daysLeft == null ? 'no expiry date' : 'expires ' + c.expires + ' (' + c.daysLeft + (c.daysLeft === 1 ? ' day' : ' days') + ')';
  return '  ' + (i + 1) + ') ' + c.name + '  [' + (c.repos.length ? c.repos.join(', ') : '*') + ']  ' + left + (c.status === 'warn' ? '  ** EXPIRES SOON **' : '');
}

// Midnight UTC after the expiry day: git (2.41+) will not reuse a credential past password_expiry_utc.
function expiryUtc(expires) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expires || '')) return undefined;
  const [y, m, d] = expires.split('-').map(Number);
  return String(Date.UTC(y, m - 1, d + 1) / 1000);
}

async function get(req, ctx) {
  const err = [];
  const out = (attrs) => ({ stdout: attrs ? P.format(attrs) : '', stderr: err, code: 0 });
  if (req.protocol !== 'https') return out(null);                      // tokens only travel over https
  if (!req.host) return out(null);

  const warnDays = ctx.warnDays == null ? T.WARN_DAYS : ctx.warnDays;
  const { offer, expired, repo } = T.candidates(await ctx.vault.listTokens(), req, ctx.now, warnDays);
  const where = 'https://' + req.host + (req.path ? '/' + req.path : '');
  for (const x of expired) err.push('Kulcstarto: token "' + x.name + '" expired on ' + x.expires + ' (not offered). Make a new one and update the stick.');
  if (!offer.length) {
    err.push('Kulcstarto: no token on the stick for ' + where + (repo ? '' : ' (tip: git config credential.useHttpPath true lets the picker match the repo)'));
    return out(null);
  }
  if (ctx.env.GIT_TERMINAL_PROMPT === '0') {                           // git was told not to ask anyone
    err.push('Kulcstarto: GIT_TERMINAL_PROMPT=0, so no picker and no PIN.');
    return out(null);
  }

  // One candidate whose behaviour is not manual is taken without asking which; the PIN still guards it.
  let pick = 0;
  if (offer.length > 1 || offer[0].behaviour === 'manual') {
    const lines = ['Kulcstarto: git asks for ' + where].concat(offer.map(row));
    pick = await ctx.prompter.choose(lines, offer.length);
    if (pick === null) return out(null);
  } else if (offer[0].status === 'warn') err.push('Kulcstarto: ' + row(offer[0], 0).trim());
  const chosen = offer[pick];

  let released = null;
  for (let attempt = 0; attempt < 3 && !released; attempt++) {
    const pin = chosen.behaviour === 'pin' ? await ctx.prompter.askPin('PIN for "' + chosen.name + '": ') : '';
    if (pin === null) return out(null);
    const r = await ctx.vault.release(chosen.id, pin);
    if (r.ok) released = r.secret;
    else if (r.reason === 'pin') err.push('Kulcstarto: wrong PIN.');
    else { err.push(r.reason === 'locked' ? 'Kulcstarto: too many wrong PINs; the stick is locked until it is reopened.' : 'Kulcstarto: that token is gone from the vault.'); return out(null); }
  }
  if (!released) return out(null);
  if (chosen.status === 'warn') err.push('Kulcstarto: "' + chosen.name + '" expires in ' + chosen.daysLeft + ' days (' + chosen.expires + ').');
  return out({ username: chosen.username || 'x-access-token', password: released, password_expiry_utc: expiryUtc(chosen.expires) });
}

async function run(op, inputText, ctx) {
  const req = P.parse(inputText);
  ctx = Object.assign({ now: new Date(), env: {} }, ctx);
  if (op === 'get') return get(req, ctx);
  if (op === 'store') return { stdout: '', stderr: [], code: 0 };
  if (op === 'erase') return { stdout: '', stderr: ['Kulcstarto: ' + (req.host || 'the host') + ' refused the token. Check its expiry and repository access on the stick (nothing was deleted).'], code: 0 };
  return { stdout: '', stderr: ['usage: git-credential-kulcstarto <get|store|erase>'], code: 2 };
}

module.exports = { run, expiryUtc };
