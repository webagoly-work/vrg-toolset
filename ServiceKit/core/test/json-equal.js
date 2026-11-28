// node json-equal.js a.json b.json  ->  "EQUAL" (exit 0) or the first differing path (exit 1).
// Key order is ignored; array order is not. A UTF-8 BOM is tolerated.
'use strict';
const fs = require('fs');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));

function diff(a, b, at) {
  if (a === b) return null;
  if (a === null || b === null || typeof a !== typeof b) return at + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b);
  if (Array.isArray(a) !== Array.isArray(b)) return at + ': array vs object';
  if (Array.isArray(a)) {
    if (a.length !== b.length) return at + ': length ' + a.length + ' != ' + b.length;
    for (let i = 0; i < a.length; i++) { const d = diff(a[i], b[i], at + '[' + i + ']'); if (d) return d; }
    return null;
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    for (const k of new Set(ka.concat(kb))) {
      if (!(k in a)) return at + '.' + k + ': missing on the left';
      if (!(k in b)) return at + '.' + k + ': missing on the right';
      const d = diff(a[k], b[k], at + '.' + k); if (d) return d;
    }
    return null;
  }
  return at + ': ' + JSON.stringify(a) + ' != ' + JSON.stringify(b);
}

const d = diff(read(process.argv[2]), read(process.argv[3]), '$');
if (d) { console.log('DIFF ' + d); process.exitCode = 1; } else console.log('EQUAL');
