// Core "machine": how the components look. One entry per part, the same keys in every core; the values become --hx-<key>.
// It does not box things, it marks them: corner brackets round what it sees, lit round what it follows.
'use strict';
module.exports = ({ brackets }) => {
  const hooks = c => brackets(c, '6px 51%', '1px');          // tall corners that meet: [ ]
  const scan = 'repeating-linear-gradient(var(--hx-hover) 0 1px, transparent 1px 3px)';
  return {
    icons: { 'glyph-corners': '0', 'glyph-corner': 'round', 'glyph-line': 'transparent', 'glyph-fill': brackets('var(--hx-edge)', '6px', '1px') },
    button: {
      'btn-corners': '0', 'btn-corner': 'round', 'btn-line': 'transparent', 'btn-line-over': 'transparent', 'btn-pad': '14px',
      'btn-fill': `${hooks('var(--hx-button-line)')}, var(--hx-button)`, 'btn-over': `${hooks('var(--hx-ink)')}, linear-gradient(var(--hx-hover) 0 0), var(--hx-button)`,
      'btn-on': `${hooks('var(--hx-live)')}, linear-gradient(var(--hx-on-fill) 0 0), var(--hx-button)`,
    },
    field: {
      'field-corners': '0', 'field-corner': 'round', 'field-widths': '1px', 'field-line': 'transparent', 'field-fill': `${brackets('var(--hx-edge)', '8px 51%', '1px')}, ${scan}, var(--hx-sunk)`,
      'thumb-fill': `${brackets('var(--hx-live)', '5px', '2px')}, linear-gradient(var(--hx-live) 0 0) center / 4px 4px no-repeat, var(--hx-panel)`, 'thumb-clip': 'none', 'track-fill': 'repeating-linear-gradient(90deg, var(--hx-edge) 0 6px, transparent 6px 9px) center / 100% 1px no-repeat',
      'check-corners': '0', 'check-corner': 'round', 'check-on': 'conic-gradient(var(--hx-live) 0 0) content-box, transparent',
    },
    list: { 'row-rule': 'transparent', 'row-over': `${brackets('var(--hx-dim)', '7px', '1px')}, var(--hx-hover)`, 'row-on': 'var(--hx-select)', 'row-mark': brackets('var(--hx-live)', '11px', '1.5px') },
    tabs: { 'tab-on': `${brackets('var(--hx-live)', '7px', '1.5px')}, var(--hx-live-soft)`, 'tab-over': brackets('var(--hx-dim)', '7px', '1px'), 'tab-ink-on': 'var(--hx-live)' },
    panel: { 'panel-head': 'var(--hx-panel)', 'panel-lit-line': 'var(--hx-frame)', 'panel-mark': 'none', 'panel-lit': 'none',
      'panel-ticks': 'repeating-linear-gradient(90deg, transparent 0 2px, var(--hx-ticks) 2px 3px, transparent 3px 48px), repeating-linear-gradient(90deg, var(--hx-ticks) 0 5px, transparent 5px 48px) center / 100% 1px no-repeat' },   // the brackets themselves are details, so they also show in a mix
    dialog: {
      'dialog-corners': '0', 'dialog-corner': 'round', 'dialog-line': 'var(--hx-frame)', 'dialog-shadow': '0 0 transparent',
      'dialog-head': `${scan}, var(--hx-raised)`, 'dialog-mark': brackets('var(--hx-live)', '20px', '2px'), 'scrim-image': scan,
    },
    status: { 'chip-corners': '0', 'chip-corner': 'round', 'chip-line': 'transparent', 'chip-mark': brackets('currentColor', '6px', '1px'), 'note-mark': brackets('currentColor', '10px', '1.5px') },
    data: {
      'meter-h': '9px', 'meter-track': 'repeating-linear-gradient(90deg, var(--hx-line) 0 2px, transparent 2px 5px)', 'meter-mask': 'repeating-linear-gradient(90deg, #000 0 2px, transparent 2px 5px)',
      'plot-ground': `${brackets('var(--hx-line)', '9px', '1px')}, repeating-linear-gradient(0deg, transparent 0 calc(25% - 1px), var(--hx-hair) 0 25%)`, 'axis-line': 'var(--hx-line)',
      'bar-corners': '0', 'bar-corner': 'round', 'bar-mask': 'repeating-linear-gradient(0deg, #000 0 2px, transparent 2px 4px)',
      'figure-font': 'var(--hx-font-data)', 'figure-weight': '500',
    },
    motion: {
      enter: 'hx-machine-enter var(--hx-dur) var(--hx-ease) backwards', 'lock-in': 'hx-machine-lock calc(var(--hx-dur) * 2) var(--hx-ease) backwards',
      pulse: 'hx-machine-pulse 2s steps(1) infinite', sweep: 'hx-machine-sweep 6s linear infinite', 'sweep-fill': 'linear-gradient(transparent 60%, var(--hx-glint) calc(100% - 1px), var(--hx-lock) 0)',
      moving: 'hx-machine-work var(--hx-flow) steps(2, jump-none) infinite', 'flow-fill': 'repeating-linear-gradient(90deg, var(--hx-run) 0 10px, transparent 10px 14px)',
    },
  };
};
