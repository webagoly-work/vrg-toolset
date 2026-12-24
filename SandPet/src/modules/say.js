// say: the line under the title, in words. What it is, what it is doing, its mood, how far it has grown, its state of fading,
// its limbs and grains, and the cube. Given plain state, it gives text: no page.
import { DOING, FORMS, NAMES, isIncorp } from './forms.js';
import { FORM_AT, tierOf } from './growth.js';
import { stageOf } from './life.js';
import { LIMB, USES } from './limbs.js';
import { MOOD, growthRate } from './needs.js';
import { SHELL_AT } from './plates.js';
// what it is doing, by what is most worth saying: a roll, arms acting for themselves, a manner, a thought, play, rest, waiting,
// a change of form, then what its step of the day is
export function doingText(c) {
  const { E, AR, MD, JS, S } = c,
    q = E.st || {};
  return (
    (E.rollT > 0
      ? 'rolling right round'
      : E.arms && AR.busy && !MD.doing && E.since >= 1.4
        ? (AR.busy > 1 ? AR.busy + ' arms' : 'one arm') + ' reaching out by ' + (AR.busy > 1 ? 'themselves' : 'itself')
        : JS.doing && E.play <= 0 && E.since >= 1.4
          ? JS.doing
          : MD.doing && E.play <= 0 && E.since >= 1.4
            ? MD.doing
            : E.play > 0
              ? 'playing'
              : E.mood === 'tired' || S.rest
                ? 'resting'
                : E.mood === 'lonely'
                  ? 'waiting near you'
                  : E.since < 1.4
                    ? 'changing form'
                    : q.hang
                      ? E.dwell < 1.3 && E.age > 1
                        ? 'hanging, thinking'
                        : 'lowering itself on a strand'
                      : q.inv
                        ? 'crawling on the ceiling'
                        : q.float
                          ? 'resting on the surface'
                          : DOING[E.form]) + (E.ghost > 0.5 && E.since >= 1.4 ? ', as a blob of light' : '')
  );
}
// the whole line, as HTML (the name is bold). c: E, AR, MD, JS, S, GW, state (the cube's: 'Sand', 'Fluid', ...), full (0..1)
export function readout(c) {
  const { E, S, GW } = c,
    f = E.fade,
    stg = f < 0.2 && (isIncorp(E.form) || E.ghost > 0.5) ? 'Incorporeal' : stageOf(f),
    doing = doingText(c);
  return (
    (E.alive
      ? '<b>' +
        NAMES[E.form] +
        '</b>, ' +
        doing +
        ' (' +
        MOOD[E.mood || 'content'] +
        '). ' +
        tierOf(GW.lv) +
        ', step ' +
        GW.lv +
        '. ' +
        stg +
        ', ' +
        S.limbs +
        ' limbs' +
        ' as ' +
        (USES[E.form] || LIMB[S.limbMode][1]) +
        ', ' +
        GW.active.toLocaleString('en') +
        ' grains.'
      : '<b>Asleep' +
        (S.cube ? ' in the sand' : '') +
        '.</b> ' +
        (S.cube ? 'Swirl or shake the cube, or tap the light' : 'Tap the light') +
        ' to wake it' +
        (E.pres > 0.02 ? ': ' + Math.round(E.pres * 100) + '%.' : '.')) +
    (S.cube ? ' Cube: ' + c.state.toLowerCase() + ', ' + Math.round(c.full * 100) + '% full.' : '')
  );
}
// the panel's own lines
// a ratio of sand to fluid, as people write one
export const ratioText = (r) => {
  const f = (x) => (Math.round(x * 10) / 10).toString();
  return r >= 1 ? '1 : ' + f(r) : f(1 / r) + ' : 1';
};
export const volText = (vs, ratio) =>
  'As fluid it takes ' +
  Math.round(Math.min(1, vs * ratio) * 100) +
  '% of the cube' +
  (vs * ratio > 1.001 ? ', because the cube is then full.' : '.');
export const moodText = (alive, mood, needs) =>
  alive ? 'Mood: ' + MOOD[mood || 'content'] + '. Growing at ' + Math.round(growthRate(needs) * 100) + '% speed.' : 'Asleep: its needs wait with it.';
