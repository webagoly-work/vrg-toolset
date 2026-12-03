// Dev-only static server for browser checks of the built Planner.
//
// `file://` gives the page a null origin, where localStorage fails silently and fetch is
// blocked — so a real plan cannot be loaded and the save slots cannot be exercised. This
// serves the REPO ROOT (not the project folder) so that both the build and the test plans
// under Calculator/ are reachable from one origin:
//
//   http://localhost:8131/Planner/projects/varler-planner/dist/varler_planner.html
//   http://localhost:8131/Calculator/CLA-teszt_v2.vplan.json
//
// Serving the repo root means guarding it: no dot-folders or dot-files (.git, .claude, tokens,
// .env), none of the private or fetched trees, nothing outside the root, and a malformed URL
// gets a 400 instead of ending the process.
//
// Nothing here ships: the product is still the one offline HTML file.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');   // tools -> varler-planner -> projects -> Planner -> repo
const PORT = +process.env.PORT || 8131;
const HOME = 'Planner/projects/varler-planner/dist/varler_planner.html';
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml',
  '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2' };
// repo-relative trees that are never served (portable apps, browser profile, credentials, fetched source)
const PRIVATE = ['planner/apps', 'planner/home', 'planner/data', 'vendor'];

// URL -> { status } for a refusal, or { file } to serve. Pure, so the guard can be tested without a server.
function resolveUrl(url, root) {
  root = root || ROOT;
  let rel;
  try { rel = decodeURIComponent(String(url || '/').split('?')[0]); }
  catch (_) { return { status: 400 }; }
  if (rel.indexOf('\0') >= 0) return { status: 400 };
  rel = rel.replace(/\\/g, '/').replace(/^\/+/, '') || HOME;
  const segs = rel.split('/').filter(Boolean);
  if (segs.some(s => s[0] === '.' || s.toLowerCase() === 'node_modules')) return { status: 403 };
  const low = segs.join('/').toLowerCase();
  if (PRIVATE.some(p => low === p || low.startsWith(p + '/'))) return { status: 403 };
  const full = path.resolve(root, rel);
  if (full !== root && !full.startsWith(root + path.sep)) return { status: 403 };
  return { file: full };
}

function serve(req, res) {
  const r = resolveUrl(req.url);
  if (r.status) { res.writeHead(r.status).end(r.status === 400 ? 'bad url' : 'no'); return; }
  fs.readFile(r.file, (err, buf) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(r.file).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
  });
}

if (require.main === module) {
  http.createServer(serve).listen(PORT, () => console.log('Planner on http://localhost:' + PORT + '/'));
}
module.exports = { resolveUrl, ROOT };
