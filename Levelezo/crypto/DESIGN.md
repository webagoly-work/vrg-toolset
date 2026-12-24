# Levelezo/crypto: design (v1)

End-to-end encrypted messages between a few known devices (PC, laptop, phones), carried by a relay nobody has to
trust. Library only: no network, no UI. The model is Delta Chat's: contacts verified by QR, one encryption per
recipient device, every message signed. Vocabulary follows Kapocs (`Kapocs/ARCHITECTURE.md` §3: identity key, pairing
by QR, signed device list, shared test vectors).

Everything cryptographic is Node's built-in OpenSSL: X25519, Ed25519, HKDF-SHA256, AES-256-GCM, scrypt, SHA-256.
There is no primitive of our own, no ratchet of our own and no npm dependency. The *composition* (the handshake and the
envelope) is ours, so it needs the review in §8 before it carries anything that matters.

| File | What it does |
|---|---|
| `primitives.js` | wrappers over `node:crypto`, canonical JSON, strict reading |
| `identity.js` | the device's identity key, the weekly encryption keys |
| `keystore.js` | the secrets at rest, atomic file writes |
| `location.js` | where the keystore lives; refuses OneDrive |
| `invite.js` | the QR handshake |
| `contacts.js` | the signed list of verified devices |
| `envelope.js` | seal, open, the replay window |
| `index.js` | the public API; the variants with chosen nonces are not in it |

## 1. Threat model

**The relay is hostile.** It may read, keep, drop, delay, reorder, repeat, change and invent anything.

| It can see | It cannot |
|---|---|
| message sizes and times | read a payload |
| the sender's fingerprint and the recipient's device id: who talks to whom | write or change a message, a key or a contact |
| that several envelopes are one message (same message id) | get a replayed message accepted |
| the weekly public keys | enrol a device of its own through an invite |
| that a handshake runs, between which device ids | put an older weekly key back once a newer one was taken |
| | see names, or the token, in a handshake |
| | see the content type (`text/plain`, `vrg-card`): it is encrypted with the payload |

It can always deny service. It can also hold back new weekly keys: senders then go on
with the last key they have, until it expires (35 days at most). A device in use has deleted that key by day 21 and
cannot read what comes to it later: messages are lost, not exposed.

**Device theft.**

- *Locked* (keystore file only): the thief must guess the passphrase, at one scrypt run of 128 MB per guess. A weak
  passphrase falls.
- *Unlocked* (or passphrase known): the thief reads everything encrypted to the keys still held (about the last three
  weeks), and can read and write as that device until every contact removes it. There is no central revocation:
  each device runs `contacts.remove(deviceId)`.
- The stored messages themselves are the application's: this library does not encrypt the message history on disk.

### What the middle path protects, and what it does not

Protected: a message whose recipient key has been deleted. Someone who recorded all traffic and steals the device
later cannot read it.

| | Middle path (v1) | Full ratchet / MLS |
|---|---|---|
| Stolen device, past messages | readable while their key exists: about the last three weeks; up to seven if it was off for long | seconds to days |
| Stolen device, future messages | readable until the contacts remove it; a passive thief is locked out once the senders have the next weekly key | heals after an exchange |
| Sender's device stolen | cannot open what it sent (the ephemeral key is never stored) | same |

It holds only if:

1. **`rotate()` really runs**, at start-up and daily, and the keystore is saved after it.
2. **No old copy of the keystore survives.** The old file, with the same passphrase, still holds the "deleted" keys.
   §4 says where it lives and what must never copy it.
   VRG's BACKUP keeps every overwritten file in `Backup\archive\sync`, which would silently cancel forward secrecy: the
   keystore must never lie in a folder BACKUP, OneDrive or a phone backup copies. A lost keystore is replaced by a new
   device identity and a new pairing, not restored.
3. **The relay deletes on ack.** This limits what a later relay theft yields; it is a courtesy of an honest relay, and no
   guarantee depends on it.

