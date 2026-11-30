// ==========================================================================
// relay-state.js — reading and writing the relay's small JSON state files
// (board.json, relay-paired.json, relay-claude.json).
//
// A missing file is a first run. A file that exists but does not parse is NOT a first run: it is
// set aside as <name>.corrupt-<yyyymmdd-hhmmss> before the caller starts empty, because the next
// save would otherwise overwrite the only evidence (every pairing, or every board entry) without
// a word. Any other read error (locked, no access) is thrown: starting empty and saving over a
// good file is the one thing this must never do.
// ==========================================================================

const fs = require('fs');
const path = require('path');

function stamp(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

/** The parsed file, or null when it is missing or was corrupt (and has been set aside). */
function readState(file, log) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  try {
    const v = JSON.parse(text.replace(/^﻿/, ''));
    if (v && typeof v === 'object') return v;
  } catch (e) { /* set aside below */ }
  let aside = file + '.corrupt-' + stamp(new Date());
  for (let n = 2; fs.existsSync(aside); n++) aside = file + '.corrupt-' + stamp(new Date()) + '-' + n;
  fs.renameSync(file, aside);
  (log || console.log)(`  ! ${path.basename(file)} serult, felreteve: ${path.basename(aside)}`);
  return null;
}

/** Write via a .tmp and a rename, so a crash or a full disk never leaves half a file. */
function writeState(file, value, indent) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, indent == null ? 2 : indent));
  fs.renameSync(tmp, file);
}

module.exports = { readState, writeState };
