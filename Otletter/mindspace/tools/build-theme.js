// MindSpace · writes themes/<id>/theme.css from themes/<id>/theme.json (CSS custom properties, one per string token).
//   node Otletter/mindspace/tools/build-theme.js [id]      (default: every theme folder)
// The source page's own short names (--bg --ink --dim --acc --glass --line) are kept as aliases, so its CSS reads them.
'use strict';
const fs = require('fs');
const path = require('path');
const THEMES = path.join(__dirname, '..', 'themes');

function css(theme) {
  if (theme.format !== 'mindspace-theme' || theme.version !== 1) throw new Error(`${theme.id}: not a mindspace-theme v1`);
  const lines = [];
  for (const [group, items] of Object.entries(theme.tokens)) {
    for (const [name, tok] of Object.entries(items)) {
      if (typeof tok.v === 'string' || typeof tok.v === 'number') lines.push(`  --ms-${group}-${name}: ${tok.v};${tok.o === 'd' ? ' /* derived */' : ''}`);
    }
  }
  const alias = ['bg', 'ink', 'dim', 'acc', 'glass', 'line'].map(k => `  --${k}: var(--ms-color-${k});`);
  return `/* MindSpace theme "${theme.name}" — generated from theme.json by tools/build-theme.js; edit the JSON, not this file. */\n` +
    `:root${theme.default ? '' : `[data-ms-theme="${theme.id}"]`}, [data-ms-theme="${theme.id}"] {\n  color-scheme: dark;\n${lines.join('\n')}\n${alias.join('\n')}\n}\n`;
}

function build(id) {
  const dir = path.join(THEMES, id), theme = JSON.parse(fs.readFileSync(path.join(dir, 'theme.json'), 'utf8'));
  const out = css(theme); fs.writeFileSync(path.join(dir, 'theme.css'), out);
  return out;
}

if (require.main === module) {
  const ids = process.argv[2] ? [process.argv[2]] : fs.readdirSync(THEMES).filter(d => fs.existsSync(path.join(THEMES, d, 'theme.json')));
  for (const id of ids) { const out = build(id); console.log(`themes/${id}/theme.css: ${out.split('\n').length} lines`); }
}
module.exports = { css, build };
