// say: the line under the title, in words. What it is, what it is doing, its mood, how far it has grown, its state of fading,
// its limbs and grains, and the cube. Given plain state, it gives text: no page.
import { DOING, NAMES, isIncorp } from './forms.js';
import { tierOf } from './growth.js';
import { stageOf } from './life.js';
import { LIMB, USES } from './limbs.js';
import { MOOD } from './needs.js';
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
