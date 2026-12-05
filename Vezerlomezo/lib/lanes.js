// lanes.js — Vezérlőmező P3 (E2): make a work lane = branch wt/<name> + worktree <main>/.claude/worktrees/<name>, from main.
// The plan (name rule, collisions) is model.js lanePlan(); this runs it. Merging back is never done here: the board shows the
// checklist and the commands (model.js mergeChecklist()).
//   createLane({ run, workRoot, plan, dryRun }) → { ok, id, name, branch, path, dryRun } | { ok:false, hu }
'use strict';
const path = require('path'), fs = require('fs');

function createLane({ run, workRoot, plan, dryRun }) {
  if (!plan || !plan.ok) return { ok: false, hu: (plan && plan.hu) || 'Nincs terv.' };
  if (!Array.isArray(plan.argv) || plan.argv[0] !== 'worktree' || plan.argv[1] !== 'add' || plan.argv[2] !== '-b' || plan.argv[5] !== 'main'
    || plan.argv[3] !== 'wt/' + plan.name || plan.argv[4] !== '.claude/worktrees/' + plan.name) return { ok: false, hu: 'Érvénytelen terv.' };
  const out = { id: 'wt:' + plan.name, name: plan.name, branch: plan.branch, path: path.join(workRoot, '.claude', 'worktrees', plan.name) };
  if (dryRun) return Object.assign({ ok: true, dryRun: true, hu: 'Próba: a munkavonal nem jött létre (' + plan.branch + ').' }, out);
  const r = run(plan.argv, workRoot);
  if (r.code !== 0) return { ok: false, hu: 'A git nem hozta létre a worktree-t (' + plan.branch + ').' };
  ignoreWorktrees(run, workRoot, plan.rel || '.claude/worktrees/' + plan.name);
  return Object.assign({ ok: true, dryRun: false, hu: 'Új munkavonal: ' + plan.name + ' (' + plan.branch + ').' }, out);
}

// A worktree inside the main checkout would count as an untracked folder there (and the merge checklist would never read
// "clean"). When nothing ignores it yet, the repo's own, never-committed info/exclude gets `/.claude/worktrees/`.
function ignoreWorktrees(run, workRoot, rel) {
  if (run(['check-ignore', '-q', rel], workRoot).code === 0) return false;
  const g = run(['rev-parse', '--git-path', 'info/exclude'], workRoot);
  if (g.code !== 0) return false;
  try {
    const file = path.resolve(workRoot, String(g.out).trim());
    const cur = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (/^\/?\.claude\/worktrees\/?$/m.test(cur)) return false;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, (cur && !cur.endsWith('\n') ? '\n' : '') + '/.claude/worktrees/\n');
    return true;
  } catch (e) { return false; }
}

module.exports = { createLane, ignoreWorktrees };
