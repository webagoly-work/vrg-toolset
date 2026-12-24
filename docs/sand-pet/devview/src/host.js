// The Host: the animal as one compiled model, and the small engine that runs it.
// A host model (vrg-host-model v1) is data, not code: its body, the traits it was made with, its drives (inner
// states that rise and fall), the reactions that feed those drives from what it senses, its behaviours with the
// conditions under which each takes over, and the rules by which its drives re-set its own traits from moment to
// moment. That last part is why its reactions are not fixed: the same hand meets a different animal when it is
// tired, wary or bored. Nothing a drive does harms it: a drive only changes what it chooses, and every drive returns
// to its rest by itself.
// Plain functions and data, the same in the browser and in node. No randomness: the same senses give the same animal.

export const HOST = 'vrg-host-model';
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));

// What it can sense each moment. Every value is 0 to 1 unless said otherwise.
export const SENSES = {
  hand: 'a hand is in the room', near: 'how near the hand is (1 touching, 0 at the far wall)', open: 'the hand is open', grip: 'the hand is gripping',
  fast: 'how fast the hand moves', circling: 'a fingertip is going round', held: 'it is held', landed: 'it has just been set down',
  walking: 'how much it is walking', watched: 'the pointer is moving over the view',
};

// The prototype: an arctic fox. Rates are per second. A term is [sense or drive, weight]; "1" is a constant.
export function compile(body = {}) {
  return {
    format: HOST, version: 1, id: 'arctic-fox-p1', name: 'Arctic fox, prototype 1', made: '2026-12-24',
    about: 'A prototype animal host: a body, twelve traits, six drives, nine behaviours. Its reactions are worked out from its drives each moment.',
    body: { species: 'Vulpes lagopus', gait: 'lateral walk, four legs', parts: ['body', 'head', 'tail', 'fore left', 'fore right', 'hind left', 'hind right'], ...body },
    traits: { curiosity: 10, alertness: 10, playfulness: 10, calm: 10, wanderlust: 10, boldness: 10, pace: 10, stride: 10, swing: 10, lift: 10, bounce: 10, tail: 10 },
    // rest: where it settles when nothing feeds it. back: how fast it returns there.
    drives: {
      energy: { rest: 0.85, back: 0.012, note: 'spent by walking, regained standing and asleep' },
      trust: { rest: 0.55, back: 0.004, note: 'grows with a gentle hand, shrinks when grabbed or spun; slow both ways' },
      arousal: { rest: 0.1, back: 0.35, note: 'a start: sudden or fast things; gone in seconds' },
      interest: { rest: 0.3, back: 0.06, note: 'drawn by something new; wears off as it gets used to it' },
      boredom: { rest: 0.2, back: 0.0, note: 'rises while nothing happens; anything happening empties it' },
      dizzy: { rest: 0, back: 0.22, note: 'from being turned round' },
    },
    // what it senses feeds its drives: drive += rate × sense × dt (for each term, the senses multiplied)
    reactions: [
      { drive: 'energy', rate: -0.004, of: ['walking'], note: 'walking tires, slowly' },
      { drive: 'energy', rate: 0.05, of: ['asleep'], note: 'sleep restores' },
      { drive: 'arousal', rate: 2.2, of: ['hand', 'fast', 'near'], note: 'a fast hand close by startles' },
      { drive: 'arousal', rate: 0.9, of: ['appeared'], note: 'so does a hand from nowhere' },
      { drive: 'arousal', rate: 1.4, of: ['grabbed'], note: 'and being taken up' },
      { drive: 'interest', rate: 0.5, of: ['hand'], note: 'a hand is interesting' },
      { drive: 'interest', rate: 0.25, of: ['watched'], note: 'so is being watched' },
      { drive: 'interest', rate: -0.10, of: ['hand', 'habit'], note: 'until it has seen enough of it' },
      { drive: 'trust', rate: 0.015, of: ['hand', 'open', 'near', 'calmHand'], note: 'an open, quiet hand close by earns trust' },
      { drive: 'trust', rate: 0.012, of: ['held', 'calmHand'], note: 'being held gently earns a little' },
      { drive: 'trust', rate: -0.30, of: ['grabbed', 'wary'], note: 'being grabbed while wary costs trust' },
      { drive: 'trust', rate: -0.02, of: ['circling', 'dizzyNow'], note: 'being spun dizzy costs a little' },
      { drive: 'trust', rate: -0.05, of: ['held', 'fast'], note: 'being shaken about costs some' },
      { drive: 'dizzy', rate: 0.5, of: ['circling'], note: 'turning makes dizzy' },
      { drive: 'boredom', rate: 0.012, of: ['quiet'], note: 'nothing happening bores' },
      { drive: 'boredom', rate: -0.5, of: ['hand'], note: 'company ends boredom' },
      { drive: 'boredom', rate: -0.08, of: ['playing'], note: 'play uses it up' },
    ],
    // each behaviour's pull is the sum of its terms (needs: it cannot run without that sense); the strongest takes over,
    // with a little stickiness for the one running
    behaviours: [
      { key: 'held', note: 'in the hand: still, watching the one who holds it', needs: 'held', pull: [['1', 9]] },
      { key: 'sleep', note: 'eyes shut, standing; until rested', pull: [['tired', 3.2], ['arousal', -4], ['hand', -1.2]], until: ['energy', 0.8] },
      { key: 'steady', note: 'dizzy: it stands and finds its feet', pull: [['dizzy', 3.2]] },
      { key: 'away', note: 'keeps its distance from the hand', needs: 'hand', pull: [['wary', 2.6], ['arousal', 1.6], ['near', 0.6], ['1', -0.2]] },
      { key: 'come', note: 'walks up to the hand', needs: 'hand', pull: [['handOpen', 0.8], ['trust', 1.1], ['interest', 0.9], ['arousal', -1.5], ['tired', -0.6], ['1', -0.5]] },
      { key: 'watch', note: 'stands and looks at the hand', needs: 'hand', pull: [['1', 1.05], ['interest', 0.3]] },
      { key: 'play', note: 'runs its round fast, hops', pull: [['boredom', 2.4], ['energy', 0.6], ['hand', -2], ['1', -1.55]] },
      { key: 'rest', note: 'stands a while', pull: [['tired', 1.4], ['1', 0.1]] },
      { key: 'patrol', note: 'walks its round of the room', pull: [['1', 0.62], ['energy', 0.25]] },
    ],
    // its traits, re-set from its drives each moment: trait × (1 + sum of weight × (drive − the drive's rest)), kept within 0.2 to 2 times
    selfSetting: [
      { trait: 'pace', by: [['energy', 0.9], ['arousal', 0.8], ['dizzy', -0.9]] },
      { trait: 'calm', by: [['energy', -1.1], ['arousal', -0.9]] },
      { trait: 'curiosity', by: [['interest', 1.2], ['trust', 0.9]] },
      { trait: 'alertness', by: [['arousal', 1.6], ['energy', 0.5]] },
      { trait: 'playfulness', by: [['boredom', 1.6], ['energy', 0.8], ['arousal', -0.6]] },
      { trait: 'boldness', by: [['trust', 0.9], ['arousal', -0.7]] },
      { trait: 'wanderlust', by: [['boredom', 1.0], ['energy', 0.5]] },
      { trait: 'tail', by: [['arousal', 1.4], ['interest', 0.8], ['boredom', 0.5]] },
      { trait: 'bounce', by: [['boredom', 0.9], ['arousal', 0.6], ['energy', 0.5]] },
      { trait: 'lift', by: [['energy', 0.5], ['dizzy', -0.5]] },
    ],
    // what each behaviour asks of the body. pace: times its own; goal: where it goes; eyes: 0 open … 1 shut
    acts: {
      held: { goal: 'none', pace: 0, look: 'viewer' }, sleep: { goal: 'none', pace: 0, eyes: 1, look: 'down' }, steady: { goal: 'none', pace: 0, sway: 1, look: 'down' },
      away: { goal: 'far', pace: 1.5, look: 'hand' }, come: { goal: 'hand', pace: 1, look: 'hand' }, watch: { goal: 'none', pace: 0, look: 'hand' },
      play: { goal: 'round', pace: 2.1, hops: 3, look: 'ahead' }, rest: { goal: 'none', pace: 0, look: 'pointer' }, patrol: { goal: 'round', pace: 1, look: 'pointer' },
    },
  };
}