An overwritten file may also survive in the free blocks of an SSD. Only disk encryption (BitLocker, Android's own)
covers that.

**Not covered:** malware on a running device; hiding who talks to whom, when and how much (no padding); deniability
(signatures prove authorship to anyone holding the envelope); a photographed QR (§3.3); quantum computers (X25519
traffic recorded today could be read by one later).

## 2. Common rules

- **Formats** open with `{ "format", "version" }`. A reader refuses an unknown format, an unknown version, a missing,
  extra or misshapen field.
- **Binary** is base64url without padding, and must be canonical (it encodes back to itself). Ids are lower-case hex.
  Times are milliseconds since 1970, UTC.
- **Canonical JSON**: RFC 8785 limited to ASCII keys, well-formed strings, safe integers, booleans, null, arrays, objects.
- **Every signature** is Ed25519 over `vrg-levelezo/v1/<context>` + `\n` + canonical JSON of the object without its
  `signature`. Contexts: `key`, `contacts`, `seen`, `request`, `confirm`, `envelope`. A signature for one never fits another.
- **Clocks**: another device may be 5 minutes ahead.
- **Refusals** are a `LevelezoError` with a stable `code`.
- **Constant time**: no secret is ever compared by our code. The invite token is proven by an AES-GCM tag and the
  passphrase by another, both checked inside OpenSSL. What JavaScript compares (fingerprints, ids, hashes) is public.
- **Nonces**: 96 random bits. The envelope key is new for every envelope and the keystore key for every save, so each
  encrypts once. An invite key encrypts one message per scan.

Ids: **fingerprint** = SHA-256 of the raw 32-byte Ed25519 public key, 64 hex characters, shown as 16 groups of 4.
**deviceId** = its first 32 characters. **keyId** = the first 32 hex characters of SHA-256 of the raw X25519 public key.
Nobody can claim another device's id, because readers recompute them.

## 3. Formats

Examples shortened with `…`; the full ones, with every intermediate value, are in `test/vectors.json`.

### 3.1 `levelezo-key`: the weekly encryption key

```json
{ "format": "levelezo-key", "version": 1, "deviceId": "56475aa7…", "keyId": "a0289810…", "publicKey": "NYBy…",
  "notBefore": 1798027200000, "notAfter": 1801051200000, "signature": "…" }
```

Public, signed by the device's identity key. A window longer than 35 days is refused. It is safe to carry over the relay:
`contacts.updateKey()` takes it only when a verified contact signed it and it is newer than the one held.

### 3.2 `levelezo-keystore`: the secrets at rest

```json
{ "format": "levelezo-keystore", "version": 1, "deviceId": "56475aa7…",
  "kdf": { "name": "scrypt", "N": 131072, "r": 8, "p": 1, "salt": "…" },
  "cipher": { "name": "aes-256-gcm", "nonce": "…" }, "data": "…" }
```

`data` = AES-256-GCM of `{ name, identityPrivate, keys: [{ cert, private, replacedAt }], invites }`; everything else in
the file is its AAD (context `keystore`). The passphrase (8 characters at least) is normalised to NFKC. The reader accepts
N from 2^14 to 2^20 only. A wrong passphrase and a damaged file give the same `unlock-failed`.

### 3.3 `levelezo-invite`: the QR

```json
{ "format": "levelezo-invite", "version": 1, "fingerprint": "56475aa7…", "deviceId": "56475aa7…",
  "relay": "ws://192.168.1.10:47390", "token": "gIGC…", "expires": 1798028100000 }
```

The token is 32 random bytes, valid for one use and 15 minutes (at most a day). **The QR is a secret while it is valid:**
whoever photographs it can pair first. The inviter then sees a wrong name appear and the right device fails, so the UI must
show who joined and offer to remove it. The invite must go screen to camera, not through a chat.

### 3.4 `levelezo-request` and `levelezo-confirm`: the handshake

```json
{ "format": "levelezo-request", "version": 1, "to": "56475aa7…", "inviteId": "…", "nonce": "…", "data": "…" }
```

`inviteId` = HKDF(token, info `vrg-levelezo/v1/invite/id`), 16 bytes. `data` is AES-256-GCM under
HKDF(token, info `…/invite/request` or `…/invite/confirm`), with the other fields as AAD, of a signed introduction:

- request: `{ identityKey, key, name, inviteId, inviter, signature }`, where `inviter` is the scanned fingerprint
- confirm: `{ identityKey, key, name, inviteId, scanner, request, signature }`, where `request` is the hash of the request

Why it is built this way:

- **The token is not sent in the message.** A relay that saw it could drop the request and pair a device of its own.
  Encrypting under the token proves it was seen, and hides names and keys as well.
- The scanner accepts the confirmation only from the key with the scanned fingerprint. The inviter accepts whoever proves
  the token.
- `inviter`, `scanner` and `request` stop a dishonest inviter from passing a request on to someone else.
- A refused request does not spend the token, so a relay cannot burn an invite by sending rubbish.

After the inviter accepts and before the confirmation arrives, only the inviter has a contact. If the confirmation is
lost, the application sends the same one again.

### 3.5 `levelezo-envelope`: one message for one device

```json
{ "format": "levelezo-envelope", "version": 1, "from": "56475aa7…", "to": "…", "keyId": "…", "id": "0001…0f",
  "time": 1798027200000,
  "epk": "…", "nonce": "…", "data": "…", "signature": "…" }
```

1. A fresh X25519 pair per envelope; `epk` is its public half, and the private half is dropped at once.
2. `shared` = X25519(ephemeral, the recipient's weekly key). An all-zero result is refused.
3. `messageKey` = HKDF-SHA256(ikm `shared`, salt `epk ‖ recipient key`, info = context `envelope-key` with
   `{ version, from, to, keyId, epk }`), where `from` and `to` are both full fingerprints.
4. `data` = AES-256-GCM(one byte: length of the type ‖ the content type in ASCII ‖ payload), AAD = context `envelope-header` with `format, version, from, to, keyId, id, time`.
5. `signature` = the sender's identity key over everything above.

The signature is outside the encryption, so a forged envelope is refused before any decryption. Another contact cannot
strip it and sign the ciphertext as its own, because `from` is part of the key derivation.

Reading, in this order: shape and size → addressed to us → sender is a contact → signature → not from the future → not
seen → the key exists → the time lies in the key's window → decrypt → the type is valid → mark as seen.

The type is 1 to 100 printable ASCII characters. Payload: 0 to 4 MiB of any bytes. The receiver must treat it as data from a contact, not as trusted code.

### 3.6 `levelezo-contacts` and `levelezo-seen`: the local lists

```json
{ "format": "levelezo-contacts", "version": 1, "owner": "56475aa7…", "revision": 3,
  "contacts": [{ "deviceId": "…", "fingerprint": "…", "identityKey": "…", "name": "Szerelő telefon",
                 "key": { "format": "levelezo-key", "…": "…" }, "verifiedAt": 1798027200000, "verifiedBy": "scanned" }],
  "signature": "…" }
```
```json
{ "format": "levelezo-seen", "version": 1, "owner": "56475aa7…",
  "ids": [{ "id": "<sender deviceId>:<message id>", "keyId": "…" }], "signature": "…" }
```

Both are signed by the device itself, against changes on disk. They are readable: names are not hidden from someone who
has the disk. A signature does not stop someone from putting an **older** copy back (a removed contact would return); an application that
remembers the last `revision` elsewhere can pass it as `minRevision`.

A seen id is kept as long as the private key of its message exists. Afterwards the message cannot be decrypted at all,
so the replay window has no gap. If the seen file is lost, messages whose key still exists could be replayed once.

## 4. Key lifecycle

| Day | Event |
|---|---|
| 0 | the key is made and signed; contacts encrypt to it |
| 7 | `rotate()` makes the next key and marks this one replaced |
| 21 | the private half is deleted, 14 days after it was replaced |
| 35 | `notAfter`: contacts refuse to encrypt to it. Reached only by a device that was off and could not replace its key; then the private half goes 14 days after its return, or on day 49 if that comes first |

- `keyFor()` treats a key that is due for deletion as gone, even if `rotate()` has not run yet.
- **A device may be off for four weeks** and can be written to all that time, whatever the age of its key when it went off
  (0 to 7 days, hence 35 = 28 + 7). After that senders get `key-expired` until it is back and has published a new key.
- The long window costs a device in use nothing: it deletes its keys on day 21 as before. The cost falls on the device that is
  off: stolen in that time, with the passphrase, it opens everything sent to it since its last key.
- **Senders must fetch the newest key before writing.** One that still uses a key from three weeks ago passes its own check,
  but the recipient answers `unknown-key`. The application should then ask for the message again.
- A key dated in the future (the clock was wrong) is replaced as soon as the clock is right. A clock that jumps far
  *forward* deletes old keys early; the messages waiting for them are lost.
- The identity key never changes. A new identity key is a new device, and has to be paired again.

### Where the keystore lives

Default: **`%LOCALAPPDATA%\VRG\keys\levelezo-keystore.json`** (`defaultKeystorePath()`; outside Windows
`~/.local/share/VRG/keys/`). The folder belongs to one Windows user, does not roam, and OneDrive's folder backup (Desktop,
Documents, Pictures) does not include it. `saveKeystoreFile` and `loadKeystoreFile` take `{ file }` for another place.

**It must stay out of BACKUP and OneDrive.** Both keep the old version when a file is overwritten: BACKUP in
`Backup\archive\sync`, OneDrive in its version history. Every weekly save would leave a copy that still holds the keys
deleted since, and forward secrecy would be gone without any sign of it.

- **OneDrive: refused by the library** (`synced-folder`), also through a junction such as `H:\VRG\Shared`. It is recognised by the
  `OneDrive*` environment variables and by a folder named `OneDrive` or `OneDrive - …`. Other sync programs (Google Drive,
  Dropbox, Syncthing) are not recognised: do not use them either.
- **BACKUP: not recognised by the library.** BACKUP copies a list of folders, and `%LOCALAPPDATA%\VRG\keys` is not in it. A
  keystore placed by option in `jobs`, `notes`, … would be copied. The file name `levelezo-keystore.json` belongs in BACKUP's
  `excludeFiles` as the second safeguard.
- A keystore that was ever in such a place is compromised for forward secrecy, and moving it does not help: make a new
  identity and pair again.
- Windows File History, disk images and shadow copies can hold old versions as well.

**On the phone:** app-private storage (Android's `filesDir`), better `noBackupFilesDir`, which Android's Auto Backup and
device transfer leave out. With `filesDir` the app must exclude the file in its backup rules. Never shared storage. Nothing
is written for Android yet.

A lost keystore is not restored. The device gets a new identity, is paired again by QR, and the others remove the old one.

**What the application must do**, in this order:

1. At start and daily: `rotate()` → `seen.prune()` → save the keystore → publish `currentKey`.
2. After `createInvite` and `acceptRequest`: save the keystore (and contacts) *before* showing or sending anything.
   A crash in between could otherwise make a token usable twice.
3. On receipt: `open()` → store the message → save `seen` → ack. The relay deletes on the ack.

**What the relay must do:** deliver by `to`, delete on ack, keep undelivered messages for 49 days (none can be read later), serve the newest
`levelezo-key` of each device. It should authenticate devices before letting them fetch or ack, or anyone could empty a
mailbox; that is transport, and not in this library.

## 5. Version 2: MLS (RFC 9420)

`levelezo-envelope` version 2 would carry an MLS message. What changes: groups get one shared, evolving key instead of one
envelope per device; forward secrecy goes from weeks to per message; a stolen device is locked out after an update.
What stays: identity keys and fingerprints (as MLS credentials), the QR handshake, the contacts file, the opaque payload.
What it costs: a full, audited MLS library, per-group state that must never be rolled back, and a relay that orders
the group's commits. A v1 reader answers `unknown-version` to a v2 envelope, so both can run side by side during a change.

## 6. Browser and mobile

- **WebCrypto** has everything except scrypt. First versions (MDN compatibility data, read 2026-12-23): Ed25519 in
  Chrome 137, Firefox 129, Safari 17; X25519 in Chrome 133, Firefox 130, Safari 17.
- **`crypto.subtle` exists only in a secure context.** A page served as `http://192.168.…` on the LAN has none, whatever the
  browser. That needs HTTPS, or the fallback below.
- **Fallback:** `@noble/curves` (MIT, audited; its README lists Cure53 in 2024 for ed25519 and Trail of Bits in 2026 for
  everything), and `@noble/hashes` for scrypt. Pin an exact version through `vendor-manifest.json`. Not added now.
- Per the same data, Safari makes *randomised* Ed25519 signatures. They verify normally, but they will not equal the
  signatures in `vectors.json`: test signing there by verifying.
- **A web page is weaker than an app**: whoever serves the page can serve other code. Do not let the relay serve the client.
- **Android:** which API levels offer X25519 and Ed25519, in the platform and in the Keystore, was not established here.
  Check it before choosing. A P-256 Keystore key (as M2 pairing uses) could wrap the keystore instead of a passphrase.
- Every other implementation must reproduce `test/vectors.json`.

## 7. Tests

`node --test Levelezo/crypto/test/*.test.js` from the repo root (Node 22 or later). `test/make-vectors.js --write` rebuilds the
vectors, which is only right together with a new format version.

## 8. Checklist for the red-team review

**Handshake**
- [ ] Token, request and confirm: can a relay, a third contact or a dishonest inviter end up verified as someone else?
- [ ] Two devices scan the same QR at the same moment; the confirmation is lost; the inviter crashes between accept and save.
- [ ] Does the UI show who joined, and the fingerprint? Two contacts may carry the same name.

**Envelope**
- [ ] Is every field in the signature, the AAD or the key derivation? Is there a field in none of them?
- [ ] Encrypt-then-sign with `from` bound into the key: is surreptitious forwarding really closed?
- [ ] Low-order and non-canonical X25519 and Ed25519 public keys: what does OpenSSL accept? (All-zero X25519 output is tested;
      low-order *identity* keys are not specially refused.)
- [ ] Do error codes or timing tell the relay anything, if the application reports them back?

**Keys**
- [ ] Is a deleted key really gone: keystore copies, BACKUP archive, OneDrive, Windows shadow copies, swap, crash dumps?
- [ ] JavaScript cannot reliably wipe memory: buffers are zeroed where we own them, strings and KeyObjects are not.
- [ ] Is the scrypt cost right for the weakest phone, and is 8 characters enough?
- [ ] Clock moved back, forward, and back again.

**Local state**
- [ ] Rollback of the keystore, contacts and seen files, one by one and together.
- [ ] A verified but hostile contact: 4 MiB messages, endless ids in the seen list (there is no quota).

**Code**
- [ ] Canonical JSON against another RFC 8785 implementation, with hostile strings.
- [ ] Does anything outside the tests call the variants that take a nonce (`sealOne`, `invite.seal`, the third argument of
      `scanInvite` and `acceptRequest`)?
