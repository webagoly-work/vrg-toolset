// MindSpace · writes themes/<id>/theme.css from themes/<id>/theme.json (CSS custom properties, one per string token).
//   node Otletter/mindspace/tools/build-theme.js [id]      (default: every theme folder)
// The source page's own short names (--bg --ink --dim --acc --glass --line) are kept as aliases, so its CSS reads them.
// A theme that "extends" another inherits every token it does not name. A non-default theme is scoped to
// html[data-ms-theme="<id>"], so loading its CSS changes nothing until that attribute is set; its "rules" restyle the
// places where the source page wrote a colour literally, and its "canvas" turns the space's colours.
'use strict';
const fs = require('fs');
const path = require('path');
const THEMES = path.join(__dirname, '..', 'themes');

function read(id) { return JSON.parse(fs.readFileSync(path.join(THEMES, id, 'theme.json'), 'utf8')); }

// the theme with every inherited token filled in (a chain of extends, no loops)
function resolve(theme, load = read, seen = new Set()) {
  if (theme.format !== 'mindspace-theme' || theme.version !== 1) throw new Error(`${theme.id}: not a mindspace-theme v1`);
  if (!theme.extends) return theme;
  if (seen.has(theme.id)) throw new Error(`${theme.id}: extends itself`);
  seen.add(theme.id);
  const base = resolve(load(theme.extends), load, seen), tokens = {};
  for (const g of new Set([...Object.keys(base.tokens), ...Object.keys(theme.tokens || {})]))
    tokens[g] = Object.assign({}, base.tokens[g], (theme.tokens || {})[g]);
  return Object.assign({}, theme, { tokens });
}

const canvasFilter = c => `hue-rotate(${+c.hue || 0}deg) saturate(${c.saturate == null ? 1 : +c.saturate})`;

function css(theme, load = read) {
  const t = resolve(theme, load), lines = [];
  for (const [group, items] of Object.entries(t.tokens)) {
    for (const [name, tok] of Object.entries(items)) {
      if (typeof tok.v === 'string' || typeof tok.v === 'number') lines.push(`  --ms-${group}-${name}: ${tok.v};${tok.o === 'd' ? ' /* derived */' : ''}`);
    }
  }
  if (t.canvas) lines.push(`  --ms-canvas-filter: ${canvasFilter(t.canvas)};`);
  const alias = ['bg', 'ink', 'dim', 'acc', 'glass', 'line'].map(k => `  --${k}: var(--ms-color-${k});`);
  const scope = `html[data-ms-theme="${t.id}"]`;
  let out = `/* MindSpace theme "${t.name}" — generated from theme.json by tools/build-theme.js; edit the JSON, not this file. */\n` +
    `:root${t.default ? '' : `[data-ms-theme="${t.id}"]`}, ${t.default ? '' : 'html'}[data-ms-theme="${t.id}"] {\n  color-scheme: dark;\n${lines.join('\n')}\n${alias.join('\n')}\n}\n`;
  if (t.canvas) out += `${scope} #ter { filter: var(--ms-canvas-filter); }\n`;
  for (const r of t.rules || []) out += `${String(r.sel).split(',').map(s => `${scope} ${s.trim()}`).join(', ')} { ${r.css}; }\n`;
  return out;
}

function build(id) {
  const out = css(read(id)); fs.writeFileSync(path.join(THEMES, id, 'theme.css'), out);
  return out;
}

if (require.main === module) {
  const ids = process.argv[2] ? [process.argv[2]] : fs.readdirSync(THEMES).filter(d => fs.existsSync(path.join(THEMES, d, 'theme.json')));
  for (const id of ids) { const out = build(id); console.log(`themes/${id}/theme.css: ${out.split('\n').length} lines`); }
}
module.exports = { css, build, resolve, read, canvasFilter };
