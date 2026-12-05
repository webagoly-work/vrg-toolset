// protocol.js — the git credential helper protocol (gitcredentials(7), git-credential(1)).
//
// git writes "key=value" lines on the helper's stdin, ended by a blank line or EOF. Keys ending in "[]" are
// multi-valued (capability[], wwwauth[]); an empty "key[]=" clears that list. The helper answers on stdout in the
// same shape; a value may not contain a newline or NUL (git would read it as a new attribute), so such a value is
// refused, never written.
'use strict';

function parse(text) {
  const out = {};
  for (const raw of String(text).split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line === '') break;                       // blank line ends the description
    const eq = line.indexOf('=');
    if (eq <= 0) continue;                        // not key=value: ignore, as git does for unknown input
    const key = line.slice(0, eq), value = line.slice(eq + 1);
    if (key.endsWith('[]')) {
      const k = key.slice(0, -2);
      if (value === '') out[k] = [];
      else (out[k] = Array.isArray(out[k]) ? out[k] : []).push(value);
    } else out[key] = value;
  }
  return out;
}

function format(attrs) {
  let s = '';
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (!/^[a-z_][a-z0-9_]*$/i.test(k)) throw new Error('bad credential key: ' + k);
    for (const one of Array.isArray(v) ? v : [v]) {
      const val = String(one);
      if (/[\n\r\0]/.test(val)) throw new Error('a credential value with a newline or NUL is refused (' + k + ')');
      s += (Array.isArray(v) ? k + '[]' : k) + '=' + val + '\n';
    }
  }
  return s;
}

// Read all of stdin (git closes it after the description).
function readAll(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on('data', c => chunks.push(c));
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    stream.on('error', reject);
  });
}

module.exports = { parse, format, readAll };
