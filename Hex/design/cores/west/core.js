// Core "west": Öltöny, the black suit. The values, each with its origin; what the components look like is in dress.js.
//   s(value, from) observed in the source · f(value, original, from) see-through in the source, flattened over its panel · d(value, why) derived here
// Source: shared/fekete/fekete.css, skin "suit" (dark, full colour).
'use strict';
const SEGOE = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const CASCADIA = '"Cascadia Mono", Consolas, "Courier New", monospace';

module.exports = ({ s, f, d }) => ({
  name: 'Öltöny',
  rank: 2,
  // what it is best at: its weight counts this many times when a part can only come from one core
  claims: { dialog: 1.8, empty: 1.8 },
  voice: { words: 3 },
  speck: { way: 'mist', color: 'ink' },      // soft dots, drifting
  // details laid over the other cores: the part they belong to, from where on the detail scale, the value when off, at strength k (0.4 to 1)
  // (a shadow's off is a shadow nobody sees: it stands in a list of shadows, where the word none would undo the whole list)
  details: {
    fall: { part: 'panel', from: .1, off: '0 0 transparent', on: c => `0 20px 40px -24px ${c.rgba('#000000', c.k)}` },
  },
  // chalk stripe
  ground: c => [c.svg(28, 28, `<path d='M.5 0v28' stroke='${c.G.hair}' stroke-opacity='${+(.75 * c.k).toFixed(3)}'/>`), '28px 28px'],
  color: {
    bg: s('#040405', '--fk-bg'), sunk: s('#08080a', '--fk-bg-2'), panel: s('#0c0c0e', '--fk-panel'), raised: s('#121215', '--fk-panel-2'),
    hair: s('#1f1f23', '--fk-line'), line: s('#2c2c32', '--fk-line-2'), frame: s('#1f1f23', '--fk-line'),
    edge: d('#6b6964', 'the suit has no 3:1 boundary; its text-3 grey, lifted'), button: s('#0c0c0e', '--fk-panel'), buttonLine: s('#2c2c32', '--fk-line-2'),
    ink: s('#e9e7e2', '--fk-text'), dim: s('#9a9893', '--fk-text-2'), faint: s('#5d5c59', '--fk-text-3'),
    live: s('#d8d2c4', '--fk-accent'), onLive: s('#050505', '--fk-accent-ink'), run: d('#d8d2c4', 'the suit has one accent; work wears it too'),
    ask: s('#e0a43e', '--fk-warn'), stop: s('#e0543e', '--fk-err'), pass: s('#3ee08f', '--fk-ok'), sheen: d('#2c2c32', 'no sheen: the line colour'),
  },
  type: {
    label: s(SEGOE, '--fk-font'), text: s(SEGOE, '--fk-font'), data: s(CASCADIA, '--fk-mono'),
    labelSize: s(11, '.fk-btn'), labelWeight: s(500, '.fk-btn'), titleSize: s(34, '.fk-num'), titleWeight: s(300, '.fk-num'),
    headSize: d(13, 'one step over the label'), headWeight: d(500, 'as the label'), textSize: d(14, 'no running text in the source'), dataSize: d(12, 'as hex'),
  },
  num: {
    trackLabel: s(.26, '--fk-track'), trackTitle: d(.26, 'as the label'), leading: d(1.5, 'airy'),
    radius: s(1, '--fk-radius'), cutAx: s(0, 'square'), cutAy: s(0, 'square'), cutBx: s(0, 'square'), cutBy: s(0, 'square'), buttonCut: s(0, '.fk-btn'),
    gap: s(24, '--fk-gap'), pad: d(20, 'under the gutter'), control: s(31, '.fk-btn: 11 + 2×9 + 2×1'), row: d(36, 'airy'),
    dur: s(320, '--fk-dur'), ease0: s(.2, '--fk-ease'), ease1: s(.7, '--fk-ease'), ease2: s(.1, '--fk-ease'), ease3: s(1, '--fk-ease'),
    glow: s(0, '--fk-glow'), onTint: d(.15, 'only seen when another axis leads'), focus: s(1, '.fk-btn:focus-visible'), flow: d(2.4, 'slower than hex: the suit does not hurry'),
  },
  form: { on: s('fill', '.fk-btn.on'), onLine: 0 },
});
