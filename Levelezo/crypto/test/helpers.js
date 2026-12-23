// Shared by the tests: a fixed clock, a fast scrypt, and "this must be refused with this code".
'use strict';
const assert = require('node:assert/strict');
const { LevelezoError } = require('../primitives');

const T0 = Date.UTC(2026, 11, 23, 12, 0, 0);
const FAST = { N: 2 ** 14 };
const PASS = 'árvíztűrő tükörfúrógép';

function refuses(fn, code) {
  assert.throws(fn, e => {
    assert.ok(e instanceof LevelezoError, `a LevelezoError expected, got ${e && e.stack}`);
    assert.equal(e.code, code, e.message);
    return true;
  });
}
/** The same text with one character changed to another valid one. */
const flip = (s, at = 0) => s.slice(0, at) + (s[at] === 'a' ? 'b' : 'a') + s.slice(at + 1);

module.exports = { T0, FAST, PASS, refuses, flip };
