'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('..');
const { build, devices } = require('./make-vectors');
const vectors = JSON.parse(fs.readFileSync(path.join(__dirname, 'vectors.json'), 'utf8'));

test('fixed inputs give exactly the published vectors', () => assert.deepEqual(build(), vectors));

test('the published handshake and envelopes open', () => {
  const { a, b } = devices(), h = vectors.handshake, now = vectors.now + 10;
  a.identity.invites.push({ inviteId: h.inviteId, token: h.invite.token, expires: h.invite.expires });
  const { pending } = L.scanInvite(h.invite, { ...b, now });
  L.acceptRequest(h.request, { ...a, now });
  L.acceptConfirm(h.confirm, { ...b, pending, now });
  const seen = new L.Seen();
  for (const v of vectors.envelopes) {
    const m = L.open(v.envelope, { ...b, seen, now });
    assert.deepEqual([m.type, m.payload.toString('base64url')], [v.type, v.payload], v.name);
  }
});
