// link-note.mjs: an orchestrator says which session it has started, so HEX can show the one under the other.
//   node Hex/desktop/tools/link-note.mjs --child <session id> --parent <session id> [--home <folder>]
// It writes <home>\links\sessions\<child>.json with the two ids and the time, nothing else (docs/hex/SESSION-LINKS.md).
// home: --home, else HEX_HOME, else %APPDATA%\HexFields.   Exit code: 0 written (or already there), 1 not written, the reason on stderr.
import path from 'node:path';
import { writeNote } from '../connectors/claude-code/note.mjs';

const WHY = {
  'bad-id': 'both --child and --parent must be a session id (lower case, 8-4-4-4-12)', 'same-id': 'a session cannot be its own parent',
  'other-parent': 'this session already has a note with another parent; nothing was changed', 'other-file': 'a file with this name exists and is not a good note; nothing was changed',
};
const args = process.argv.slice(2), value = {};
let bad = args.length % 2 !== 0;
for (let i = 0; i < args.length; i += 2) if (['--child', '--parent', '--home'].includes(args[i])) value[args[i].slice(2)] = args[i + 1]; else bad = true;
const home = value.home || process.env.HEX_HOME || (process.env.APPDATA ? path.join(process.env.APPDATA, 'HexFields') : '');

if (bad || !value.child || !value.parent || !home) { console.error('usage: link-note.mjs --child <session id> --parent <session id> [--home <folder>]'); process.exitCode = 1; }
else try { writeNote(path.join(path.resolve(home), 'links', 'sessions'), value); } catch (e) { console.error('link-note: ' + (WHY[e.code] || e.code || 'failed')); process.exitCode = 1; }
