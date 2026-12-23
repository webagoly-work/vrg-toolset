# Kiln: report (2026-12-23)

Devline Kiln, the core library for end-to-end encrypted internal messages. Branch `claude/kiln-e2e-crypto-dev-xq51wb`
(the cloud harness gave this name instead of `dn/kiln`), based on `main` at `b2eb448`. Only files under `Levelezo/crypto/`.

## What was built

| Batch | Result |
|---|---|
| B1 Identity | `primitives.js`, `identity.js`, `keystore.js`: Ed25519 identity, weekly signed X25519 key, deletion after the overlap, scrypt + AES-256-GCM keystore |
| B2 Verified contacts | `invite.js`, `contacts.js`: one-time QR invite, signed request and confirm, signed contacts file |
| B3 Envelope v1 | `envelope.js`, `index.js`, `test/vectors.json`: per-device envelopes, replay window, fixed vectors |
| Keystore location | `location.js`: the default path, OneDrive refused |
| B4 Docs | `DESIGN.md`: threat model, formats, key lifecycle, MLS, browser/mobile note, red-team checklist |

No npm dependency, no UI, no network code. No batch failed.

## Checks

- `node --test Levelezo/crypto/test/*.test.js`: **58 tests, 58 pass** (Node v22.24.0, Linux; output below).
- The vectors were also checked by a separate Python program (the `cryptography` library, not this code): ids, key
  signatures, all three envelopes, and both handshake messages agree. That program is not in the repo.
- Mutation check: 30 security checks were removed or weakened one at a time. The tests caught 27; three tests were added, and
  now all 30 are caught. After the content type was encrypted the check ran again with two more: 32 of 32 caught, and the same again
  after the longer key validity and the keystore location (whose own checks are not among the 32).
- **Not checked:** Windows and the PC's Node 24 (the OneDrive check ran with simulated Windows paths and a real link on Linux), a browser, Android, a real relay. Nobody but the author has reviewed the
  code. The red-team review (`DESIGN.md` §8) should come before real use.

## To confirm

1. **BACKUP needs one exclusion**, not made here: add `"levelezo-keystore.json"` to `backup.excludeFiles` in `launcher/vrg-menu.json`.
   `launcher/backup.ps1` reads its exclusions from there, so the script itself needs no change. `%LOCALAPPDATA%\VRG\keys` is not in
   BACKUP's folder list today, and must not be added. This is a second safeguard for a keystore put elsewhere by option.
2. **The key window: 35 days or 8?** Tower's message says the Founder did not answer and asks to keep 8. In this session the
   user did answer ("Allow longer"), after the report Tower read, so the 35 days were kept. `VALID` in `identity.js` changes it.

Answered:

- **The keystore lives in local app data, out of every backup** (the Founder, through Tower). Default
  `%LOCALAPPDATA%\VRG\keys\levelezo-keystore.json`, changeable by option. DECIDED: a place inside OneDrive is refused, not only
  warned about, for saving and loading, also through a junction (`H:\VRG\Shared`).
- **The content type is hidden from the relay** (the user, 2026-12-23). The brief listed it in the readable header; it is now
  encrypted with the payload. The format stays version 1, as nothing used it yet, and the vectors were rebuilt.
- **A device may be off longer** (the user, 2026-12-23, "allow longer"). DECIDED: four weeks, by a validity of 35 days instead of 8.
  Keys are still replaced weekly and a device in use still deletes them on day 21, so its forward secrecy is unchanged. The
  first version was stricter than this report said: a device that went off just before a rotation could be written to for one
  more day only, not eight. `VALID` in `identity.js` is the one number to change.

Decisions the plan did not cover:

- DECIDED: **the invite token is not sent in the request** (the brief says the request carries it). A hostile relay could read
  it and pair a device of its own. Instead, request and confirm are encrypted under keys derived from the token, which
  proves it without showing it, and hides names and keys.
- DECIDED: a replaced private key is deleted 14 days after its replacement, on day 21.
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
ok 2 - the content type is hidden from the relay, and cannot be put back in the header
ok 3 - a contact that encrypts content without a valid type is refused, and uses up no id
ok 4 - fan-out: one envelope per device, each with its own key and nonce; duplicates once
ok 5 - zero length and size limit
ok 6 - tampering: every field, and every byte position class of the ciphertext, breaks the signature
ok 7 - tampering under a valid signature: the header is bound to the ciphertext too
ok 8 - a contact cannot pass on someone else's ciphertext as its own
ok 9 - wrong recipient: refused by address, and by key when readdressed
ok 10 - only verified contacts: strangers and removed devices are refused both ways
ok 11 - an expired key is not written to, and a message that did so is refused
ok 12 - a device off for four weeks can be written to all the time, and reads everything when it is back
ok 13 - the long validity does not keep keys longer on a device in use: a sender that missed the new keys is refused
ok 14 - forward secrecy: a late message opens during the overlap; once the key is deleted it never opens again
ok 15 - replay: refused at once, after a restart, and after the key is gone
ok 16 - a refused message does not use up its id
ok 17 - clocks: a little ahead is fine, more is refused
ok 18 - bad arguments
ok 19 - primitives give the RFC answers
ok 20 - X25519 low-order public keys are refused
ok 21 - AES-GCM: empty input works, a short or cut tag does not
ok 22 - canonical JSON: sorted, and strict about what it signs
ok 23 - strict base64url
ok 24 - a new identity: self-certifying ids and a signed first key
ok 25 - a levelezo-key is refused when any field changes or another device signed it
ok 26 - rotation: weekly; a key may be written to for 35 days, not longer
ok 27 - old private keys are deleted 14 days after their replacement, also from the saved keystore
ok 28 - a device that slept for months wakes with one fresh key and no old ones
ok 29 - a key made while the clock was wrong is replaced once the clock is right
ok 30 - keystore: save and load give the same device; every save uses a new salt and nonce
ok 31 - keystore: wrong passphrase, tampering and hostile parameters are refused
ok 32 - keystore: the default cost works
ok 33 - keystore: files are written whole, over an older one, and leave nothing behind
ok 34 - an identity never prints its secrets
ok 35 - happy path: over text, both end up verified, and it survives a restart in the middle
ok 36 - the relay sees neither the token nor a name or key
ok 37 - a used token is refused, for the same request and for another device, also after a restart
ok 38 - a used confirmation is refused
ok 39 - an expired token is refused on both sides
ok 40 - a forged signature is refused even from someone who holds the token, and does not spend the invite
ok 41 - a relay without the token can neither forge nor change anything
ok 42 - wrong fingerprint: the answer must come from the device whose code was scanned
ok 43 - a confirmation for another request or another scanner is refused
ok 44 - own invite, bad invites, bad arguments, expired own key
ok 45 - contacts file: signed by its owner, refused when changed, foreign or older
ok 46 - a contact's new weekly key is taken; an older, foreign, future or unsigned one is not
ok 47 - what contacts hand out is a copy
ok 48 - an introduction with an expired encryption key is refused by the other side
ok 49 - meeting again never brings back an older key
ok 50 - the default is local app data
ok 51 - Windows paths inside OneDrive are refused: by name, by variable, through a junction
ok 52 - lookalikes outside OneDrive are allowed
ok 53 - a left-over OneDrive variable for a missing drive does not block saving
ok 54 - a path that cannot be resolved is refused, not trusted
ok 55 - on disk: saved and loaded in a new folder; OneDrive refused before anything is written, also through a link
ok 56 - without an option the default path is used
ok 57 - fixed inputs give exactly the published vectors
ok 58 - the published handshake and envelopes open
# tests 58
# pass 58
# fail 0
# skipped 0
```
