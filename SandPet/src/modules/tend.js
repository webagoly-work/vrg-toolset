// tend: its keeping. What the owner does for it (a stroke, a feed, play, rest), how its needs drift and give its mood, and its
// fading: unattended it fades, and at the end it falls apart into the sand and sleeps there, until the cube is shaken or it is
// touched enough to wake. Nothing is lost by sleeping but its form.
//
// E is the creature's state, life its record. w: S (settings), MD (its mind), GW (growth), camDir() ([yaw, pitch] to the viewer),
// floorY(x, z), flag(name) (tells the page: 'dirty' the panel is stale, 'save' the life should be saved, 'skipReset').
import { fadeOf, note } from './life.js';
import { startle } from './mind.js';
import { care, driftNeeds, moodOf } from './needs.js';
// care: each act moves its needs, gives a little growth and resets the fade clock. Asleep, a touch only stirs it.
export function tend(E, life, what, now, w) {
  const { S, MD, GW, camDir, flag } = w;
  if (!E.alive) {
    E.pres = Math.min(1, E.pres + 0.34);
    return;
  }
  if (what === 'stroke') E.greet = 0.3; // touched kindly: it waves back (spider.js)
  const fresh = E.joy < 0.3,
    c = care(life.needs, what);
  if (!c) return;
  if (fresh) life.xp = Math.min(24.999, life.xp + c.xp);
  life.attended = now;
  life.skip = 0;
  flag('skipReset');
  E.joy = Math.max(E.joy, c.joy);
  note(life, now, what);
  if (what === 'stroke') {
    const c = camDir();
    startle(MD, c[0], c[1]);
  }
  if (what === 'feed') {
    E.fed = 1;
    for (let k = 0; k < GW.K; k++) GW.charge[k] = 1;
  }
  if (what === 'play') {
    E.play = 7;
    E.playT = 0;
    S.rest = false;
  }
  flag('save');
  flag('dirty');
}
// its needs drift with what it is doing, and give its mood; swirling the cube is company
export function stepNeeds(E, life, dt, energy, w) {
  const { S, flag } = w;
  const resting = E.mood === 'tired' || S.rest;
  driftNeeds(life.needs, dt / 3600, !E.alive ? 'away' : resting ? 'resting' : 'active');
  E.mood = E.alive ? moodOf(life.needs, E.joy, E.mood) : '';
  if (E.mood === 'tired') E.play = 0;
  if (S.rest && life.needs.rest > 0.98) {
    S.rest = false;
    flag('dirty');
  }
  if (energy > 0.25 && S.cube && E.alive) {
    E.swT += dt;
    if (E.swT > 2) {
      E.swT = 0;
      care(life.needs, 'swirl');
      E.joy = Math.max(E.joy, 0.5);
    }
  }
}
// its fading, its sleep in the sand and its waking. energy is how hard the cube is being moved. Returns the height it rests at.
export function stepFade(E, life, dt, now, energy, w) {
  const { S, floorY, flag } = w;
  const ft = fadeOf(life, now);
  E.fade += Math.max(-dt * 0.6, Math.min(dt * 0.35, ft - E.fade));
  const restY = S.cube ? floorY(0, 0) + 0.05 : -1.56;
  if (!E.alive) {
    E.pres = Math.max(0, Math.min(1, E.pres + dt * (energy * 0.3 - 0.02)));
    E.x = 0;
    E.y = restY;
    E.z = 0;
    if (E.pres >= 0.97) {
      E.alive = life.alive = true;
      life.born = now;
      tend(E, life, 'stroke', now, w);
      E.fade = 0;
      E.pres = 0;
      E.form = 'ideoform';
      E.since = 0.9;
      E.kind = '';
      E.vy = 0.3;
    }
  } else if (E.fade >= 0.999) {
    E.alive = life.alive = false;
    flag('save');
  }
  return restY;
}
