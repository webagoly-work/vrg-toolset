#!/usr/bin/env node
// Notes/tools/build.js — builds Notes/dist/vrg-listak.html (VRG Listák, WP M78: the Desktop page of the Jegyzetek
// list view) from src/lists.{html,css,js} + lib/notelist.js + catalog/listkit.json + the VRG UI Kit's Mélyvíz tokens.
//
//   node Notes/tools/build.js          write the dist page
//   node Notes/tools/build.js --check  exit 1 when the committed dist is stale
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const rd = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const OUT = path.join(ROOT, 'dist', 'vrg-listak.html');
const lit = o => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const script = code => { if (/<\/script/i.test(code)) throw new Error('"</script" inside inlined code'); return code; };

function build() {
  const tokens = path.join(ROOT, '..', 'shared', 'vrg-ui-kit', 'tokens');
  const css = fs.readFileSync(path.join(tokens, 'base.css'), 'utf8') + '\n' + fs.readFileSync(path.join(tokens, 'theme-melyviz.css'), 'utf8') + '\n' + rd('src', 'lists.css');
  const kit = JSON.parse(rd('catalog', 'listkit.json'));
  const js = '<script>window.VRG_LISTKIT = ' + lit(kit) + ';</script>\n<script>\n' + script(rd('lib', 'notelist.js')) + '\n</script>\n<script>\n' + script(rd('src', 'lists.js')) + '\n</script>';
  const page = rd('src', 'lists.html');
  if (!page.includes('<!--BUILD:css-->') || !page.includes('<!--BUILD:js-->')) throw new Error('lists.html lacks its build markers');
  return page.replace('<!--BUILD:css-->', () => '<style>\n' + css + '\n</style>').replace('<!--BUILD:js-->', () => js);
}

const html = build();
if (process.argv.includes('--check')) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== html) { console.error('Notes/dist/vrg-listak.html is stale: run node Notes/tools/build.js'); process.exit(1); }
  console.log('Notes/dist/vrg-listak.html is current');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log('wrote ' + path.relative(process.cwd(), OUT) + ' (' + Math.round(html.length / 1024) + ' KB)');
}
