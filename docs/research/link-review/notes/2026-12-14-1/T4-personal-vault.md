# T4 - Personal pages: sources and ideas (read 2026-12-14)

Method: README / docs page opened with WebFetch, release and commit dates from the GitHub or Codeberg API (JSON, read 2026-12-14). The project's own `vrg-ctx` tool is not in the data-vault repo, so the project was not queried first. Page text treated as data. Nothing installed, cloned or run. "(my reading)" marks inference.

## Candidates

### 1. Gadgetbridge (cheap watch -> health page, devices page)
- Source: https://codeberg.org/Freeyourgadget/Gadgetbridge (read 2026-12-14); https://gadgetbridge.org/basics/integrations/health-connect/ (read 2026-12-14)
- Says: "free and cloudless replacement for your gadget vendors' closed source Android applications"; no account, no vendor server. Licence AGPL-3.0 (README). Codeberg API: latest release 2026.11.1 (2026-11-07), last commit 2026-12-14, ~2.1k stars, not archived. Platform: Android only (F-Droid + nightlies).
- Health Connect export built in: steps, distance, calories, HR, SpO2, BP, HRV, temperature, resp. rate, resting HR, sleep, weight, VO2max, exercise (+GPS). Initial sync 3/7/30 days or all. On Android 14+ Health Connect is built in; Android 13 and below needs Google's Play Store app. Data "stays on the device".
- Also: a SQLite DB auto-export exists (third-party blog https://bentasker.co.uk/posts/blog/software-development/linking-a-bip3-smartwatch-with-gadgetbridge-to-write-stats-to-influxdb.html; only a Huami example, not read in depth).
- NOT confirmed: whether the "Q71" is supported. The search found no source naming it; a Codeberg issue search for "Q71" returned no matching issue. (my reading) Q71 is a generic no-name watch; check the device's Bluetooth name against https://gadgetbridge.org/gadgets/ before counting on this.
- Gives: Health check-in page auto-filled with steps/HR/sleep; Devices page battery/last-sync. AGPL: ideas and data only, never copy code.

### 2. Android Health Connect (the open door on the phone, for the Kotlin host)
- Source: https://developer.android.com/health-and-fitness/health-connect (read 2026-12-14)
- Says: on-device store; CRUD plus sync-out; compatible with SDK 28+ (Android 9+); background reads possible; Jetpack library 1.1.0 stable; skin temperature, exercise routes, mindfulness types; Medical Records in FHIR format.
- Licence: platform API (Jetpack library is Apache-2.0 per usual AndroidX practice, (my reading) - not read on this page). Android only.
- Gives: the Kotlin host reads Health Connect, writes a JSON cell per day into the vault. Any source (Gadgetbridge, phone steps, scale) arrives through one door. Page does not state history-read limits; check before relying on old data.

### 3. HPI - Human Programming Interface (karlicoss)
- Source: https://github.com/karlicoss/HPI (read 2026-12-14)
- MIT. Release v0.9.20261116 (2026-11-16), last push 2026-12-11, ~1.7k stars. Python package `my`; modules read data already exported to disk (JSON/SQLite), no network, return normalised Python objects; `hpi query` streams JSON; private overlays.
- Platform: Python; page lists no OS (my reading: Linux-first, Windows rough).
- Idea to borrow: the split "dumb exporters on cron -> local files -> thin typed readers per source". Matches the vault's cells-in-git approach. Do not adopt the package (Python, Linux-first).

### 4. Actual Budget (money log)
- Source: https://github.com/actualbudget/actual (read 2026-12-14)
- MIT. v26.12.0 (2026-12-01), last push 2026-12-14, ~30.9k stars. Local-first Node.js; Docker, Windows/Mac/Linux desktop apps, sync between devices. README does not state its storage format or CSV/OFX/QIF support (not confirmed here).
- Gives: the idea of envelope budgeting on top of a plain transaction list; maybe an import target. (my reading) The vault money log stays its own small JSON ledger; accept a CSV import, optionally push to Actual later.

### 5. Firefly III (money log)
- Source: https://github.com/firefly-iii/firefly-iii (read 2026-12-14)
- AGPL-3.0. v6.7.18 (2026-12-14), ~25.5k stars. Self-hosted PHP (server, Docker); REST JSON API covering almost everything; imports via separate tools.
- Verdict-driving fact: heavy server for one person. Ideas only: rules engine (auto-categorise by payee text), recurring transactions, piggy banks. Never copy.

### 6. Monica personal CRM (family info page)
- Source: https://github.com/monicahq/monica (read 2026-12-14)
- AGPL-3.0. Latest tagged release v4.1.2 dated 2024-05-04 (API), but commits to 2026-12-14. README mentions a JSON API and an MCP server; does not mention vCard/JSON export (not confirmed). The repo is large (26k stars); self-hosted PHP.
- Idea to borrow: per-person record = relationships, birthdays/reminders, "things you own", activity/gift log, notes with dates. For the family page use vCard 4.0 (RFC 6350 - not read here) as the interchange format for contacts.

### 7. OpenHaystack (Find-My tags)
- Source: https://github.com/seemoo-lab/openhaystack (read 2026-12-14)
- AGPL-3.0. Last release v0.5.3 (2023-10-09), last push 2026-08-17, ~14.4k stars. Self-described "experimental". macOS 11+ app with the Apple Mail plugin (Gatekeeper must be turned off, private API). Firmware: micro:bit v1, ESP32, Linux HCI. Mobile app (Flutter) needs a proxy on a Mac.
- Caveats from README: tag broadcasts a fixed public key (others can track it); first report can take up to 30 min; location only when nearby iPhones upload.
- Verdict-driving: needs a Mac; this PC is Windows 10. Reference reading only.

### 8. macless-haystack (Find-My tags without a Mac)
- Source: https://github.com/dchristl/macless-haystack (read 2026-12-14)
- AGPL-3.0. v3.0.0 (2026-12-13), last push 2026-12-14, ~2.3k stars - actively maintained. Docker endpoint; ESP32/nRF5x firmware; web app + Android APK; 7 days of history in the app.
- Needs: Docker, x86_64 CoreADI from iTunes, an Apple ID with 2FA (README says SMS registration often fails; OSX-KVM suggested), Python for key generation. "For research purposes only."
- (my reading) Violates the "no vendor account, plain Node" taste of the vault; registering an Apple ID is the privacy and upkeep risk. The ISYTag-style tag is a different thing again: whether it is on Apple Find My or Google Find Hub depends on its variant, not confirmed here.

### 9. Google Find Hub (ex Find My Device) network, status Dec 2026
- Sources: https://developers.google.com/nearby/fast-pair/landing-page-find-hub (listed in search, search-result snippet only, page not opened); https://github.com/leonboe1/GoogleFindMyTools (README read 2026-12-14); web search summary 2026-12-14 (Android Authority April 2026, 9to5Google 2026-11-15 on the Pixel Tag).
- Facts: no public API or SDK for third-party apps found; partners go through chip vendors; ships inside Google Play Services. GoogleFindMyTools: GPL-3.0, last push 2026-10-23, ~1.2k stars, "still very experimental"; queries trackers, reads E2EE keys, decrypts locations, registers ESP32/Zephyr trackers; needs Chrome and Python; no ARM Linux auth.
- Verdict-driving: it uses a reverse-engineered Google login, can break any time. A 2026 public API announcement: not found (unconfirmed).
- For the planned BLE dog tag: the Find Hub accessory spec (developers.google.com/nearby/fast-pair/specifications/extensions/fmdn) exists, but its licensing/certification terms were not read.

### 10. Home Assistant REST API and WebSocket (planned HA laptop)
- Source: https://contributors.home-assistant.io/core/internals/rest-api/ (read 2026-12-14; old developers.home-assistant.io URL gives a 301)
- Says: `/api/` on port 8123, JSON, long-lived Bearer token. GET /api/states, POST /api/services/<domain>/<service>, history and logbook endpoints; POST /api/states/<id> creates/replaces a state but "only changes what Home Assistant shows" (admin). The page recommends the WebSocket API for ongoing updates and new code. No rate limits mentioned.
- Gives: a read-only "home" page: the vault pulls temperature/presence states with a token and stores a daily summary cell. Token must stay out of git. Licence of HA itself (Apache-2.0) not verified on a page here.

### 11. MQTT discovery (ESP32 sensors, dog tag gateway, publish-to-HA)
- Source: https://www.home-assistant.io/integrations/mqtt/#mqtt-discovery (read 2026-12-14, first 100k of 103k chars)
- Topic `<prefix>/<component>/[<node>/]<object_id>/config` (default prefix `homeassistant`), JSON config with `unique_id`, `device{identifiers,name}`, `state_topic`, `value_template`. Device-based discovery: one message on `<prefix>/device/<id>/config` with `dev`, `o` (origin) and `cmps`. Retained configs can create "ghost entities"; preferred is to republish on the `homeassistant/status` birth message.
- Gives: any custom sensor (ESP32, dog tag gateway) becomes an HA device by publishing JSON, no HA code. Also a pattern to borrow for the vault: a self-describing "config" cell (unit, device_class, unique id) per sensor.

### 12. ESPHome native API and aioesphomeapi
- Sources: https://esphome.io/components/api/ (read 2026-12-14, first 100k of 114k chars); GitHub API for esphome/aioesphomeapi (read 2026-12-14)
- Native API: custom TCP protocol with protobuf (`api.proto`), default port 6053, optional 32-byte base64 key encryption. Page says only the ESPHome tool, HA and ioBroker use it. aioesphomeapi: MIT, v46.34.0 (2026-12-07), last push 2026-12-14, Python.
- Gives: a way to read ESP32 sensors directly, but needs a Python or protobuf client; (my reading) for the vault, MQTT or HA REST is simpler than implementing the protocol in Node. ESPHome's own licence was not read.

### 13. FSRS (flashcards)
- Sources: https://github.com/open-spaced-repetition/fsrs4anki (README read 2026-12-14); GitHub API 2026-12-14 for the others.
- fsrs4anki: MIT, v6.1.3 (2025-09-08), last push 2026-08-14. fsrs-rs: BSD-3-Clause, v7.0.0 (2026-11-10), pushed 2026-12-14. ts-fsrs: MIT, binding 0.6.3 (2026-11-25), pushed 2026-12-14. py-fsrs: MIT, v6.3.4 (2026-11-29).
- FSRS is a scheduler with fitted parameters (an optimizer fits them to review history). README does not document the formulae; ts-fsrs README was not read.
- Gives: replace fixed-interval flashcards with FSRS state per card (stability, difficulty, due) stored in a JSON cell; ts-fsrs is MIT and a single-file HTML page could inline it (keep the notice). Review log is the thing to keep: it lets the optimizer run later.

### 14. Anki .apkg / .colpkg (flashcard import and export)
- Source: https://docs.ankiweb.net/exporting.html (read 2026-12-14; page carries no date)
- .apkg = one deck with children, option to include scheduling, presets and media; .colpkg = whole collection; plain text export tab-separated. Import: duplicate notes keep the newer modification time; text import updates by first field.
- Inner layout (zip with a SQLite collection and media map) is from my own knowledge, not read on the page (my reading).
- Gives: a way in for existing decks and a way out so the vault is not a trap. Safer to import the text export and treat .apkg as a bonus.

## Ranked table

| # | Idea | From | Page it serves | Value 0-5 | Effort | Risk | Verdict | One line why | Next step |
|---|------|------|----------------|-----------|--------|------|---------|--------------|-----------|
| 1 | Read Health Connect from the Kotlin host, one JSON cell per day | Health Connect | Health check-in, Devices | 5 | M | privacy (health data stays in git: keep repo private/encrypted); Android 13 needs Play app | ADOPT | One door for watch, phone and scale; on-device | Prototype read of steps/HR/sleep for 7 days; decide cell schema |
| 2 | Use Gadgetbridge as the watch bridge | Gadgetbridge | Health, Devices | 4 | S | AGPL = use as a separate app only; Q71 support unconfirmed | ADOPT (if Q71 is listed) | Gets cheap-watch data into Health Connect without a vendor cloud | Check the Bluetooth name against the gadget list; try it on the phone |
| 3 | Exporter -> local files -> typed readers split | HPI | all personal pages | 4 | S | none (idea only) | BORROW | Matches cells-in-git; keeps readers dumb and offline | Write it down as a rule in the page-building docs |
| 4 | MQTT discovery payload as a self-describing sensor cell | HA MQTT discovery | ESP32 sensors, HA, dog tag | 4 | S | retained "ghost" entities | BORROW | Zero-code HA integration and a good cell shape | Pick `unique_id`/`device`/`unit` fields for sensor cells |
| 5 | Read HA states by REST with a long-lived token | HA REST | Home / sensors | 3 | S | token handling; HA not installed yet | ADOPT when HA is up | Simple GET, daily summary cell | Wait for the HA laptop; store the token outside git |
| 6 | FSRS scheduling with a review log | ts-fsrs / FSRS family | Learning flashcards | 4 | M | upkeep small; MIT notice must travel | ADOPT | Better than fixed intervals, tiny and permissive | Read ts-fsrs README and licence file; spike a card state cell |
| 7 | Anki text/.apkg import-export | Anki docs | Flashcards | 3 | M | format details unread | BORROW | Lets old decks come in; avoid lock-in | Try text import first |
| 8 | Rules (payee -> category) and recurring items | Firefly III | Money log | 3 | S | AGPL = ideas only | BORROW | Cheap wins without the server | Add a simple rules list to the money cell |
| 9 | Envelope budgeting + CSV import target | Actual Budget | Money log | 3 | M | none (MIT) but export format unverified | WATCH | Good model; check if it reads/writes CSV before building | Open its import docs |
| 10 | Per-person record: reminders, gifts, notes; vCard for contacts | Monica | Family info | 3 | S | AGPL = ideas only; privacy of family data | BORROW | Fits a one-person catalogue | Add birthday/reminder fields; skip app |
| 11 | ESPHome native API client | ESPHome / aioesphomeapi | ESP32 sensors | 2 | L | protocol in Python/protobuf only | SKIP | MQTT or HA REST does the job | none |
| 12 | Own Find-My tag via macless-haystack | macless-haystack | Dog tag, devices | 2 | L | AGPL; Apple ID, Docker, "research only"; tag key is trackable | WATCH | Active (v3.0.0 on 2026-12-13) but needs an Apple account | Revisit when the dog tag plan firms up |
| 13 | OpenHaystack | OpenHaystack | Dog tag | 1 | L | AGPL; needs a Mac; last release 2023 | SKIP | Superseded for a Windows owner | none |
| 14 | Google Find Hub trackers via GoogleFindMyTools | Find Hub | Dog tag, devices | 2 | L | GPL-3.0; reverse-engineered login; "experimental" | WATCH | No public API found; may break any time | Re-check for an official API in 2027 |

## Not confirmed
- Whether the Q71 watch works with Gadgetbridge (no source names it).
- What the ISYTag actually uses (Apple Find My, Google Find Hub, or its own app).
- Anki apkg inner structure, ts-fsrs README contents, Actual's import formats and storage, Monica's export formats, Health Connect history-read limits, licences of Home Assistant and ESPHome themselves, Find Hub accessory-spec terms.
- Several GitHub READMEs showed no release dates; dates above come from the GitHub/Codeberg API (all read 2026-12-14). Gadgetbridge 0.9x blog pages were only seen as search results.
- Did not cover open personal-data export formats beyond FHIR (Health Connect Medical Records) and vCard; no standalone format was verified.
- No instructions were found in the pages read.
