// Core "tech": how the components look. One entry per part, the same keys in every core; the values become --hx-<key>.
// An instrument: solid blocks, rulers along the edges, two opposite corners cut, every boundary plain to see.
'use strict';
const ruler = (c, step) => `repeating-linear-gradient(90deg, ${c} 0 1px, transparent 1px ${step})`;
const block = c => `linear-gradient(${c} 0 0) left / 3px 100% no-repeat`;
const corner = (c, n) => `linear-gradient(135deg, ${c} ${n}, transparent 0) left top / 12px 12px no-repeat, linear-gradient(315deg, ${c} ${n}, transparent 0) right bottom / 12px 12px no-repeat`;
module.exports = () => ({
  icons: { 'glyph-corners': '5px 0', 'glyph-corner': 'bevel', 'glyph-line': 'var(--hx-edge)', 'glyph-fill': 'var(--hx-raised)' },
  button: {
    'btn-corners': '0', 'btn-corner': 'round', 'btn-line': 'var(--hx-button-line)', 'btn-line-over': 'var(--hx-ink)', 'btn-pad': '12px',
    'btn-fill': `${block('var(--hx-button-line)')}, var(--hx-button)`, 'btn-over': `${block('var(--hx-ink)')}, linear-gradient(var(--hx-hover) 0 0), var(--hx-button)`,
    'btn-on': `${block('var(--hx-live)')}, linear-gradient(var(--hx-on-fill) 0 0), var(--hx-button)`,
  },
  field: {
    'field-corners': '0', 'field-corner': 'round', 'field-widths': '1px', 'field-line': 'var(--hx-edge)', 'field-fill': `${ruler('var(--hx-line)', '8px')} left bottom / 100% 3px no-repeat, var(--hx-sunk)`,
    'thumb-fill': 'var(--hx-live)', 'thumb-clip': 'polygon(20% 0, 80% 0, 80% 65%, 50% 100%, 20% 65%)', 'track-fill': `linear-gradient(var(--hx-edge) 0 0) center / 100% 2px no-repeat, ${ruler('var(--hx-edge)', '10%')} left bottom / 100% 5px no-repeat`,
    'check-corners': '0', 'check-corner': 'round', 'check-on': 'conic-gradient(var(--hx-live) 0 0) content-box, transparent',
  },
  list: {
    'row-rule': 'var(--hx-hair)', 'row-over': `${block('var(--hx-edge)')}, var(--hx-hover)`, 'row-on': 'var(--hx-select)',
    'row-mark': `repeating-linear-gradient(0deg, var(--hx-live) 0 1px, transparent 1px 5px) 3px 0 / 4px 100% no-repeat, ${block('var(--hx-live)')}`,
  },
  tabs: { 'tab-on': 'linear-gradient(var(--hx-live) 0 0) top / 100% 2px no-repeat, linear-gradient(var(--hx-line) 0 0) left / 1px 100% no-repeat, linear-gradient(var(--hx-line) 0 0) right / 1px 100% no-repeat, var(--hx-raised)', 'tab-over': 'var(--hx-hover)', 'tab-ink-on': 'var(--hx-ink)' },
  panel: {
    'panel-head': `${ruler('var(--hx-line)', '8px')} left bottom / 100% 3px no-repeat, var(--hx-raised)`, 'panel-lit-line': 'var(--hx-edge)', 'panel-mark': 'none',
    'panel-lit': corner('var(--hx-live)', '6px'),
    'panel-ticks': 'repeating-linear-gradient(90deg, var(--hx-ticks) 0 1px, transparent 1px 40px), repeating-linear-gradient(90deg, var(--hx-ticks) 0 1px, transparent 1px 8px) bottom / 100% 2px no-repeat',
  },
  dialog: {
    'dialog-corners': '10px 0', 'dialog-corner': 'bevel', 'dialog-line': 'var(--hx-edge)', 'dialog-shadow': '0 0 transparent',
    'dialog-head': `${ruler('var(--hx-edge)', '8px')} left bottom / 100% 4px no-repeat, var(--hx-panel)`, 'dialog-mark': 'linear-gradient(var(--hx-live) 0 0) right top / 72px 3px no-repeat', 'scrim-image': 'none',
  },
  status: { 'chip-corners': '0', 'chip-corner': 'round', 'chip-line': 'currentColor', 'chip-mark': block('currentColor'), 'note-mark': block('currentColor') },
  data: {
    'meter-h': '10px', 'meter-track': `${ruler('var(--hx-edge)', '10%')}, linear-gradient(var(--hx-edge) 0 0) bottom / 100% 1px no-repeat`, 'meter-mask': 'linear-gradient(#000 0 0) top / 100% 6px no-repeat',
    'plot-ground': 'repeating-linear-gradient(0deg, var(--hx-hair) 0 1px, transparent 1px 25%), repeating-linear-gradient(90deg, var(--hx-hair) 0 1px, transparent 1px 10%)', 'axis-line': 'var(--hx-edge)',
    'bar-corners': '0', 'bar-corner': 'round', 'bar-mask': 'none',
    'figure-font': 'var(--hx-font-label)', 'figure-weight': '600',
  },
  motion: {
    enter: 'hx-tech-enter var(--hx-dur) ease-out backwards', 'lock-in': 'hx-tech-lock var(--hx-dur) ease-out backwards',
    pulse: 'hx-tech-pulse 1.2s steps(1) infinite', sweep: 'hx-tech-sweep 8s steps(24) infinite', 'sweep-fill': 'linear-gradient(90deg, transparent calc(100% - 24px), var(--hx-glint) 0)',
    moving: 'hx-tech-work var(--hx-flow) steps(6) infinite', 'flow-fill': 'repeating-linear-gradient(90deg, var(--hx-run) 0 2px, transparent 2px 6px)',
  },
});
