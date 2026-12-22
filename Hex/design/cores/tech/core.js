// Core "tech": the Technician theme. The values, each with its origin; what the components look like is in dress.js.
//   s(value, from) observed in the source · f(value, original, from) see-through in the source, flattened over its panel · d(value, why) derived here
// Source: shared/vrg-ui-kit/tokens/theme-technician.css on branch claude/themes-machine-mesa; kit = base.css, density.css and components there.
'use strict';
const CONDENSED = '"HX Barlow Condensed", "Barlow Condensed", "Arial Narrow", sans-serif';
const INTER = '"HX Inter", Inter, "Segoe UI", system-ui, sans-serif';
const JETBRAINS = '"HX JetBrains Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';

module.exports = ({ s, f, d }) => ({
  name: 'Tech',
  rank: 3,
  claims: { list: 2.2, data: 2.2 },
  voice: { words: 4, reason: true },
  speck: { way: 'step', color: 'dim' },      // from mark to mark
  details: {},                               // what it adds is words: the reason, by voice
  // drawing paper: 24 px squares, every fifth line stronger
  ground: c => {
    const minor = [24, 48, 72, 96].map(n => `M${n + .5} 0v120M0 ${n + .5}h120`).join('');
    return [c.svg(120, 120, `<g stroke='${c.T.ink}'><path d='${minor}' stroke-opacity='${+(.035 * c.k).toFixed(3)}'/><path d='M.5 0v120M0 .5h120' stroke-opacity='${+(.085 * c.k).toFixed(3)}'/></g>`), '120px 120px'];
  },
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
  form: { on: s('tint', 'kit button.css'), onLine: 1 },
});
