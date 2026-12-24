// move: how the creature gets where day.js means it to go. It steers at its goal by its step's speed (slow just after a change
// of form, in pulses as a medusa, hardly at all while it thinks), its arms draw it where they agree, it turns to face the way it
// goes, pitches as a fish or a bat does, and stays in the glass. It banks into a turn, and now and then rolls round its own length.
//
// E is the creature's state. w: S (cube), MD (hold, kick), JS (freeze), AR (lead), medC (the medusa's pulse), RM, rnd.
export function stepMove(E, dt, w) {
  const { S, MD, JS, AR, medC, RM } = w,
    s = E.st;
  E.inv = s.inv ? 1 : 0;
  E.hang += ((s.hang ? 1 : 0) - E.hang) * Math.min(1, dt * 3);
  E.strand = Math.max(0.03, (0.96 - E.y) / 1.5 - 0.06);
  let dx = E.goal[0] - E.x,
    dy = E.goal[1] - E.y,
    dz = E.goal[2] - E.z;
  const d = Math.hypot(dx, dy, dz) || 1,
    m = E.since;
  let sp = s.sp * Math.min(1, d * 6) * (m < 0.3 ? 2.4 : m < 1.3 ? 0.35 : 1);
  if (E.form === 'medusa') sp *= 0.3 + 2.3 * medC;
  if (E.mood === 'bored') sp *= 1.5;
  if (RM) sp *= 0.6;
  if (MD.hold || JS.freeze) sp *= 0.06;
  sp *= 1 + 0.8 * MD.kick;
  if (E.arms) {
    const cy = Math.cos(E.yaw),
      sy = Math.sin(E.yaw),
      g = 0.16 * (MD.hold ? 0 : 1);
    dx = (dx / d) * sp + (AR.lead[0] * cy - AR.lead[2] * sy) * g;
    dy = (dy / d) * sp + AR.lead[1] * g;
    dz = (dz / d) * sp + (AR.lead[0] * sy + AR.lead[2] * cy) * g;
    sp = 1;
  } else {
    dx /= d;
    dy /= d;
    dz /= d;
  }
  const a = Math.min(1, dt * 3);
  E.vx += (dx * sp - E.vx) * a;
  E.vy += (dy * sp - E.vy) * a;
  E.vz += (dz * sp - E.vz) * a;
  E.x += E.vx * dt;
  E.y += E.vy * dt;
  E.z += E.vz * dt;
  const v = Math.hypot(E.vx, E.vz);
  E.walk += ((s.walk ? Math.min(1, v * 8) : 0) - E.walk) * Math.min(1, dt * 4);
  if (v > 0.03) {
    let dy2 = Math.atan2(E.vz, E.vx) - E.yaw;
    dy2 = Math.atan2(Math.sin(dy2), Math.cos(dy2));
    E.yaw += dy2 * Math.min(1, dt * 4);
  }
  const pt = E.form === 'fish' || E.form === 'aurora' || E.form === 'bat' ? Math.max(-0.7, Math.min(0.7, Math.atan2(E.vy, v + 0.05) * 0.7)) : 0;
  E.pitch += (pt - E.pitch) * Math.min(1, dt * 3);
  if (S.cube) {
    E.x = Math.max(-0.8, Math.min(0.8, E.x));
    E.z = Math.max(-0.8, Math.min(0.8, E.z));
    E.y = Math.max(-0.9, Math.min(0.86, E.y));
  }
}
// the bank and the roll
export function stepRoll(E, dt, w) {
  const { MD, rnd } = w,
    rr = (a, b) => a + rnd() * (b - a),
    sp3 = Math.hypot(E.vx, E.vy, E.vz);
  const turn = dt > 0 ? Math.atan2(Math.sin(E.yaw - (E.yaw0 || 0)), Math.cos(E.yaw - (E.yaw0 || 0))) / dt : 0;
  E.yaw0 = E.yaw;
  const can = E.alive && !E.inv && E.hang < 0.3 && !(E.st && (E.st.ground || E.st.float)) && E.form !== 'spider';
  E.bank = (E.bank || 0) + ((can ? Math.max(-0.6, Math.min(0.6, turn * 0.35)) : 0) - (E.bank || 0)) * Math.min(1, dt * 3);
  E.nRoll = (E.nRoll == null ? 12 : E.nRoll) - dt * (E.mood === 'joyful' ? 2.5 : E.mood === 'content' ? 1 : 0);
  if (can && E.nRoll <= 0 && !(E.rollT > 0) && sp3 > 0.15 && !MD.hold) {
    E.nRoll = rr(14, 34);
    E.rollT = 1.25;
    E.rollDir = rnd() < 0.5 ? -1 : 1;
  }
  if (E.rollT > 0) {
    E.rollT -= dt;
    const q = 1 - Math.max(0, E.rollT) / 1.25;
    E.roll = E.rollDir * 6.28319 * (q * q * (3 - 2 * q));
  } else E.roll = 0;
}
