// Observer helper (read-only): does Planner dist/varler_planner.html equal what build.js would produce from src/?
// Re-implements build.js's concatenation in memory and compares; writes nothing.
// Usage: node docs/night-review/observer/tools/planner-dist-fresh.js
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..', '..', 'Planner', 'projects', 'varler-planner');
const SRC = path.join(ROOT, 'src');
const MODULE_RE = /^\d\d[a-z]{0,2}-.*\.js$/;
const BANNER = /^\/\/ ={10,}[\s\S]*?\/\/ ={10,}\n/;
const MODS = ['rules', 'geom', 'network', 'prep', 'plan'];
function bl() {
  const dir = path.join(ROOT, 'tools', 'baseline');
  const body = MODS.map(m => `S[${JSON.stringify(m)}]=function(module,exports,require){\n${fs.readFileSync(path.join(dir, m + '.js'), 'utf8')}\n};\n`).join('');
  return 'const BL=(function(){const S={},C={};\n'
    + 'function require(n){const k=String(n).replace(/^\\.\\//,\'\').replace(/\\.js$/,\'\');if(!S[k])throw new Error(\'BL: no module \'+n);'
    + 'if(C[k])return C[k].exports;const m=C[k]={exports:{}};S[k](m,m.exports,require);return m.exports;}\n'
    + body + 'return {' + MODS.map(m => m + ':require(' + JSON.stringify(m) + ')').join(',') + '};})();\n';
}
const files = fs.readdirSync(SRC).filter(f => MODULE_RE.test(f)).sort();
const js = files.map(f => fs.readFileSync(path.join(SRC, f), 'utf8').replace(BANNER, ''))
  .map(s => s.indexOf('/*__BASELINE__*/') >= 0 ? s.replace('/*__BASELINE__*/', () => bl()) : s).join('');
const html = fs.readFileSync(path.join(SRC, 'shell.html'), 'utf8').replace('\n/*__SRC__*/\n', () => js);
const dist = fs.readFileSync(path.join(ROOT, 'dist', 'varler_planner.html'), 'utf8');
if (dist === html) { console.log('FRESH: dist equals a build of src (' + files.length + ' modules)'); process.exit(0); }
let i = 0; while (i < Math.min(dist.length, html.length) && dist[i] === html[i]) i++;
console.log('STALE: dist ' + dist.length + ' chars vs build ' + html.length + '; first diff at ' + i);
console.log('  dist : ' + JSON.stringify(dist.slice(Math.max(0, i - 80), i + 80)));
console.log('  build: ' + JSON.stringify(html.slice(Math.max(0, i - 80), i + 80)));
process.exit(1);
