// Core "west": how the components look. One entry per part, the same keys in every core; the values become --hx-<key>.
// The suit draws with one hairline. A thing that matters gets a second, ivory one; nothing is boxed twice.
'use strict';
const under = 'linear-gradient(var(--hx-live) 0 0) left bottom';
module.exports = () => ({
  icons: { 'glyph-corners': '50%', 'glyph-corner': 'round', 'glyph-line': 'var(--hx-line)', 'glyph-fill': 'transparent' },
  button: {
    'btn-corners': '1px', 'btn-corner': 'round', 'btn-line': 'var(--hx-button-line)', 'btn-line-over': 'var(--hx-dim)', 'btn-pad': '16px',
    'btn-fill': `${under} / 0 1px no-repeat, var(--hx-button)`, 'btn-over': `${under} / 100% 1px no-repeat, var(--hx-button)`,   // the line is drawn along the hem
    'btn-on': 'linear-gradient(var(--hx-on-fill) 0 0), var(--hx-button)',
  },
  field: {
    'field-corners': '0', 'field-corner': 'round', 'field-widths': '0 0 1px', 'field-line': 'var(--hx-edge)', 'field-fill': 'var(--hx-raised)',
    'thumb-fill': 'linear-gradient(var(--hx-live) 0 0) center / 3px 100% no-repeat', 'thumb-clip': 'none', 'track-fill': 'linear-gradient(var(--hx-edge) 0 0) center / 100% 1px no-repeat',
    'check-corners': '50%', 'check-corner': 'round', 'check-on': 'radial-gradient(circle, var(--hx-live) 0 4px, transparent 4.6px)',
  },
  list: {
    'row-rule': 'var(--hx-hair)', 'row-over': 'linear-gradient(90deg, var(--hx-hover), transparent)',
    'row-on': 'linear-gradient(90deg, var(--hx-select), transparent 80%)', 'row-mark': `${under} / 38% 1px no-repeat`,
  },
  tabs: { 'tab-on': `linear-gradient(var(--hx-live) 0 0) center bottom / calc(100% - 28px) 1px no-repeat`, 'tab-over': 'none', 'tab-ink-on': 'var(--hx-ink)' },
  panel: {
    'panel-head': 'var(--hx-panel)', 'panel-lit-line': 'var(--hx-line)', 'panel-mark': 'none',
    'panel-lit': 'linear-gradient(var(--hx-live) 0 0) left top / 56px 1px no-repeat',      // the lapel
    'panel-ticks': 'linear-gradient(var(--hx-ticks) 0 0) top / 100% 1px no-repeat',       // a second rule over the first
  },
  dialog: {
    'dialog-corners': '1px', 'dialog-corner': 'round', 'dialog-line': 'var(--hx-line)', 'dialog-shadow': '0 32px 64px -24px var(--hx-bg)',
    'dialog-head': 'var(--hx-raised)', 'dialog-mark': 'linear-gradient(90deg, transparent, var(--hx-live), transparent) center top / 60% 1px no-repeat', 'scrim-image': 'none',
  },
  status: { 'chip-corners': '0', 'chip-corner': 'round', 'chip-line': 'transparent', 'chip-mark': 'linear-gradient(currentColor 0 0) left bottom / 100% 1px no-repeat', 'note-mark': 'linear-gradient(currentColor 0 0) left bottom / 100% 1px no-repeat' },
  data: {
    'meter-h': '5px', 'meter-track': 'linear-gradient(var(--hx-line) 0 0) center / 100% 1px no-repeat', 'meter-mask': 'linear-gradient(#000 0 0) center / 100% 3px no-repeat, linear-gradient(#000 0 0) right / 1px 100% no-repeat',
    'plot-ground': 'linear-gradient(var(--hx-hair) 0 0) left bottom / 100% 1px no-repeat', 'axis-line': 'var(--hx-line)',
    'bar-corners': '0', 'bar-corner': 'round', 'bar-mask': 'linear-gradient(#000 0 0) center / 2px 100% no-repeat, linear-gradient(#000 0 0) center top / 7px 1px no-repeat',
    'figure-font': 'var(--hx-font-label)', 'figure-weight': '300',
  },
  motion: {
    enter: 'hx-west-enter var(--hx-dur) var(--hx-ease) backwards', 'lock-in': 'hx-west-lock var(--hx-dur) var(--hx-ease) backwards',
    pulse: 'hx-west-pulse 2.8s ease-in-out infinite', sweep: 'hx-west-sweep 12s ease-in-out infinite', 'sweep-fill': 'linear-gradient(100deg, transparent 30%, var(--hx-glint), transparent 70%)',
    moving: 'hx-west-work var(--hx-flow) var(--hx-ease) infinite', 'flow-fill': 'linear-gradient(90deg, transparent, var(--hx-run), transparent) 50% 0 / 40% 100% no-repeat',
  },
});
