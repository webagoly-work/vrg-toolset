'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { line, tower, MAIN_PUSH, TOWER_ALLOW } = require('../afk-settings.js');

const guard = cmd => ({ permissions: { deny: ['Bash(git merge *)'], allow: ['Read'] },
  hooks: { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: 'node guard.js' }] }],
    PermissionRequest: [{ matcher: '*', hooks: [{ type: 'command', command: cmd, timeout: 330 }] }] } });

test('line: 5 minutes become 9, nothing else changes', () => {
  const g = guard('node "C:/x/scripts/perm-relay.js" Aspen 300');
  const out = line(g, 540);
  const h = out.hooks.PermissionRequest[0].hooks[0];
  assert.strictEqual(h.command, 'node "C:/x/scripts/perm-relay.js" Aspen 540');
  assert.strictEqual(h.timeout, 570);
  h.command = g.hooks.PermissionRequest[0].hooks[0].command; h.timeout = 330;
  assert.deepStrictEqual(out, g);
});
test('line: a guard without the relay, or one that does not deny on timeout, is refused', () => {
  assert.throws(() => line({ permissions: {} }, 540));
  assert.throws(() => line(guard('node "perm-relay.js" Aspen 300 --on-timeout ask'), 540));
  assert.throws(() => line(guard('node "perm-relay.js" Aspen 300 --on-timeout allow'), 540));
});
test('tower: collecting branch allowed, main denied, every old rule kept', () => {
  const out = tower({ permissions: { deny: ['Read(**/.env)'] }, autoMode: { allow: ['$defaults', 'old'] } });
  assert.deepStrictEqual(out.permissions.deny, ['Read(**/.env)', ...MAIN_PUSH]);
  assert.deepStrictEqual(out.autoMode.allow, ['$defaults', 'old', TOWER_ALLOW]);
  assert.strictEqual(tower({}).autoMode.allow[0], '$defaults');
});