// its tier, what is awake in it, and which form comes next
export function tierText(l, GW) {
  const nf = FORMS.filter((x) => FORM_AT[x] > l).sort((a, b) => FORM_AT[a] - FORM_AT[b])[0];
  return (
    tierOf(l) +
    ': ' +
    GW.K +
    ' inner swarm' +
    (GW.K > 1 ? 's' : '') +
    ', ' +
    GW.active.toLocaleString('en') +
    ' grains awake.' +
    (nf ? ' ' + NAMES[nf] + ' comes at step ' + FORM_AT[nf] + '.' : '')
  );
}
export const viewText = (view) =>
  view === 'cube'
    ? 'Only the cube and what is in it: the creature is neither shown nor worked out.'
    : view === 'pet'
      ? 'Only the creature, in open space: the cube is neither shown nor worked out.'
      : 'The creature in the cube: each feels the other.';
export const cubeOnlyText = (state, full) => 'The cube alone. ' + state + ', ' + Math.round(full * 100) + '% full.';
// one pool (pool.js): p = { n, worth, held, bed }
export const poolText = (p, view) =>
  view === 'pet'
    ? ''
    : 'One mass of ' +
      p.n.toLocaleString('en') +
      ' grains: ' +
      p.bed.toLocaleString('en') +
      ' in the bed, ' +
      (p.n - p.bed).toLocaleString('en') +
      ' in the creature' +
      (p.worth > 1 ? ' (one bed grain makes ' + p.worth + ' of its finer grains).' : '.');
export const engineText = (engine, grains, trueFluid, fine) =>
  engine === 'gpu'
    ? grains.toLocaleString('en') +
      ' grains moved on the graphics card' +
      (fine > 1 ? ', each drawn as ' + fine + ' fine grains.' : '.') +
      ' Each grain turns from sand to fluid by itself, from the top of the bed down, and where something moves.'
    : engine === 'grains'
      ? grains.toLocaleString('en') +
        ' grains, each one rolling, sliding and stacking on the others' +
        (fine > 1 ? ', each drawn as ' + fine + ' fine grains (' + (grains * fine).toLocaleString('en') + ' in all).' : '.') +
        (trueFluid
          ? ' As a fluid they press and draw on each other: it levels, holds a surface and stays whole.'
          : ' As a fluid they are only slippery balls.')
      : 'One surface that slides and sloshes: light, for a slow device.';
export const skinText = (skin) =>
  skin.amt < 0.02
    ? 'Off: every grain is drawn as a grain.'
    : skin.amt > 0.9
      ? 'One smooth surface where grains are dense; ' + (skin.hide ? 'loose grains are hidden.' : 'loose grains stay grains.')
      : 'Grains show through the skin.';
// PL: its shell (plates.js): n bones of `of` carry a patch
export const shellText = (lv, PL, form, pattern) =>
  lv < SHELL_AT
    ? 'No shell yet: the first patch comes at step ' + SHELL_AT + ', with its first creature form.'
    : PL.n
      ? PL.n +
        ' of ' +
        PL.of +
        ' bones carry a patch of shell' +
        (pattern === 'spots' ? ', where its spots lie.' : pattern === 'stripes' ? ', along its stripes.' : ', scattered.')
      : isIncorp(form) || form === 'ideoform'
        ? 'A blob form carries no shell.'
        : 'Its shell is forming.';
// the anatomy page: what lies on the table. A: the body or null; t: its traits (anatomy.js traitsOf) or null; limbs: how many it would have
export function tableText(mode, form, bones, A, t, limbs) {
  const pct = (x) => Math.round(x * 100) + '%';
  return mode === 'look'
    ? NAMES[form] + ': ' + bones + ' bones inside it, seen from the side. Each ring is a node; its size is how much of the body gathers there.'
    : !A
      ? 'Nothing on the table yet.'
      : A.nodes.length +
        ' nodes, ' +
        A.lines.length +
        ' lines, ' +
        limbs +
        ' limbs.' +
        (t
          ? ' Drawn ' +
            t.words.join(', ') +
            ': it will hold together ' +
            pct(t.feel.pull) +
            ', be ' +
            pct(t.restless) +
            ' restless, ' +
            pct(t.feel.flex) +
            ' supple' +
            (t.feel.mist > 0.3 ? ', and trail a mist' : '') +
            '.'
          : '');
}
export const tableHelp = (mode) =>
  mode === 'look'
    ? 'It faces right. Choose Draw to give it a body of your own, or "Start from this form" to change this one.'
    : mode === 'draw'
      ? 'Draw its shape; it faces right. A slow hand, a quick one, a shaky one each make a different creature. Nodes appear by themselves when you lift.'
      : 'Drag a node to move it. Tap twice to grow it, three times to shrink it. Tap one node, then another, to join or part them. Tap the table to add a node.';
