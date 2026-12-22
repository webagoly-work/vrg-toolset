// look.mjs: the seam with HexSuit. The shell asks tokensFor(mix) and uses nothing else for its look.
// PLACEHOLDER: one fixed set of values, whatever the mix (from Otletter/mindspace/themes/oltony-hex/theme.json, "Öltöny Hex").
// HexSuit's engine replaces the body of tokensFor(); the names in ROLES stay (CHARTER §4), more may be added.

export const ROLES = ['--hx-bg', '--hx-panel', '--hx-line', '--hx-ink', '--hx-dim', '--hx-live', '--hx-ask', '--hx-stop', '--hx-pass',
  '--hx-font-label', '--hx-font-data', '--hx-chamfer'];

const PLACEHOLDER = {
  '--hx-bg': '#040405',
  '--hx-panel': '#0b0b0d',
  '--hx-line': '#2c2c32',
  '--hx-ink': '#e9e7e2',
  '--hx-dim': '#9a9893',
  '--hx-live': '#7ed3df',
  '--hx-ask': '#f0c24b',
  '--hx-stop': '#ff5a3c',
  '--hx-pass': '#8fd49a',
  '--hx-font-label': '"Barlow Condensed", "Bahnschrift SemiCondensed", "Arial Narrow", sans-serif',
  '--hx-font-data': '"JetBrains Mono", Consolas, monospace',
  '--hx-chamfer': '8px',
};

export const IS_PLACEHOLDER = true;                                // the settings page says so while this is true
export function tokensFor(mix) { return { ...PLACEHOLDER }; }      // eslint-disable-line no-unused-vars

// Only custom properties named --hx-* with plain text values ever reach a page.
export const validTokens = t => !!t && typeof t === 'object'
  && Object.entries(t).every(([k, v]) => /^--hx-[a-z0-9-]+$/.test(k) && typeof v === 'string' && v.length < 400)
  && ROLES.every(r => typeof t[r] === 'string');
