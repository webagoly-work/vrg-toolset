// client.js — the polite HTTP client: daniella.hu only, one request at a time with a gap between them, a
// User-Agent that names a private tool (no name, no e-mail), robots.txt honoured, no cookies, no login.
'use strict';

const UA = 'vrg-daniella-mcp/1.0 (private non-commercial stock lookup; one request at a time)';
const UA_TOKEN = 'vrg-daniella-mcp';
const HOSTS = /^(www\.)?daniella\.hu$/i;
const ROBOTS_TTL = 24 * 3600e3;

// robots.txt -> { disallow: [prefix], allow: [prefix] } for our agent token (falls back to the * group).
function parseRobots(text) {
  const groups = [];
  let cur = null, lastWasAgent = false;
  for (let line of String(text || '').split(/\r?\n/)) {
    line = line.replace(/#.*/, '').trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') {
      if (!lastWasAgent) { cur = { agents: [], allow: [], disallow: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase()); lastWasAgent = true; continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (k === 'disallow' && v) cur.disallow.push(v);
    if (k === 'allow' && v) cur.allow.push(v);
  }
  const mine = groups.find(g => g.agents.some(a => a !== '*' && UA_TOKEN.startsWith(a))) || groups.find(g => g.agents.includes('*'));
  return mine ? { allow: mine.allow, disallow: mine.disallow } : { allow: [], disallow: [] };
}

// Longest matching rule wins; "*" inside a rule and a trailing "$" are understood.
function robotsAllows(rules, pathAndQuery) {
  const hit = r => {
    const anchored = r.endsWith('$');
    const re = new RegExp('^' + r.replace(/\$$/, '').split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''));
    return re.test(pathAndQuery);
  };
  let best = null;
  for (const r of rules.disallow) if (hit(r) && (!best || r.length > best.r.length)) best = { r, allow: false };
  for (const r of rules.allow) if (hit(r) && (!best || r.length >= best.r.length)) best = { r, allow: true };
  return best ? best.allow : true;
}

function createClient({ fetchImpl = globalThis.fetch, gapMs = 1200, timeoutMs = 30000, now = Date.now, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  let chain = Promise.resolve(), lastAt = 0, robots = null, robotsAt = 0;
  const stats = { requests: 0, bytes: 0 };

  async function raw(url) {
    const wait = lastAt + gapMs - now();
    if (wait > 0) await sleep(wait);
    const t0 = now();
    try {
      const r = await fetchImpl(url, {
        headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'hu-HU,hu;q=0.9' },
        redirect: 'follow', signal: AbortSignal.timeout(timeoutMs),
      });
      const buf = Buffer.from(await r.arrayBuffer());
      stats.requests++; stats.bytes += buf.length;
      const final = r.url ? new URL(r.url) : new URL(url);
      if (!HOSTS.test(final.hostname)) throw new Error(`redirected off daniella.hu to ${final.hostname}`);
      return { status: r.status, buf, ms: now() - t0, url: r.url || url };
    } finally { lastAt = now(); }
  }

  async function checkRobots(u) {
    if (u.pathname === '/robots.txt') return;
    if (!robots || now() - robotsAt > ROBOTS_TTL) {
      const r = await raw(`https://${u.hostname}/robots.txt`);
      robots = r.status === 200 ? parseRobots(r.buf.toString('utf8')) : { allow: [], disallow: [] };
      robotsAt = now();
    }
    if (!robotsAllows(robots, u.pathname + u.search)) throw new Error(`robots.txt disallows ${u.pathname}`);
  }

  // GET one daniella.hu URL; requests are queued, never parallel. -> { status, buf, ms, url }
  function get(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' || !HOSTS.test(u.hostname)) return Promise.reject(new Error('only https://daniella.hu is fetched'));
    const job = chain.then(async () => { await checkRobots(u); return raw(u.href); });
    chain = job.catch(() => {});
    return job;
  }

  return { get, stats, sleep };
}

module.exports = { createClient, parseRobots, robotsAllows, UA };
