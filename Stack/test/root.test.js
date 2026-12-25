'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { findFull, fromH, H } = require('../lib/root');
test('the VRG root is H: unless VRG_FULL names another folder', () => {
  assert.equal(findFull({}), H);
  assert.equal(findFull({ VRG_FULL: 'D:\\VRG\\Full\\' }), 'D:/VRG/Full');
});
test('a path written for H: is read under the other root', () => {
  assert.equal(fromH('H:/VRG/Full/Planner_VRG_U100/a.js', 'C:/x/Full'), 'C:/x/Full/Planner_VRG_U100/a.js');
  assert.equal(fromH('H:/VRG/Fuller/a', 'C:/x/Full'), 'H:/VRG/Fuller/a');
  assert.equal(fromH('H:/VRG/Full/a', H), 'H:/VRG/Full/a');
});
