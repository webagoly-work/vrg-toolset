// Hex design · the four axes, as data. Each value: { v: value, o: origin, from: where }.
//   o 's' = observed in a source (the tests read the source again and compare)
//   o 'f' = observed as a see-through colour, flattened over the axis' own panel (src = the original)
//   o 'd' = derived here, because the source has nothing for that role
// Sources: west = shared/fekete/fekete.css, skin "suit" (dark, full colour); hex = Otletter/mindspace/themes/oltony-hex/
// theme.json; tech = shared/vrg-ui-kit/tokens/theme-technician.css; machine = shared/vrg-ui-kit/tokens/theme-machine.css
// (the last two on branch claude/themes-machine-mesa); kit = the VRG UI Kit's base.css, density.css and components there.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HexAxes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const s = (v, from) => ({ v, o: 's', from });
  const f = (v, src, from) => ({ v, o: 'f', src, from });
  const d = (v, from) => ({ v, o: 'd', from });

  const SEGOE = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
  const CONDENSED = '"HX Barlow Condensed", "Barlow Condensed", "Arial Narrow", sans-serif';
  const BARLOW = '"HX Barlow", Barlow, system-ui, sans-serif';
  const INTER = '"HX Inter", Inter, "Segoe UI", system-ui, sans-serif';
  const JETBRAINS = '"HX JetBrains Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';
  const CASCADIA = '"Cascadia Mono", Consolas, "Courier New", monospace';

  const AXES = {
    // ------------------------------------------------------------ west: Öltöny, the black suit
    west: {
      name: 'Öltöny',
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
      form: { on: s('fill', '.fk-btn.on') },
    },
    // ------------------------------------------------------------ hex: Öltöny Hex, the MindSpace style
    hex: {
      name: 'Hex',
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
      form: { on: s('tint', 'chrome.css: live text and a live bar') },
    },
    // ------------------------------------------------------------ tech: the Technician theme
    tech: {
      name: 'Tech',
      color: {
        bg: s('#0c0c0c', '--vk-bg'), sunk: s('#060606', '--vk-bg-sunken'), panel: s('#131313', '--vk-surface-1'), raised: s('#191919', '--vk-surface-2'),
        hair: f('#2b2b2b', 'rgba(240, 240, 240, 0.108)', '--vk-line'), line: f('#484848', 'rgba(240, 240, 240, 0.24)', '--vk-line-strong'), frame: f('#484848', 'rgba(240, 240, 240, 0.24)', '--vk-line-strong'),
        edge: s('#717171', '--vk-border-control'), button: s('#131313', '--vk-surface-1'), buttonLine: s('#717171', '--vk-border-control'),
        ink: s('#f0f0f0', '--vk-text'), dim: s('#b1b1b1', '--vk-text-muted'), faint: s('#808080', '--vk-text-faint'),
        live: s('#e8e8e8', '--vk-accent'), onLive: s('#060606', '--vk-text-on-accent'), run: s('#c7c7c7', '--vk-activity'),
        ask: s('#e1b75c', '--vk-warn'), stop: s('#ffa096', '--vk-crit'), pass: s('#83d494', '--vk-ok'), sheen: d('#484848', 'no sheen: the strong line'),
      },
      type: {
        label: s(CONDENSED, 'kit --vk-font-voice'), text: s(INTER, 'kit --vk-font-sans'), data: s(JETBRAINS, 'kit --vk-font-mono'),
        labelSize: s(11, 'UI-BRIEF §2: smallest caps label'), labelWeight: s(600, 'kit --vk-fw-strong'), titleSize: s(24, 'kit --vk-fs-2xl'), titleWeight: s(600, 'kit --vk-fw-strong'),
        headSize: s(15, 'kit --vk-fs-lg'), headWeight: s(600, 'kit --vk-fw-strong'), textSize: s(12, 'kit density compact'), dataSize: s(12, 'UI-BRIEF §2: smallest body text'),
      },
      num: {
        trackLabel: s(.12, 'kit --vk-tracking-label'), trackTitle: s(.06, 'kit --vk-tracking-title'), leading: s(1.35, 'kit density compact'),
        radius: s(0, '--vk-radius'), cutAx: s(6, '--vk-cut'), cutAy: s(6, '--vk-cut'), cutBx: s(0, 'two opposite corners'), cutBy: s(0, 'two opposite corners'), buttonCut: s(0, 'kit button.css'),
        gap: s(10, 'kit density compact'), pad: s(8, 'kit density compact'), control: s(24, 'kit density compact'), row: s(28, 'UI-BRIEF §2: table row'),
        dur: s(150, 'kit --vk-dur-2'), ease0: s(0, 'ease-out'), ease1: s(0, 'ease-out'), ease2: s(.58, 'ease-out'), ease3: s(1, 'ease-out'),
        glow: s(3, '--vk-tp-glow'), onTint: s(.15, '--vk-accent-soft'), focus: s(2, 'kit --vk-focus-w'), flow: s(1.2, 'hexnav.css'),
      },
      form: { on: s('tint', 'kit button.css') },
    },
    // ------------------------------------------------------------ machine: Gép, the watching system
    machine: {
      name: 'Gép',
      color: {
        bg: s('#0d0f10', '--vk-bg'), sunk: s('#08090a', '--vk-bg-sunken'), panel: s('#131617', '--vk-surface-1'), raised: s('#191d1f', '--vk-surface-2'),
        hair: f('#282c2d', 'rgba(232, 238, 240, .10)', '--vk-line'), line: f('#4a4e4f', 'rgba(232, 238, 240, .26)', '--vk-line-strong'), frame: f('#282c2d', 'rgba(232, 238, 240, .10)', '--vk-line'),
        edge: s('#7c868c', '--vk-border-control'), button: s('#131617', '--vk-surface-1'), buttonLine: s('#7c868c', '--vk-border-control'),
        ink: s('#eceff0', '--vk-text'), dim: s('#a9b1b5', '--vk-text-muted'), faint: s('#7d868b', '--vk-text-faint'),
        live: s('#f5d547', '--vk-accent'), onLive: s('#111213', '--vk-text-on-accent'), run: s('#7fdbe4', '--vk-activity'),
        ask: s('#f2a250', '--vk-warn'), stop: s('#ff5d50', '--vk-crit'), pass: s('#82d69c', '--vk-ok'), sheen: d('#4a4e4f', 'no sheen: the strong line'),
      },
      type: {
        label: s(JETBRAINS, '--vk-font-voice'), text: s(INTER, 'kit --vk-font-sans'), data: s(JETBRAINS, 'kit --vk-font-mono'),
        labelSize: s(11, 'kit --vk-fs-xs'), labelWeight: d(500, 'the kit asks 600; the bundled mono stops at 500'), titleSize: s(24, 'kit --vk-fs-2xl'), titleWeight: d(500, 'as the label'),
        headSize: s(13, 'kit --vk-fs-md'), headWeight: d(500, 'as the label'), textSize: s(13, 'kit --vk-fs-md'), dataSize: s(12, 'kit --vk-fs-sm'),
      },
      num: {
        trackLabel: s(.16, '--vk-tracking-label'), trackTitle: s(.14, '--vk-tracking-title'), leading: s(1.45, 'kit --vk-lh'),
        radius: s(0, '--vk-radius'), cutAx: s(0, 'square'), cutAy: s(0, 'square'), cutBx: s(0, 'square'), cutBy: s(0, 'square'), buttonCut: s(0, 'kit button.css'),
        gap: s(16, 'kit --vk-gutter'), pad: s(12, 'kit --vk-pad-panel'), control: s(28, 'kit --vk-control-h'), row: s(28, 'kit --vk-row-h'),
        dur: s(150, 'kit --vk-dur-2'), ease0: s(.2, 'kit --vk-ease'), ease1: s(.7, 'kit --vk-ease'), ease2: s(.2, 'kit --vk-ease'), ease3: s(1, 'kit --vk-ease'),
        glow: s(6, '--vk-glow'), onTint: s(.13, '--vk-accent-soft'), focus: s(2, 'kit --vk-focus-w'), flow: d(1.2, 'as tech'),
      },
      form: { on: s('tint', 'kit button.css') },
    },
  };
  return { ORDER: ['west', 'hex', 'tech', 'machine'], AXES };
});
