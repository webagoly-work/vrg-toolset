// Core "machine": Gép, the watching system. The values, each with its origin; what the components look like is in dress.js.
//   s(value, from) observed in the source · f(value, original, from) see-through in the source, flattened over its panel · d(value, why) derived here
// Source: shared/vrg-ui-kit/tokens/theme-machine.css on branch claude/themes-machine-mesa; kit = base.css, density.css and components there.
'use strict';
const INTER = '"HX Inter", Inter, "Segoe UI", system-ui, sans-serif';
const JETBRAINS = '"HX JetBrains Mono", "JetBrains Mono", Consolas, ui-monospace, monospace';

module.exports = ({ s, f, d, brackets }) => ({
  name: 'Gép',
  rank: 4,
  claims: { status: 3 },
  voice: { words: 3, stamp: true },
  speck: { way: 'dart', color: 'run' },      // small crosses wait, then dart to a corner
  details: {
    lock: { part: 'panel', off: 'transparent', on: c => c.rgba(c.T.live, c.k) },
    'lock-mark': { part: 'panel', off: 'none', on: c => brackets(c.rgba(c.T.live, c.k)) },
    // brackets on idle panels too, but only where this core leads
    bracket: { part: 'panel', from: .4, off: 'transparent', on: c => (c.leads ? c.rgba(c.T.ink, .62 * c.k) : 'transparent') },
    'bracket-mark': { part: 'panel', from: .4, off: 'none', on: c => (c.leads ? brackets(c.rgba(c.T.ink, .62 * c.k)) : 'none') },
    scan: { part: 'panel', from: .4, off: 'transparent', on: c => c.rgba(c.T.ink, .04 * c.k) },
  },
  // survey marks: a small cross every 96 px, a dot between them
  ground: c => [c.svg(96, 96, `<g stroke='${c.G.line}' stroke-opacity='${c.k}'><path d='M48.5 44v9M44 48.5h9M0 .5h1.5'/></g>`), '96px 96px'],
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
  form: { on: s('tint', 'kit button.css'), onLine: 1 },
});
