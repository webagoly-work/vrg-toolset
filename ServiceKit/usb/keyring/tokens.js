// tokens.js — token expiry + picker rules, shared by the setup page and git-credential-kulcstarto.
// Pure functions, no secrets pass through here: a token is described by { id, name, host, username, repos, expires }.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VrgKeyringTokens = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WARN_DAYS = 14;                       // PLAN-USB §5: the expiry warning shows 14 days ahead
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function utcDay(d) { return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }

  // Whole days from today (UTC) to the expiry date. A token expiring today has 0 days left and still works today.
  function daysLeft(expires, now) {
    if (!DATE_RE.test(expires || '')) return null;
    const [y, m, d] = expires.split('-').map(Number);
    return Math.round((Date.UTC(y, m - 1, d) - utcDay(now || new Date())) / 86400000);
  }

  // 'none' (no date), 'expired', 'warn' (0..warnDays left), 'ok'
  function expiryStatus(expires, now, warnDays) {
    const n = daysLeft(expires, now);
    if (n === null) return 'none';
    if (n < 0) return 'expired';
    if (n <= (warnDays == null ? WARN_DAYS : warnDays)) return 'warn';
    return 'ok';
  }

  // "owner/repo" from a git credential path ("owner/repo.git" or "owner/repo/info/lfs"), lowercased; null if none.
  function repoFromPath(p) {
    if (!p) return null;
    const parts = String(p).replace(/^\/+/, '').split('/');
    if (parts.length < 2 || !parts[0] || !parts[1]) return null;
    return (parts[0] + '/' + parts[1].replace(/\.git$/i, '')).toLowerCase();
  }

  // Does a token's repo list cover this repo? "owner/*" covers the owner's repos, "*" everything,
  // an empty list is read as "*" (an all-repositories token).
  function coversRepo(repos, repo) {
    if (!repo) return true;
    if (!repos || !repos.length) return true;
    return repos.some(r => {
      const x = String(r).trim().toLowerCase();
      return x === '*' || x === repo || (x.endsWith('/*') && repo.startsWith(x.slice(0, -1)));
    });
  }

  // The picker's list for one git request. Expired tokens are never offered; they come back in `expired`
  // so the caller can say so. Order: exact repo match first, then wildcard, then by expiry (latest first).
  function candidates(tokens, req, now, warnDays) {
    const host = String(req.host || '').toLowerCase();
    const repo = repoFromPath(req.path);
    const offer = [], expired = [];
    for (const t of tokens) {
      if (String(t.host || '').toLowerCase() !== host) continue;
      if (req.username && t.username && t.username.toLowerCase() !== String(req.username).toLowerCase()) continue;
      if (!coversRepo(t.repos, repo)) continue;
      const status = expiryStatus(t.expires, now, warnDays);
      const row = Object.assign({}, t, { status, daysLeft: daysLeft(t.expires, now), exact: !!repo && (t.repos || []).some(r => String(r).toLowerCase() === repo) });
      (status === 'expired' ? expired : offer).push(row);
    }
    offer.sort((a, b) => (b.exact - a.exact) || ((b.daysLeft == null ? 1e9 : b.daysLeft) - (a.daysLeft == null ? 1e9 : a.daysLeft)) || String(a.name).localeCompare(String(b.name)));
    return { offer, expired, repo };
  }

  function parseRepos(text) {
    return String(text || '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
  }

  return { WARN_DAYS, daysLeft, expiryStatus, repoFromPath, coversRepo, candidates, parseRepos };
});
