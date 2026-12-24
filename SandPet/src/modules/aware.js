// aware: what it attends to. Its mind (mind.js) is given what it could look at and what it could remember, and a thought that
// flashes through it lights one of its inner swarms. In the blob forms every arm acts for itself (arms.js), toward the viewer, the
// floor or where it is going; what the arms agree on draws the body after them.
//
// E is the creature's state. w: S, MD (mind), GW (growth), AR (arms), camDir() ([yaw, pitch] to the viewer).
import { ARMED, stepArms } from './arms.js';
import { usesKnown } from './develop.js';
import { limbBase } from './limbs.js';
import { stepMind } from './mind.js';
export function stepAware(E, dt, t, w) {
  const { S, MD, GW, AR, camDir } = w,
    L = S.limbs;
  {
    const c = E.alive ? camDir() : [0, 0];
    stepMind(MD, dt, t, {
      alive: E.alive,
      busy: E.since < 1.6 || E.play > 0 || E.fade > 0.2 || E.mood === 'tired' || S.rest,
      mood: E.mood,
      L,
      yaw: E.yaw,
      camYaw: c[0],
      camPit: c[1],
      uses: () => usesKnown(E, S, GW),
    });
    E.rev = MD.rev.j >= 0 ? MD.rev : null;
    E.pondered = false;
    if (MD.flash >= 0) {
      const K = GW.K,
        c2 = Math.min(K - 1, Math.floor(MD.flash * K));
      GW.fire[c2] = Math.max(GW.fire[c2], 0.9);
    }
  }
  {
    const armed = E.alive && (ARMED.includes(E.form) || ((E.form === 'ideoform' || E.form === 'mine') && S.limbMode >= 1 && S.limbMode <= 3));
    if (armed) {
      const cd = camDir(),
        cy = Math.cos(E.yaw),
        sy = Math.sin(E.yaw),
        loc = (x, y, z) => [x * cy + z * sy, y, -x * sy + z * cy],
        vx = Math.cos(cd[0]) * Math.cos(cd[1]),
        vz = Math.sin(cd[0]) * Math.cos(cd[1]),
        B = [0, 0, 0];
      E.arms = null;
      stepArms(AR, dt, t, {
        L,
        mood: E.mood,
        still: E.since < 1.2 || MD.hold || E.fade > 0.43,
        base: (j) => limbBase(E.form, j, L, E, B).slice(),
        poi: [loc(vx, Math.sin(cd[1]), vz), [0, -1, 0], loc(E.goal[0] - E.x, E.goal[1] - E.y, E.goal[2] - E.z)],
      });
      E.arms = AR.a;
    } else {
      E.arms = null;
      AR.lead[0] = AR.lead[1] = AR.lead[2] = 0;
      AR.busy = 0;
    }
  }
}