// A model as it must be to run. Returns the reason it is refused, or null.
export function refuse(m) {
  if (!m || m.format !== HOST) return `not a ${HOST} file`;
  if (m.version !== 1) return `a ${HOST} of a version this page does not know`;
  const drives = m.drives && Object.keys(m.drives);
  if (!drives || !drives.length) return 'a host with no drives';
  for (const k of drives) if (!(m.drives[k].rest >= 0 && m.drives[k].rest <= 1 && m.drives[k].back >= 0)) return `drive ${k} has no rest to return to`;
  if (!Array.isArray(m.behaviours) || !m.behaviours.length) return 'a host with no behaviours';
  for (const b of m.behaviours) if (!m.acts || !m.acts[b.key]) return `behaviour ${b.key} does nothing`;
  if (!m.behaviours.some((b) => !b.needs)) return 'a host with nothing to do when it senses nothing';
  for (const r of m.reactions || []) if (!m.drives[r.drive] || !Number.isFinite(r.rate)) return 'a reaction that feeds no drive';
  for (const s of m.selfSetting || []) if (!(s.trait in (m.traits || {}))) return `a self-setting rule for a trait it has not: ${s.trait}`;
  return null;
}

// Run a model. step(dt, senses) moves its inner state on and returns what it does now:
//   { behaviour, since, act, drives, why }   why: each behaviour's pull this moment, strongest first
// trait(key, base) gives a trait as its drives have set it for now (base: the value on the wheel, 0 to 20).
export function host(model) {
  const no = refuse(model);
  if (no) throw new Error(no);
  const d = Object.fromEntries(Object.entries(model.drives).map(([k, v]) => [k, v.rest]));
  let behaviour = 'patrol', since = 0, clock = 0, habit = 0, hadHand = false, wasHeld = false, quiet = 0, why = [];
  const value = (name, s) => {
    if (name === '1') return 1;
    if (name in d) return d[name];
    return s[name] || 0;
  };
  function step(dt, senses = {}) {
    dt = clamp(dt, 0, 0.25);
    clock += dt;
    const s = { ...senses };
    // what it works out from its senses and its own state
    const once = 1 / Math.max(dt, 1e-3); // a thing that happens at one moment: its whole rate is given in that one step
    s.appeared = s.hand && !hadHand ? once * clamp((s.near || 0) * 1.5) : 0; // when a hand comes from nowhere, the more the nearer
    s.grabbed = s.held && !wasHeld ? once : 0; // at the moment it is taken up
    s.calmHand = 1 - clamp((s.fast || 0) * 1.5);
    s.wary = clamp((0.5 - d.trust) * 2.4);
    s.tired = clamp((0.45 - d.energy) * 3);
    s.handOpen = (s.hand || 0) * (s.open || 0);
    s.dizzyNow = clamp(d.dizzy * 2);
    s.asleep = behaviour === 'sleep' ? 1 : 0;
    s.playing = behaviour === 'play' ? 1 : 0;
    habit = clamp(habit + (s.hand ? dt / 25 : -dt / 40)); // it gets used to a hand that stays, and forgets when it has gone
    s.habit = habit;
    quiet = s.hand || s.held || (s.watched || 0) > 0.5 ? 0 : quiet + dt;
    s.quiet = clamp(quiet / 20);
    hadHand = !!s.hand;
    wasHeld = !!s.held;
    // drives: fed by reactions, then drawn back toward rest
    for (const r of model.reactions) d[r.drive] += r.rate * r.of.reduce((a, n) => a * value(n, s), 1) * dt;
    for (const k in d) {
      const spec = model.drives[k];
      // asleep, energy is not pulled to its rest from above; awake and resting, it creeps back up
      d[k] = clamp(d[k] + (spec.rest - d[k]) * spec.back * dt * (k === 'energy' && behaviour !== 'rest' && behaviour !== 'sleep' && d[k] < spec.rest ? 0.25 : 1));
    }
    // behaviours: the strongest pull wins; the one running gets a little extra, and one with an "until" keeps on until it is met
    const pulls = model.behaviours.map((b) => [b.key, b.needs && !value(b.needs, s) ? -99 : b.pull.reduce((a, [n, w]) => a + w * value(n, s), 0) + (b.key === behaviour ? 0.18 : 0)]);
    const now = model.behaviours.find((b) => b.key === behaviour);
    const bound = now && now.until && d[now.until[0]] < now.until[1] && !s.held && d.arousal < 0.6;
    const best = pulls.reduce((a, p) => (p[1] > a[1] ? p : a));
    if (!bound && best[0] !== behaviour) ((behaviour = best[0]), (since = clock));
    why = pulls.sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(v * 100) / 100]);
    return out();
  }
  const out = () => ({ behaviour, since: clock - since, act: model.acts[behaviour], drives: { ...d }, why });
  return {
    model, step,
    get state() { return out(); },
    trait(key, base) {
      const rule = (model.selfSetting || []).find((r) => r.trait === key);
      if (!rule) return base;
      return base * clamp(1 + rule.by.reduce((a, [n, w]) => a + w * (d[n] - model.drives[n].rest), 0), 0.2, 2);
    },
    // for a look at another moment: its drives set by hand
    set(drives) { for (const k in drives) if (k in d) d[k] = clamp(drives[k]); },
  };
}
