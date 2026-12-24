// develop: what growing does to it. A new step sets how many grains it holds, its size, its limbs, which forms and limb uses it
// knows; its inner swarms run on its heartbeat. Its limbs take the use that fits what it is doing, from the uses it has grown into.
//
// E is the creature's state, life its record. w: S (settings: limbs, limbMode, limbAuto are set here), MD, GW (growth), grains
// (how many grains its body has), floorY(x, z), lqMean, setForm(form), flag(name).
import { FORM_AT, USE_AT, growthOf, levelOf, stepSwarms } from './growth.js';
import { STEP_DAYS } from './life.js';
import { LIMB, useFor } from './limbs.js';
import { growthRate } from './needs.js';
import { setLimbs } from './skeleton.js';
export function stepGrow(E, life, dt, t, beat, w) {
  const { S, GW, setForm, flag } = w;
  const l = levelOf(life.xp);
  if (E.alive && E.fade < 0.2) life.xp = Math.min(24.999, life.xp + (dt / 86400 / STEP_DAYS) * growthRate(life.needs));
  if (l !== GW.lv) {
    GW.lv = l;
    Object.assign(GW, growthOf(l, w.grains));
    S.limbs = GW.limbs;
    setLimbs(S.limbs);
    E.kind = '';
    if (l < FORM_AT[E.form] && E.fade < 0.2) {
      E.age = 99;
      setForm('ideoform');
    }
    if (l < USE_AT[S.limbMode]) {
      S.limbMode = 0;
      E.limbT = 0;
    }
    flag('dirty');
  }
  stepSwarms(GW, dt, t, beat, E.alive, E.mood === 'tired' ? 0.35 : E.mood === 'joyful' ? 1.8 : 1);
}
// its limbs choose their use (limbs.js useFor), once that has held for a moment. E.limbT is the time since their use last changed.
export function stepLimbUse(E, dt, w) {
  const { S, MD, GW, floorY, lqMean, flag } = w;
  E.limbT += dt;
  if (S.limbAuto && (E.form === 'ideoform' || E.form === 'mine') && E.alive) {
    // its limbs take the use that fits what it is doing (limbs.js useFor), once that has held for a moment
    const want = useFor(
      {
        fade: E.fade,
        nearCeil: S.cube && E.y > 0.72,
        nearFloor: E.y < (S.cube ? floorY(E.x, E.z) : -1.56) + 0.3,
        speed: Math.hypot(E.vx, E.vy, E.vz),
        inFluid: S.cube && lqMean > 0.5 && E.y < E.surf,
        thinking: MD.hold || MD.gaze > 0.5,
        mood: E.mood,
      },
      (i) => GW.lv >= USE_AT[i],
    );
    if (want === S.limbMode) E.limbAutoT = 0;
    else if ((E.limbAutoT += dt) > 0.8) {
      E.limbAutoT = 0;
      S.limbMode = want;
      E.limbT = 0;
      flag('dirty');
    }
  }
  E.limbMode = S.limbMode;
}
// the limb uses it could slip into in a reverie: as an ideoform the other uses it knows, as a creature what its limbs do in its other forms
export function usesKnown(E, S, GW) {
  if (E.form === 'ideoform') return LIMB.map((_, i) => i).filter((i) => i !== S.limbMode && GW.lv >= USE_AT[i]);
  const U = { fish: 5, medusa: 3, bat: 7, spider: 4, platelet: 8, aurora: 9, amoeba: 3, storm: 3, orb: 0, veil: 0 },
    o = [];
  for (const f in U) if (f !== E.form && GW.lv >= FORM_AT[f]) o.push(U[f]);
  return o;
}
