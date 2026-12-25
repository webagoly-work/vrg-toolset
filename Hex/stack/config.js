// Hex Stack: every path in one place. Copied from the VRG Stack (Stack/, 2026-12-22) and independent of it since: it reads the
// same sources, never the VRG Stack's folder, and writes only into its own home, outside the repo.
//   HEX_STACK_FULL   the work folder (default: the folder that holds the main checkout this file is in)
//   HEX_STACK_REPO   the checkout to read (default: the one this file is in)
//   HEX_STACK_HOME   where the built stack and its history go (default: %APPDATA%\HexFields\stack)
'use strict';

const os = require('os');
const path = require('path');
const slash = p => path.resolve(p).replace(/\\/g, '/').replace(/^[a-z]:/, d => d.toUpperCase());

const ROOT = __dirname;
const REPO = slash(process.env.HEX_STACK_REPO || path.join(ROOT, '..', '..'));
const MAIN = REPO.replace(/\/\.claude\/worktrees\/[^/]+$/, '');       // a worktree belongs to the main checkout above it
const FULL = slash(process.env.HEX_STACK_FULL || path.dirname(MAIN));
const CLAUDE_HOME = slash(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'));
const HOME = slash(process.env.HEX_STACK_HOME || path.join(process.env.HEX_HOME || path.join(process.env.APPDATA || os.homedir(), 'HexFields'), 'stack'));
if ((HOME + '/').toLowerCase().startsWith((MAIN + '/').toLowerCase())) throw new Error('HEX_STACK_HOME must be outside the repo: it holds private data');

module.exports = {
  schema: 2,
  root: ROOT,
  home: HOME, out: HOME + '/out', data: HOME + '/data',
  sources: {
    full: FULL, repo: REPO, main: MAIN,
    notes: FULL + '/notes',
    memory: [CLAUDE_HOME + '/projects/H--/memory', CLAUDE_HOME + '/projects/' + MAIN.replace(/[^A-Za-z0-9]/g, '-') + '/memory'],   // the later one wins
    claudeHome: CLAUDE_HOME,
    transcripts: CLAUDE_HOME + '/projects',
    jobs: process.env.VRG_JOBS_DIR || FULL + '/jobs',
    visualBase: process.env.VRG_VISUAL_BASE || FULL + '/VRG_Visual_Base',
    boardData: process.env.VRG_BOARD_DATA || MAIN + '/Firmware/board-console/data',
  },
  archive: { dir: FULL + '/_admin/recordings' },                      // read only: sessions Claude Code itself no longer has
  record: { minSteps: 1, inputClip: 400 },
  strings: { depth: 2, cutoff: 0.15, hub: 16, hubPenalty: 1, inBuildDays: 14 },
  health: { volumeDrop: 0.3, lockStaleMin: 10 },
};
