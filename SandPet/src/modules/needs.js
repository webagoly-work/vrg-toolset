import { clamp } from './util.js';
// needs: three slow meters, each 0 (empty) to 1 (met). They pick the entity's mood, and the mood picks what it does.
// Nothing here punishes: an empty need changes behaviour and slows growth, it never harms.
export const NEEDS = ['attention', 'rest', 'curiosity'];
export const LABEL = { attention: 'Attention', rest: 'Rest', curiosity: 'Curiosity' };
// change per hour, by what it is doing: awake and active, resting (asleep while you watch), or away (the page is closed)
export const RATE = {
  active: { attention: -1 / 16, rest: -1 / 0.6, curiosity: -1 / 8 },
  resting: { attention: -1 / 16, rest: 12, curiosity: -1 / 8 },
  away: { attention: -1 / 16, rest: 1, curiosity: -1 / 8 },
};
export const newNeeds = () => ({ attention: 0.8, rest: 0.9, curiosity: 0.7 });
export function driftNeeds(n, hours, doing) {
  const r = RATE[doing] || RATE.active;
  for (const k of NEEDS) n[k] = clamp((n[k] == null ? 0.5 : n[k]) + r[k] * hours, 0, 1);
  return n;
}
// what a care action gives: changes to needs, a little growth (xp, in steps) and joy (0..1, a short glow)
export const CARE = {
  stroke: { attention: 0.3, xp: 0.02, joy: 1 },
  feed: { attention: 0.1, curiosity: 0.15, xp: 0.06, joy: 0.7 },
  play: { curiosity: 0.45, attention: 0.15, rest: -0.12, xp: 0.03, joy: 1 },
  swirl: { curiosity: 0.25, attention: 0.1, xp: 0.01, joy: 0.5 },
};
export function care(n, what) {
  const c = CARE[what];
  if (!c) return null;
  for (const k of NEEDS) if (c[k]) n[k] = clamp(n[k] + c[k], 0, 1);
  return c;
}
export const meanNeed = (n) => (n.attention + n.rest + n.curiosity) / 3;
// mood: tired wins (it must rest), then lonely, then bored; joy shows on top of a content mood only. Tired holds until rested (pass the last mood).
export function moodOf(n, joy, last) {
  if (n.rest < 0.2 || (last === 'tired' && n.rest < 0.85)) return 'tired';
  if (n.attention < 0.3) return 'lonely';
  if (n.curiosity < 0.3) return 'bored';
  return joy > 0.4 ? 'joyful' : 'content';
}
export const MOOD = { tired: 'tired, resting', lonely: 'wants company', bored: 'restless', joyful: 'delighted', content: 'content' };
// how fast it grows, from how well it is kept: half speed with every need empty, full speed with every need met
export const growthRate = (n) => 0.5 + 0.5 * meanNeed(n);
