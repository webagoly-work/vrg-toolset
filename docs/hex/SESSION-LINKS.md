# The two-id note: who started whom

*For anyone who writes a script that opens Claude Code sessions. HEX reads these notes and shows a session under the one that started it
(`SESSIONS-MULTI.md`). The Founder said yes to this way on 23 December 2026.*

## The file

One small JSON file per sub-session: `<HEX home>\links\sessions\<child id>.json`. The HEX home is `HEX_HOME`, or `%APPDATA%\HexFields`.

```json
{ "format": "hex-session-link", "version": 1, "child": "<session id>", "parent": "<session id>", "at": "2026-12-23T01:00:00.000Z" }
```

- **Exactly these five fields.** No name, path or text: a note that carries anything more is not used.
- An id is Claude Code's session id: lower case, 8-4-4-4-12. `at` is an ISO time with its zone.
- **Write it under a temporary name, then rename it**, so that nobody reads half a file. The temporary name must not end in `.json`.
- A session has one parent for good. To correct a wrong note, delete the file and write a new one.

## The writer

```powershell
node Hex/desktop/tools/link-note.mjs --child <session id> --parent <session id>
```

It does all of the above. Exit code 0: the note is there. 1: nothing was written, and the reason is on stderr. The same note twice is no fault;
a second parent for the same child is refused. `--home <folder>` writes to another HEX home. From Node: `writeNote(folder, { child, parent })`
in `Hex/desktop/connectors/claude-code/note.mjs`.

**Where the two ids come from.** The child's: choose it before the start and pass it on, `claude --session-id <id>`. The orchestrator's own: in a
shell command run by a Claude Code session, `CLAUDE_CODE_SESSION_ID` holds that session's id (seen on this PC on 23 December 2026; not checked in
other versions or in the Claude app). A window opened from such a shell may inherit the variable, so the orchestrator should read it itself
and not leave it to the child.

## What HEX does with it

- It only reads the folder, never writes there, and does not mind if it is missing. It looks every 10 seconds while the session page is open.
- It trusts nothing in it. A file with another format or version, a wrong id, more than 2000 bytes, or a link to another file is left out and
  counted; the count is on the settings page of *Munkamenetek*. At most 1000 files are read, those of the sessions on the screen first.
- **Two notes with different parents for one child: no parent.** The same for a parent that is not on the list, and for a loop. The session then stands
  on its own. A note can never hide a session.
- A session started from HEX keeps the parent HEX noted itself; a note does not overrule it.
- **The switch:** *Munkamenetek*, at the end of the list, *Beállítások*. It is on at first. Switched off, the folder is not read.

HEX deletes no notes. One is about 200 bytes, and one older than HEX's seven days has no effect, so whoever writes them may clear old ones.
