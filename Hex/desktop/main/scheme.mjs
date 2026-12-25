// scheme.mjs: hex-app://, the only address a page of HEX can load from. Each feature has its own host, so its own origin.
//   hex-app://shell/…         ui/            hex-app://shell/core/…    core/
//   hex-app://<feature>/…     features/<feature>/                      hex-app://<feature>/_hex/…  ui/client/
//   hex-app://shell/design/… and hex-app://<feature>/_hex/design/…     ../design/ (the engine and the fonts)
import fs from 'node:fs';
import path from 'node:path';

export const SCHEME = 'hex-app';
export const SHELL_ORIGIN = SCHEME + '://shell';
export const SHELL_PAGE = SHELL_ORIGIN + '/index.html';
export const PRIVILEGES = { standard: true, secure: true, supportFetchAPI: true, stream: true };

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
};
// frame-src lets http(s) through on purpose: a policy block would replace the feature's page with an error page and lose what is typed
// in it. The navigation guard (frameMayGo) cancels such a step and leaves the page alone; the request block in main.mjs is behind it.
const SHELL_CSP = `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; frame-src ${SCHEME}: https: http:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const FEATURE_CSP = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors ${SHELL_ORIGIN}`;

const GROUND = 'ground/matter/core/';                                // layer 1 of the foundation (Hex/ground), read-only, the same path for every page
export function createScheme({ root, isFeature }) {
  const dirs = { ui: path.join(root, 'ui'), core: path.join(root, 'core'), client: path.join(root, 'ui', 'client'), features: path.join(root, 'features'), design: path.join(root, '..', 'design'), ground: path.join(root, '..', 'ground', 'matter', 'core') };

  // → { file, type, csp } or { status }
  function resolve(url) {
    let u, rel;
    try { u = new URL(url); rel = decodeURIComponent(u.pathname).replace(/^\//, ''); } catch { return { status: 400 }; }
    if (u.protocol !== SCHEME + ':' || u.port || u.username || u.password) return { status: 400 };
    // plain names only: no back-slash, drive letter, stream, dot-file, "..", nor a name ending in a dot or space (Windows drops those)
    if (!rel || !rel.split('/').every(p => /^[^\\:*?"<>|\u0000-\u001f]+$/.test(p) && !p.startsWith('.') && !/[. ]$/.test(p))) return { status: 403 };
    const shell = u.hostname === 'shell';
    if (!shell && !isFeature(u.hostname)) return { status: 404 };
    let base = shell ? dirs.ui : path.join(dirs.features, u.hostname);
    const cut = shell ? 'core/' : '_hex/';
    const look = shell ? 'design/' : '_hex/design/';
    if (rel.startsWith(GROUND)) { base = dirs.ground; rel = rel.slice(GROUND.length); }
    else if (rel.startsWith(look)) { base = dirs.design; rel = rel.slice(look.length); }
    else if (rel.startsWith(cut)) { base = shell ? dirs.core : dirs.client; rel = rel.slice(cut.length); }
    const type = TYPES[path.extname(rel).toLowerCase()];
    if (!type) return { status: 403 };
    try {
      const file = fs.realpathSync.native(path.join(base, rel)), from = fs.realpathSync.native(base);
      if (!file.startsWith(from + path.sep) || !fs.statSync(file).isFile()) return { status: 403 };   // a link that leads out
      return { file, type, csp: shell ? SHELL_CSP : FEATURE_CSP };
    } catch { return { status: 404 }; }
  }

  async function handle(request) {
    const r = request.method === 'GET' ? resolve(request.url) : { status: 405 };
    if (!r.file) return new Response('', { status: r.status });
    try {
      return new Response(await fs.promises.readFile(r.file), {
        headers: { 'content-type': r.type, 'content-security-policy': r.csp, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' },
      });
    } catch { return new Response('', { status: 404 }); }
  }
  return { resolve, handle };
}

// May a frame go to `to`? The window itself never leaves the shell page; a feature stays on its own host.
export function frameMayGo({ isMain, from, to, isFeature }) {
  if (isMain) return false;
  let t;
  try { t = new URL(to); } catch { return false; }
  if (t.protocol !== SCHEME + ':' || t.hostname === 'shell' || t.port || !isFeature(t.hostname)) return false;
  if (!from || from === 'about:blank') return true;
  try { return new URL(from).hostname === t.hostname; } catch { return false; }
}
