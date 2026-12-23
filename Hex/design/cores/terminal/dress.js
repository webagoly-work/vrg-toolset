// Core "terminal": how the components look. One entry per part, the same keys in every core; the values become --hx-<key>.
// Square, one thin grey line, no fill but black. What marks a thing is the hatch: the same 3 px stripes on a badge, a title bar and a bar of work.
'use strict';
module.exports = () => {
  // the site's HatchBadge stripes (-45deg, 3 px of line in 4); the colour is the page's ink at a quarter, never a fixed grey
  const stripe = c => `repeating-linear-gradient(-45deg, ${c} 0 3px, transparent 3px 4px)`;
  const hatch = stripe('color-mix(in srgb, var(--hx-ink) 25%, transparent)');
  const bar = (c, at, size) => `linear-gradient(${c} 0 0) ${at} / ${size} no-repeat`;
  return {
    icons: { 'glyph-corners': '0', 'glyph-corner': 'round', 'glyph-line': 'var(--hx-edge)', 'glyph-fill': hatch },      // a letter holder is a hatch badge
    button: {
      'btn-corners': '0', 'btn-corner': 'round', 'btn-line': 'var(--hx-button-line)', 'btn-line-over': 'var(--hx-ink)', 'btn-pad': '14px',
      'btn-fill': 'var(--hx-button)', 'btn-over': 'linear-gradient(var(--hx-hover) 0 0), var(--hx-button)',
      'btn-on': 'linear-gradient(var(--hx-on-fill) 0 0), var(--hx-button)',
    },
    field: {
      'field-corners': '0', 'field-corner': 'round', 'field-widths': '1px', 'field-line': 'var(--hx-edge)', 'field-fill': 'var(--hx-sunk)',
      'thumb-fill': `${bar('var(--hx-live)', 'center', '5px 100%')}`, 'thumb-clip': 'none', 'track-fill': bar('var(--hx-edge)', 'center', '100% 1px'),
      'check-corners': '0', 'check-corner': 'round', 'check-on': 'conic-gradient(var(--hx-live) 0 0) content-box, transparent',
    },
    list: { 'row-rule': 'var(--hx-hair)', 'row-over': 'linear-gradient(var(--hx-hover) 0 0)', 'row-on': 'var(--hx-select)', 'row-mark': `${bar('var(--hx-ink)', 'left', '2px 100%')}, ${stripe('var(--hx-ink)')} 2px 0 / 6px 100% no-repeat` },
    // the site's NavTab: a 5 px white bar on top, a grey that fades away below it
    tabs: { 'tab-on': `${bar('var(--hx-ink)', 'top', '100% 5px')}, linear-gradient(color-mix(in srgb, var(--hx-dim) 38%, transparent), transparent)`, 'tab-over': bar('var(--hx-dim)', 'top', '100% 1px'), 'tab-ink-on': 'var(--hx-ink)' },
    panel: {
      'panel-head': `${hatch} left bottom / 100% 5px no-repeat, var(--hx-panel)`, 'panel-lit-line': 'var(--hx-ink)', 'panel-mark': 'none',
      'panel-lit': `${hatch} left top / 56px 5px no-repeat`,
      'panel-ticks': 'repeating-linear-gradient(90deg, var(--hx-ticks) 0 1px, transparent 1px 50px)',      // a mark every 50 px, the pitch of the ground
    },
    dialog: {
      'dialog-corners': '0', 'dialog-corner': 'round', 'dialog-line': 'var(--hx-line)', 'dialog-shadow': '0 0 transparent',
      'dialog-head': `${hatch} left bottom / 100% 5px no-repeat, var(--hx-raised)`, 'dialog-mark': bar('var(--hx-ink)', 'left top', '100% 2px'),
      'scrim-image': 'radial-gradient(circle, var(--hx-edge) 0 1px, transparent 1.5px) 0 0 / 50px 50px',
    },
    status: { 'chip-corners': '0', 'chip-corner': 'round', 'chip-line': 'currentColor', 'chip-mark': `${stripe('currentColor')} left / 5px 100% no-repeat`, 'note-mark': `${stripe('currentColor')} left / 5px 100% no-repeat` },
    data: {
      'meter-h': '8px', 'meter-track': `${bar('var(--hx-line)', 'top', '100% 1px')}, ${bar('var(--hx-line)', 'bottom', '100% 1px')}`, 'meter-mask': 'linear-gradient(#000 0 0) center / 100% 4px no-repeat',
      'plot-ground': 'radial-gradient(circle, var(--hx-line) 0 1px, transparent 1.5px) 0 0 / 24px 24px', 'axis-line': 'var(--hx-edge)',
      'bar-corners': '0', 'bar-corner': 'round', 'bar-mask': `${bar('#000', 'top', '100% 3px')}, ${stripe('#000')}`,       // a solid cap on a hatched body
      'figure-font': 'var(--hx-font-data)', 'figure-weight': '400',
    },
    motion: {
      enter: 'hx-terminal-enter var(--hx-dur) var(--hx-ease) backwards', 'lock-in': 'hx-terminal-lock calc(var(--hx-dur) * 2) steps(1) backwards',
      pulse: 'hx-terminal-pulse 1.1s steps(1) infinite', sweep: 'hx-terminal-sweep 5s linear infinite', 'sweep-fill': 'linear-gradient(transparent calc(100% - 2px), var(--hx-glint) calc(100% - 2px), var(--hx-lock) 0)',
      moving: 'hx-terminal-work var(--hx-flow) steps(2, jump-none) infinite', 'flow-fill': stripe('var(--hx-run)'),
    },
  };
};
