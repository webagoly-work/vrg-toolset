// day: what the creature means to do next. Its day is a list of steps, each a form fit for the next move (swim, kick up, fly,
// crawl, hang, rest), made for the home it is in; what overrides the day, in this order: fading to vapour, losing its shape, a
// form the owner chose, play, rest, loneliness. It decides where to go (E.goal), as what (through w.setForm) and how (E.st);
// move.js takes it there. Before it sets off it thinks (mind.js), so a new goal comes only once the thought is done.
//
// E is the creature's state. w: S (settings), MD (its mind), GW (growth: lv), rnd, bedY(x, z), floorY(x, z), cam [x, y, z],
// lqMean (how fluid its home is), setForm(form).
import { FORMS, INCORP, SPEED, isIncorp } from './forms.js';
import { FORM_AT } from './growth.js';
import { forget, think } from './mind.js';
// which home it is in: none, a dry bed, water with air above, or water to the top
export const homeKind = (cube, lqMean, surf) => (!cube ? 'free' : lqMean > 0.5 ? (surf > 0.8 ? 'full' : 'aqua') : 'terra');
// its day in a home of that kind: [{ f form, g() where to, sp speed, dw how long it stays, inv / hang / walk / ground / float }]
export function makeDay(kind, E, w) {
  const { S, GW, rnd, bedY, floorY } = w,
    rr = (a, b) => a + rnd() * (b - a);
  function withBlobs(kind) {
    const p = creatures(kind).filter((x) => GW.lv >= FORM_AT[x.f]),
      inc = INCORP.filter((x) => GW.lv >= FORM_AT[x]),
      w = () => {
        const x = rr(-0.55, 0.55),
          z = rr(-0.55, 0.55),
          lo = S.cube ? floorY(x, z) + 0.35 : -0.4;
        return [x, rr(lo, Math.max(lo, 0.55)), z];
      };
    // a creature's day ends with a spell as one of its blob forms; before it can hold a creature, the blob forms are its whole day
    if (p.length) {
      if (inc.length && kind !== 'full') {
        const f = inc[Math.floor(rnd() * inc.length)];
        p.push({ f, g: w, sp: SPEED[f], dw: 3 });
      }
      return p;
    }
    if (inc.length) return ['ideoform', ...inc].map((f) => ({ f, g: w, sp: SPEED[f], dw: f === 'ideoform' ? 1.5 : 3.5 }));
    return [{ f: 'ideoform', g: w, sp: 0.2, dw: 1.5 }];
  }
  function creatures(kind) {
    const P = (f, g, sp, dw, o) => Object.assign({ f, g, sp, dw: dw || 0 }, o || {}),
      corner = () => [rnd() < 0.5 ? -0.55 : 0.55, 0.6, rnd() < 0.5 ? -0.55 : 0.55],
      ceil = () => [rr(-0.4, 0.4), 0.8, rr(-0.4, 0.4)];
    const sw = () => [rr(-0.6, 0.6), rr(-0.8, Math.max(-0.7, E.surf - 0.28)), rr(-0.6, 0.6)],
      wk = () => {
        const x = rr(-0.6, 0.6),
          z = rr(-0.6, 0.6);
        return [x, bedY(x, z) + 0.16, z];
      };
    if (kind === 'aqua')
      return [
        P('fish', sw, 0.38),
        P('fish', sw, 0.38),
        P('medusa', () => [E.x, E.surf - 0.1, E.z], 0.3),
        P('bat', corner, 0.62),
        P('spider', ceil, 0.22, 0.6, { inv: 1, walk: 1 }),
        P('spider', () => [E.x, E.surf + 0.24, E.z], 0.13, 1.4, { hang: 1 }),
        P('platelet', () => [E.x, E.surf + 0.03, E.z], 0.25, 4.5, { float: 1 }),
      ];
    if (kind === 'full')
      return [P('fish', sw, 0.38), P('fish', sw, 0.38), P('medusa', () => [E.x, 0.6, E.z], 0.3), P('platelet', () => [E.x, 0.8, E.z], 0.2, 3.5)];
    if (kind === 'terra')
      return [
        P('spider', wk, 0.22, 0, { walk: 1, ground: 1 }),
        P('spider', wk, 0.22, 0.4, { walk: 1, ground: 1 }),
        P('bat', corner, 0.62),
        P('spider', ceil, 0.22, 0.6, { inv: 1, walk: 1 }),
        P('spider', () => [E.x, bedY(E.x, E.z) + 0.3, E.z], 0.13, 1.4, { hang: 1 }),
        P('ideoform', () => [E.x, bedY(E.x, E.z) + 0.42, E.z], 0.2, 3.5),
      ];
    const fr = () => [rr(-0.7, 0.7), rr(-0.5, 0.6), rr(-0.7, 0.7)];
    return [
      P('ideoform', () => [0, 0, 0], 0.2, 3),
      P('fish', fr, 0.38),
      P('fish', fr, 0.38),
      P('medusa', () => [E.x, 0.6, E.z], 0.3),
      P('bat', fr, 0.62),
      P('aurora', fr, 0.6),
      P('aurora', fr, 0.6),
    ];
  }
  return withBlobs(kind);
}
// the next step of its day: g is where to, when it has already been thought of
export function dayStep(E, w, g) {
  const { rnd, setForm } = w;
  E.step = (E.step + 1) % E.plan.length;
  const s = E.plan[E.step];
  E.st = s;
  E.goal = g || s.g();
  E.dwell = s.dw;
  E.age = 0;
  E.light = !isIncorp(s.f) && s.f !== 'ideoform' && !s.hang && !s.inv && rnd() < 0.18;
  setForm(s.f);
}
// before it goes anywhere it thinks about it: it notices, looks that way, weighs it, gathers itself. mk gives where it means to go;
// the answer is that place once the thought is done, and nothing until then.
export function ponderOn(E, MD, mk) {
  E.pondered = true;
  if (!E.pend) {
    const g = (E.pend = mk());
    think(MD, Math.atan2(g[2] - E.z, g[0] - E.x), Math.atan2(g[1] - E.y, Math.hypot(g[0] - E.x, g[2] - E.z) + 0.05), E.mood, false);
  }
  if (MD.ready || MD.ph !== 1) {
    const g = E.pend;
    E.pend = null;
    return g;
  }
  return null;
}
// one frame of deciding
export function stepDay(E, dt, t, w) {
  const { S, MD, GW, rnd, bedY, floorY, cam, lqMean, setForm } = w,
    rr = (a, b) => a + rnd() * (b - a),
    f = E.fade,
    ponder = (mk) => ponderOn(E, MD, mk),
    makePlan = (k) => makeDay(k, E, w),
    nextStep = (g) => dayStep(E, w, g);
  const kind = homeKind(S.cube, lqMean, E.surf);
  let s = E.st;
  if (f > 0.43) {
    E.st = s = { sp: 0.3 };
    E.inv = E.hang = 0;
    setForm('aurora');
    E.kind = '';
    if (E.age > 5 || Math.hypot(E.goal[0] - E.x, E.goal[1] - E.y, E.goal[2] - E.z) < 0.1) {
      E.goal = [rr(-0.6, 0.6), rr(S.cube ? bedY(0, 0) + 0.3 : -0.4, 0.7), rr(-0.6, 0.6)];
      E.age = 0;
    }
  } else if (f > 0.2 || !S.life) {
    E.kind = '';
    const odd = f > 0.2;
    if (odd) {
      E.oddT -= dt;
      if (E.oddT <= 0) {
        {
          let ok = INCORP.filter((x) => GW.lv >= FORM_AT[x] && x !== E.form);
          if (!ok.length) ok = ['ideoform'];
          setForm(ok[Math.floor(rnd() * ok.length)]);
        }
        E.oddT = rr(3, 6);
      }
    }
    const fm = E.form,
      gr = fm === 'spider' && kind === 'terra',
      cl = fm === 'spider' && !gr,
      fl = fm === 'platelet' && kind === 'aqua';
    E.st = s = { sp: SPEED[fm], inv: cl && S.cube ? 1 : 0, walk: fm === 'spider' ? 1 : 0, ground: gr, float: fl };
    if (E.age > 7 || Math.hypot(E.goal[0] - E.x, E.goal[1] - E.y, E.goal[2] - E.z) < 0.08) {
      const g = ponder(() => {
        const x = rr(-0.6, 0.6),
          z = rr(-0.6, 0.6),
          lo = S.cube ? (fm === 'fish' && kind !== 'terra' ? -0.8 : bedY(x, z) + 0.25) : -0.5,
          hi = fm === 'fish' && kind === 'aqua' ? E.surf - 0.25 : 0.65;
        return [x, cl && S.cube ? 0.8 : rr(lo, Math.max(lo, hi)), z];
      });
      if (g) {
        E.goal = g;
        E.age = 0;
      }
    }
  } else if (E.play > 0) {
    E.kind = '';
    E.inv = E.hang = 0;
    E.playT -= dt;
    if (E.playT <= 0) {
      const ok = FORMS.filter((x) => GW.lv >= FORM_AT[x] && x !== E.form && x !== 'aurora');
      if (ok.length) setForm(ok[Math.floor(rnd() * ok.length)]);
      E.playT = 1.5;
      E.light = false;
    }
    if (E.play > 0 && !(E.rollT > 0) && E.since > 0.9 && rnd() < dt * 0.5) {
      E.rollT = 1.25;
      E.rollDir = rnd() < 0.5 ? -1 : 1;
    }
    // play: a tumble round the middle, a new form every second and a half
    const an = t * 1.7,
      lo = S.cube ? (kind === 'terra' ? bedY(0, 0) + 0.45 : -0.2) : 0;
    E.st = s = { sp: 0.55 };
    E.goal = [Math.cos(an) * 0.45, Math.min(0.6, lo + 0.2 * Math.sin(t * 2.3)), Math.sin(an) * 0.45];
  } else if (E.mood === 'tired' || S.rest) {
    E.kind = '';
    E.inv = E.hang = 0;
    const fl = kind === 'aqua' && GW.lv >= FORM_AT.platelet;
    setForm(fl ? 'platelet' : 'ideoform');
    // rest: it floats on the surface where there is one, or settles low, and does nothing until rested
    E.st = s = { sp: 0.12, float: fl };
    E.goal = [E.goal[0], fl ? E.surf + 0.03 : S.cube ? (kind === 'terra' ? bedY(E.x, E.z) + 0.22 : floorY(E.x, E.z) + 0.25) : -0.6, E.goal[2]];
  } else if (E.mood === 'lonely') {
    E.kind = '';
    E.inv = E.hang = 0;
    if (GW.lv < FORM_AT[E.form]) setForm('ideoform');
    // lonely: it comes to the side of its home nearest the viewer and waits there
    const c = cam,
      cl = Math.hypot(c[0], c[2]) || 1,
      lo = S.cube ? (kind === 'terra' ? bedY(0, 0) + 0.4 : -0.3) : -0.1;
    E.st = s = { sp: 0.25 };
    E.goal = [(c[0] / cl) * 0.62, Math.min(0.55, lo + 0.2 + 0.06 * Math.sin(t * 0.8)), (c[2] / cl) * 0.62];
  } else {
    if (kind !== E.kind) {
      E.kind = kind;
      E.plan = makePlan(kind);
      E.step = -1;
      nextStep();
      s = E.st;
    }
    if (s.float) E.goal[1] = E.surf + 0.03;
    if (s.ground) E.goal[1] = bedY(E.x, E.z) + 0.16;
    if (Math.hypot(E.goal[0] - E.x, E.goal[1] - E.y, E.goal[2] - E.z) < 0.07) {
      E.dwell -= dt * (E.mood === 'bored' ? 3 : 1);
      if (E.dwell <= 0 && E.age > (E.mood === 'bored' ? 0.9 : 2.4)) {
        const g = ponder(() => E.plan[(E.step + 1) % E.plan.length].g());
        if (g) nextStep(g);
      }
    } else if (E.age > 14) nextStep();
    s = E.st;
  }
  if (!E.pondered && E.pend) {
    E.pend = null;
    if (!MD.drop) forget(MD);
  }
  return kind;
}
