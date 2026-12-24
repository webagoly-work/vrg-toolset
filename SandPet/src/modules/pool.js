// pool: one mass of grains. The bed's grains and the creature's are the same grains: what the creature's body holds was taken out
// of the bed, and what it sheds goes back into the bed where it lands. The engine's count n is the whole pool; the bed holds
// n - held of them. Where the bed's grains are coarser than the creature's, one bed grain is worth several of its grains (worth).
// The creature's side says two things each frame: how many bed grains it holds (world.held), and where grains it shed came to
// rest (world.gave, a queue the engine takes from). The engine's side keeps the count true, a few grains a step.
export const POOL_SHARE = 0.25; // a whole body is at most this share of the pool
export const POOL_GIVE = 16; // grains the bed can be given in one step
// how many of the creature's grains one bed grain makes: 1 where the pool is large enough, more for a coarse bed
export const worthOf = (bodyN, bedN) => Math.max(1, Math.ceil(bodyN / (POOL_SHARE * Math.max(1, bedN))));
// the bed grains a body of `out` grains holds
export const heldOf = (out, worth, bedN) => Math.max(0, Math.min(Math.floor(bedN / 2), Math.round(out / worth)));
export const newPool = () => ({ active: -1 });
// one step's plan for a bed of n grains: { active0, active, give, first }. The bed had active0 grains and has `active` after it:
// fewer means the highest-numbered are taken out; more means grains come back, each at a place in `give`.
// o: maxTake, maxGive, spot() (where a grain comes back when no landing place is waiting). A new bed (first) gives up the
// creature's whole share at once.
export function poolPlan(P, n, w, o = {}) {
  const target = n - Math.max(0, Math.min(Math.floor(n / 2), Math.round(w.held || 0))),
    first = P.active < 0,
    a0 = first ? n : P.active,
    q = w.gave || [];
  let a = a0;
  if (target < a0) a = first ? target : Math.max(target, a0 - (o.maxTake || 16));
  else if (target > a0) a = Math.min(target, a0 + (o.maxGive || POOL_GIVE));
  const give = [];
  for (let i = a0; i < a; i++) give.push(q.length ? q.shift() : o.spot ? o.spot() : [0, 0, 0]);
  // places nobody will come back to (the body took them again before they were needed) are forgotten
  if (a <= a0 && q.length > 48) q.splice(0, q.length - 48);
  P.active = a;
  return { active0: a0, active: a, give, first };
}
