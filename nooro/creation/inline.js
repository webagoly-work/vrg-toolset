#!/usr/bin/env node
// Nooro, the creation engine: copy the stage 1 modules into the realm's page (nooro/index.html), so the page stays one
// offline file and the modules keep one source. Each copy sits in its own script block whose first line names its
// source file; the three data files go in as application/json blocks after an HTML comment naming theirs.
//   node nooro/creation/inline.js           write the copies between the page's creation markers
//   node nooro/creation/inline.js --check   exit 1 when the page's copies differ from the modules
// nooro/creation/test.js runs the check, so a module changed without re-inlining fails the tests.
'use strict';
const fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '..', 'index.html');
const BEGIN = '<!-- creation:begin (written by nooro/creation/inline.js; do not edit by hand) -->';
const END = '<!-- creation:end -->';
// the order matters: generator.js reads the globals the other two set
const CODE = [['crGesture', 'gesture.js'], ['crWords', 'words.js'], ['crGenerator', 'generator.js']];
const DATA = [['crGestures', 'gestures.json'], ['crLexicon', 'lexicon.json'], ['crResults', 'results.json']];

const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\r\n/g, '\n');

function block() {
  const parts = [BEGIN];
  for (const [id, f] of CODE) {
    const src = read(f);
    if (/<\/script/i.test(src)) throw new Error(f + ' contains "</script", which would end the page script early');
    parts.push('<script id="' + id + '">\n// source: nooro/creation/' + f + ' (copied by nooro/creation/inline.js; edit the module, then run it)\n' + src + '</script>');
  }
  for (const [id, f] of DATA) {
    const src = read(f);
    if (/<\/script/i.test(src)) throw new Error(f + ' contains "</script"');
    JSON.parse(src);
    parts.push('<!-- source: nooro/creation/' + f + ' -->\n<script type="application/json" id="' + id + '">' + src.trim() + '</script>');
  }
  parts.push(END);
  return parts.join('\n');
}

// the page's current copy, or null when it has none
function current(html) {
  const a = html.indexOf(BEGIN), b = html.indexOf(END);
  return a < 0 || b < a ? null : html.slice(a, b + END.length).replace(/\r\n/g, '\n');
}

if (require.main === module) {
  const html = fs.readFileSync(PAGE, 'utf8');
  const want = block(), have = current(html);
  if (process.argv.includes('--check')) {
    if (have !== want) { console.log('the page\'s copy of the creation modules is ' + (have === null ? 'missing' : 'out of date') + '\nrun: node nooro/creation/inline.js'); process.exit(1); }
    console.log('page creation modules current');
  } else if (have === null) {
    // first time: the copies go in just before the realm's main script, which uses them
    const at = html.indexOf('\n<script>\n');
    if (at < 0) { console.error('nooro/index.html: could not find the main script'); process.exit(2); }
    fs.writeFileSync(PAGE, html.slice(0, at + 1) + want + '\n' + html.slice(at + 1));
    console.log('creation modules copied into nooro/index.html (' + want.length + ' chars)');
  } else {
    const a = html.indexOf(BEGIN), b = html.indexOf(END) + END.length;
    fs.writeFileSync(PAGE, html.slice(0, a) + want + html.slice(b));
    console.log('creation modules copied into nooro/index.html (' + want.length + ' chars)');
  }
}
module.exports = { block, current, PAGE };
