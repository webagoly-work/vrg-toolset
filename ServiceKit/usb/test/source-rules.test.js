// source-rules.test.js — the repo rules for ServiceKit/usb, checked from Linux:
//   .ps1 ASCII-only and BOM-less, .cmd CRLF, no real-looking secret in any file (fixtures say FIXTURE).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const USB = path.join(__dirname, '..');
function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out); else out.push(p);
  }
  return out;
}

test('.ps1 files are ASCII and BOM-less; .cmd files are CRLF', () => {
  const all = files(USB);
  for (const f of all.filter(f => f.endsWith('.ps1'))) {
    const b = fs.readFileSync(f);
    assert.ok(!(b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf), 'BOM: ' + f);
    assert.ok(b.every(c => c < 128), 'non-ASCII: ' + f);
  }
  for (const f of all.filter(f => f.endsWith('.cmd'))) {
    const t = fs.readFileSync(f, 'latin1');
    assert.ok(!/[^\r]\n/.test(t), 'LF without CR: ' + f);
  }
  assert.ok(all.some(f => f.endsWith('.ps1')));
});

test('no real-looking secret in any file', () => {
  // GitHub fine-grained tokens are github_pat_ + 82 characters; classic ghp_ + 36. Fixtures carry FIXTURE.
  const patterns = [/github_pat_(?!FIXTURE)[A-Za-z0-9_]{20,}/, /\bghp_[A-Za-z0-9]{36}\b/, /sk-ant-[A-Za-z0-9_-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /otpauth:\/\/[^\s'"]*secret=(?!JBSWY3DP)[A-Z2-7]{16,}/];
  for (const f of files(USB)) {
    const t = fs.readFileSync(f, 'utf8');
    for (const re of patterns) assert.ok(!re.test(t), re + ' in ' + f);
  }
});
