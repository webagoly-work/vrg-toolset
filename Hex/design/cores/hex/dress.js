// Core "hex": how the components look. One entry per part, the same keys in every core; the values become --hx-<key>.
// The hexagon is the module: 60° ends on small things, a 14 × 8 cut on large ones, a sheen along the top edge.
'use strict';
const sheen = 'linear-gradient(var(--hx-sheen) 0 1px, transparent 1px)';
// ends at 60° at the height h; --hx-button-cut takes more or less of the end, the angle stays
const ends = h => `calc(${h} * .2887 * var(--hx-button-cut)) / calc(50% * var(--hx-button-cut))`;
const bar = 'linear-gradient(var(--hx-live) 0 0) bottom';
module.exports = () => ({
  icons: { 'glyph-corners': '25% / 50%', 'glyph-corner': 'bevel', 'glyph-line': 'var(--hx-edge)', 'glyph-fill': 'var(--hx-button)' },
  button: {
    'btn-corners': ends('var(--hx-control)'), 'btn-corner': 'bevel', 'btn-line': 'var(--hx-button-line)', 'btn-line-over': 'var(--hx-dim)', 'btn-pad': '18px',
    'btn-fill': `${sheen}, var(--hx-button)`, 'btn-over': `linear-gradient(var(--hx-hover) 0 0), var(--hx-button)`,
    'btn-on': `${bar} / 100% 2px no-repeat, linear-gradient(var(--hx-on-fill) 0 0), var(--hx-button)`,
  },
  field: {
    'field-corners': '10px 0 / 5.8px 0', 'field-corner': 'bevel', 'field-widths': '1px', 'field-line': 'var(--hx-edge)', 'field-fill': 'var(--hx-sunk)',
    'thumb-fill': 'var(--hx-live)', 'thumb-clip': 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)', 'track-fill': 'linear-gradient(var(--hx-edge) 0 0) center / 100% 2px no-repeat',
    'check-corners': '25% / 50%', 'check-corner': 'bevel', 'check-on': 'conic-gradient(var(--hx-live) 0 0) content-box, transparent',
  },
  list: {
    'row-rule': 'transparent', 'row-over': 'var(--hx-hover)', 'row-on': 'var(--hx-select)',
    'row-mark': 'linear-gradient(var(--hx-live) 0 0) left / 2px 100% no-repeat, linear-gradient(150deg, transparent 50%, var(--hx-live) 50%) right bottom / 7px 4px no-repeat',
  },
  tabs: { 'tab-on': `${bar} / 100% 2px no-repeat, linear-gradient(0deg, var(--hx-live-soft), transparent 70%)`, 'tab-over': 'linear-gradient(0deg, var(--hx-hover), transparent)', 'tab-ink-on': 'var(--hx-live)' },
  panel: { 'panel-head': `${sheen}, var(--hx-panel)`, 'panel-lit-line': 'var(--hx-edge)', 'panel-mark': 'none', 'panel-lit': 'none',
    'panel-ticks': 'repeating-linear-gradient(120deg, var(--hx-ticks) 0 1px, transparent 1px 8px)' },
  dialog: {
    'dialog-corners': '20px / 11.5px', 'dialog-corner': 'bevel', 'dialog-line': 'var(--hx-edge)', 'dialog-shadow': '0 0 transparent',
    'dialog-head': 'linear-gradient(var(--hx-live-soft), transparent), var(--hx-raised)', 'dialog-mark': `linear-gradient(var(--hx-live) 0 0) center top / 25% 2px no-repeat`, 'scrim-image': 'none',
  },
  status: { 'chip-corners': '6.4px / 50%', 'chip-corner': 'bevel', 'chip-line': 'currentColor', 'chip-mark': 'none', 'note-mark': 'linear-gradient(currentColor 0 0) left / 2px 100% no-repeat' },
  data: {
    'meter-h': '9px', 'meter-track': 'repeating-linear-gradient(120deg, var(--hx-hair) 0 6px, transparent 6px 9px)', 'meter-mask': 'repeating-linear-gradient(120deg, #000 0 6px, transparent 6px 9px)',
    'plot-ground': 'repeating-linear-gradient(0deg, var(--hx-hair) 0 1px, transparent 1px 25%)', 'axis-line': 'var(--hx-edge)',
    'bar-corners': '4px 0 0 0 / 7px 0 0 0', 'bar-corner': 'bevel', 'bar-mask': 'none',
    'figure-font': 'var(--hx-font-label)', 'figure-weight': '400',
  },
  motion: {
    enter: 'hx-hex-enter var(--hx-dur) var(--hx-ease) backwards', 'lock-in': 'hx-hex-lock var(--hx-dur) var(--hx-ease) backwards',
    pulse: 'hx-hex-pulse 1.6s ease-in-out infinite', sweep: 'hx-hex-sweep 8s linear infinite', 'sweep-fill': 'linear-gradient(120deg, transparent 42%, var(--hx-glint) 42% 50%, transparent 50% 53%, var(--hx-glint) 53% 55%, transparent 55%)',
    moving: 'hx-hex-work var(--hx-flow) linear infinite', 'flow-fill': 'repeating-linear-gradient(90deg, var(--hx-run) 0 6px, transparent 6px 24px)',
  },
});
