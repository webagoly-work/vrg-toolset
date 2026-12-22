#!/usr/bin/env node
/* HexSeal reader: checks an archived session against its seal and the register. Needs no secret and writes nothing.
     node reader.js <archived session folder> [--home <folder with register.jsonl, head.json and keys/>] [--head <a head.json kept elsewhere>] [--json]
   The folder holds seal.png and <session id>.jsonl (with <session id>/subagents/ when there were helpers). */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const seal = require('./lib/seal.js'), register = require('./lib/register.js'), logs = require('./lib/log.js');
const day = (t) => String(t).slice(0, 10), short = (id) => id.slice(0, 2) + '****' + id.slice(6, 8);

function verify(folder, home, extraHead) {
  const keys = fs.existsSync(path.join(home, 'keys')) ? fs.readdirSync(path.join(home, 'keys')).filter((f) => f.endsWith('.pub')).map((f) => crypto.createPublicKey(fs.readFileSync(path.join(home, 'keys', f)))) : [];
  const names = fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  const logName = names.find((n) => n.endsWith('.jsonl')), sealName = names.find((n) => n.endsWith('.png'));
  const out = { verdict: '', means: '', matched: [], unchecked: [], next: '' };
  const say = (verdict, means, next) => Object.assign(out, { verdict, means, next });
  const pic = sealName ? seal.read(fs.readFileSync(path.join(folder, sealName)), keys) : null;
  if (pic && pic.ok) { out.core = JSON.parse(pic.core); out.detail = JSON.parse(pic.detail); out.damagedPixels = pic.wrongPixels; }
  if (!logName) return say('LOG MISSING', 'There is no session log in this folder, so there is nothing to check.', 'Find the log, or check the backup.');
  const log = logs.open(path.join(folder, logName)), reg = register.load(home), bad = register.check(home, keys, extraHead);
  out.session = log.id;
  if (bad.length) return say('REGISTER DAMAGED', 'The register itself cannot be relied on: ' + bad[0] + '.', 'Restore the register from the backup and check again.');
  out.matched.push('the register is whole');
  const mine = reg.records.filter((r) => r.session === log.id), birth = mine.find((r) => r.kind === 'seal');
  if (!sealName) return say(birth ? 'PICTURE MISSING' : 'NO SEAL ON RECORD', birth ? 'The register knows this session, but its picture is not in the folder.' : 'This session was never sealed, so nothing can be said about it.', birth ? 'Redraw the picture from the register, then check again.' : 'Treat it as an ordinary file.');
  if (!pic.ok && pic.why === 'unreadable') return say('PICTURE CANNOT BE READ', `The picture is damaged or was changed in size (${pic.detail}). This says nothing about the log.`, 'Redraw the picture from the register, then check again.');
  if (!pic.ok && pic.why === 'unknown-key') return say('NOT MADE WITH A KEY ON THIS PC', `The picture names a key that is not here (${pic.detail}). It may come from another PC, or be an imitation.`, 'If you changed PCs, bring over the old public keys. Otherwise do not rely on it.');
  if (!pic.ok) return say('IMITATION OR DAMAGED TEXT', 'The picture names our key, but its signature does not fit its text. Our writer did not draw this.', 'Do not rely on this picture.');
  if (out.core.session !== log.id) return say('SEAL OF ANOTHER SESSION', `The picture is real, but it belongs to session ${short(out.core.session)}, started ${day(out.core.started)}. The log is ${short(log.id)}.`, 'Usually two files were mixed up. Find the picture that belongs to this log.');
  if (log.mislabelled) return say('SEAL OF ANOTHER SESSION', 'The log file carries this session’s name, but the lines inside belong to another session.', 'Find the original log in the backup.');
  if (!birth || birth.core !== pic.core || birth.detail !== pic.detail) return say('NO SEAL ON RECORD', 'The picture is signed with our key, but the register has no such seal.', 'Do not rely on it until you know why.');
  out.matched.push('the picture was signed with our key', 'picture, log and register name the same session');
  const late = out.detail.issued === 'later';
  if (late) out.unchecked.push('when the session started: this seal was made later and the start time was copied from the log');
  const closings = mine.filter((r) => r.kind === 'close').reverse(), broken = mine.find((r) => r.kind === 'diverged');
  if (!closings.length) { out.unchecked.push('the content of the log: it was never recorded, so an edit cannot be seen'); return say('SEAL FITS, CONTENT NOT CHECKED', 'This is the right seal for this session, but the log was never closed. Someone could have changed the text and this check would not notice.', 'Do not use it as proof of what was said or done.'); }
  const cmp = closings.map((c) => ({ c, r: logs.compare(log, c.files) })), same = cmp.find((x) => x.r.state === 'same'), latest = cmp[0];
  out.unchecked.push('anything that happened to the log before it was closed');
  if (same && !broken) {
    out.matched.push('every line is as it was at closing');
    return say('UNCHANGED SINCE CLOSING', `The log is exactly as it was when it was closed on ${day(same.c.at)}.` + (same !== latest ? ` The session went on later and was closed again on ${day(latest.c.at)}, so this is an older copy.` : '') + (late ? ' Its start time was not witnessed.' : ''), 'Nothing to do.');
  }
  if (latest.r.state === 'grew' && !broken) {
    const n = latest.c.files.reduce((s, f) => s + f.lines, 0);
    out.matched.push(`the ${n} lines that were closed are untouched`); out.unchecked.push(`the ${latest.r.grew} line(s) added after closing`);
    return say('CONTINUED AFTER CLOSING', `The ${n} lines closed on ${day(latest.c.at)} are untouched. ${latest.r.grew} line(s) were added later. That is normal when a session is reopened, but nothing vouches for the added part.`, 'If you reopened it yourself, close it again.');
  }
  return say('ALTERED', broken ? `When it was to be closed again on ${day(broken.at)}, the log no longer matched its earlier closing: ${broken.where.join('; ')}.` : `The log is not what was closed on ${day(latest.c.at)}: ${latest.r.where.join('; ')}.`, 'Do not rely on this copy. Look for an older one in the backup.');
}
module.exports = { verify, short };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined), folder = a[0];
  if (!folder || folder.startsWith('--')) { console.error('Usage: node reader.js <archived session folder>'); process.exit(2); }
  let r; try { r = verify(folder, opt('--home') || __dirname, opt('--head')); } catch (e) { console.error('HexSeal: ' + e.message); process.exit(2); }
  if (a.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`\n  ${r.verdict}\n\n  ${r.means}\n  What to do: ${r.next}\n`);
    if (r.matched.length) console.log('  Matched:\n' + r.matched.map((x) => '   + ' + x).join('\n'));
    if (r.unchecked.length) console.log('  Not checked:\n' + r.unchecked.map((x) => '   - ' + x).join('\n'));
    if (r.core) console.log(`\n  In the picture: session ${short(r.core.session)}, started ${r.core.started}, user ${r.detail.user}, work line ${r.detail.devline || '(none)'}` + (r.damagedPixels ? `, ${r.damagedPixels} damaged pixels repaired` : ''));
    console.log('');
  }
}
