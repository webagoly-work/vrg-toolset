// divisions.js: which division of the Facility a file belongs to, from the catalog. Used by live.js to tell what a session works on.
//   const D = createDivisions({ repo }) → { ofPath(file) , inText(command) } → { div, unit } | null
// Only a division's id and a catalog title ever come out: never a folder's name, because a job folder carries a client's name.
'use strict';
const fs = require('fs'), path = require('path');

// folders the catalog does not list, or lists under several units; the longest one wins
const MORE = [
  ['Planner', 'ops', 'Varler Planner'], ['Firmware', 'lab', 'Firmware'], ['Voice', 'lab', 'Diktálás'], ['Prefilter', 'lab', 'Ügynökök'], ['Kapocs', 'lab', 'Kapocs'], ['tools', 'deep', 'Repó-eszközök'],
  ['launcher', 'deep', 'START indító'], ['shared', 'deep', 'Közös modulok'], ['shared/fui', 'look', 'FUI tervezési rendszer'], ['shared/melyviz', 'look', 'Mélyvíz stílus'], ['shared/vrg-ui-kit', 'look', 'VRG UI Kit'], ['shared/varler-logo', 'look', 'Varler logó + gyűrű'],
  ['nooro', 'look', 'Nooro'], ['docs', 'cradle', 'Dokumentáció'], ['Notes', 'cradle', 'Jegyzetek'], ['Otletter', 'cradle', 'Ötlettér'], ['control', 'lab', 'Vezérlőmező'], ['skills-draft', 'lab', 'Ügynökök'], ['.claude/agents', 'lab', 'Ügynökök'], ['.claude/skills', 'lab', 'Ügynökök'], ['.github', 'deep', 'GitHub'],
];
// work folders beside the repo: only their kind is told
const OUTSIDE = [[/[\\/]Full[\\/](jobs|BRIDGE|BRIDGEcomp|Varler_Workflow_Kit)[\\/]/i, 'ops', 'Munkák'], [/[\\/]Full[\\/](ESP_lab|wifi-heatmapper)[\\/]/i, 'lab', 'Hardver'], [/[\\/]Full[\\/](tools|programs|Backup|_admin)[\\/]/i, 'deep', 'Eszközlánc'], [/[\\/]\.claude[\\/](?!skills[\\/]dev-night[\\/]state[\\/])(skills|agents|plugins)[\\/]/i, 'lab', 'Ügynökök'], [/[\\/]\.claude[\\/]projects[\\/][^\\/]+[\\/]memory[\\/]/i, 'cradle', 'Emlékezet']];

function createDivisions({ repo }) {
  const table = new Map(MORE.map(([dir, div, unit]) => [dir.toLowerCase(), { div, unit }])), tops = new Set(MORE.map(m => m[0].split('/')[0]));
  try {
    const items = JSON.parse(fs.readFileSync(path.join(repo, 'launcher', 'vrg-catalog.json'), 'utf8')).items, floors = JSON.parse(fs.readFileSync(path.join(repo, 'Facility', 'levels.json'), 'utf8')).floors, by = new Map(items.map(i => [i.id, i]));
    const chain = it => { const out = [it]; while (out.length < 20 && by.has(out[out.length - 1].parent)) out.push(by.get(out[out.length - 1].parent)); return out; };
    // the same order as build.js: taken by name, then by its root category, then by its group; the look workshop is a division of its own here
    const divOf = it => { const c = chain(it); if (c.some(x => x.id === 'dev:look')) return 'look'; let f; for (const x of c) if ((f = floors.find(y => (y.take || []).includes(x.id)))) return f.id; for (const x of c) if ((f = floors.find(y => (y.roots || []).includes(x.id)))) return f.id; f = floors.find(y => (y.groups || []).includes(c[c.length - 1].group)); return f ? f.id : ''; };
    for (const it of items) for (const k of it.from || []) if (/^dir:/.test(k)) { const dir = k.slice(4), key = dir.toLowerCase(), div = divOf(it); tops.add(dir.split('/')[0]); if (div && !table.has(key)) table.set(key, { div, unit: it.title.hu }); }
  } catch (e) { /* no catalog: the table above is enough */ }
  const lookup = rel => { const p = rel.replace(/\\/g, '/').toLowerCase().split('/'); for (let n = Math.min(3, p.length); n > 0; n--) { const hit = table.get(p.slice(0, n).join('/')); if (hit) return hit; } return null; };
  function ofPath(file) {
    const f = String(file || ''), m = /[\\/]Planner_VRG_U100[\\/](?:\.claude[\\/]worktrees[\\/][^\\/]+[\\/])?(.*)$/i.exec(f);
    if (m) return lookup(m[1]);
    const o = OUTSIDE.find(([re]) => re.test(f)); return o ? { div: o[1], unit: o[2] } : null;
  }
  // a command names folders too: the first known one counts
  const re = new RegExp('(?:^|[\\s"\'`=(/\\\\])(' + [...tops].filter(t => /^[A-Za-z]/.test(t) && t !== 'tools').map(t => t.replace(/[^\w-]/g, '\\$&')).join('|') + ')[\\\\/]([\\w.-]+)');
  const inText = s => { const m = re.exec(String(s || '').slice(0, 4000)); return m ? lookup(m[1] + '/' + m[2]) : null; };
  return { ofPath, inText };
}
module.exports = { createDivisions };
