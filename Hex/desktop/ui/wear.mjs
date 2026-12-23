// wear.mjs: puts the look on. A slider under the hand makes more steps than there are frames, and every step used to cost two mixes, all
// the values and a message to each feature page. So: one look per frame, only what changed is written, and the pages hear of it a few
// times a second while the hand moves, and at once when it lets go.
//   look(mix) → { tokens, specks }, or null when there is none      put([[name, value], …], specks)      tell()   the pages are told
export function createWardrobe({ look, put, tell, frame = f => requestAnimationFrame(f), pause = 250 }) {
  let worn = { tokens: {}, specks: null }, want = null, asked = false, timer = 0;
  function dress(mix) {
    const next = look(mix);
    if (!next) return;
    const changed = Object.entries(next.tokens).filter(([k, v]) => worn.tokens[k] !== v);
    worn = next;
    put(changed, next.specks);
  }
  const send = () => { clearTimeout(timer); timer = 0; tell(); };
  return {
    worn: () => worn,
    // one step of a hand that is still moving
    step(mix) {
      want = mix;
      if (asked) return;
      asked = true;
      frame(() => {
        asked = false;
        if (!want) return;                                          // settled meanwhile
        const m = want; want = null;
        dress(m);
        timer ||= setTimeout(send, pause);
      });
    },
    // this is the one
    settle(mix) { want = null; dress(mix); send(); },
  };
}
