// feeds/activity.js — the session model (A2-4, G6): what kind of work a tool call is, and its step line. Pure, no I/O.
//   activityOf(tool, input?, cwd?) → { type, step }
// The types are the living line's vocabulary (tools/living/core.js KIND: edit, read, cmd, commit, spawn, think, text, tool, error,
// wait) plus the two G6 names: test and build (a command that runs tests or a build), git (a git command but commit), web, ask.
// The step is short and never an absolute path: a file's last name, a command's first words, a helper's description.
'use strict';

const TYPES = ['edit', 'read', 'cmd', 'test', 'build', 'git', 'commit', 'spawn', 'web', 'ask', 'think', 'text', 'tool', 'error', 'wait'];
const TEST_RE = /(^|[\s;&|(])(node\s+--test|npm\s+(run\s+)?test|npx\s+(jest|vitest|mocha|playwright)|pytest|jest|vitest|mocha|go\s+test|cargo\s+test|dotnet\s+test|[\w./\\-]*selftest[\w.-]*|[\w./\\-]*\btest[\w./\\-]*\.(js|ps1|py)|run\.js\b)/i;
const BUILD_RE = /(^|[\s;&|(])(npm\s+run\s+build|npx\s+tsc|tsc\b|make\b|msbuild|dotnet\s+build|cargo\s+build|gradlew?|vite\s+build|esbuild|webpack|[\w./\\-]*build[\w.-]*\.(js|cmd|ps1)|arduino-cli\s+compile)/i;

const base = p => String(p || '').split(/[\\/]/).filter(Boolean).slice(-1)[0] || '';
const short = (s, n) => Array.from(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, n).join('');
// a command line with its absolute paths cut to their last names
const cmdStep = c => short(String(c || '').replace(/(?:[A-Za-z]:)?(?:[\\/][^\s"'\\/]+){2,}/g, m => base(m)), 60);

function activityOf(tool, input) {
  const n = String(tool || '');
  const i = input && typeof input === 'object' ? input : {};
  const fp = i.file_path || i.notebook_path || i.path || '';
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(n)) return { type: 'edit', step: base(fp) || n };
  if (n === 'Read') return { type: 'read', step: base(fp) || n };
  if (/^(Grep|Glob)$/.test(n)) return { type: 'read', step: short((i.pattern ? i.pattern : '') + (fp ? ' · ' + base(fp) : ''), 60) || n };
  if (/^(Bash|PowerShell)$/.test(n)) {
    const c = String(i.command || '');
    const step = short(i.description, 60) || cmdStep(c) || n;
    if (/\bgit\s+commit\b/.test(c)) return { type: 'commit', step };
    if (TEST_RE.test(c)) return { type: 'test', step };
    if (BUILD_RE.test(c)) return { type: 'build', step };
    if (/(^|[\s;&|(])git\s/.test(c)) return { type: 'git', step };
    return { type: 'cmd', step };
  }
  if (/^(Agent|Task|Workflow)$/.test(n)) return { type: 'spawn', step: short(i.description || i.subagent_type, 60) || n };
  if (/^(WebFetch|WebSearch)$/.test(n)) { let h = ''; try { h = new URL(i.url).hostname; } catch (e) { h = short(i.query, 50); } return { type: 'web', step: h || n }; }
  if (n === 'AskUserQuestion' || n === 'ExitPlanMode') return { type: 'ask', step: n === 'ExitPlanMode' ? 'plan' : 'question' };
  if (n === 'TodoWrite') {
    const todo = Array.isArray(i.todos) ? (i.todos.find(t => t && t.status === 'in_progress') || null) : null;
    return { type: 'tool', step: short(todo && (todo.activeForm || todo.content), 60) || n };
  }
  const mcp = /^mcp__([^_]+(?:_[^_]+)*?)__(.+)$/.exec(n);
  if (mcp) return { type: 'tool', step: short(mcp[1] + ' ' + mcp[2], 60) };
  return { type: n ? 'tool' : '', step: short(n, 60) };
}

module.exports = { activityOf, TYPES, TEST_RE, BUILD_RE };
