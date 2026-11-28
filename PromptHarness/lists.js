// lists.js — Kokpit: the agents and skills a prompt can name, read from their .md files (names and one-line descriptions only, no paths).
//   lists({ dirs: { agents:[abs dir], skills:[abs dir] }, fs? }) → { agents:[{ name, desc }], skills:[{ name, desc }] }
// Agents: <dir>/*.md with a `name:` / `description:` front matter (Claude Code's .claude/agents). Skills: <dir>/**/SKILL.md, two levels deep.
'use strict';
const nodeFs = require('fs'), path = require('path');

function front(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(text || ''));
  const get = k => { const r = new RegExp('^' + k + ':\\s*"?(.*?)"?\\s*$', 'm').exec(m ? m[1] : ''); return r ? r[1] : ''; };
  return { name: get('name'), desc: get('description') };
}
const clip = s => Array.from(String(s || '')).slice(0, 160).join('');

function lists({ dirs = {}, fs = nodeFs } = {}) {
  const agents = new Map(), skills = new Map();
  for (const d of dirs.agents || []) {
    let files = []; try { files = fs.readdirSync(d).filter(f => /\.md$/i.test(f)); } catch (e) { continue; }
    for (const f of files) {
      let t = ''; try { t = fs.readFileSync(path.join(d, f), 'utf8').slice(0, 4000); } catch (e) { continue; }
      const fm = front(t), name = (fm.name || f.replace(/\.md$/i, '')).trim();
      if (/^[\w.-]{1,60}$/.test(name) && !agents.has(name)) agents.set(name, { name, desc: clip(fm.desc) });
    }
  }
  const walk = (d, depth) => {
    let ents = []; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      if (e.isFile() && e.name === 'SKILL.md') {
        let t = ''; try { t = fs.readFileSync(path.join(d, e.name), 'utf8').slice(0, 4000); } catch (x) { continue; }
        const fm = front(t), name = (fm.name || path.basename(d)).trim();
        if (/^[\w.:/-]{1,80}$/.test(name) && !skills.has(name)) skills.set(name, { name, desc: clip(fm.desc) });
      } else if (e.isDirectory() && depth < 3 && !e.name.startsWith('.')) walk(path.join(d, e.name), depth + 1);
    }
  };
  for (const d of dirs.skills || []) walk(d, 0);
  const sort = m => [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { agents: sort(agents), skills: sort(skills) };
}

// the default places: the repo's and the user's agents / skills
function defaultDirs(repo, home) {
  return { agents: [path.join(repo, '.claude', 'agents'), path.join(home, '.claude', 'agents')], skills: [path.join(repo, '.claude', 'skills'), path.join(home, '.claude', 'skills')] };
}

module.exports = { lists, defaultDirs, front };
