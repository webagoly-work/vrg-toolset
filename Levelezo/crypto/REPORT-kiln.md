# Kiln: report (2026-12-23)

Devline Kiln, the core library for end-to-end encrypted internal messages. Branch `claude/kiln-e2e-crypto-dev-xq51wb`
(the cloud harness gave this name instead of `dn/kiln`), based on `main` at `b2eb448`. Only files under `Levelezo/crypto/`.

## What was built

| Batch | Result |
|---|---|
| B1 Identity | `primitives.js`, `identity.js`, `keystore.js`: Ed25519 identity, weekly signed X25519 key, deletion after the overlap, scrypt + AES-256-GCM keystore |
| B2 Verified contacts | `invite.js`, `contacts.js`: one-time QR invite, signed request and confirm, signed contacts file |
| B3 Envelope v1 | `envelope.js`, `index.js`, `test/vectors.json`: per-device envelopes, replay window, fixed vectors |
| B4 Docs | `DESIGN.md`: threat model, formats, key lifecycle, MLS, browser/mobile note, red-team checklist |

No npm dependency, no UI, no network code. No batch failed.

## Checks

- `node --test Levelezo/crypto/test/*.test.js`: **47 tests, 47 pass** (Node v22.24.0, Linux; output below).
- The vectors were also checked by a separate Python program (the `cryptography` library, not this code): ids, key
  signatures, all three envelopes, and both handshake messages agree. That program is not in the repo.
- Mutation check: 30 security checks were removed or weakened one at a time. The tests caught 27; three tests were added, and
  now all 30 are caught.
- **Not checked:** Windows and the PC's Node 24, a browser, Android, a real relay. Nobody but the author has reviewed the
  code. The red-team review (`DESIGN.md` §8) should come before real use.

## To confirm

Needs an answer from the Founder:

1. **The keystore must stay out of BACKUP and OneDrive.** BACKUP archives every overwritten file, so old keystores with the
   "deleted" keys would survive there and forward secrecy would be gone. Where will it live on each device? The price: a
   lost keystore means pairing that device again.
2. **A device switched off for more than 8 days cannot be written to** until it is on again and has published a new key.
   This follows from weekly keys. If it is too strict (holidays), the validity can be longer, with weaker forward secrecy.
3. **The relay sees the content type.** The brief puts it in the readable header, but also says the relay sees only sizes, times
   and fingerprint ids. I followed the header list. Moving it inside the encryption is a small change now and a format
   change later.

Decisions the plan did not cover:

- DECIDED: **the invite token is not sent in the request** (the brief says the request carries it). A hostile relay could read
  it and pair a device of its own. Instead, request and confirm are encrypted under keys derived from the token, which
  proves it without showing it, and hides names and keys.
- DECIDED: a key is replaced at 7 days but accepted until day 8, so that the new one can reach everyone. The private half is
  deleted 14 days after replacement, on day 21.
- DECIDED: `deviceId` is the first half of the fingerprint, not a free name, so it cannot be claimed or disguised.
- DECIDED: the replay window lasts as long as the message's key exists, not a fixed number of days.
- DECIDED: names of the formats: `levelezo-key`, `-keystore`, `-contacts`, `-invite`, `-request`, `-confirm`, `-envelope`,
  `-seen`, `-vectors`.
- DECIDED: limits: payload 4 MiB, invite 15 minutes (a day at most), passphrase 8 characters at least, scrypt N = 2^17,
  clocks 5 minutes apart.
- DECIDED: sending to several devices fails as a whole when one cannot be written to; `partial: true` sends the rest and lists
  the skipped ones.
- DECIDED: removing a contact is local to each device; there is no central revocation in v1.

BLOCKED: nothing. FAILED: nothing.

For whoever builds the relay and the UI: `DESIGN.md` §4 lists what each must do, and in which order.

## Test output

```
ok 1 - round trip: text, bytes, a card, over JSON text
ok 2 - fan-out: one envelope per device, each with its own key and nonce; duplicates once
ok 3 - zero length and size limit
ok 4 - tampering: every field, and every byte position class of the ciphertext, breaks the signature
ok 5 - tampering under a valid signature: the header is bound to the ciphertext too
ok 6 - a contact cannot pass on someone else's ciphertext as its own
ok 7 - wrong recipient: refused by address, and by key when readdressed
ok 8 - only verified contacts: strangers and removed devices are refused both ways
ok 9 - an expired key is not written to, and a message that did so is refused
ok 10 - forward secrecy: a late message opens during the overlap; once the key is deleted it never opens again
ok 11 - replay: refused at once, after a restart, and after the key is gone
ok 12 - a refused message does not use up its id
ok 13 - clocks: a little ahead is fine, more is refused
ok 14 - bad arguments
ok 15 - primitives give the RFC answers
ok 16 - X25519 low-order public keys are refused
ok 17 - AES-GCM: empty input works, a short or cut tag does not
ok 18 - canonical JSON: sorted, and strict about what it signs
ok 19 - strict base64url
ok 20 - a new identity: self-certifying ids and a signed first key
ok 21 - a levelezo-key is refused when any field changes or another device signed it
ok 22 - rotation: weekly, one day of grace, expired after that
ok 23 - old private keys are deleted 14 days after their replacement, also from the saved keystore
ok 24 - a device that slept for months wakes with one fresh key and no old ones
ok 25 - a key made while the clock was wrong is replaced once the clock is right
ok 26 - keystore: save and load give the same device; every save uses a new salt and nonce
ok 27 - keystore: wrong passphrase, tampering and hostile parameters are refused
ok 28 - keystore: the default cost works
ok 29 - keystore: files are written whole, over an older one, and leave nothing behind
ok 30 - an identity never prints its secrets
ok 31 - happy path: over text, both end up verified, and it survives a restart in the middle
ok 32 - the relay sees neither the token nor a name or key
ok 33 - a used token is refused, for the same request and for another device, also after a restart
ok 34 - a used confirmation is refused
ok 35 - an expired token is refused on both sides
ok 36 - a forged signature is refused even from someone who holds the token, and does not spend the invite
ok 37 - a relay without the token can neither forge nor change anything
ok 38 - wrong fingerprint: the answer must come from the device whose code was scanned
ok 39 - a confirmation for another request or another scanner is refused
ok 40 - own invite, bad invites, bad arguments, expired own key
ok 41 - contacts file: signed by its owner, refused when changed, foreign or older
ok 42 - a contact's new weekly key is taken; an older, foreign, future or unsigned one is not
ok 43 - what contacts hand out is a copy
ok 44 - an introduction with an expired encryption key is refused by the other side
ok 45 - meeting again never brings back an older key
ok 46 - fixed inputs give exactly the published vectors
ok 47 - the published handshake and envelopes open
# tests 47
# pass 47
# fail 0
# skipped 0
```
