#!/usr/bin/env node
// Nooro land: copy the rules module (nooro/land/rules.js) into the page (nooro/land/index.html), so the page stays one
// offline file and the rules have one source.
//   node nooro/land/build.js           write the copy between the page's <land-rules> markers
//   node nooro/land/build.js --check   exit 1 when the page's copy differs from rules.js
'use strict';
const fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, 'index.html'), RULES = path.join(__dirname, 'rules.js');
const BEGIN = '// <land-rules>', END = '// </land-rules>';

const rules = fs.readFileSync(RULES, 'utf8').replace(/\r\n/g, '\n');
if (/<\/script/i.test(rules)) { console.error('rules.js contains "</script", which would end the page script early'); process.exit(2); }
const html = fs.readFileSync(PAGE, 'utf8');
const b = html.indexOf(BEGIN), e = html.indexOf(END);
if (b < 0 || e < b) { console.error('nooro/land/index.html has no <land-rules> markers'); process.exit(2); }
const from = html.indexOf('\n', b) + 1;
const inlined = html.slice(from, e);

if (process.argv.includes('--check')) {
  if (inlined.replace(/\r\n/g, '\n') !== rules) { console.log('the page\'s copy of rules.js is out of date\nrun: node nooro/land/build.js'); process.exit(1); }
  console.log('page rules current');
} else {
  fs.writeFileSync(PAGE, html.slice(0, from) + rules + html.slice(e));
  console.log('rules.js copied into nooro/land/index.html (' + rules.length + ' chars)');
}
