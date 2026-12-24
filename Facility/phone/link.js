// link.js: how old the picture is. Pure; the page asks it once a second, the tests move its clocks.
//   const K = createLink({ wall, mono })   K.opened() a new connection · K.got(serverAt) something came · K.broke() the connection fell
//   K.state()  wait (nothing yet) · live · late (reconnecting, or no sign for LATE ms) · lost (none for LOST ms)
//   K.age()    ms since the PC last confirmed the picture        K.pcNow()  the PC's clock, for "since"
// Two clocks, because a phone's wall clock can be set back and its steady clock can stand still while it sleeps: the larger age counts.
// A message that lay in a buffer is not fresh: how late it came, compared to the quickest one of this connection, is added to its age.
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else (root.VF = root.VF || {}).link = m; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LATE = 11e3, LOST = 25e3;      // the PC sends a sign every four seconds
  function createLink({ wall = () => Date.now(), mono = wall } = {}) {
    let quick = null, seen = null, up = false, at = 0;
    const age = () => (seen ? Math.max(0, wall() - seen.wall, mono() - seen.mono) + seen.late : Infinity);
    return {
      opened() { quick = null; },
      got(serverAt) { const lag = wall() - serverAt; if (quick == null || lag < quick) quick = lag; seen = { wall: wall(), mono: mono(), late: lag - quick }; at = serverAt; up = true; },
      broke() { up = false; },
      age, get at() { return at; },
      state() { if (!seen) return 'wait'; const a = age(); return a > LOST ? 'lost' : !up || a > LATE ? 'late' : 'live'; },
      pcNow: () => (quick == null ? wall() : wall() - quick),
    };
  }
  return { createLink, LATE, LOST };
});
