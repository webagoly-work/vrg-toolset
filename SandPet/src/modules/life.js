import { clamp } from './util.js';
import { newNeeds, driftNeeds, growthRate, NEEDS } from './needs.js';
import { levelOf, MAXLV } from './growth.js';
// life: the record that is saved, the fade clock, and what happened while the page was closed.
export const FORMAT = 'vrg-sandpet-life',
  VERSION = 2,
  FADE_DAYS = 14,
  DAY = 864e5,
  STEP_DAYS = 1; // one growth step per well-kept day
export const newLife = (now) => ({ born: now, attended: now, alive: true, skip: 0, xp: 7, needs: newNeeds(), diary: [] });
export const fadeOf = (life, now) => clamp(((now - life.attended) / DAY + (life.skip || 0)) / FADE_DAYS, 0, 1);
export const STAGES = [
  [0, 'Corporeal'],
  [0.2, 'Irrational'],
  [0.43, 'Incorporeal'],
  [0.75, 'Falling apart'],
];
export const stageOf = (f) => {
  let n = STAGES[0][1];
  for (const s of STAGES) if (f >= s[0]) n = s[1];
  return n;
};
export const dumpLife = (life, now) => ({
  format: FORMAT,
  version: VERSION,
  born: life.born,
  attended: life.attended,
  alive: life.alive,
  xp: life.xp,
  needs: { ...life.needs },
  diary: life.diary.slice(-20),
  seen: now,
});
// read a saved record (version 1 or 2). Anything else is refused: the caller starts a new life.
export function readLife(o, now) {
  if (!o || o.format !== FORMAT || (o.version !== 1 && o.version !== 2) || !(o.born > 0)) return null;
  const life = newLife(now);
  life.born = o.born;
  life.attended = o.attended > 0 ? o.attended : now;
  life.alive = o.alive !== false;
  life.xp = clamp(+o.xp || 0, 0, MAXLV - 0.001);
  if (o.needs) for (const k of NEEDS) if (typeof o.needs[k] === 'number') life.needs[k] = clamp(o.needs[k], 0, 1);
  if (Array.isArray(o.diary)) life.diary = o.diary.filter((d) => d && typeof d.what === 'string').slice(-20);
  life.away = o.seen > 0 ? away(life, o.seen, now) : null;
  return life;
}
// the time it spent with the page closed: needs drift, it grows only while it is not yet fading (the first 2.8 days), and it may have dissolved
export function away(life, seen, now) {
  const hours = Math.max(0, (now - seen) / 36e5);
  if (hours < 0.05) return null;
  const before = { level: levelOf(life.xp), fade: fadeOf(life, seen), alive: life.alive, needs: { ...life.needs } };
  if (life.alive) {
    const kept = Math.max(0, Math.min(hours, 0.2 * FADE_DAYS * 24 - Math.max(0, (seen - life.attended) / 36e5)));
    life.xp = clamp(life.xp + (kept / 24 / STEP_DAYS) * growthRate(life.needs), 0, MAXLV - 0.001);
    driftNeeds(life.needs, hours, 'away');
    if (fadeOf(life, now) >= 1) life.alive = false;
  }
  return { hours, before, after: { level: levelOf(life.xp), fade: fadeOf(life, now), alive: life.alive } };
}
// a plain sentence about the time away. No blame in it.
export function awayText(a) {
  if (!a) return '';
  const h = a.hours,
    span = h < 1 ? Math.round(h * 60) + ' minutes' : h < 48 ? Math.round(h) + ' hours' : Math.round(h / 24) + ' days',
    p = [];
  if (!a.before.alive) return 'It slept in the sand for ' + span + '.';
  if (!a.after.alive) return 'You were away ' + span + '. It came apart and sleeps in the sand; a swirl will wake it.';
  p.push('it rested');
  if (a.after.level > a.before.level) p.push('grew to step ' + a.after.level);
  if (a.after.fade >= 0.43) p.push('thinned to a vapour');
  else if (a.after.fade >= 0.2) p.push('grew a little strange');
  return 'You were away ' + span + ': ' + p.join(', ') + '.';
}
export function note(life, now, what) {
  life.diary.push({ t: now, what });
  if (life.diary.length > 20) life.diary.splice(0, life.diary.length - 20);
}
