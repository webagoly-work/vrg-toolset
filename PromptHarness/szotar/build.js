#!/usr/bin/env node
/* Szótár build: checks szotar.json and writes its entry chapter into SZOTAR.md, between the markers
     <!-- szotar:entries:begin --> … <!-- szotar:entries:end -->
   node PromptHarness/szotar/build.js            check + write
   node PromptHarness/szotar/build.js --check    check only; exit 1 if invalid or SZOTAR.md is out of date
   The Kokpit's switch ids come from ../catalog.js, so a renamed switch fails here. No dependencies. */
'use strict';
const fs = require('fs'), path = require('path');
const S = require('./szotar-lib.js');
const C = require('../catalog.js');

const HERE = __dirname;
const JSON_FILE = path.join(HERE, 'szotar.json'), MD_FILE = path.join(HERE, 'SZOTAR.md');
const BEGIN = '<!-- szotar:entries:begin -->', END = '<!-- szotar:entries:end -->';

function kokpitIds() { const s = new Set(); for (const sec of C.SECTIONS) for (const o of sec.options) s.add(o.id); return s; }

/** → { errors, md, current } : the validation errors, the SZOTAR.md it should be, and what is on disk. */
function build() {
  const data = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
  const errors = S.validate(data, { kokpitIds: kokpitIds() });
  const current = fs.readFileSync(MD_FILE, 'utf8');
  const a = current.indexOf(BEGIN), b = current.indexOf(END);
  if (a < 0 || b < a) { errors.push('SZOTAR.md has no ' + BEGIN + ' … ' + END + ' markers'); return { errors, md: current, current }; }
  const md = current.slice(0, a + BEGIN.length) + '\n' + S.entriesMarkdown(data) + current.slice(b);
  return { errors, md, current };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const { errors, md, current } = build();
  for (const e of errors) console.error('szotar: ' + e);
  if (errors.length) process.exit(1);
  if (check) {
    if (md !== current) { console.error('szotar: SZOTAR.md is out of date; run node PromptHarness/szotar/build.js'); process.exit(1); }
    console.log('szotar: ok');
  } else if (md !== current) { fs.writeFileSync(MD_FILE, md); console.log('szotar: SZOTAR.md written'); }
  else console.log('szotar: SZOTAR.md already current');
}
module.exports = { build, kokpitIds, BEGIN, END };
