#!/usr/bin/env node
// Observer probe (read-only): where does an app's UI Kit region differ from what inline.js builds now?
// node docs/night-review/observer/tools/uikit-drift-probe.js Browser/src/index.html [more.html ...]
// Prints, per file: line endings, the first differing line between the region and a fresh build, and the
// count of differing lines. Writes nothing.
'use strict';
const fs = require('fs');
const path = require('path');
const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const kit = require(path.join(REPO, 'shared', 'vrg-ui-kit', 'inline.js'));
const MARK = /(<!--\s*vk:begin\b[^>]*-->)([\s\S]*?)(<!--\s*vk:end\s*-->)/;

function parse(rec) {  // the same option subset inline.js records in a marker
  const o = { names: [], themes: null, density: true, fonts: true, icons: 'used', sprite: true };
  const a = rec.split(/\s+/);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--themes') o.themes = a[++i].split(',');
    else if (a[i] === '--icons') o.icons = a[++i];
    else if (a[i] === '--no-fonts') o.fonts = false;
    else if (a[i] === '--no-density') o.density = false;
    else if (a[i] === '--no-sprite') o.sprite = false;
    else if (a[i]) o.names.push(a[i]);
  }
  return o;
}

for (const f of process.argv.slice(2)) {
  const src = fs.readFileSync(path.resolve(REPO, f), 'utf8');
  const crlf = (src.match(/\r\n/g) || []).length, lf = (src.match(/(^|[^\r])\n/g) || []).length;
  const m = src.match(MARK);
  if (!m) { console.log(f + ': no marker'); continue; }
  const rec = (m[1].match(/vk:begin\s+([\s\S]*?)\s*-->/) || [])[1];
  const want = '\n' + kit.bundle(parse(rec)).html;
  const have = m[2];
  console.log(f + `: CRLF ${crlf}, LF ${lf}; region ${have.length} chars, fresh build ${want.length} chars`);
  if (have === want) { console.log('  identical'); continue; }
  const A = have.split('\n'), B = want.split('\n');
  let first = -1, n = 0;
  for (let i = 0; i < Math.max(A.length, B.length); i++) if (A[i] !== B[i]) { n++; if (first < 0) first = i; }
  console.log(`  ${n} differing lines; first at region line ${first + 1}`);
  const cut = (s) => (s === undefined ? '<none>' : JSON.stringify(s.length > 160 ? s.slice(0, 160) + '…' : s));
  console.log('  have: ' + cut(A[first]));
  console.log('  want: ' + cut(B[first]));
  const ctx = B.slice(Math.max(0, first - 3), first).map(s => s.slice(0, 100));
  console.log('  context before: ' + JSON.stringify(ctx));
  // inside a long line (an embedded font): which characters differ, and which bytes once decoded
  const a = A[first] || '', b = B[first] || '';
  const pos = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) pos.push(i);
  console.log(`  ${pos.length} differing chars in that line; first ${pos.slice(0, 8).join(', ')}`);
  if (pos.length) console.log(`  snippet have ${a.slice(pos[0] - 12, pos[0] + 12)}  want ${b.slice(pos[0] - 12, pos[0] + 12)}`);
  const b64 = (s) => (s.match(/base64,([A-Za-z0-9+/=]+)/) || [])[1];
  if (b64(a) && b64(b)) {
    const x = Buffer.from(b64(a), 'base64'), y = Buffer.from(b64(b), 'base64');
    const bp = [];
    for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) bp.push(i);
    console.log(`  decoded: have ${x.length} B, want ${y.length} B, ${bp.length} bytes differ; first at ${bp[0]}: ` +
      `have 0x${(x[bp[0]] ?? 0).toString(16)} want 0x${(y[bp[0]] ?? 0).toString(16)}`);
    const fontDir = path.join(REPO, 'shared', 'vrg-ui-kit', 'fonts');
    for (const ff of fs.readdirSync(fontDir).filter(n => n.endsWith('.woff2'))) {
      const buf = fs.readFileSync(path.join(fontDir, ff));
      if (buf.equals(x)) console.log('  region font == ' + ff);
      if (buf.equals(y)) console.log('  fresh font  == ' + ff);
    }
  }
}
