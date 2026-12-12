// Kézjel teszter · Edzés (WP M76): training packs, the fine-tuning loop.
//   1. pick a pack (built-in, or a round-N pack analyze.js wrote) and start it: its settings go on top of yours
//   2. the stage prompts each task (get ready -> now -> tick); the hand skeleton is recorded the whole time
//   3. download the session (vrg-kezjel-session v1: frames + events + windows + results + settings) and send it
//   4. node Mobile/gesture/analyze.js <session.json> replays it through these same detectors, sweeps the
//      thresholds, and writes a report plus the next round's pack (vrg-kezjel-pack v1) -> load it here, repeat.
// A task: { id, title, prompt, kind: 'event' | 'state' | 'none', expect: [patterns], avoid: [patterns], reps, dur,
// pre, cfg (overrides for this task only), tune: [threshold keys the analyser may sweep] }.
//   event  hit when an expected bus event comes in the window (latency = its time from 'now')
//   state  hit when an expected state ('pose:FIST', 'att:phone', 'mode:DIRECT', ...) holds for 60% of the window
//   none   a rest: every actionable event in it is a false positive; hit = none came
{
  'use strict';
  const A = window.__kezjelTester, { T, mods, bus, C } = A, $ = (id) => document.getElementById(id), esc = A.esc;
  const PACK = 'vrg-kezjel-pack', SESS = 'vrg-kezjel-session', RES = 'vrg-kezjel-pack-results';
  const QUIET = ['pose:*', 'att:*', 'knob:grab', 'knob:release', 'mode:POINTER', 'mode:NONE', 'motion:?', 'shape:?', 'pinch:amb', 'combo:timeout', 'wake:*', 'mr:place', 'mr:ring3', 'mr:dial'];
  const t_ = (id, title, prompt, expect, o) => Object.assign({ id, title, prompt, kind: 'event', expect, reps: 3, dur: 3000 }, o || {});
  const st_ = (id, title, prompt, expect, o) => t_(id, title, prompt, expect, Object.assign({ kind: 'state', reps: 2, dur: 2500 }, o));
  const rest = (id, title, prompt, dur) => ({ id, title, prompt, kind: 'none', expect: [], reps: 1, dur });
  const BUILTIN = [
    { id: 'alap', title: 'Alapok: pózok, csippentések, ujjsor, csettintés', demo: 'voc', round: 1,
      about: 'A szókincs alja: mennyire tisztán válnak szét a csippentések, és mennyi téves jel jön nyugalomban.',
      settings: { mods: { pose: true, pinch: true, row: true, snap: true } },
      tasks: [
        st_('open', 'Nyitott kéz', 'Nyitott tenyér, ujjak lazán a kamera felé.', ['pose:OPEN']),
        st_('point', 'Mutatás', 'Csak a mutatóujj kint, a többi behajlítva.', ['pose:POINT']),
        st_('fist', 'Ököl', 'Zárt ököl.', ['pose:FIST']),
        t_('pi', 'Mutatóujj-csippentés', 'Hüvelyk a mutató hegyére, majd engedd el. Egyszer.', ['pinch:pi'], { avoid: ['pinch:pm', 'pinch:p3', 'pinch:pr'], reps: 4, tune: ['pinch.on', 'pinch.apart'] }),
        t_('pm', 'Középső-csippentés', 'Hüvelyk a középső ujj hegyére, majd engedd el.', ['pinch:pm'], { avoid: ['pinch:pi', 'pinch:p3', 'pinch:pr'], reps: 4, tune: ['pinch.on', 'pinch.apart'] }),
        t_('pr', 'Gyűrűs-csippentés', 'Hüvelyk a gyűrűsujj hegyére, majd engedd el.', ['pinch:pr'], { avoid: ['pinch:pi', 'pinch:pm', 'pinch:p3'], tune: ['pinch.on', 'pinch.apart'] }),
        t_('p3', 'Három ujj', 'Hüvelyk, mutató és középső hegye egy pontba.', ['pinch:p3'], { avoid: ['pinch:pi', 'pinch:pm'], reps: 4, tune: ['pinch.p3'] }),
        t_('row4', 'Négy ujjhegy sorban', 'Négy nyújtott ujj a lencse felé, a hegyek egy vízszintes vonalban.', ['row:4'], { tune: ['row.straight', 'row.toward', 'row.q4'] }),
        t_('row5', 'Öt ujjhegy sorban', 'Ugyanaz, a hüvelyk is beáll a sorba.', ['row:5'], { avoid: ['row:4'], tune: ['row.q5', 'row.straight'] }),
        t_('snap', 'Csettintés', 'Csettints egyet (a mikrofont a Szókincs fülön kapcsolhatod).', ['snap:*'], { reps: 4, tune: ['snap.arm', 'snap.win', 'snap.open'] }),
        rest('rest', 'Nyugalom', 'Tedd a kezed az egérre, mozgasd, gépelj egy kicsit. Itt minden jelzés téves.', 8000),
      ] },
    { id: 'teker', title: 'Tekerő, gyűrűfogás, oldalsáv', demo: 'main', round: 1,
      about: 'A forgatás két fogással, és a tájolás: ugyanaz a karom oldalra fordítva már nem tekerő.',
      settings: { mods: { knob: true, orient: true } },
      tasks: [
        t_('kr', 'Tekerés jobbra (karom)', 'Fogd meg a képzeletbeli gombot négy félig hajlított ujjal, tekerd jobbra, engedd el.', ['knob:turn+'], { cfg: { knob: { grip: 'claw' } }, dur: 3500, tune: ['claw.min', 'claw.max', 'knob.grab', 'knob.min'] }),
        t_('kl', 'Tekerés balra (karom)', 'Ugyanaz, balra.', ['knob:turn-'], { cfg: { knob: { grip: 'claw' } }, dur: 3500, tune: ['claw.min', 'claw.max', 'knob.grab'] }),
        t_('rr', 'Tekerés jobbra (gyűrű)', 'Három kinyújtott ujj hegye egy gyűrűn (hüvelyk, mutató, középső), tekerd jobbra.', ['knob:turn+'], { cfg: { knob: { grip: 'ring3' } }, dur: 3500, tune: ['mr.ring.min', 'mr.ring.max', 'mr.ring.eq', 'mr.ring.out'] }),
        t_('rl', 'Tekerés balra (gyűrű)', 'Ugyanaz, balra.', ['knob:turn-'], { cfg: { knob: { grip: 'ring3' } }, dur: 3500, tune: ['mr.ring.min', 'mr.ring.max', 'mr.ring.eq'] }),
        t_('sbo', 'Oldalsáv be', 'Fordítsd oldalra a csuklód, karom, és húzd be a sávot a képernyő széléről.', ['sidebar:open'], { dur: 4000, tune: ['ori.n', 'ori.sidebar'] }),
        t_('sbc', 'Oldalsáv ki', 'Ugyanígy told vissza a szélre.', ['sidebar:closed'], { dur: 4000, tune: ['ori.n', 'ori.sidebar'] }),
        st_('dir', 'Irányjelzés', 'Nyitott tenyér a kamera felé, lassan mozgasd egy irányba.', ['mode:DIRECT'], { tune: ['ori.n'] }),
        rest('rest', 'Nyugalom', 'Egér, billentyűzet, egy korty kávé.', 8000),
      ] },
    { id: 'pocc', title: 'Pöccintések és kombók', demo: 'voc', round: 1,
      about: 'A négy irány csuklóval és ujjal, és két teljes kombó (mint a Rocket League gyorsüzenetei).',
      settings: { mods: { flick: true, pinch: true } },
      tasks: [
        ...[['↑', 'fel'], ['→', 'jobbra'], ['↓', 'le'], ['←', 'balra']].map(([d, hu]) => t_('w' + hu, `Csukló ${d}`, `Egy rövid, gyors csuklópöccintés ${hu}, utána vissza.`, ['flick:W' + d],
          { avoid: ['flick:W*', 'flick:F*'], dur: 2500, tune: ['flick.W', 'flick.jump', 'flick.diag', 'flick.back'] })),
        ...[['↑', 'fel'], ['↓', 'le']].map(([d, hu]) => t_('f' + hu, `Ujj ${d}`, `Csak a mutatóujjal pöccints ${hu}, a kezed álljon.`, ['flick:F' + d],
          { avoid: ['flick:W*', 'flick:F*'], dur: 2500, tune: ['flick.F', 'flick.still', 'flick.pinch'] })),
        t_('c1', 'Kombó: Nézet › Mindent mutat', 'Csukló fel, majd csukló jobbra (1,6 s-on belül).', ['combo:W↑W→'], { avoid: ['combo:*'], dur: 4000, tune: ['flick.W', 'flick.combo'] }),
        t_('c2', 'Kombó: Szerkesztés › Visszavonás', 'Csukló jobbra, majd csukló le.', ['combo:W→W↓'], { avoid: ['combo:*'], dur: 4000, tune: ['flick.W', 'flick.combo'] }),
        rest('rest', 'Nyugalom', 'Gépelj és egerezz; a kéz mozog, de nem pöccint.', 10000),
      ] },
    { id: 'rajz', title: 'Rajzolás a levegőbe', demo: 'voc', round: 1,
      about: 'Hat alak, alakonként háromszor; a felismerő eltérése és a második legjobb mutatja a tévesztés esélyét.',
      settings: { mods: { draw: true } },
      tasks: [['Kör', 'egy kört'], ['Háromszög', 'egy háromszöget'], ['Kereszt (X)', 'egy X-et (két vonás)'], ['Plusz (+)', 'egy pluszt (két vonás)'], ['Négyzet', 'egy négyzetet'], ['Pipa', 'egy pipát']]
        .map(([n, hu], i) => t_('s' + i, n, `Mutatóujjal rajzolj ${hu}, aztán engedd le a kezed.`, ['shape:' + n], { avoid: ['shape:*'], dur: 5500, tune: ['draw.ok', 'draw.rest', 'draw.min'] }))
        .concat([rest('rest', 'Nyugalom', 'Mutass rá dolgokra a képernyőn, de ne rajzolj.', 8000)]) },
    { id: 'mozd', title: 'Mozdulatok és tempó', demo: 'main', round: 1,
      about: 'Söprés lassan és gyorsan: az alak ugyanaz, a sebesség külön jelentést kaphat.',
      settings: { mods: { motion: true } },
      tasks: [
        t_('srl', 'Söprés jobbra, lassan', 'Nyitott kézzel lassan söpörj jobbra.', ['motion:Söprés jobbra'], { tune: ['seg.start', 'seg.stop', 'mot.ok'] }),
        t_('srf', 'Söprés jobbra, gyorsan', 'Ugyanaz gyorsan.', ['motion:Söprés jobbra'], { tune: ['seg.start', 'seg.stop', 'mot.ok'] }),
        t_('sl', 'Söprés balra', 'Nyitott kézzel söpörj balra.', ['motion:Söprés balra'], { tune: ['seg.start', 'mot.ok'] }),
        t_('push', 'Tolás a kamera felé', 'Told a kezed a kamera felé, aztán állj meg.', ['motion:Tolás a kamera felé'], { tune: ['seg.start', 'mot.ok'] }),
        t_('circ', 'Kör az asztal fölött', 'Lapos kézzel írj le egy kört az asztal fölött.', ['motion:Kör az asztal fölött*'], { dur: 4000, tune: ['mot.ok', 'seg.hold'] }),
        rest('rest', 'Nyugalom', 'Egér és billentyűzet.', 8000),
      ] },
    { id: 'figy', title: 'Figyelem: hová nézel', demo: 'main', round: 1,
      about: 'Előbb kalibrálj a Figyelem fülön (telefon, monitor). A feladatok azt mérik, mennyire stabil az állapot.',
      settings: { mods: {} }, cfg: { att: { on: true } },
      tasks: [st_('ph', 'Nézd a telefont', 'Nézz a telefon képernyőjére.', ['att:phone']), st_('mon', 'Nézd a monitort', 'Nézz a monitorra.', ['att:monitor']),
        st_('away', 'Nézz el', 'Nézz el oldalra vagy le.', ['att:away']), st_('ph2', 'Megint a telefon', 'Vissza a telefonra.', ['att:phone'])] },
    { id: 'mr', title: 'Minority Report szókincs', demo: 'mr', round: 1,
      about: 'A film mozdulatai, kesztyű nélkül. A két kezes feladatok bekapcsolják a második kezet.',
      settings: { mods: { mr: true, hands2: true, knob: true } },
      tasks: [
        t_('ring', 'Gyűrűfogás', 'Három kinyújtott ujj hegye egy képzeletbeli gyűrűn, aztán engedd el.', ['mr:ring3'], { avoid: ['pinch:p3'], tune: ['mr.ring.min', 'mr.ring.max', 'mr.ring.eq', 'mr.ring.out', 'mr.ring.curl'] }),
        t_('ringT', 'Gyűrű tekerése', 'Fogd meg a gyűrűt és tekerd jobbra.', ['knob:turn+'], { cfg: { knob: { grip: 'ring3' } }, dur: 3500, tune: ['mr.ring.min', 'mr.ring.eq'] }),
        t_('dialR', 'Filmgyűrű jobbra', 'Tenyér a képernyő felé; hüvelyk, mutató, középső kinyújtva és szétnyitva, a másik kettő behajlítva. Fordítsd a kezet jobbra, mint egy nagy kereket.', ['mr:dial+'], { avoid: ['mr:dial-', 'knob:turn*'], dur: 4000, tune: ['mr.dial.out', 'mr.dial.curl', 'mr.dial.thumb', 'mr.dial.spread'] }),
        t_('dialL', 'Filmgyűrű balra', 'Ugyanaz, balra fordítva.', ['mr:dial-'], { avoid: ['mr:dial+', 'knob:turn*'], dur: 4000, tune: ['mr.dial.out', 'mr.dial.curl', 'mr.dial.thumb', 'mr.dial.spread'] }),
        t_('pistol', 'Pisztoly-kattintás', 'Mutató kint, hüvelyk fent; csapd le a hüvelyket a mutatóra.', ['mr:pistol'], { reps: 4, tune: ['mr.pistol.up', 'mr.pistol.down'] }),
        t_('push', 'Tolás', 'Nyitott tenyér a képernyő felé, told előre.', ['mr:push'], { avoid: ['mr:pull'], tune: ['mr.push', 'mr.push.win'] }),
        t_('pull', 'Húzás', 'Nyitott tenyér a képernyő felé, húzd vissza.', ['mr:pull'], { avoid: ['mr:push'], tune: ['mr.push', 'mr.push.win'] }),
        t_('halt', 'Állj', 'Nyitott tenyér a képernyő felé, tartsd mozdulatlanul.', ['mr:halt'], { reps: 2, tune: ['mr.halt', 'mr.halt.still'] }),
        t_('throw', 'Megfog és eldob', 'Nyitott kézzel fogd meg (ököl), lendíts oldalra, és a lendületben nyisd ki.', ['mr:throw*'], { dur: 3500, tune: ['mr.throw', 'mr.throw.win'] }),
        t_('scrubR', 'Léptetés előre', 'A kéz éle a képernyő felé (tenyér oldalra), húzd jobbra.', ['mr:scrub+'], { dur: 3500, tune: ['mr.scrub.step', 'ori.n'] }),
        t_('scrubL', 'Léptetés vissza', 'Ugyanaz balra.', ['mr:scrub-'], { dur: 3500, tune: ['mr.scrub.step', 'ori.n'] }),
        t_('frame', 'Keret két kézzel', 'Mindkét kéz L alakban (mutató + hüvelyk), mint egy képkivágás.', ['mr:frame'], { reps: 2, dur: 3500, tune: ['mr.pistol.up'] }),
        t_('zoom', 'Két kezes nagyítás', 'Mindkét kézzel csippents, és húzd szét őket.', ['mr:zoom+'], { reps: 2, dur: 4000, tune: ['mr.zoom', 'pinch.on'] }),
        rest('rest', 'Nyugalom', 'Beszélj a kezeddel, mintha magyaráznál valamit (ez a legnehezebb).', 10000),
      ] },
    { id: 'asztal', title: 'Felülről: az asztal mint érintőpad', demo: 'desk', round: 1,
      about: 'A telefon állványon, fölötted és előtted, lefelé néz a pihenő kezekre. Előbb a Kamera fülön kalibrálj (kezek laposan, 2 s).',
      cfg: { cam: 'top', ysrc: 'img', yflip: true },
      settings: { mods: { desk: true, pose: true } },
      tasks: [
        t_('tapI', 'Mutató koppint', 'A kéz pihen. Emeld fel a mutatóujjad, és engedd vissza az asztalra.', ['desk:tap1'], { avoid: ['desk:tap2', 'desk:tap3', 'desk:tap4'], reps: 5, tune: ['desk.up', 'desk.down', 'desk.tap'] }),
        t_('tapM', 'Középső koppint', 'Ugyanez a középső ujjal (jobb kattintás).', ['desk:tap2'], { avoid: ['desk:tap1', 'desk:tap3'], reps: 4, tune: ['desk.up', 'desk.down', 'desk.tap'] }),
        t_('lift', 'Kéz fel (kuplung)', 'Emeld fel az egész kezed pár centire, tedd le arrébb.', ['desk:lift'], { reps: 3, tune: ['desk.lift'] }),
        t_('scrollD', 'Görgetés', 'Mutató + középső kint, a többi behajlítva; csúsztasd a kezed előre.', ['desk:scroll*'], { reps: 2, dur: 3500, tune: ['desk.scroll'] }),
        rest('slide', 'Csúsztatás', 'Csúsztasd a kezed az asztalon, mint egy egeret, ujjemelés nélkül. Itt minden koppintás téves.', 8000),
        rest('type', 'Gépelés', 'Gépelj 10 másodpercig. Itt is minden koppintás téves.', 10000),
      ] },
    { id: 'ketkez', title: 'Két kéz: munka + módosító', demo: 'two', round: 1,
      about: 'A jobb kéz dolgozik, a bal módot vált. Két kéz bekapcsolva (a követő lassabb).',
      settings: { mods: { two: true, hands2: true, pose: true } },
      tasks: [
        st_('clutch', 'Kuplung', 'Bal kéz ökölben, közben a jobb mozog: a kurzor álljon.', ['two:fist'], { tune: ['two.open', 'two.hold'] }),
        t_('scroll2', 'Görgetés', 'Bal kézzel két ujj; a jobb kezed emeld és engedd le.', ['two:scroll*'], { reps: 2, dur: 3500, tune: ['two.scroll', 'two.open'] }),
        t_('tool3', 'Eszköz 3', 'Bal kézzel három ujj (mutató, középső, gyűrűs).', ['two:n3'], { avoid: ['two:n4', 'two:n1'], reps: 2, tune: ['two.open', 'two.hold'] }),
        t_('board', 'Tábla: megfog, forgat', 'Mindkét kézzel csippents, húzd szét és fordítsd el, aztán engedd el.', ['two:release'], { reps: 2, dur: 4500, tune: ['two.pinch'] }),
        rest('rest2', 'Nyugalom', 'Két kéz a képben, beszélj velük, mintha magyaráznál.', 8000),
      ] },
    { id: 'rajz2', title: 'Rajz: toll, igazítás, visszavonás', demo: 'paint', round: 1,
      about: 'A Rajz fül tolla csippentéssel. A végén a rajz PNG-ként is letölthető a Rajz fülön.',
      cfg: { paint: { pen: 'pinch', snap: true } },
      settings: { mods: { paint: true, flick: true } },
      tasks: [
        t_('line', 'Egyenes', 'Csippents, húzz egy egyenes vonalat, engedd el.', ['paint:snap:Egyenes'], { reps: 2, dur: 3500, tune: ['paint.on', 'paint.off', 'paint.line', 'paint.settle'] }),
        t_('circle', 'Kör', 'Csippentve rajzolj egy kört, és zárd be.', ['paint:snap:Kör', 'paint:snap:Ellipszis'], { reps: 2, dur: 4500, tune: ['paint.on', 'paint.off', 'paint.settle'] }),
        t_('tri', 'Háromszög', 'Egy vonással egy háromszög.', ['paint:snap:Háromszög'], { reps: 2, dur: 5000, tune: ['paint.on', 'paint.off'] }),
        t_('undo', 'Visszavonás', 'Pöccints a csuklóddal balra.', ['paint:undo'], { reps: 2, tune: ['flick.W', 'flick.diag'] }),
        rest('hover', 'Lebegés', 'Mozgasd a kezed csippentés nélkül: itt egy vonás sem jöhet.', 8000),
      ] },
    { id: 'nyugi', title: 'Nyugalmi próba: téves jelzések', demo: 'main', round: 1,
      about: 'Csak pihenő feladatok. Megmutatja, mi szólal meg magától a mindennapi kézmozgásban.',
      settings: {},
      tasks: [rest('type', 'Gépelés', 'Gépelj 20 másodpercig, ahogy szoktál.', 20000), rest('mouse', 'Egerezés', 'Használd az egeret: mozgatás, kattintás, görgetés.', 20000),
        rest('cup', 'Kávé', 'Nyúlj a bögréért, igyál, tedd vissza.', 10000), rest('talk', 'Magyarázás', 'Magyarázz valamit kézzel, mintha valaki ülne melletted.', 15000),
        rest('away', 'Kéz nélkül', 'Vedd ki a kezed a képből.', 6000)] },
  ];
  const cfg = A.cfg;
  if (!Array.isArray(cfg().packs)) cfg().packs = [];
  if (!Array.isArray(cfg().packHist)) cfg().packHist = [];
  const allPacks = () => BUILTIN.map((p) => Object.assign({ builtin: true }, p)).concat(cfg().packs);

  // ---------------- evaluation (shared by the runner and analyze.js) ----------------
  const ignoreQuiet = (k) => C.match(QUIET, k);
  function evalTask(task, win, events, states) {
    const ev = events.filter((e) => e.t >= win.t0 - 150 && e.t <= win.t1 + 400);
    const inWin = events.filter((e) => e.t >= win.t0 && e.t <= win.t1);
    const isExp = (k) => task.expect && task.expect.length && C.match(task.expect, k);
    let hit = false, lat = null, wrong = [];
    if (task.kind === 'none') {
      wrong = inWin.filter((e) => !ignoreQuiet(e.key) && (!task.avoid || C.match(task.avoid, e.key)));
      hit = wrong.length === 0;
    } else if (task.kind === 'state') {
      const s = states.filter((x) => x[0] >= win.t0 + 300 && x[0] <= win.t1);
      const good = s.filter((x) => x[1].some((k) => C.match(task.expect, k)));
      hit = s.length > 3 && good.length / s.length >= 0.6;
      if (good.length) lat = good[0][0] - win.t0;
      wrong = [];
    } else {
      const h = ev.find((e) => isExp(e.key));
      hit = !!h; if (h) lat = Math.max(0, h.t - win.t0);
      wrong = inWin.filter((e) => task.avoid && C.match(task.avoid, e.key) && !isExp(e.key));
    }
    return { hit, lat, wrong: wrong.map((e) => e.key), seen: inWin.filter((e) => !e.key.startsWith('pose:')).map((e) => e.key).slice(0, 12) };
  }
  function summarise(pack, windows, rows) {
    const per = pack.tasks.map((task) => {
      const r = rows.filter((x) => x.task === task.id);
      const lats = r.map((x) => x.lat).filter((x) => x != null).sort((a, b) => a - b);
      return { id: task.id, title: task.title, kind: task.kind || 'event', reps: r.length, hits: r.filter((x) => x.hit).length,
        lat: lats.length ? lats[Math.floor(lats.length / 2)] : null, wrong: r.reduce((s, x) => s + x.wrong.length, 0),
        wrongKeys: [...new Set(r.flatMap((x) => x.wrong))], seen: [...new Set(r.flatMap((x) => x.seen))].slice(0, 10) };
    });
    const reps = per.reduce((s, x) => s + x.reps, 0), hits = per.reduce((s, x) => s + x.hits, 0), wrong = per.reduce((s, x) => s + x.wrong, 0);
    return { tasks: per, reps, hits, wrong, score: +(hits - 1.5 * wrong).toFixed(2) };
  }
  // the states a 'state' task is judged on, captured per frame
  const STATE = (label) => {
    const s = ['pose:' + label];
    const am = A.ATTS && A.ATTS.find((a) => a.id === cfg().att.method); if (cfg().att.on && am) s.push('att:' + am.state);
    s.push('mode:' + A.voc.orient.mode); if (A.knob.held) s.push('knob:held'); if (A.voc.pinch) s.push('pinch:' + A.voc.pinch);
    if (A.two && A.mods.on('two') && A.two.st.mod !== 'none') s.push('two:' + A.two.st.mod);   // the modifier hand's pose, held
    if (A.setup && A.setup.st.lifted) s.push('desk:lifted');
    if (A.paint && A.paint.st.down) s.push('paint:down');
    return s;
  };
  let capture = null;
  A.HOOKS.frame.push(({ t, label }) => { const st = STATE(label); if (capture) capture.push([t, st]); if (run) run.lastStates = st; });
  // task-level cfg (e.g. the knob's grip for one task)
  function applyCfg(o, saved) {
    for (const k in o || {}) {
      if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) { saved[k] = Object.assign({}, cfg()[k]); cfg()[k] = Object.assign({}, cfg()[k], o[k]); }
      else { saved[k] = cfg()[k]; cfg()[k] = o[k]; }
    }
  }
  const restoreCfg = (saved) => { for (const k in saved) cfg()[k] = saved[k]; };
  // replay a session through the detectors (headless) and judge it again; extraT = thresholds to try
  function replayEval(session, extraT) {
    const pack = session.packFull;
    const settings = { T: Object.assign({}, session.settings.T, extraT || {}), mods: session.settings.mods };
    // no face data is recorded, so the attention gate is off in a replay (attention tasks are judged live only)
    const sc = session.settings.cfg || {};
    const saved = {}; applyCfg(Object.assign({}, sc, { wake: { on: false }, att: Object.assign({}, sc.att || {}, { gate: 'off' }) }), saved);
    capture = [];
    // per-task cfg applied for the frames of that task (from its 'ready' start to the next task's)
    const marks = session.windows.map((w) => ({ from: w.pre0, task: pack.tasks.find((x) => x.id === w.task) }));
    let cur = -1, tsaved = null;
    const hook = ({ t }) => {
      let i = cur; while (i + 1 < marks.length && t >= marks[i + 1].from) i++;
      if (i !== cur) { if (tsaved) restoreCfg(tsaved); tsaved = {}; cur = i; if (marks[i].task && marks[i].task.cfg) applyCfg(marks[i].task.cfg, tsaved); }
    };
    A.HOOKS.frame.unshift(hook);
    let events;
    try {
      // the cfg of the first frame's task must be in place before the detectors see it: pre-apply by time
      events = A.replay(session.frames.map((f) => Object.assign({}, f)), { settings });
    } finally { A.HOOKS.frame.splice(A.HOOKS.frame.indexOf(hook), 1); if (tsaved) restoreCfg(tsaved); restoreCfg(saved); }
    const states = capture; capture = null;
    const rows = session.windows.map((w) => Object.assign({ task: w.task, rep: w.rep }, evalTask(pack.tasks.find((x) => x.id === w.task), w, events, states)));
    return { summary: summarise(pack, session.windows, rows), rows, events: events.length };
  }

  // ---------------- the runner ----------------
  let run = null;
  function start(pack) {
    if (run) return;
    if (A.mode() === 'idle') { $('pkRun').textContent = 'Előbb indíts egy forrást: kamera (vagy videó, bemutató) a fejlécben.'; return; }
    const seq = [];
    for (const task of pack.tasks) for (let r = 0; r < (task.reps || 1); r++) seq.push({ task, rep: r });
    const saved = {}; applyCfg(pack.cfg, saved);
    C.over.push(Object.assign({ id: pack.id }, pack.settings || {}));
    bus.emit('sys:packs', { on: true, id: pack.id });
    run = { pack, seq, i: -1, phase: 'intro', at: 0, saved, tsaved: null, frames: [], events: [], windows: [], rows: [], hitAt: 0, started: new Date().toISOString(), t0: 0, video: false, lastStates: [] };
    run.off = bus.on((e) => { if (!e.key.startsWith('sys:')) run.events.push({ t: e.t, key: e.key, detail: e.detail }); });
    if ($('pkWebm').checked && A.clips) { A.clips.rec.name = `${pack.id}-r${pack.round || 1}`; run.video = A.clips.startVideo(); }
    $('pkRes').innerHTML = ''; ['bPkSess', 'bPkResD', 'bPkCopy'].forEach((id) => { $(id).disabled = true; });
    renderList();
  }
  function next(t) {
    if (run.tsaved) { restoreCfg(run.tsaved); run.tsaved = null; }
    run.i++;
    if (run.i >= run.seq.length) return finish();
    const s = run.seq[run.i]; run.phase = 'ready'; run.at = t; run.cur = { task: s.task.id, rep: s.rep, pre0: t };
    run.tsaved = {}; applyCfg(s.task.cfg, run.tsaved);
  }
  A.HOOKS.frame.push(({ hand, hand2, t }) => {
    if (!run) return;
    if (!run.t0) run.t0 = t;
    const fr = A.toFrame(t, hand, hand2); fr.st = run.lastStates; run.frames.push(fr);
    const s = run.seq[run.i], task = s && s.task;
    if (run.phase === 'intro' && t - run.t0 > 1800) next(t);
    else if (run.phase === 'ready' && t - run.at > (task.pre || (task.kind === 'none' ? 2500 : 2000))) { run.phase = 'go'; run.at = t; run.hitAt = 0; run.cur.t0 = t; }
    else if (run.phase === 'go') {
      if (!run.hitAt && task.kind !== 'none') {
        const w = { t0: run.cur.t0, t1: t };
        const r = evalTask(task, w, run.events, run.frames.filter((f) => f.t >= run.cur.t0).map((f) => [f.t, f.st || []]));
        if (r.hit) run.hitAt = t;
      }
      if (t - run.at > (task.dur || 3000)) {
        run.cur.t1 = t; run.windows.push(run.cur);
        const r = evalTask(task, run.cur, run.events, run.frames.filter((f) => f.t >= run.cur.t0 - 50).map((f) => [f.t, f.st || []]));
        run.rows.push(Object.assign({ task: task.id, rep: s.rep }, r)); renderRows();
        run.phase = 'gap'; run.at = t;
      }
    } else if (run.phase === 'gap' && t - run.at > 600) next(t);
    overlay(t);
  });
  function overlay(t) {
    const o = $('packOv'); if (!run) { o.hidden = true; return; }
    o.hidden = false;
    const s = run.seq[run.i], task = s && s.task, n = run.seq.length;
    let cls = '', head = '', big = '', sub = '', prog = 0;
    if (run.phase === 'intro') { head = `${run.pack.title}`; big = 'Indul…'; sub = `${n} feladat · ${run.pack.about || ''}`; prog = (t - run.t0) / 1800; }
    else if (task) {
      head = `${run.i + 1} / ${n} · ${task.title}${task.reps > 1 ? ` · ${s.rep + 1}. kör` : ''}`;
      if (run.phase === 'ready') { cls = 'ready'; big = `készülj · ${Math.max(0, Math.ceil(((task.pre || 2000) - (t - run.at)) / 1000))}`; sub = task.prompt; prog = (t - run.at) / (task.pre || 2000); }
      else if (run.phase === 'go') { cls = run.hitAt ? 'hit' : 'go'; big = run.hitAt ? '✓ megvan' : task.kind === 'none' ? 'most · ne jelezz' : 'most'; sub = task.prompt; prog = (t - run.at) / (task.dur || 3000); }
      else { const r = run.rows[run.rows.length - 1]; cls = r && r.hit ? 'hit' : ''; big = r ? (r.hit ? '✓' : '✗') : ''; sub = r && r.wrong.length ? `téves: ${r.wrong.slice(0, 3).join(', ')}` : ''; }
    }
    const key = cls + head + big + Math.round(prog * 40);
    if (o.dataset.k === key) return; o.dataset.k = key;
    o.className = cls; o.innerHTML = `<small>${esc(head)}</small><b>${esc(big)}</b><p>${esc(sub)}</p><div class="meter"><i style="width:${Math.round(A.clamp(prog, 0, 1) * 100)}%"></i></div>`;
  }
  async function finish() {
    const r = run; run = null;
    r.off(); if (r.tsaved) restoreCfg(r.tsaved); restoreCfg(r.saved); C.over.pop(); bus.emit('sys:packs', { on: false });
    $('packOv').hidden = true;
    if (r.video && A.clips) { const b = await A.clips.stopVideo(); if (b) r.webm = b; }
    const sum = summarise(r.pack, r.windows, r.rows);
    const c = cfg();
    r.session = {
      format: SESS, version: 1, at: r.started, pack: { id: r.pack.id, title: r.pack.title, round: r.pack.round || 1 }, packFull: stripPack(r.pack),
      device: { ua: navigator.userAgent, screen: [screen.width, screen.height], dpr: devicePixelRatio, source: A.mode() },
      settings: { T: Object.assign(T.snapshot(), (r.pack.settings && r.pack.settings.T) || {}), mods: Object.assign(mods.snapshot(), (r.pack.settings && r.pack.settings.mods) || {}),
        cfg: Object.assign({ pose: c.pose, flt: c.flt, clk: c.clk, map: c.map, facing: c.facing, mirror: c.mirror, ysrc: c.ysrc, side: c.side, vocPen: c.vocPen,
          knob: Object.assign({}, c.knob), att: { on: c.att.on, method: c.att.method, gate: c.att.gate, every: c.att.every, cal: c.att.cal }, knn: c.knn, shapes: c.shapes, motions: c.motions, mot: c.mot }, r.pack.cfg || {}) },
      windows: r.windows, rows: r.rows, summary: sum, events: r.events, frames: r.frames,
    };
    last = r;
    c.packHist.unshift({ id: r.pack.id, title: r.pack.title, round: r.pack.round || 1, at: r.started, hits: sum.hits, reps: sum.reps, wrong: sum.wrong }); c.packHist.length = Math.min(c.packHist.length, 30); A.save();
    if (A.clips) A.clips.makeClip(`${r.pack.id}-r${r.pack.round || 1}`, r.frames.map((f) => { const o = Object.assign({}, f); delete o.st; return o; }), r.events, r.webm || null);
    $('pkRun').textContent = `Kész: ${sum.hits} / ${sum.reps} talált, ${sum.wrong} téves jelzés. Töltsd le a munkamenetet, és küldd el elemzésre.`;
    ['bPkSess', 'bPkResD', 'bPkCopy'].forEach((id) => { $(id).disabled = false; });
    renderRows(r); renderList(); renderHist();
    bus.emit('sys:packdone', { id: r.pack.id, hits: sum.hits, reps: sum.reps, wrong: sum.wrong });
  }
  let last = null;
  const stripPack = (p) => { const o = JSON.parse(JSON.stringify(p)); delete o.builtin; o.format = PACK; o.version = 1; return o; };
  function abort() { if (!run) return; const r = run; run = null; r.off(); if (r.tsaved) restoreCfg(r.tsaved); restoreCfg(r.saved); C.over.pop(); if (r.video && A.clips) A.clips.stopVideo(); $('packOv').hidden = true; bus.emit('sys:packs', { on: false }); $('pkRun').textContent = 'Megszakítva.'; renderList(); }

  // ---------------- rendering ----------------
  function renderList() {
    $('pkList').innerHTML = allPacks().map((p) => `<div class="pk"><span><b>${esc(p.title)}</b><small>${p.builtin ? 'beépített' : 'betöltött'} · ${p.round ? p.round + '. kör · ' : ''}${p.tasks.length} feladat, ${p.tasks.reduce((s, x) => s + (x.reps || 1), 0)} próba · ~${Math.round(p.tasks.reduce((s, x) => s + (x.reps || 1) * ((x.dur || 3000) + (x.pre || 2000) + 600), 0) / 60000 * 10) / 10} perc${p.about ? ' · ' + esc(p.about) : ''}</small></span>
      <span style="white-space:nowrap">${run && run.pack.id === p.id ? '<button class="btn sm" data-pkstop="1">Leállítás</button>' : `<button class="btn sm" data-pkgo="${esc(p.id)}"${run ? ' disabled' : ''}>Indítás</button>`}
      <button class="x" data-pkexp="${esc(p.id)}" title="a csomag .json-ja (szerkeszthető)">json</button>${p.builtin ? '' : `<button class="x" data-pkdel="${esc(p.id)}">×</button>`}</span></div>`).join('');
    if (run) $('pkRun').textContent = `Fut: ${run.pack.title}. A színpadon követheted; a beállításaid a végén visszaállnak.`;
  }
  const cls = (h, n) => (h === n ? 'ok' : h === 0 ? 'bad' : 'mid');
  function renderRows(r) {
    const R = r || run; if (!R) return;
    const sum = summarise(R.pack, R.windows, R.rows);
    $('pkRes').innerHTML = sum.tasks.filter((x) => x.reps).map((x) => `<tr><td>${esc(x.title)}${x.wrongKeys.length ? `<br><small class="note">téves: ${esc(x.wrongKeys.join(', '))}</small>` : ''}${!x.hits && x.seen.length ? `<br><small class="note">jött helyette: ${esc(x.seen.slice(0, 4).join(', '))}</small>` : ''}</td>
      <td class="n ${x.kind === 'none' ? (x.wrong ? 'bad' : 'ok') : cls(x.hits, x.reps)}">${x.kind === 'none' ? '—' : `${x.hits}/${x.reps}`}</td><td class="n">${x.lat != null ? x.lat : '—'}</td><td class="n ${x.wrong ? 'bad' : ''}">${x.wrong}</td></tr>`).join('');
  }
  function renderHist() {
    $('pkHist').innerHTML = cfg().packHist.map((h) => `<tr><td>${esc(h.title)} · ${h.round}.</td><td class="n">${h.hits}/${h.reps}</td><td class="n">${h.wrong}</td><td class="n">${esc(h.at.slice(5, 16).replace('T', ' '))}</td></tr>`).join('') || '<tr><td colspan="4" class="note">Még nem futott csomag.</td></tr>';
  }
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-pkgo]'); if (g) { start(allPacks().find((p) => p.id === g.dataset.pkgo)); return; }
    if (e.target.closest('[data-pkstop]')) { abort(); return; }
    const x = e.target.closest('[data-pkexp]'); if (x) { const p = allPacks().find((q) => q.id === x.dataset.pkexp); A.download(`kezjel-csomag-${p.id}-r${p.round || 1}.json`, stripPack(p)); return; }
    const d = e.target.closest('[data-pkdel]'); if (d) { cfg().packs = cfg().packs.filter((p) => p.id !== d.dataset.pkdel); A.save(); renderList(); }
  });
  $('bPkImp').addEventListener('click', () => $('fPack').click());
  $('fPack').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (o.format !== PACK) throw new Error(`ismeretlen formátum: ${o.format || '—'} (${PACK} kell)`);
      if (o.version > 1) throw new Error(`újabb változat (${o.version}); ez a teszter az 1-est ismeri`);
      if (!o.id || !Array.isArray(o.tasks) || !o.tasks.length) throw new Error('hiányzik az id vagy a feladatlista');
      for (const t of o.tasks) if (!t.id || !t.title) throw new Error('egy feladatnak nincs id-je vagy címe');
      const bad = Object.keys((o.settings && o.settings.T) || {}).filter((k) => !T.has(k));
      cfg().packs = cfg().packs.filter((p) => p.id !== o.id); cfg().packs.unshift(o); A.save(); renderList();
      $('pkRun').textContent = `Betöltve: ${o.title} (${o.round || 1}. kör)${bad.length ? `. Ismeretlen küszöbök (kihagyva): ${bad.join(', ')}` : ''}.`;
    } catch (err) { $('pkRun').textContent = 'Nem tölthető be: ' + err.message; }
  });
  $('bPkSess').addEventListener('click', () => { if (last) A.download(`kezjel-munkamenet-${last.pack.id}-r${last.pack.round || 1}-${A.stamp()}.json`, last.session); });
  $('bPkResD').addEventListener('click', () => { if (last) { const s = last.session; A.download(`kezjel-eredmeny-${last.pack.id}-r${last.pack.round || 1}-${A.stamp()}.json`, { format: RES, version: 1, at: s.at, pack: s.pack, summary: s.summary, rows: s.rows, settings: s.settings }); } });
  $('bPkCopy').addEventListener('click', async () => {
    if (!last) return; const s = last.session.summary;
    const tx = `Kézjel edzés: ${last.pack.title} (${last.pack.round || 1}. kör)\n${s.hits}/${s.reps} talált, ${s.wrong} téves\n` + s.tasks.map((x) => `- ${x.title}: ${x.kind === 'none' ? '' : `${x.hits}/${x.reps}`}${x.lat != null ? `, ${x.lat} ms` : ''}${x.wrong ? `, ${x.wrong} téves (${x.wrongKeys.join(', ')})` : ''}`).join('\n');
    try { await navigator.clipboard.writeText(tx); $('pkRun').textContent = 'Kimásolva.'; } catch (e) { $('pkRun').textContent = 'A vágólap nem érhető el.'; }
  });
  // in the demo, the running pack's own script plays
  const prevPick = A.HOOKS.demoPick;
  A.HOOKS.demoPick = () => (run && run.pack.demo) || (prevPick && prevPick());
  renderList(); renderHist();
  A.packs = { BUILTIN, allPacks, start, abort, evalTask, summarise, replayEval, stripPack, last: () => last, running: () => !!run, PACK, SESS };
}
