// triggers.js: what happens in the building when something happens in a session. The table is the whole list: nothing else moves by itself
// except quiet light (steam, fish, a clock). docs/facility/SIDE-VIEW.md prints the same rows, and a test keeps the two together.
//   on: the event   see: what moves   lasts: seconds, or while it is true
(function (root) {
  'use strict';
  const VF = root.VF = root.VF || {}, K = VF.kit;
  const TABLE = [
    { on: 'open', hu: 'új munkamenet', see: 'a kapunál fehér fény, belép egy alak, lifttel és folyosón a szobájába megy; a generátortól áram fut oda, és felgyullad a lámpa', lasts: 'amíg odaér' },
    { on: 'close', hu: 'a munkamenet eltűnik', see: 'az alakja kisétál a kapun, a szoba elsötétül', lasts: 'amíg kiér' },
    { on: 'lit', hu: 'munka kezdődik egy sötét szobában', see: 'áramlökés a generátortól a szobáig, utána fény', lasts: '1,1 mp' },
    { on: 'helper', hu: 'segéd indul', see: 'a megbízás a kapcsolóközpontba megy, a liftből szürke kezeslábasban jön a segéd, lappal a kezében', lasts: 'amíg odaér' },
    { on: 'report', hu: 'segéd végzett', see: 'lappal a vezetőjéhez megy, a jelentés befut a kapcsolóközpontból, aztán a lifttel elmegy', lasts: '4–8 mp' },
    { on: 'msg', hu: 'üzenet két munkamenet között', see: 'boríték fut a hírközlési vezetéken a feladótól a címzettig, és megjelenik a feje fölött', lasts: '2–6 mp' },
    { on: 'prompt', hu: 'a felhasználó kérést ír', see: 'boríték fut a fogadótól a szobáig', lasts: '2–5 mp' },
    { on: 'desk', hu: 'fájlt ír', see: 'kis kapszula a csőpostán a trezorba', lasts: '2–6 mp' },
    { on: 'commit', hu: 'commit', see: 'nagy réz kapszula a trezorba, a szobában COMMIT tábla', lasts: '4–6 mp' },
    { on: 'publish', hu: 'artifact megjelenik', see: 'új kép kerül az előhívó zsinórjára, fehér kapszula megy a trezorba', lasts: '4–6 mp; a kép marad' },
    { on: 'test', hu: 'tesztek lefutottak', see: 'tábla ereszkedik le a mennyezetről: zöld pipa vagy piros kereszt', lasts: '5 mp' },
    { on: 'compact', hu: 'a kontextus tömörítése', see: 'az eldobott rész lefolyik a csatornán a gépházba; minél több, annál hosszabb', lasts: '4–10 mp' },
    { on: 'ask', hu: 'rád vár', see: 'az alak feléd fordul és felteszi a kezét; az ajtó fölött borostyán lámpa, lassan erősödik és halkul', lasts: 'amíg vár' },
    { on: 'done', hu: 'kész', see: 'az alak kihúzza magát, zöld pipa fölötte; a fény lejjebb megy', lasts: 'tíz percig' },
    { on: 'rest', hu: 'régen kész', see: 'átsétál a pihenőbe és leül', lasts: 'amíg új kérést nem kap' },
    { on: 'fail', hu: 'hiba', see: 'piros lámpa az ajtó fölött, a tűzivíz-vezeték piros a szobáig, az alak leroskad', lasts: 'a következő válaszig' },
    { on: 'stall', hu: 'elakadt', see: 'mint a hiba, de homokórával', lasts: 'amíg új sort nem ír' },
  ];

  (VF.late = VF.late || []).push(app => {
    const { S, V } = app, X = VF.flows, plates = [], bubbles = []; let clock = 0, gate = -9, lined = 0;
    const roomOf = sid => { const s = S.sessions.find(x => x.id === sid); return s && s.room; }, plate = (room, text, c) => { if (room) { const old = plates.findIndex(p => p.room === room); if (old >= 0) plates.splice(old, 1); plates.push({ room, text, c, t: clock }); } }, bubble = (sid, what) => bubbles.push({ sid, what, t: clock });
    // several things in one snapshot leave one after the other
    const wait = () => { lined = Math.max(lined, clock); const w = lined - clock; lined += .22; return Math.min(w, 5); };
    const DO = {
      open() { gate = clock; }, close() { gate = clock; },
      lit(d) { X.send('power', 'v-plant', d.room, { time: 1.1 }); },
      helper(d) { X.send('comm', d.room, 'd-exchange', { fast: 1.6 }); },
      report(d) { X.send('comm', 'd-exchange', d.room, { fast: 1.6, done: () => bubble(d.sid, 'report') }); },
      msg(d) { const to = d.room, from = d.from && roomOf(d.from); X.send('comm', from && from !== to ? from : 'd-exchange', to, { wait: wait(), size: 1.25, done: () => bubble(d.sid, 'msg') }); },
      prompt(d) { X.send('comm', 's-lobby', d.room, { wait: wait(), size: 1.1, done: () => bubble(d.sid, 'msg') }); },
      desk(d) { X.send('tube', d.room, 'd-vault', { wait: wait() }); },
      commit(d) { plate(d.room, 'COMMIT', 'brass'); X.send('tube', d.room, 'd-vault', { wait: wait(), form: 'commit' }); },
      publish(d) { const dark = VF.rooms.darkroom; dark.prints++; dark.last = Date.now(); X.send('tube', d.room, 'd-vault', { wait: wait(), form: 'publish' }); },
      test(d) { plate(d.room, 'TESZT', d.ok ? 'done' : 'fail'); },
      compact(d) { X.send('drain', d.room, 'v-plant', { wait: wait(), size: .7 + Math.min(1.6, (d.n || 0) / 120000) }); },
    };
    S.on((kind, d) => { const k = kind === 'event' ? d.kind : kind; if (DO[k] && (kind !== 'event' || d.room)) DO[k](d); });
    V.hooks.step.push(dt => { clock += dt; for (const [l, n] of [[plates, 5], [bubbles, 3.4]]) for (let i = l.length - 1; i >= 0; i--) if (clock - l[i].t > n) l.splice(i, 1); });
    V.hooks.wait.push(() => (app.calm() ? null : plates.length || bubbles.length || clock - gate < 1.8 ? 26 : S.sessions.some(s => s.mark === 'ask') ? 60 : null));

    V.hooks.under.push((g, P, T) => {
      const L = S.layout, still = app.calm();
      // the gate
      const k = 1 - (clock - gate) / 1.8; if (k > 0) { const x = L.gate.x, q = g.createRadialGradient(x, -34, 2, x, -20, 46); q.addColorStop(0, K.a(P.neutral, .55 * k)); q.addColorStop(1, K.a(P.neutral, 0)); g.fillStyle = q; g.fillRect(x - 46, -66, 92, 66); }
      // over the door of whoever waits or is in trouble: a lamp that belongs to the room, not only to the figure
      for (const s of S.sessions) { const ask = s.mark === 'ask', bad = s.mark === 'fail' || s.mark === 'stall'; if (!ask && !bad) continue; const R = S.rooms.get(s.room); if (!R) continue; const r = R.rec, c = ask ? P.ask : P.fail, v = ask && !still ? .68 + .32 * Math.sin(T * 1.9) : 1, x = r.x + r.w - 15, y = r.y - r.h + 9;
        g.fillStyle = P.dark; g.fillRect(x - 5, y - 6, 10, 2.4); g.fillStyle = K.mix(P.dark, c, .35 + .65 * v); g.beginPath(); g.arc(x, y - 3.6, 4.2, 0, Math.PI); g.fill(); const q = g.createRadialGradient(x, y, 1, x, y, 58); q.addColorStop(0, K.a(c, (P.night ? .5 : .42) * v)); q.addColorStop(1, K.a(c, 0)); g.save(); g.beginPath(); g.rect(r.x, r.y - r.h, r.w, r.h); g.clip(); g.fillStyle = q; g.fillRect(x - 58, y - 58, 116, 116); g.restore(); g.strokeStyle = K.a(c, .5 + .5 * v); g.lineWidth = Math.max(1.6, 1.8 / V.cam.z); g.strokeRect(r.x + .8, r.y - r.h + .8, r.w - 1.6, r.h - 1.6); }
    });
    V.hooks.over.push((g, P) => {
      for (const p of plates) { const R = S.rooms.get(p.room); if (!R) continue; const r = R.rec, a = clock - p.t, down = app.calm() ? 1 : Math.min(1, a / .45) * Math.min(1, Math.max(0, (5 - a) / .45)), w = p.text.length * 6.2 + 26, x = r.x + r.w * .62 - w / 2, y = r.y - r.h + 20 * (1 - Math.pow(1 - down, 3)) - 2, c = P[p.c]; if (down <= 0) continue;
        g.save(); g.beginPath(); g.rect(r.x, r.y - r.h, r.w, r.h); g.clip(); g.strokeStyle = P.steel; g.lineWidth = .8; g.beginPath(); g.moveTo(x + 6, r.y - r.h); g.lineTo(x + 6, y); g.moveTo(x + w - 6, r.y - r.h); g.lineTo(x + w - 6, y); g.stroke(); g.fillStyle = P.plate; g.fillRect(x, y, w, 15); g.fillStyle = c; g.fillRect(x, y + 13, w, 2); g.strokeStyle = c; g.lineWidth = .8; g.strokeRect(x, y, w, 15); g.fillStyle = P.ink; g.font = '600 10.5px ' + VF.view.FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(p.text, x + 19, y + 10.6); if (p.c === 'brass') { g.fillStyle = P.brass; g.fillRect(x + 5, y + 4.4, 9, 5); } else VF.view.mark(g, x + 9.5, y + 6.8, 4, p.c, P, 0); g.restore(); }
      for (const b of bubbles) { const a = S.actors.get(b.sid); if (!a || a.riding) continue; const u = clock - b.t, k = Math.min(1, u / .3) * Math.min(1, (3.4 - u) / .5), x = a.x + 13, y = a.y - 56 - 5 * Math.min(1, u); g.save(); g.globalAlpha = Math.max(0, k); g.fillStyle = P.white; g.strokeStyle = P.dark; g.lineWidth = .8; if (b.what === 'msg') { g.fillRect(x - 7, y - 5, 14, 10); g.strokeRect(x - 7, y - 5, 14, 10); g.beginPath(); g.moveTo(x - 7, y - 5); g.lineTo(x, y + 1); g.lineTo(x + 7, y - 5); g.stroke(); } else { g.fillRect(x - 5, y - 7, 10, 13); g.strokeRect(x - 5, y - 7, 10, 13); for (let i = 0; i < 3; i++) { g.fillStyle = P.dark; g.fillRect(x - 3, y - 4 + i * 3, i === 2 ? 4 : 6, .9); } } g.restore(); }
    });
    app.triggers = { TABLE, plates, bubbles, DO };
  });
  VF.triggers = { TABLE };
})(typeof self !== 'undefined' ? self : this);
