// Core "terminal": a black terminal of one grey ramp, hatch stripes and a dot grid; teal says live, red says stop. The values, each with its origin;
// what the components look like is in dress.js.
//   s(value, from) observed in the source · f(value, original, from) see-through in the source, flattened over its panel · d(value, why) derived here
// Source: Tower's analysis (2026-12-23) of the stylesheet of the public site "Scipnet Terminal" (scipnet-terminal.web.app), read as INSPIRATION ONLY:
// that site carries no licence, so no code, asset, logo or text of it is used here. Every value is a plain colour, size or CSS technique, and the
// two faces are SIL OFL. In the notes below "site" means that analysis.
'use strict';
const BARLOW = '"HX Barlow", Barlow, "Segoe UI", system-ui, sans-serif';
const VT323 = '"HX VT323", VT323, "Cascadia Mono", Consolas, ui-monospace, monospace';

module.exports = ({ s, f, d }) => ({
  name: 'Terminál',
  rank: 5,
  claims: {},
  voice: { words: 3, stamp: true },          // a log line: the time first, as a terminal prints it (derived)
  speck: { way: 'step', color: 'dim' },      // a cursor that jumps from mark to mark
  details: {},                               // its marks (hatch, the 5 px tab bar) are part of the dressing, so they show whenever the core is in use
  // 1 px dot every 50 px, and a very faint line grid on the same pitch
  ground: c => [c.svg(50, 50, `<path d='M.5 0v50M0 .5h50' stroke='${c.T.ink}' stroke-opacity='${+(.03 * c.k).toFixed(3)}'/><rect width='1' height='1' fill='${c.T.dim}' fill-opacity='${+(.55 * c.k).toFixed(3)}'/>`), '50px 50px'],
  color: {
    bg: s('#000000', 'site body background'), sunk: d('#000000', 'the site has one black; a well is told by its border, not its fill'), panel: s('#000000', 'site window background'),
    raised: d('#0d0d0d', 'a hover or an open dialog needs a step above black; the site only changes its border'),
    hair: d('#2e2e2e', 'a divider between rows: the border grey at half strength'), line: s('#6b6b6b', 'site border'), frame: s('#6b6b6b', 'site border'),
    edge: s('#6b6b6b', 'site border (3.9 : 1 on black, over the 3 : 1 a control edge needs)'), button: s('#000000', 'site pill button: black'), buttonLine: s('#6b6b6b', 'site pill button: 1 px border'),
    ink: s('#ffffff', 'site text'), dim: s('#9d9d9d', 'site secondary text'), faint: s('#757575', 'site tertiary text (4.7 : 1 on black)'),
    live: s('#4bc0c0', 'site accent teal'), onLive: d('#000000', 'black on teal, as the site sets text on its accent'), run: d('#9d9d9d', 'work is grey: teal is rare, so it stays for "live"'),
    // The site has one red and one teal and nothing else, and uses both rarely. ask and pass are kept as quiet: a low-chroma amber and a low-chroma green (chroma 0.10 to 0.11, as the teal),
    // one grey-ish step under what the other cores use, so a warning never shouts louder than the teal and red the core itself is known by.
    ask: d('#cdaa5f', 'no amber in the site: a muted amber (hue 85), chroma about the teal\'s'), stop: s('#d24444', 'site accent red'), pass: d('#7cb976', 'no green in the site: a muted green (OKLCH hue 142), 53 degrees from the teal at 195, so the engine does not have to pull live away from it'),
    sheen: d('#6b6b6b', 'no sheen: the border grey'),
  },
  type: {
    label: s(BARLOW, 'site UI labels: Barlow'), text: s(BARLOW, 'site text: Barlow'), data: s(VT323, 'site mono and data: VT323'),
    labelSize: d(11, 'site: small caps labels'), labelWeight: d(500, 'site labels are regular to medium; 500 reads on black'), titleSize: d(40, 'site: a big welcome title over two lines'), titleWeight: s(700, 'site: bold title'),
    headSize: d(13, 'one step over the label'), headWeight: d(500, 'as the label'), textSize: d(14, 'no running text in the site; Barlow reads at 14'), dataSize: d(16, 'VT323 is a pixel face: 16 px is about 11 px of a normal mono'),
  },
  num: {
    trackLabel: s(.27, 'site: letter-spacing 3px on labels (3 / 11 px)'), trackTitle: d(.02, 'a big bold title needs little tracking'), leading: d(1.4, 'between text and data'),
    radius: d(0, 'the site draws pills; here the ends are square, as a terminal (DECIDED, report)'), cutAx: s(0, 'square'), cutAy: s(0, 'square'), cutBx: s(0, 'square'), cutBy: s(0, 'square'), buttonCut: d(0, 'square ends'),
    gap: d(16, 'as machine'), pad: d(12, 'as machine'), control: d(28, 'as machine'), row: d(28, 'as machine'),
    dur: d(200, 'a CRT switches on fast; the mark is the movement, not the time'), ease0: d(.2, 'ease-out'), ease1: d(.6, 'ease-out'), ease2: d(.2, 'ease-out'), ease3: d(1, 'ease-out'),
    glow: d(0, 'a glow is the CRT overlay, and that is opt-in'), onTint: d(.12, 'only seen when another core leads'), focus: d(2, 'a ring never thinner than 2 px'), flow: d(1.6, 'a loading bar crawls'),
  },
  form: { on: d('tint', 'an "on" button gets the teal tint and its line'), onLine: 1 },
});
