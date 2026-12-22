// Core "hex": Öltöny Hex, the MindSpace style. The values, each with its origin; what the components look like is in dress.js.
//   s(value, from) observed in the source · f(value, original, from) see-through in the source, flattened over its panel · d(value, why) derived here
// Source: Otletter/mindspace/themes/oltony-hex/theme.json; chrome.css = the same folder.
'use strict';
const CONDENSED = '"HX Barlow Condensed", "Barlow Condensed", "Arial Narrow", sans-serif';
const BARLOW = '"HX Barlow", Barlow, system-ui, sans-serif';
const JETBRAINS = '"HX JetBrains Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';

module.exports = ({ s, f, d }) => ({
  name: 'Hex',
  rank: 1,
  claims: {},
  voice: { words: 2 },
  speck: { way: 'orbit', color: 'live' },    // dashes run along the line
  details: {
    sheen: { part: 'panel', from: .3, off: 'transparent', on: c => c.rgba(c.G.sheen, .6 * c.k) },
    trace: { part: 'panel', from: .4, off: 'transparent', on: c => c.rgba(c.T.edge, c.k) },
    pip: { part: 'panel', from: .2, off: 'none', on: () => 'inline-block' },
    'live-bar': { part: 'tabs', off: '0px', on: () => '2px' },
  },
  // flat-top lattice, radius 42
  ground: c => {
    const R = 42, H = +(R * Math.sqrt(3)).toFixed(2);
    return [c.svg(3 * R, H, `<path fill='none' stroke='${c.G.hair}' stroke-opacity='${c.k}' ` +
      `d='M0 ${H / 2}H${R / 2}L${R} 0H${2 * R}L${2.5 * R} ${H / 2}H${3 * R}M${R / 2} ${H / 2}L${R} ${H}H${2 * R}L${2.5 * R} ${H / 2}'/>`), `${3 * R}px ${H}px`];
  },
  color: {
    bg: s('#040405', 'color.bg'), sunk: s('#08080a', 'color.deep'), panel: s('#0b0b0d', 'color.panel'), raised: s('#121215', 'color.plate'),
    hair: s('#1f1f23', 'color.hair'), line: s('#2c2c32', 'color.line'), frame: s('#2c2c32', 'color.line'),
    edge: s('#5a5a60', 'color.trace'), button: s('#121215', 'color.plate'), buttonLine: s('#2c2c32', 'color.line'),
    ink: s('#e9e7e2', 'color.ink'), dim: s('#9a9893', 'color.dim'), faint: s('#7f7d78', 'color.faint'),
    live: s('#7ed3df', 'color.acc'), onLive: s('#040405', 'color.on-acc'), run: s('#7ed3df', 'color.acc'),
    ask: s('#f0c24b', 'color.ask'), stop: s('#ff5a3c', 'color.stop'), pass: s('#8fd49a', 'color.pass'), sheen: s('#8d9297', 'color.sheen'),
  },
  type: {
    label: s(CONDENSED, 'font.caps'), text: s(BARLOW, 'font.text'), data: s(JETBRAINS, 'font.mono'),
    labelSize: s(13, 'type.label'), labelWeight: s(500, 'type.label'), titleSize: s(34, 'type.engraved'), titleWeight: s(300, 'type.engraved'),
    headSize: s(17, 'type.panel-title'), headWeight: s(500, 'type.panel-title'), textSize: s(15, 'type.body'), dataSize: s(12, 'type.data'),
  },
  num: {
    trackLabel: s(.2, 'type.label'), trackTitle: s(.26, 'type.engraved'), leading: s(1.467, 'type.body 15/22'),
    radius: s(2, 'geometry.fillet'), cutAx: s(14, 'geometry.cut'), cutAy: s(8, 'geometry.cut'), cutBx: s(14, 'geometry.cut'), cutBy: s(8, 'geometry.cut'), buttonCut: s(1, 'geometry.capsule'),
    gap: d(16, 'the board gives no gutter'), pad: d(16, 'clears the 14 px cut'), control: d(32, 'no height on the board'), row: d(32, 'as the control'),
    dur: s(280, 'motion.settle'), ease0: s(.2, 'motion.ease'), ease1: s(.7, 'motion.ease'), ease2: s(.1, 'motion.ease'), ease3: s(1, 'motion.ease'),
    glow: s(0, 'suit face'), onTint: s(0, 'chrome.css: a live bar, no tint'), focus: s(1.5, 'chrome.css'), flow: s(1.2, 'motion.flow'),
  },
  form: { on: s('tint', 'chrome.css: live text and a live bar'), onLine: 0 },
});
