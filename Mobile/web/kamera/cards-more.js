// VRG Kamera teszter · the other cards: inspection (torch, zoom, turn), hands-free shutter, series, walk video, gallery,
// export and hand-over, notes, lenses, touch lock and remote shutter, mirror, EXIF, hashes, cut-out, people blur,
// signature, voice notes, the phone's camera app, arms, the glove test, timers, sharp frames, duplicates, face mesh,
// both cameras at once, and the way to the Kézjel tester.
(function () {
  'use strict';
  const { esc, h, btn, kv } = KC;

  /** SHA-256 of a Blob / bytes as hex (crypto.subtle: https or localhost only). */
  KC.sha256 = async (b) => {
    const buf = b instanceof Blob ? await b.arrayBuffer() : b;
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map((x) => x.toString(16).padStart(2, '0')).join('');
  };
  const tf = (z, rot) => {   // the stage's digital zoom and turn: the video, the frozen frame and the overlay together
    for (const id of ['vid', 'frz', 'ov']) { const el = KC.$(id), m = id !== 'ov' && el.classList.contains('mirror'); el.style.transform = z === 1 && !rot ? '' : `${m ? 'scaleX(-1) ' : ''}rotate(${rot || 0}deg) scale(${z})`; }
  };
  const demoHand = (card, ctl, poses) => {
    const l = h('label', {}, '<input type="checkbox"> demó kéz'), s = h('select', {}, poses.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''));
    card.demoBox = l.querySelector('input'); card.demoBox.onchange = () => { card.demo = card.demoBox.checked ? [0.5, 0.55] : null; if (!card.demo && KC.active && KC.active.def === card) KC.hands.load('hl').catch(() => {}); };
    s.onchange = () => { card.demoPose = s.value; }; card.demoPose = poses[0][0]; ctl.append(l, s);
  };

  // ---------------- Vizsgálat: doboz, mennyezet; lámpa; nagyítás ----------------
  KC.card('vizsgalat', {
    title: 'Vizsgálat: lámpa, nagyítás, forgatás, kimerevítés', cam: 'environment', idle: 'dugd be a telefont · ❚❚ kimerevít',
    what: 'Szerelődobozba, álmennyezetbe, szekrény mögé: a hátsó kamera lámpával (ahol a böngésző kapcsolhatja: Android Chrome), nagyítással (optikai, ha a telefon kiadja, különben digitális), 90°-os forgatással és kimerevítéssel (❚❚), hogy a képet kihúzva is meg lehessen nézni.',
    ui(ctl) {
      this.torch = h('label', {}, '<input type="checkbox"> lámpa'); this.torch.querySelector('input').onchange = (e) => this.setTorch(e.target.checked);
      const z = h('label', {}, 'nagyítás <input type="range" min="1" max="4" step="0.1" value="1"> <span>1×</span>'); this.zr = z.querySelector('input'); this.zt = z.querySelector('span');
      this.zr.oninput = () => this.setZoom(+this.zr.value);
      ctl.append(this.torch, z, btn('↻ 90°', () => { this.rot = ((this.rot || 0) + 90) % 360; tf(this.dz || 1, this.rot); }), btn('Forgatás vissza', () => { this.rot = 0; tf(this.dz || 1, 0); }));
    },
    async start() {
      const c = KC.cam.caps(); this.opt = c.zoom ? c.zoom : null; this.hasTorch = !!c.torch; this.rot = 0; this.dz = 1;
      if (this.opt) { this.zr.min = this.opt.min; this.zr.max = this.opt.max; this.zr.step = this.opt.step || 0.1; this.zr.value = KC.cam.settings().zoom || this.opt.min; } else { this.zr.min = 1; this.zr.max = 4; this.zr.value = 1; }
      this.torch.querySelector('input').disabled = !this.hasTorch;
      this.out.innerHTML = kv([['lámpa', this.hasTorch ? 'kapcsolható' : 'nincs (ez a böngésző / kamera nem adja)'], ['nagyítás', this.opt ? `optikai ${this.opt.min}–${this.opt.max}×` : 'digitális 1–4×']]);
    },
    async setTorch(on) { try { await KC.cam.apply({ torch: on }); KC.status(on ? 'lámpa be' : 'lámpa ki'); } catch (e) { KC.toast('A lámpa nem kapcsolható', e.message); } },
    async setZoom(z) {
      this.zt.textContent = z.toFixed(1).replace('.', ',') + '×';
      if (this.opt) { try { await KC.cam.apply({ zoom: z }); } catch (e) { KC.toast('Nagyítás', e.message); } } else { this.dz = z; tf(z, this.rot); }
    },
    stop() { tf(1, 0); this.dz = 1; if (this.hasTorch) KC.cam.apply({ torch: false }).catch(() => {}); const t = this.torch.querySelector('input'); t.checked = false; this.zr.value = this.zr.min; this.zt.textContent = '1×'; },
    async shoot() { await KC.snap({ cap: 'vizsgálat', zoom: this.opt ? +this.zr.value : this.dz, turn: this.rot }); KC.toast('Mentve', 'a nagyítás nélküli teljes kép', true); },
  });

  // ---------------- Kéz nélküli exponálás (gesztus) ----------------
  KC.card('gesztus', {
    title: 'Kéz nélküli exponálás és vezérlés (gesztus)', idle: 'nyitott tenyér = fotó',
    what: 'A Kézjel kézkövetője (kesztyűben is próbáld): nyitott tenyér 1 s → 2 s visszaszámlálás → fotó; ököl → kimerevítés be / ki; két ujj → rács be / ki. A telefon lehet állványon, létrán, a kéz piszkos vagy kesztyűs.',
    ui(ctl) { demoHand(this, ctl, [['open', 'nyitott tenyér'], ['fist', 'ököl'], ['two', 'két ujj'], ['point', 'mutatás']]); },
    async start() { this.pose = null; this.since = 0; this.count = 0; if (!this.demo) { KC.status('kézkövető töltődik…'); await KC.hands.load('hl'); } },
    pointer(type, u, v) { if (this.demo && type !== 'up') this.demo = [u, v]; },
    frame(ctx) {
      if (!this.demo && !KC.hands.inst) return;
      const r = this.r = this.demo ? KC.hands.read(KC.hands.synth(this.demo[0], this.demo[1], this.demoPose), ctx.t) : KC.hands.detect(ctx.t);
      const p = r ? r.pose : null;
      if (p !== this.pose) { this.pose = p; this.since = ctx.t; this.fired = false; }
      const held = ctx.t - this.since;
      if (this.cd) { const left = 2000 - (ctx.t - this.cd); if (left <= 0) { this.cd = 0; KC.snap({ cap: 'gesztus', purpose: 'Egyéb' }).then(() => { this.count++; KC.toast('Fotó', 'gesztussal', true); this.out.innerHTML = kv([['gesztus-fotók', this.count]]); }); } return; }
      if (this.fired || !p) { if (ctx.t - (this.uiAt || 0) > 300) { this.uiAt = ctx.t; KC.status(p ? window.Kezjel.POSE_HU[p] : 'nincs kéz'); } return; }
      if (p === 'OPEN' && held > 1000) { this.fired = true; this.cd = ctx.t; }
      if (p === 'FIST' && held > 600) { this.fired = true; KC.freeze(!KC.frozen); KC.toast(KC.frozen ? 'Kimerevítve' : 'Élő kép'); }
      if (p === 'TWO' && held > 600) { this.fired = true; KC.grid = !KC.grid; }
    },
    draw(g, ctx) {
      if (this.r) KC.hands.draw(g, ctx, this.r.hand, this.demo ? 'rgba(214,194,143,.9)' : undefined);
      if (this.cd) { const n = Math.ceil((2000 - (ctx.t - this.cd)) / 1000); g.fillStyle = 'rgba(15,15,15,.6)'; g.fillRect(ctx.W / 2 - 50 * ctx.d, ctx.H / 2 - 50 * ctx.d, 100 * ctx.d, 100 * ctx.d); g.fillStyle = '#f2f2ef'; g.font = `600 ${64 * ctx.d}px monospace`; g.textAlign = 'center'; g.fillText(String(n), ctx.W / 2, ctx.H / 2 + 22 * ctx.d); g.textAlign = 'start'; }
      else if (this.r && this.pose === 'OPEN' && !this.fired) KC.ring(g, ctx, this.r.hand.image[9][0], this.r.hand.image[9][1], Math.min(1, (ctx.t - this.since) / 1000), '#9fc8a6');
    },
  });

  // ---------------- Sorozat a ✓-ig és „+ még egyszer” ----------------
  KC.card('sorozat', {
    title: 'Sorozat a ✓-ig és „+ még egyszer”', idle: '◉ a sorozatba',
    what: 'Egy dologról több kép egy sorozatba: minden ◉ hozzáad, a „✓ kész” lezárja. Ha utólag kell még egy (elfelejtett szög), a „+ még egyszer” a legutóbb lezárt sorozatba tesz egy új képet.',
    ui(ctl) { ctl.append(btn('✓ Kész', () => this.close(), 'btn sm'), btn('+ még egyszer', () => this.again())); this.listEl = h('div'); this.out.after(this.listEl); this.list(); },
    async shoot() { if (!this.sid) { this.sid = KC.uid(); this.k = 0; } await KC.snap({ series: this.sid, k: this.k++, cap: `sorozat ${this.k}.` }); this.list(); },
    close() { if (!this.sid) return; this.closed = this.sid; this.sid = null; KC.toast('Sorozat lezárva', '', true); this.list(); },
    async again() {
      if (!this.closed) { KC.toast('Nincs lezárt sorozat'); return; }
      if (!KC.cam.stream) { KC.toast('Előbb indítsd a kamerát'); return; }
      const n = (await KC.photos((p) => p.series === this.closed)).length;
      await KC.snap({ series: this.closed, k: n, again: true, cap: `+ még egyszer (${n + 1}.)` }); this.list();
    },
    async list() {
      const ph = await KC.photos((p) => p.series), by = new Map(); for (const p of ph) { if (!by.has(p.series)) by.set(p.series, []); by.get(p.series).push(p); }
      this.listEl.innerHTML = ''; [...by.entries()].reverse().slice(0, 4).forEach(([sid, rs]) => {
        this.listEl.appendChild(h('p', { className: 'dim' }, `${sid === this.sid ? 'folyamatban' : sid === this.closed ? 'utoljára lezárt' : 'lezárt'} · ${rs.length} kép`));
        const t = h('div'); this.listEl.appendChild(t); KC.thumbs(t, rs);
      });
      this.out.innerHTML = kv([['mostani sorozat', this.sid ? this.k + ' kép' : '—'], ['sorozatok', by.size]]);
    },
  });

  // ---------------- Séta videó a nyomvonalról, hanggal ----------------
  const MIMES = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
  KC.card('video', {
    title: 'Séta videó a nyomvonalról, hanggal', cam: 'environment', idle: 'Felvétel gomb',
    what: 'Videó a kábelnyomvonalról, csőről, helyiségekről, a saját hangoddal (mit hol látsz), közben GPS-pontokkal. A videó a telefonon marad (IndexedDB), lejátszható és letölthető.',
    camOpts() { return { audio: !this.mute || !this.mute.checked }; },
    ui(ctl) { const m = h('label', {}, '<input type="checkbox"> hang nélkül'); this.mute = m.querySelector('input'); this.rb = btn('● Felvétel', () => (this.mr ? this.end() : this.rec()), 'btn sm'); ctl.append(m, this.rb); this.listEl = h('div'); this.out.after(this.listEl); this.list(); },
    rec() {
      const s = KC.cam.stream; if (!s || !window.MediaRecorder) { KC.toast('Nincs videófelvétel ezen a böngészőn'); return; }
      const mime = MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      this.chunks = []; this.t0 = Date.now(); this.track = [];
      this.mr = new MediaRecorder(s, mime ? { mimeType: mime, videoBitsPerSecond: 2500000 } : {});
      this.mr.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.done = new Promise((res) => { this.mr.onstop = res; });
      this.mr.start(1000);
      if (navigator.geolocation) this.watch = navigator.geolocation.watchPosition((p) => this.track.push([p.coords.latitude, p.coords.longitude, Math.round(p.coords.accuracy), Date.now() - this.t0]), () => {}, { enableHighAccuracy: true });
      this.rb.textContent = '■ Leállítás'; KC.$('frame').classList.add('flash');
    },
    async end() {
      if (!this.mr) return null;
      const mr = this.mr; this.mr = null; mr.stop(); await this.done;
      if (this.watch != null) navigator.geolocation.clearWatch(this.watch);
      KC.$('frame').classList.remove('flash'); this.rb.textContent = '● Felvétel';
      const blob = new Blob(this.chunks, { type: mr.mimeType || 'video/webm' });
      const it = { id: 'video-' + KC.uid(), kind: 'video', t: this.t0, ms: Date.now() - this.t0, blob, mime: blob.type, bytes: blob.size, audio: KC.cam.stream ? KC.cam.stream.getAudioTracks().length > 0 : false, track: this.track, thumb: KC.thumb(KC.grab(240), 240) };
      await KC.db.put('items', it); KC.toast('Videó mentve', `${(it.ms / 1000).toFixed(1)} s · ${(blob.size / 1024).toFixed(0)} kB`, true); this.list();
      return it;
    },
    stop() { if (this.mr) this.end(); },
    async list() {
      const v = (await KC.db.all('items')).filter((x) => x.kind === 'video').sort((a, b) => b.t - a.t);
      this.listEl.innerHTML = v.slice(0, 5).map((x) => `<div class="srow" data-id="${x.id}"><img alt="" src="${x.thumb}"><span>${(x.ms / 1000).toFixed(1)} s · ${(x.bytes / 1024).toFixed(0)} kB<small>${esc(KC.fmtT(x.t))} · ${x.audio ? 'hanggal' : 'hang nélkül'} · ${x.track.length} GPS-pont · ${esc(x.mime)}</small></span><b>▶</b></div>`).join('');
      this.listEl.querySelectorAll('.srow').forEach((el) => el.addEventListener('click', () => {
        const x = v.find((y) => y.id === el.dataset.id), vid = h('video', { controls: true, src: URL.createObjectURL(x.blob) }); vid.style.width = '100%';
        const box = h('div', { className: 'view' }); box.appendChild(vid); el.after(box); box.appendChild(btn('Letöltés', () => KC.download(`seta-${x.t}.${/mp4/.test(x.mime) ? 'mp4' : 'webm'}`, x.blob)));
      }));
    },
  });

  // ---------------- Galéria cél, lista és nap szerint ----------------
  KC.card('galeria', {
    title: 'Galéria cél, lista és nap szerint (napi napló)', cam: false,
    what: 'A telefonon lévő összes fotó napok szerint (napi napló), azon belül cél vagy kártya szerint csoportosítva. Koppintásra nagy kép az adatokkal (idő, irány, hely, jegyzet), törléssel.',
    ui(ctl) { this.by = h('select', {}, '<option value="purpose">cél szerint</option><option value="card">kártya szerint</option><option value="list">képlista szerint</option>'); this.by.onchange = () => this.show(); ctl.append(this.by, btn('Frissítés', () => this.show())); this.gal = h('div'); this.big = h('div'); this.out.after(this.big, this.gal); this.show(); },
    async show() {
      const ph = (await KC.photos()).reverse(), days = new Map();
      for (const p of ph) { const d = KC.fmtT(p.t).slice(0, 12); if (!days.has(d)) days.set(d, []); days.get(d).push(p); }
      this.gal.innerHTML = ''; let groups = 0;
      for (const [d, rs] of days) {
        this.gal.appendChild(h('h3', { className: 'sec' }, `${esc(d)} · ${rs.length} fotó`));
        const key = (p) => (this.by.value === 'card' ? (KC.defs.get(p.card) || {}).title || p.card || '—' : this.by.value === 'list' ? p.list || '(nem képlista)' : p.purpose || '(nincs cél)'), g = new Map();
        for (const p of rs) { const k = key(p); if (!g.has(k)) g.set(k, []); g.get(k).push(p); }
        for (const [k, gs] of g) { groups++; this.gal.appendChild(h('p', { className: 'dim' }, `${esc(k)} (${gs.length})`)); const t = h('div'); this.gal.appendChild(t); KC.thumbs(t, gs.slice(0, 12), (r) => this.open(r)); }
      }
      this.out.innerHTML = kv([['fotók', ph.length], ['napok', days.size], ['csoportok', groups]]);
      this.groups = groups;
    },
    async open(r) {
      const url = URL.createObjectURL(r.blob);
      this.big.innerHTML = `<div class="view"><img alt="" src="${url}"></div>` + kv([['idő', KC.fmtT(r.t)], ['cél', r.purpose || ''], ['irány', r.heading == null ? '' : r.heading + '°'], ['hely', r.gps ? `${r.gps.lat.toFixed(5)}, ${r.gps.lon.toFixed(5)}` : ''], ['jegyzet', r.note || ''], ['méret', `${r.w}×${r.h}`]]);
      this.big.appendChild(btn('Törlés', async () => { await KC.db.del('photos', r.id); this.big.innerHTML = ''; this.show(); }));
    },
  });

  // ---------------- Kiadás: GPS nélkül, elmosva, bélyeggel; átadás ----------------
  KC.card('kiad', {
    title: 'Kiadás: GPS nélkül, elmosva, bélyeggel; átadás', cam: false,
    what: 'A fotók kiadása ZIP-ben vagy a telefon megosztásával: GPS és EXIF nélkül (újrakódolva), arcok elmosva, jelölésekkel, kérésre időbélyeggel; mellette egy jegyzék (JSON, fájlonként SHA-256). Az „Átadás csomag” a Sketchernek / Plannernek szól (azonosítókkal); az áthelyezés natív.',
    ui(ctl) {
      const ck = (t, on) => { const l = h('label', {}, `<input type="checkbox" ${on ? 'checked' : ''}> ${t}`); ctl.append(l); return l.querySelector('input'); };
      this.day = h('select', {}, '<option value="all">minden fotó</option><option value="today">csak a mai</option>'); ctl.append(this.day);
      this.o = { nogps: ck('GPS nélkül', true), blur: ck('arcok elmosva', true), marks: ck('jelölésekkel', true), stamp: ck('időbélyeg', false) };
      ctl.append(btn('ZIP', () => this.zip(), 'btn sm'), btn('Megosztás', () => this.share()), btn('Átadás csomag', () => this.handoff()));
    },
    async pick() { const t0 = new Date(); t0.setHours(0, 0, 0, 0); return KC.photos((p) => !p.of && (this.day.value === 'all' || p.t >= t0.getTime())); },
    async build() {
      const ph = await this.pick(), files = [], list = [];
      for (const [i, p] of ph.entries()) {
        const blob = await KC.exportCopy(p, { blur: this.o.blur.checked, marks: this.o.marks.checked, stamp: this.o.stamp.checked });
        const name = `foto_${String(i + 1).padStart(3, '0')}.jpg`;
        files.push({ name, data: blob });
        list.push(Object.assign({ name, id: p.id, t: new Date(p.t).toISOString(), purpose: p.purpose || null, cap: p.cap || null, note: p.note || null, heading: p.heading == null ? null : p.heading, pitch: p.pitch == null ? null : p.pitch, bytes: blob.size, sha256: await KC.sha256(blob) }, this.o.nogps.checked ? {} : { gps: p.gps || null }));
      }
      const man = { format: 'vrg-kamera-export', version: 1, at: new Date().toISOString(), options: { gps: !this.o.nogps.checked, blur: this.o.blur.checked, marks: this.o.marks.checked, stamp: this.o.stamp.checked }, files: list };
      files.push({ name: 'jegyzek.json', data: JSON.stringify(man, null, 1) });
      return { files, man };
    },
    async zip() { const { files, man } = await this.build(); const z = await KC.zip(files); KC.download('vrg-kamera-kiadas.zip', z); this.out.innerHTML = `<p class="ok">ZIP: ${man.files.length} fotó, ${(z.size / 1024).toFixed(0)} kB${man.options.gps ? '' : ', GPS nélkül'}.</p>`; return man; },
    async share() {
      const { files } = await this.build(), fl = files.filter((f) => f.data instanceof Blob).map((f) => new File([f.data], f.name, { type: 'image/jpeg' }));
      if (navigator.canShare && navigator.canShare({ files: fl })) { try { await navigator.share({ files: fl, title: 'VRG fotók' }); } catch (e) { /* cancelled */ } } else { KC.toast('Ez a böngésző nem oszt meg fájlt', 'ZIP-et használj'); }
    },
    async handoff() {
      const ph = await this.pick(), job = 'munka-' + new Date().toISOString().slice(0, 10), files = [];
      const items = ph.map((p, i) => ({ id: p.id, file: `kepek/${p.id}.jpg`, k: i, t: new Date(p.t).toISOString(), purpose: p.purpose || null, room: p.room || null, list: p.list || null, item: p.item == null ? null : p.item, heading: p.heading == null ? null : p.heading, note: p.note || null }));
      for (const p of ph) files.push({ name: `kepek/${p.id}.jpg`, data: await KC.exportCopy(p, { blur: true }) });
      files.push({ name: 'atadas.json', data: JSON.stringify({ format: 'vrg-kamera-handoff', version: 1, at: new Date().toISOString(), job, to: ['sketcher', 'planner'], items }, null, 1) });
      KC.download(`vrg-atadas-${job}.zip`, await KC.zip(files)); this.out.innerHTML = `<p class="ok">Átadás csomag: ${items.length} fotó azonosítóval.</p>`;
    },
  });

  // ---------------- Jegyzet fotónként, chipek, kulcsszó-figyelők ----------------
  const QUICK = ['hibás', 'cserélni', 'rendben', 'mérni kell', 'ügyfél kérése', 'sürgős', 'veszélyes'];
  KC.card('jegyzet', {
    title: 'Jegyzet fotónként, chipek, kulcsszó-figyelők', cam: false,
    what: 'Válassz egy fotót, írj hozzá jegyzetet, vagy koppints a gyors chipekre. A figyelt kulcsszavak (pl. veszély, sürgős) a fotót megjelölik (⚑), és a figyelt lista mutatja. A jegyzetek a képekkel együtt csomagban kiadhatók (a VRG Jegyzetekbe tükrözés natív).',
    ui(ctl) {
      this.note = h('textarea', { placeholder: 'jegyzet a kiválasztott fotóhoz' }); this.watch = h('input', { type: 'text', value: KC.pref.watch || 'veszély, sürgős, hiba, laza' });
      this.watch.onchange = () => { KC.pref.watch = this.watch.value; KC.savePref(); };
      this.chips = h('div'); KC.chips(this.chips, QUICK, null, (v) => { this.note.value = (this.note.value ? this.note.value.trim() + ', ' : '') + v; });
      this.gal = h('div'); ctl.append(this.gal, this.note, this.chips, h('span', { className: 'dim' }, 'figyelt szavak:'), this.watch, btn('Mentés', () => this.save(), 'btn sm'), btn('Jegyzet-csomag', () => this.pack()));
      this.flagged = h('div'); this.out.after(this.flagged); this.pick();
    },
    async pick() { const ph = (await KC.photos((p) => !p.of)).slice(-10).reverse(); KC.thumbs(this.gal, ph, (r) => this.use(r), this.rec && this.rec.id); if (!this.rec && ph[0]) this.use(ph[0]); this.flags(); },
    use(r) { this.rec = r; this.note.value = r.note || ''; this.gal.querySelectorAll('figure').forEach((f) => f.classList.toggle('sel', f.dataset.id === r.id)); },
    words() { return this.watch.value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean); },
    async save() {
      if (!this.rec) return null;
      const r = await KC.db.get('photos', this.rec.id), n = this.note.value.trim(), hit = this.words().filter((w) => n.toLowerCase().includes(w));
      r.note = n; r.flag = hit.length ? hit : null; await KC.db.put('photos', r); this.rec = r;
      KC.toast('Jegyzet mentve', hit.length ? '⚑ ' + hit.join(', ') : '', true); this.flags(); return r;
    },
    async flags() { const f = await KC.photos((p) => p.flag); this.flagged.innerHTML = f.length ? `<h3 class="sec">⚑ Figyelt (${f.length})</h3>` + f.slice(-8).reverse().map((p) => `<div class="srow"><img alt="" src="${p.thumb}"><span>${esc(p.note)}<small>${esc(p.flag.join(', '))} · ${esc(KC.fmtT(p.t))}</small></span><b>⚑</b></div>`).join('') : ''; },
    async pack() {
      const ph = await KC.photos((p) => p.note), files = ph.map((p) => ({ name: `kepek/${p.id}.jpg`, data: p.blob }));
      files.push({ name: 'jegyzetek.json', data: JSON.stringify({ format: 'vrg-kamera-notes', version: 1, at: new Date().toISOString(), notes: ph.map((p) => ({ id: p.id, file: `kepek/${p.id}.jpg`, t: new Date(p.t).toISOString(), note: p.note, flag: p.flag || null, purpose: p.purpose || null })) }, null, 1) });
      KC.download('vrg-jegyzetek.zip', await KC.zip(files));
    },
  });

  // ---------------- Lencseváltás és külső kamera ----------------
  KC.card('lencse', {
    title: 'Lencseváltás (0,5× / 1× / tele) és külső USB kamera', idle: 'válassz kamerát a listából',
    what: 'A böngésző által látott kamerák listája (a nevük az engedély után látszik); bármelyikre át lehet váltani. A 0,5× (ultraszéles) és a tele csak akkor választható, ha a telefon külön kameraként vagy nagyítás-tartományként kiadja; sok telefon egyetlen hátsót ad. USB (UVC) kamera Androidon néha megjelenik itt.',
    async start() {
      const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
      this.devs = all; const box = h('div', { className: 'chips' });
      all.forEach((d, i) => { const b = h('button', { className: d.deviceId === KC.cam.deviceId ? 'on' : '' }, esc(d.label || `kamera ${i + 1}`)); b.onclick = async () => { await KC.cam.start({ deviceId: d.deviceId }); this.info(); box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; box.appendChild(b); });
      this.out.innerHTML = ''; this.out.appendChild(box); this.infoEl = h('div'); this.out.appendChild(this.infoEl); this.info();
    },
    info() {
      const s = KC.cam.settings(), c = KC.cam.caps();
      this.infoEl.innerHTML = kv([['kamerák', this.devs.length], ['most', `${s.width}×${s.height}`], ['irány', s.facingMode || '—'], ['nagyítás', c.zoom ? `${c.zoom.min}–${c.zoom.max}×${c.zoom.min < 1 ? ' (ultraszéles is)' : ''}` : 'nincs'], ['fókusz', (c.focusMode || []).join(', ') || '—']]);
    },
  });

  // ---------------- Érintészár, ébren tartás, Bluetooth távkioldó ----------------
  KC.card('zar', {
    title: 'Érintészár, ébren tartás, Bluetooth távkioldó', idle: 'Enter / szóköz = fotó',
    what: 'Érintészár: a kép nem reagál érintésre (zsebben, létrán), feloldás: a lakat 1 s nyomva. Ébren tartás: a képernyő nem alszik el (Wake Lock). Bluetooth távkioldó: ha billentyűt küld (Enter, szóköz, médiagomb), az fotóz; a hangerő gombot a böngésző nem kapja meg.',
    ui(ctl) {
      this.wl = h('label', {}, '<input type="checkbox"> ébren tartás'); this.wl.querySelector('input').onchange = (e) => this.wake(e.target.checked);
      ctl.append(btn('Érintészár', () => this.lock(true), 'btn sm'), this.wl);
      const L = KC.$('lockLayer'); let t = 0;
      L.addEventListener('pointerdown', (e) => { e.preventDefault(); clearTimeout(t); t = setTimeout(() => this.lock(false), 1000); });
      L.addEventListener('pointerup', () => clearTimeout(t)); L.addEventListener('pointercancel', () => clearTimeout(t));
      this.key = (e) => { if (!KC.active || KC.active.def !== this || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; if (['Enter', ' ', 'MediaPlayPause', 'AudioVolumeUp', 'VolumeUp', 'Camera'].includes(e.key)) { e.preventDefault(); this.shoot(); } };
    },
    start() { window.addEventListener('keydown', this.key); this.n = 0; },
    stop() { window.removeEventListener('keydown', this.key); this.lock(false); this.wake(false); },
    lock(on) { KC.$('lockLayer').hidden = !on; this.locked = on; KC.status(on ? 'ZÁRVA' : ''); },
    async wake(on) {
      try { if (on) { this.sentinel = await navigator.wakeLock.request('screen'); this.out.innerHTML = '<p class="ok">A képernyő ébren marad.</p>'; } else if (this.sentinel) { await this.sentinel.release(); this.sentinel = null; } }
      catch (e) { this.out.innerHTML = `<p class="warn">Ébren tartás: ${esc(e.message || 'nem támogatott')}</p>`; }
    },
    async shoot() { await KC.snap({ cap: 'távkioldó', purpose: 'Egyéb' }); this.n = (this.n || 0) + 1; this.out.innerHTML = kv([['távkioldós fotók', this.n]]); },
  });

  // ---------------- Tükör ----------------
  KC.card('tukor', {
    title: 'Tükör: elülső kamera, kitöltő fénnyel', cam: 'user', idle: 'tükör',
    what: 'Az elülső kamera tükörként (a kép tükrözve, mint egy tükörben), körben fehér kitöltő fénnyel a sötét sarkokhoz, nagyítással; ❚❚ kimerevít. A natív Tükör (M78) mintájára.',
    ui(ctl) {
      const f = h('label', {}, 'fény <input type="range" min="0" max="140" step="10" value="60">'); this.fill = f.querySelector('input'); this.fill.oninput = () => this.light();
      const z = h('label', {}, 'nagyítás <input type="range" min="1" max="3" step="0.1" value="1">'); this.z = z.querySelector('input'); this.z.oninput = () => tf(+this.z.value, 0);
      ctl.append(f, z);
    },
    start() { this.light(); },
    light() { const fr = KC.$('frame'), v = +this.fill.value; fr.classList.toggle('fill', v > 0); fr.style.padding = v ? v + 'px' : ''; },
    stop() { const fr = KC.$('frame'); fr.classList.remove('fill'); fr.style.padding = ''; tf(1, 0); this.z.value = 1; },
  });

  // ---------------- EXIF olvasás és törlés, import ----------------
  KC.card('exif', {
    title: 'EXIF olvasás és törlés, import a galériából', cam: false,
    what: 'Válassz képet a galériából (a telefon kamera-appjával készültet): kiírja az EXIF adatait (gyártó, típus, idő, GPS-hely), és tisztított másolatot készít (újrakódolva, EXIF és GPS nélkül), amit visszaolvasva ellenőriz. A tisztított másolat a fotók közé kerül.',
    ui(ctl) { this.file = h('input', { type: 'file', accept: 'image/jpeg,image/*' }); this.file.onchange = () => this.file.files[0] && this.read(this.file.files[0]); ctl.append(this.file); },
    async read(f) {
      const ex = await KC.exif(f), t = ex.tags;
      const img = await KC.imgOf({ blob: f }), c = KC.grab(0, img), clean = await KC.toBlob(c, 'image/jpeg', 0.92), ex2 = await KC.exif(clean);
      const rec = { id: KC.uid(), t: Date.now(), w: c.width, h: c.height, blob: clean, thumb: KC.thumb(c, 240), card: 'exif', cap: 'EXIF nélkül', imported: f.name, hadGps: ex.gps };
      await KC.db.put('photos', rec);
      this.out.innerHTML = kv([['EXIF', ex.exif ? 'van' : 'nincs'], ['gyártó / típus', [t.make, t.model].filter(Boolean).join(' ')], ['idő', t.date || ''], ['GPS', ex.gps ? `${(t.lat || 0).toFixed(5)}, ${(t.lon || 0).toFixed(5)}` : 'nincs'], ['tisztított: EXIF', ex2.exif ? 'VAN' : 'nincs'], ['tisztított: GPS', ex2.gps ? 'VAN' : 'nincs']]) +
        `<p class="${ex2.exif || ex2.gps ? 'bad' : 'ok'}">${ex2.exif || ex2.gps ? 'A másolatban maradt metaadat!' : '✓ A tisztított másolat metaadat nélküli, a fotók közé került.'}</p>`;
      this.res = { ex, ex2 };
      return this.res;
    },
  });

  // ---------------- Sértetlenségi jegyzék (SHA-256) ----------------
  KC.card('hash', {
    title: 'Sértetlenségi jegyzék (SHA-256 fájlonként)', cam: false,
    what: 'Minden fotó SHA-256 ujjlenyomata egy jegyzékben (JSON + SHA256SUMS), és a jegyzék saját lenyomata: később ellenőrizhető, hogy egyetlen kép sem változott. A Data Vault pecsétformátuma (jelmondattal) natív / PC-s feladat.',
    ui(ctl) { ctl.append(btn('Jegyzék készítése', () => this.make(), 'btn sm'), btn('Ellenőrzés', () => this.verify()), btn('ZIP kiadás', () => this.zip())); },
    async make() {
      const ph = await KC.photos(), files = [];
      for (const p of ph) files.push({ id: p.id, name: `${p.id}.jpg`, bytes: p.blob.size, sha256: await KC.sha256(p.blob) });
      const body = { format: 'vrg-kamera-hashes', version: 1, at: new Date().toISOString(), files };
      const self = await KC.sha256(new TextEncoder().encode(JSON.stringify(body)));
      this.man = Object.assign(body, { manifest_sha256: self });
      await KC.db.put('items', { id: 'hash-latest', kind: 'hashes', man: this.man, t: Date.now() });
      this.out.innerHTML = kv([['fájlok', files.length], ['jegyzék lenyomata', self.slice(0, 16) + '…']]);
      return this.man;
    },
    async verify() {
      const it = await KC.db.get('items', 'hash-latest'); if (!it) { KC.toast('Előbb jegyzék'); return null; }
      let ok = 0, bad = 0, gone = 0;
      for (const f of it.man.files) { const p = await KC.db.get('photos', f.id); if (!p) { gone++; continue; } if ((await KC.sha256(p.blob)) === f.sha256) ok++; else bad++; }
      this.out.innerHTML = kv([['egyezik', ok], ['változott', bad], ['hiányzik', gone]]) + `<p class="${bad ? 'bad' : 'ok'}">${bad ? 'Van megváltozott kép!' : '✓ Minden megmaradt kép egyezik a jegyzékkel.'}</p>`;
      return { ok, bad, gone };
    },
    async zip() {
      const man = this.man || await this.make(), ph = await KC.photos(), files = ph.map((p) => ({ name: `${p.id}.jpg`, data: p.blob }));
      files.push({ name: 'jegyzek.json', data: JSON.stringify(man, null, 1) }, { name: 'SHA256SUMS', data: man.files.map((f) => `${f.sha256}  ${f.name}`).join('\n') + '\n' });
      KC.download('vrg-kamera-jegyzek.zip', await KC.zip(files));
    },
  });

  // ---------------- Koppintásra körvonal és kivágás ----------------
  /** Interactive segmentation at p of canvas c: { W, H, m (1 = the thing), frac } (the region holding p only). */
  KC.segAt = async (c, p) => {
    const seg = await KC.mp.task('InteractiveSegmenter', 'iseg', { outputCategoryMask: true, outputConfidenceMasks: false });
    let out = null;
    seg.segment(c, { keypoint: { x: p[0], y: p[1] } }, (res) => {
      const mk = res.categoryMask; if (!mk) return;
      const W = mk.width, H = mk.height, a = mk.getAsUint8Array(), i0 = KC.clamp(Math.round(p[1] * (H - 1)), 0, H - 1) * W + KC.clamp(Math.round(p[0] * (W - 1)), 0, W - 1), want = a[i0], m = new Uint8Array(W * H), st = [i0];
      m[i0] = 1; let n = 0;
      while (st.length) { const i = st.pop(), x = i % W; n++; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && !m[j] && a[j] === want) { m[j] = 1; st.push(j); } }
      out = { W, H, m, frac: n / (W * H) };
    });
    return out;
  };
  KC.card('kivag', {
    title: 'Koppintásra körvonal és kivágás', idle: 'koppints egy tárgyra (a kép megáll)',
    what: 'Koppints a képen egy tárgyra: a kép megáll, és a tárgy körvonala kirajzolódik (interaktív szegmentálás, MagicTouch modell, a telefonon). A „Kivágás mentése” átlátszó hátterű PNG-t ment (pl. egy szerelvény a katalógusképhez).',
    ui(ctl) { ctl.append(btn('Kivágás mentése', () => this.save(), 'btn sm'), btn('Új koppintás', () => { this.mask = null; KC.freeze(false); })); this.view = h('div', { className: 'view' }); this.out.after(this.view); },
    async pointer(type, u, v) {
      if (type !== 'down' || this.busy) return;
      this.busy = true;
      try {
        if (!KC.frozen) KC.freeze(true);
        KC.status('körvonal…');
        const src = KC.grab(720), s = await KC.segAt(src, [u, v]);
        if (!s || s.frac < 0.001 || s.frac > 0.9) { this.out.innerHTML = '<p class="warn">Nem talált külön tárgyat itt.</p>'; this.mask = null; return; }
        const mc = document.createElement('canvas'); mc.width = s.W; mc.height = s.H; const g = mc.getContext('2d'), im = g.createImageData(s.W, s.H);
        for (let i = 0; i < s.m.length; i++) if (s.m[i]) { im.data[i * 4] = 159; im.data[i * 4 + 1] = 200; im.data[i * 4 + 2] = 166; im.data[i * 4 + 3] = 255; }
        g.putImageData(im, 0, 0); this.mask = mc; this.seg = s; this.src = src;
        this.out.innerHTML = kv([['a kép hányada', (s.frac * 100).toFixed(1) + '%']]);
        KC.status('kész: Kivágás mentése');
      } catch (e) { this.out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; } finally { this.busy = false; }
    },
    draw(g, ctx) { if (!this.mask) return; const [x0, y0] = ctx.map(0, 0), [x1, y1] = ctx.map(1, 1); g.save(); g.globalAlpha = 0.45; if (x1 < x0) { g.translate(x0, 0); g.scale(-1, 1); g.drawImage(this.mask, 0, y0, x0 - x1, y1 - y0); } else g.drawImage(this.mask, x0, y0, x1 - x0, y1 - y0); g.restore(); },
    stop() { this.mask = null; },
    async save() {
      if (!this.mask) { KC.toast('Előbb koppints egy tárgyra'); return null; }
      const s = this.seg, src = this.src, W = src.width, H = src.height, out = document.createElement('canvas'); out.width = W; out.height = H;
      const g = out.getContext('2d'); g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const mx = Math.min(s.W - 1, Math.floor(x / W * s.W)), my = Math.min(s.H - 1, Math.floor(y / H * s.H)); if (!s.m[my * s.W + mx]) im.data[(y * W + x) * 4 + 3] = 0; }
      g.putImageData(im, 0, 0);
      let x0 = s.W, y0 = s.H, x1 = 0, y1 = 0; for (let i = 0; i < s.m.length; i++) if (s.m[i]) { const x = i % s.W, y = (i / s.W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const cw = Math.max(2, Math.round((x1 - x0 + 1) / s.W * W)), ch = Math.max(2, Math.round((y1 - y0 + 1) / s.H * H)), cut = document.createElement('canvas'); cut.width = cw; cut.height = ch;
      cut.getContext('2d').drawImage(out, x0 / s.W * W, y0 / s.H * H, cw, ch, 0, 0, cw, ch);
      const blob = await KC.toBlob(cut, 'image/png'), rec = { id: KC.uid(), t: Date.now(), w: cw, h: ch, blob, thumb: cut.toDataURL('image/png'), card: 'kivag', cap: 'kivágás (PNG)', png: true };
      await KC.db.put('photos', rec);
      this.view.innerHTML = `<img alt="" src="${URL.createObjectURL(blob)}" style="background:repeating-conic-gradient(#444 0 25%,#666 0 50%) 0 0/16px 16px">`;
      KC.toast('Kivágás mentve', `${cw}×${ch} PNG`, true); return rec;
    },
  });

  // ---------------- Egész ember elmosása ----------------
  KC.card('emberek', {
    title: 'Egész ember elmosása (szegmentálás)', idle: 'emberkereső tölt…',
    what: 'Az emberi alakot (nem csak az arcot) keresi a képen (MediaPipe szelfi-szegmentálás, a telefonon), élőben pirossal jelöli; a ◉ fotó kiadható másolatán az emberek elmosva. Ügyfél, családtag, szomszéd a háttérben.',
    async start() { this.seg = await KC.mp.task('ImageSegmenter', 'seg', { runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }); this.ts = 0; this.mask = null; },
    frame(ctx) {
      if (!this.seg || ctx.frozen || ctx.t - (this.at || 0) < 150) return; this.at = ctx.t;
      const v = KC.$('vid'); if (v.readyState < 2) return;
      this.ts = Math.max(this.ts + 1, Math.round(ctx.t));
      this.seg.segmentForVideo(v, this.ts, (res) => {
        const m = res.confidenceMasks && res.confidenceMasks[0]; if (!m) return;
        const W = m.width, H = m.height, a = m.getAsFloat32Array(), c = this.mc || (this.mc = document.createElement('canvas'));
        c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); let n = 0;
        for (let i = 0; i < a.length; i++) if (a[i] > 0.5) { n++; im.data[i * 4] = 227; im.data[i * 4 + 1] = 80; im.data[i * 4 + 2] = 70; im.data[i * 4 + 3] = 255; }
        g.putImageData(im, 0, 0); this.mask = c; this.frac = n / a.length;
      });
      if (ctx.t - (this.uiAt || 0) > 400) { this.uiAt = ctx.t; KC.status(this.frac > 0.01 ? `ember a képen: ${Math.round(this.frac * 100)}%` : 'nincs ember a képen'); }
    },
    draw(g, ctx) { if (!this.mask || !(this.frac > 0)) return; const [x0, y0] = ctx.map(0, 0), [x1, y1] = ctx.map(1, 1); g.save(); g.globalAlpha = 0.4; if (x1 < x0) { g.translate(x0, 0); g.scale(-1, 1); g.drawImage(this.mask, 0, y0, x0 - x1, y1 - y0); } else g.drawImage(this.mask, x0, y0, x1 - x0, y1 - y0); g.restore(); },
    async shoot() {
      const rec = await KC.snap({ personal: true, cap: 'emberek (eredeti)' }), img = await KC.imgOf(rec), W = rec.w, H = rec.h;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      if (this.mask && this.frac > 0.001) {
        const px = document.createElement('canvas'); px.width = Math.max(2, W >> 5); px.height = Math.max(2, H >> 5); px.getContext('2d').drawImage(img, 0, 0, px.width, px.height);
        const blur = document.createElement('canvas'); blur.width = W; blur.height = H; const bg = blur.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(px, 0, 0, W, H);
        bg.globalCompositeOperation = 'destination-in'; bg.imageSmoothingEnabled = true; bg.drawImage(this.mask, 0, 0, W, H); g.drawImage(blur, 0, 0);
      }
      const blob = await KC.toBlob(cv, 'image/jpeg', 0.9), out = Object.assign({}, rec, { id: KC.uid(), t: Date.now(), blob, thumb: KC.thumb(cv, 240), of: rec.id, cap: 'emberek elmosva', personal: false });
      await KC.db.put('photos', out);
      this.out.innerHTML = `<p class="ok">Másolat mentve: ${Math.round((this.frac || 0) * 100)}% ember elmosva.</p><div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>eredeti</figcaption></figure><figure><img alt="" src="${out.thumb}"><figcaption>elmosva</figcaption></figure></div>`;
      return out;
    },
  });

  // ---------------- Aláírás nyilatkozattal ----------------
  KC.card('alair', {
    title: 'Aláírás nyilatkozattal', cam: false,
    what: 'A munka átvételének aláírása a telefonon: a nyilatkozat szövege (szerkeszthető), a név és az ujjal írt aláírás, idővel. A fotó-jegyzőkönyv (jkv) végére kerül. Csak a telefonon tárolódik.',
    ui(ctl) {
      this.text = h('textarea', {}, 'A fent dokumentált munkát a mai napon megtekintettem, és átvettem.'); this.name = h('input', { type: 'text', placeholder: 'név' });
      this.view = h('div', { className: 'view' }); this.view.style.background = '#fff'; this.pad = h('canvas'); this.view.appendChild(this.pad);
      ctl.append(this.text, this.name); ctl.after(this.view); this.view.after(h('div', { className: 'ctl' }));
      const bar = this.view.nextSibling; bar.append(btn('Törlés', () => this.clear()), btn('Mentés', () => this.save(), 'btn sm'));
      requestAnimationFrame(() => this.clear());
      let on = false; const g = () => this.pad.getContext('2d');
      const pt = (e) => { const r = this.pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * this.pad.width, (e.clientY - r.top) / r.height * this.pad.height]; };
      this.pad.addEventListener('pointerdown', (e) => { on = true; this.pad.setPointerCapture(e.pointerId); const [x, y] = pt(e); g().beginPath(); g().moveTo(x, y); this.ink = true; });
      this.pad.addEventListener('pointermove', (e) => { if (!on) return; const [x, y] = pt(e); const c = g(); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#111'; c.lineTo(x, y); c.stroke(); });
      this.pad.addEventListener('pointerup', () => { on = false; });
      KC.db.get('items', 'alairas').then((s) => { if (s) this.out.innerHTML = `<p class="dim">Mentett aláírás: ${esc(s.name || '')} · ${esc(KC.fmtT(s.t))}</p>`; });
    },
    clear() { const w = this.view.clientWidth || 320; this.pad.width = w * 2; this.pad.height = w * 0.8; const g = this.pad.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, this.pad.width, this.pad.height); g.strokeStyle = '#999'; g.beginPath(); g.moveTo(20, this.pad.height * 0.8); g.lineTo(this.pad.width - 20, this.pad.height * 0.8); g.stroke(); this.ink = false; },
    async save() {
      if (!this.ink) { KC.toast('Nincs aláírás'); return null; }
      const s = { id: 'alairas', kind: 'signature', text: this.text.value.trim(), name: this.name.value.trim(), png: this.pad.toDataURL('image/png'), t: Date.now() };
      await KC.db.put('items', s); KC.toast('Aláírás mentve', s.name, true); this.out.innerHTML = '<p class="ok">✓ Mentve: a fotó-jegyzőkönyv végére kerül.</p>'; return s;
    },
  });

  // ---------------- Diktálás és hangjegyzet ----------------
  KC.card('diktal', {
    title: 'Diktálás és hangjegyzet a fotóhoz', cam: false,
    what: 'Hangjegyzet a legutóbbi fotóhoz (felvétel a telefonon, hálózat nélkül is). A diktálás (beszéd → szöveg) a böngésző felismerőjével: Chrome-ban ez szerveren fut, nem offline, ezért csak kérésre; a telefon saját offline felismerője natív.',
    ui(ctl) { this.rb = btn('● Hangjegyzet', () => (this.mr ? this.end() : this.rec()), 'btn sm'); ctl.append(this.rb, btn('Diktálás (online)', () => this.dictate())); this.listEl = h('div'); this.out.after(this.listEl); this.list(); },
    async rec() {
      try { this.s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { this.out.innerHTML = `<p class="bad">Mikrofon: ${esc(e.message)}</p>`; return; }
      this.chunks = []; this.t0 = Date.now(); this.mr = new MediaRecorder(this.s); this.mr.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
      this.done = new Promise((r) => { this.mr.onstop = r; }); this.mr.start(500); this.rb.textContent = '■ Leállítás';
    },
    async end() {
      const mr = this.mr; this.mr = null; mr.stop(); await this.done; this.s.getTracks().forEach((t) => t.stop()); this.rb.textContent = '● Hangjegyzet';
      const blob = new Blob(this.chunks, { type: mr.mimeType || 'audio/webm' }), ph = await KC.photos((p) => !p.of), rec = ph[ph.length - 1];
      if (!rec) { KC.toast('Nincs fotó a hangjegyzethez'); return null; }
      rec.voice = blob; rec.voiceMs = Date.now() - this.t0; await KC.db.put('photos', rec);
      KC.toast('Hangjegyzet a fotón', `${(rec.voiceMs / 1000).toFixed(1)} s`, true); this.list(); return rec;
    },
    dictate() {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { this.out.innerHTML = '<p class="warn">Ez a böngésző nem ad beszédfelismerést.</p>'; return; }
      const r = new SR(); r.lang = 'hu-HU'; r.interimResults = true;
      r.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(' '); this.out.innerHTML = `<p class="big">${esc(t)}</p><p class="dim">a böngésző felismerője (online)</p>`; this.text = t; };
      r.onerror = (e) => { this.out.innerHTML = `<p class="warn">Diktálás: ${esc(e.error)}</p>`; };
      r.start();
    },
    async list() {
      const ph = await KC.photos((p) => p.voice);
      this.listEl.innerHTML = ''; ph.slice(-5).reverse().forEach((p) => { const row = h('div', { className: 'srow' }, `<img alt="" src="${p.thumb}"><span>${(p.voiceMs / 1000).toFixed(1)} s hang<small>${esc(KC.fmtT(p.t))}</small></span><b>▶</b>`); row.onclick = () => new Audio(URL.createObjectURL(p.voice)).play().catch(() => {}); this.listEl.appendChild(row); });
    },
  });

  // ---------------- A telefon kamera-appja tartaléknak ----------------
  KC.card('app', {
    title: 'A telefon kamera-appja tartaléknak', cam: false,
    what: 'Ha a böngésző kamerája gyenge (pl. nincs teljes felbontás, nincs HDR / éjszakai mód), a telefon saját kamera-appja nyílik (fájlválasztó „capture”), a kép visszajön ide, és a fotók közé kerül. A GPS a kiadáskor lekerül róla.',
    ui(ctl) { this.file = h('input', { type: 'file', accept: 'image/*', capture: 'environment' }); this.file.onchange = () => this.file.files[0] && this.take(this.file.files[0]); ctl.append(this.file); },
    async take(f) {
      const img = await KC.imgOf({ blob: f }), c = KC.grab(480, img), ex = await KC.exif(f);
      const rec = Object.assign({ id: KC.uid(), t: Date.now(), w: img.naturalWidth, h: img.naturalHeight, blob: f, thumb: KC.thumb(c, 240), card: 'app', cap: 'kamera-app', imported: f.name || 'kamera-app', exifGps: ex.gps }, KC.pose());
      await KC.db.put('photos', rec);
      this.out.innerHTML = kv([['méret', `${rec.w}×${rec.h}`], ['fájl', `${(f.size / 1024).toFixed(0)} kB`], ['GPS az eredetiben', ex.gps ? 'van (kiadáskor lekerül)' : 'nincs']]) + `<div class="thumbs"><figure><img alt="" src="${rec.thumb}"><figcaption>a fotók közé került</figcaption></figure></div>`;
      return rec;
    },
  });

  // ---------------- Kar követése vállig ----------------
  const ARMS = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12]];
  const ang = (a, b, c) => { const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y]; return Math.acos(KC.clamp((v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1), -1, 1)) * 180 / Math.PI; };
  KC.card('kar', {
    title: 'Kar követése vállig (egy és két kar)', idle: 'testtartás-modell tölt…',
    what: 'A testtartás-modell (MediaPipe Pose Lite, a telefonon) a vállat, könyököt, csuklót követi, egy vagy két karon (két ember is). Kiírja a könyökszöget: a kézjelnél nagyobb mozdulatokhoz (kar-gesztus, távoli vezérlés).',
    async start() { this.pl = await KC.mp.task('PoseLandmarker', 'pose', { runningMode: 'VIDEO', numPoses: 2 }); this.ts = 0; this.poses = []; },
    frame(ctx) {
      if (!this.pl || ctx.frozen || ctx.t - (this.at || 0) < 66) return; this.at = ctx.t;
      const v = KC.$('vid'); if (v.readyState < 2) return; this.ts = Math.max(this.ts + 1, Math.round(ctx.t));
      const r = this.pl.detectForVideo(v, this.ts); this.poses = r.landmarks || [];
      if (ctx.t - (this.uiAt || 0) > 400) {
        this.uiAt = ctx.t;
        if (!this.poses.length) { KC.status('nincs ember a képen'); this.out.innerHTML = '<p class="dim">Nincs ember a képen.</p>'; return; }
        this.out.innerHTML = kv(this.poses.flatMap((p, i) => [[`${i + 1}. bal könyök`, Math.round(ang(p[11], p[13], p[15])) + '°'], [`${i + 1}. jobb könyök`, Math.round(ang(p[12], p[14], p[16])) + '°']]));
        KC.status(`${this.poses.length} ember`);
      }
    },
    draw(g, ctx) { for (const p of this.poses || []) { for (const [a, b] of ARMS) KC.polyUV(g, ctx, [[p[a].x, p[a].y], [p[b].x, p[b].y]], '#a9bad3'); for (const i of [11, 12, 13, 14, 15, 16]) { const [x, y] = ctx.map(p[i].x, p[i].y); g.fillStyle = '#f2f2ef'; g.beginPath(); g.arc(x, y, 4 * ctx.d, 0, 7); g.fill(); } } },
    stop() { this.poses = []; },
  });

  // ---------------- Kesztyűteszt ----------------
  KC.card('kesztyu', {
    title: 'Kesztyűteszt: megtalálja-e a kezet kesztyűben', idle: 'kézkövető tölt…',
    what: 'Két mérés egymás után, 10–10 másodperc: előbb csupasz kézzel, aztán munkakesztyűben mozgasd a kezed a kép előtt. A kártya kiírja, a képkockák hány %-án találta meg a kezet, és milyen biztonsággal: így látszik, kesztyűben is használható-e a Kézjel.',
    ui(ctl) { this.secs = 10; ctl.append(btn('1) Csupasz kéz', () => this.measure('csupasz'), 'btn sm'), btn('2) Kesztyűben', () => this.measure('kesztyű'), 'btn sm')); this.res = {}; },
    async start() { KC.status('kézkövető töltődik…'); await KC.hands.load('hl'); KC.status('kész: indítsd a mérést'); },
    measure(kind) { this.run = { kind, t0: performance.now(), n: 0, hit: 0, score: 0 }; KC.toast(`${kind}: ${this.secs} s`, 'mozgasd a kezed'); },
    frame(ctx) {
      const r = KC.hands.detect(ctx.t), m = this.run; this.r = r;
      if (!m) return;
      m.n++; if (r) { m.hit++; m.score += r.hand.score || 0; }
      const left = this.secs * 1000 - (ctx.t - m.t0);
      KC.status(`${m.kind}: ${Math.ceil(left / 1000)} s · ${Math.round(m.hit / m.n * 100)}%`);
      if (left <= 0) { this.res[m.kind] = { rate: m.hit / m.n, score: m.hit ? m.score / m.hit : 0, n: m.n }; this.run = null; this.show(); }
    },
    draw(g, ctx) { if (this.r) KC.hands.draw(g, ctx, this.r.hand); },
    show() {
      const row = (k) => { const x = this.res[k]; return x ? [`${k}`, `${Math.round(x.rate * 100)}% · bizt. ${x.score.toFixed(2)} · ${x.n} kép`] : [k, '—']; };
      this.out.innerHTML = kv([row('csupasz'), row('kesztyű')]);
    },
  });

  // ---------------- Önkioldó és időközös fotók ----------------
  KC.card('idozito', {
    title: 'Önkioldó és időközös fotók', idle: 'Önkioldó / Időközös',
    what: 'Önkioldó (1–10 s, nagy visszaszámlálással: két kézzel tartott létra, kapcsolótábla mögé nyúlva) és időközös fotók (N másodpercenként M kép, pl. egy mérés vagy száradás alatt).',
    ui(ctl) {
      this.dly = h('select', {}, [1, 3, 5, 10].map((s) => `<option value="${s}" ${s === 3 ? 'selected' : ''}>${s} s</option>`).join(''));
      this.every = h('select', {}, [1, 2, 5, 10, 30].map((s) => `<option value="${s}" ${s === 5 ? 'selected' : ''}>${s} s-onként</option>`).join(''));
      this.cnt = h('select', {}, [2, 3, 5, 10].map((s) => `<option value="${s}" ${s === 3 ? 'selected' : ''}>${s} kép</option>`).join(''));
      ctl.append(this.dly, btn('Önkioldó', () => this.self(), 'btn sm'), this.every, this.cnt, btn('Időközös', () => this.interval(), 'btn sm'), btn('Leállítás', () => this.halt()));
    },
    self() { this.halt(); this.cd = { end: performance.now() + +this.dly.value * 1000 }; },
    interval() { this.halt(); this.iv = { every: +this.every.value * 1000, left: +this.cnt.value, next: performance.now() }; },
    halt() { this.cd = null; this.iv = null; },
    stop() { this.halt(); },
    frame(ctx) {
      if (this.cd && ctx.t >= this.cd.end) { this.cd = null; KC.snap({ cap: 'önkioldó' }).then(() => KC.toast('Fotó', 'önkioldó', true)); }
      if (this.iv && ctx.t >= this.iv.next) { this.iv.next = ctx.t + this.iv.every; this.iv.left--; KC.snap({ cap: 'időközös' }); if (this.iv.left <= 0) { this.iv = null; KC.toast('Időközös kész', '', true); } }
      if (ctx.t - (this.uiAt || 0) > 250) { this.uiAt = ctx.t; KC.status(this.iv ? `időközös: még ${this.iv.left} kép` : this.cd ? 'önkioldó…' : ''); }
    },
    draw(g, ctx) {
      if (!this.cd) return; const n = Math.ceil((this.cd.end - ctx.t) / 1000);
      g.fillStyle = 'rgba(15,15,15,.55)'; g.fillRect(ctx.W / 2 - 60 * ctx.d, ctx.H / 2 - 60 * ctx.d, 120 * ctx.d, 120 * ctx.d);
      g.fillStyle = '#f2f2ef'; g.font = `600 ${84 * ctx.d}px monospace`; g.textAlign = 'center'; g.fillText(String(Math.max(0, n)), ctx.W / 2, ctx.H / 2 + 28 * ctx.d); g.textAlign = 'start';
    },
  });

  // ---------------- Éles képkockák videóból ----------------
  KC.card('kockak', {
    title: 'Éles képkockák videóból', idle: 'Felvétel: 3 s',
    what: 'Rövid felvétel (vagy egy videófájl) képkockái közül a legélesebbeket menti fotóként: rázkódó kézből, létráról, autóból is lesz használható kép. Az élesség a Laplace-szűrő szórása.',
    ui(ctl) {
      this.dur = h('select', {}, '<option value="1">1 s</option><option value="3" selected>3 s</option><option value="5">5 s</option>'); this.keep = h('select', {}, '<option value="1">1 kép</option><option value="3" selected>3 kép</option>');
      const f = h('input', { type: 'file', accept: 'video/*' }); f.onchange = () => f.files[0] && this.fromFile(f.files[0]);
      ctl.append(this.dur, this.keep, btn('Felvétel', () => this.live(), 'btn sm'), f);
    },
    async pickBest(frames) {
      frames.sort((a, b) => b.s - a.s);
      const best = frames.slice(0, +this.keep.value), out = [];
      for (const [i, f] of best.entries()) { const blob = await KC.toBlob(f.c, 'image/jpeg', 0.92); const rec = { id: KC.uid(), t: Date.now(), w: f.c.width, h: f.c.height, blob, thumb: KC.thumb(f.c, 240), card: 'kockak', cap: `legélesebb ${i + 1}.`, sharp: Math.round(f.s) }; await KC.db.put('photos', rec); out.push(rec); }
      const all = frames.map((f) => f.s);
      this.out.innerHTML = kv([['képkockák', frames.length], ['mentve', out.length], ['legjobb élesség', Math.round(all[0] || 0)], ['legrosszabb', Math.round(Math.min(...all))]]); const t = h('div'); this.out.appendChild(t); KC.thumbs(t, out);
      return out;
    },
    async live() {
      if (!KC.cam.stream) { KC.toast('Előbb Indítás'); return null; }
      const frames = [], end = performance.now() + +this.dur.value * 1000;
      KC.status('felvétel…');
      while (performance.now() < end) { const c = KC.grab(960); frames.push({ c, s: KC.sharpness(KC.grab(320, c)).score }); await KC.sleep(110); }
      KC.status('');
      return this.pickBest(frames);
    },
    async fromFile(f) {
      const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(f); await new Promise((r) => { v.onloadedmetadata = r; });
      const frames = [], n = Math.min(40, Math.ceil(v.duration * 8));
      for (let i = 0; i < n; i++) { v.currentTime = v.duration * i / n; await new Promise((r) => { v.onseeked = r; }); const c = KC.grab(960, v); frames.push({ c, s: KC.sharpness(KC.grab(320, c)).score }); }
      return this.pickBest(frames);
    },
  });

  // ---------------- Majdnem-ismétlődő fotók ----------------
  const dhash = async (rec) => { const img = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = rec.thumb; }); const c = document.createElement('canvas'); c.width = 9; c.height = 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 9, 8); const d = g.getImageData(0, 0, 9, 8).data, b = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = (y * 9 + x) * 4, j = i + 4; b.push(d[i] + d[i + 1] + d[i + 2] > d[j] + d[j + 1] + d[j + 2] ? 1 : 0); } return { b, img }; };
  KC.card('duplak', {
    title: 'Majdnem-ismétlődő fotók, a legélesebb marad', cam: false,
    what: 'A fotók között megkeresi a majdnem egyformákat (különbség-hash, 64 bit), csoportonként megjelöli a legélesebbet, a többi egy gombbal törölhető. A sorozatfotózás után takarít.',
    ui(ctl) { ctl.append(btn('Keresés', () => this.find(), 'btn sm'), btn('A többi törlése', () => this.purge())); this.listEl = h('div'); this.out.after(this.listEl); },
    async find() {
      const ph = await KC.photos((p) => !p.png), H = [];
      for (const p of ph) { const x = await dhash(p); const c = document.createElement('canvas'); c.width = x.img.width; c.height = x.img.height; c.getContext('2d').drawImage(x.img, 0, 0); H.push({ p, b: x.b, s: KC.sharpness(c).score }); }
      const parent = H.map((_, i) => i), find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) { let d = 0; for (let k = 0; k < 64; k++) d += H[i].b[k] !== H[j].b[k]; if (d <= 6) parent[find(i)] = find(j); }
      const groups = new Map(); H.forEach((x, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(x); });
      this.groups = [...groups.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => b.s - a.s));
      this.listEl.innerHTML = ''; this.groups.slice(0, 6).forEach((g) => { this.listEl.appendChild(h('p', { className: 'dim' }, `${g.length} hasonló · a legélesebb marad`)); const t = h('div'); this.listEl.appendChild(t); KC.thumbs(t, g.map((x, i) => Object.assign({}, x.p, { cap: i ? 'törölhető' : '✓ marad' })), null, g[0].p.id); });
      const extra = this.groups.reduce((s, g) => s + g.length - 1, 0);
      this.out.innerHTML = kv([['fotók', H.length], ['hasonló csoportok', this.groups.length], ['törölhető', extra]]);
      return { groups: this.groups.length, extra };
    },
    async purge() { if (!this.groups) return; let n = 0; for (const g of this.groups) for (const x of g.slice(1)) { await KC.db.del('photos', x.p.id); n++; } this.groups = null; this.listEl.innerHTML = ''; this.out.innerHTML = `<p class="ok">${n} ismétlődő fotó törölve.</p>`; },
  });

  // ---------------- Arc 3D háló ----------------
  KC.card('arc3d', {
    title: 'Arc 3D háló (478 pont) élőben', cam: 'user', idle: 'archáló tölt…',
    what: 'A MediaPipe archáló (478 pont, a Kézjel tesztere is ezt a modellt használja) élőben az elülső kamerán. A mért 3D fej (gyűrűs fotósorból) a PC-s fotogrammetria dolga; az arcadat biometrikus: semmi nem megy ki a telefonról.',
    async start() { this.fl = await KC.mp.task('FaceLandmarker', 'face', { runningMode: 'VIDEO', numFaces: 1 }); this.ts = 0; this.faces = []; },
    frame(ctx) {
      if (!this.fl || ctx.frozen || ctx.t - (this.at || 0) < 50) return; this.at = ctx.t;
      const v = KC.$('vid'); if (v.readyState < 2) return; this.ts = Math.max(this.ts + 1, Math.round(ctx.t));
      const r = this.fl.detectForVideo(v, this.ts); this.faces = r.faceLandmarks || [];
      if (ctx.t - (this.uiAt || 0) > 400) { this.uiAt = ctx.t; KC.status(this.faces.length ? `${this.faces[0].length} pont` : 'nincs arc a képen'); this.out.innerHTML = kv([['arcok', this.faces.length], ['pontok', this.faces[0] ? this.faces[0].length : 0]]); }
    },
    draw(g, ctx) { g.fillStyle = 'rgba(169,186,211,.9)'; for (const f of this.faces || []) for (const p of f) { const [x, y] = ctx.map(p.x, p.y); g.fillRect(x - ctx.d * 0.7, y - ctx.d * 0.7, 1.4 * ctx.d, 1.4 * ctx.d); } },
    stop() { this.faces = []; },
  });

  // ---------------- Elülső és hátsó kamera egyszerre ----------------
  KC.card('kettos', {
    title: 'Elülső és hátsó kamera egyszerre', cam: false,
    what: 'Megpróbálja egyszerre megnyitni az elülső és a hátsó kamerát (két külön kép). A legtöbb telefon böngészője egyszerre egy kamerát ad: ilyenkor a második megnyitása hibát ad, vagy leállítja az elsőt. A natív app (CameraX concurrent camera) a támogatott telefonokon tudja.',
    ui(ctl) { ctl.append(btn('Próba', () => this.test(), 'btn sm'), btn('Leállítás', () => this.halt())); this.view = h('div'); this.view.style.display = 'grid'; this.view.style.gridTemplateColumns = '1fr 1fr'; this.view.style.gap = '6px'; this.out.after(this.view); },
    async test() {
      this.halt(); KC.stopCard(); KC.cam.stop();
      const open = (f) => navigator.mediaDevices.getUserMedia({ video: { facingMode: { exact: f } } }).catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: f } }));
      const res = [];
      try { this.a = await open('user'); res.push('elülső: nyitva'); } catch (e) { res.push('elülső: ' + e.name); }
      try { this.b = await open('environment'); res.push('hátsó: nyitva'); } catch (e) { res.push('hátsó: ' + e.name); }
      await KC.sleep(600);
      const live = [this.a, this.b].filter((s) => s && s.getVideoTracks()[0] && s.getVideoTracks()[0].readyState === 'live').length;
      this.view.innerHTML = '';
      for (const s of [this.a, this.b]) if (s) { const v = h('video', { autoplay: true, muted: true, playsInline: true }); v.srcObject = s; v.style.width = '100%'; this.view.appendChild(v); }
      const same = this.a && this.b && this.a.getVideoTracks()[0].getSettings().deviceId === this.b.getVideoTracks()[0].getSettings().deviceId;
      this.out.innerHTML = kv([['egyszerre élő', `${live} / 2`], ['két külön kamera', same ? 'nem (ugyanaz a kamera kétszer)' : live === 2 ? 'igen' : '—']]) + `<p class="dim">${esc(res.join(' · '))}</p>`;
      this.live = live; this.same = same;
      return { live, same };
    },
    halt() { for (const s of [this.a, this.b]) if (s) s.getTracks().forEach((t) => t.stop()); this.a = this.b = null; if (this.view) this.view.innerHTML = ''; },
  });

  // ---------------- Kézjel ----------------
  KC.card('kezjel', {
    title: 'Kézjel: a telefon kamerája PC-vezérlő', cam: false,
    what: 'A Kézjel (M76) külön teszterben van: a telefon kamerája figyeli a kezed, és a mozdulatok a PC-t vezérlik. Ez a hub ugyanazt a kézkövetőt (hands.js) használja az Érintéses beolvasáshoz és a gesztus-exponáláshoz.',
    ui(ctl) {
      ctl.append(h('a', { className: 'btn sm', href: '../kezjel/teszter.html' }, 'Kézjel teszter ↗'), h('a', { className: 'btn ghost sm', href: '../kezjel/' }, 'Kézjel labor ↗'), btn('Kézkövető betöltése', async () => {
        this.out.innerHTML = '<span class="dim">tölt…</span>';
        try { const t0 = performance.now(); await KC.hands.load('hl'); this.out.innerHTML = `<p class="ok">A kézkövető kész (${Math.round(performance.now() - t0)} ms${KC.hands.fellBack ? ', CPU' : ''}).</p>`; } catch (e) { this.out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }
      }));
    },
  });
})();
