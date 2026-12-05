// controller.js — Vezérlő (WP-52): the central prompt box above the Munkamenetek board. Section 1: one text box; Egyszerű mode = a ＋ menu
// (the attach options) and Küldés; Részletes mode = a row of buttons around the box (Tallózás, Legutóbbiak, Mappa, Galéria, Fotó, QR, Küldés),
// the account / route / model pickers and a live Előszűrő preview (verdict, score, intent, anchors, the text that will be added).
// Nothing is sent as typed: Küldés → vrg.gate.send → main runs the Előszűrő (Prefilter/) and starts a NEW Claude Code session with the
// dressed prompt (an independent request in a folder without VRG context, a context request in the repo). Section 2 is the Founder's next
// part: the Kokpit (WP-64, PromptHarness/), a control board that dresses a prompt with switches; hidden until asked for, it opens
// over the Asztal and hands its finished prompt back to this box (from here it still goes through the Előszűrő). Section 3 (WP-63) = the Munkamenet-figyelő on the right: a card per running session (SessionWatch/cards.js,
// polled every 3 s through vrg.watch; a permission prompt of a session in one of our terminals is answered from its card). Attachments are ids main issued (main's dialog, recent list, preset folder, camera); the page has no paths.
// WP-68: the Kokpit's Path view — inside the Kokpit it gets the Előszűrő's verdict (gate.analyze on the assembled prompt) and main's
// kokpit.env (hook names, start mode); when the Kokpit is closed and its Útvonal switch is on, section 1 shows the same path as a small
// read-only strip (the saved Kokpit work + this box's live verdict).
// Keys: Ctrl+Enter sends; Esc closes a menu or the camera. VRGPanes.controller = { mount(el, state, api), unmount(), state() }.
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : {};
  const P = W.VRGPanes = W.VRGPanes || {};
  const MAX_TEXT = 8000, MAX_ATTACH = 10, PREVIEW_MS = 600, WATCH_MS = 3000;

  // ------------------------------------------------------------ pure helpers (exported for tests)
  const MODES = ['simple', 'detailed'];
  const ROUTES = ['auto', 'context', 'independent'];
  const MODELS = ['', 'haiku', 'sonnet', 'opus'];
  function cleanState(s) {
    const o = s && typeof s === 'object' ? s : {};
    return {
      mode: MODES.includes(o.mode) ? o.mode : 'simple',
      account: o.account === 'B' ? 'B' : 'A',
      route: ROUTES.includes(o.route) ? o.route : 'auto',
      model: MODELS.includes(o.model) ? o.model : '',
      draft: typeof o.draft === 'string' ? o.draft.slice(0, MAX_TEXT) : '',
      kokpit: o.kokpit && typeof o.kokpit === 'object' && o.kokpit.format === 'vrg-harness-workspace' ? o.kokpit : null,   // WP-64: the Kokpit's work (checked again by its engine)
    };
  }
  const VERDICT_HU = { context: 'VRG-kontextus', independent: 'Önálló', unsure: 'Bizonytalan' };
  const INTENT_HU = { build: 'építés', fix: 'javítás', review: 'átnézés', plan: 'tervezés', ask: 'kérdés', 'continue': 'folytatás', research: 'kutatás', other: 'egyéb' };
  // the send payload from the pane state: only what the gate accepts; '' model / 'auto' route are left out
  function payload(st, text, attach) {
    const o = { text: String(text || '').slice(0, MAX_TEXT), account: st.account === 'B' ? 'B' : 'A' };
    const ids = (Array.isArray(attach) ? attach : []).map(a => a && a.id).filter(id => typeof id === 'string' && /^a[0-9]{1,6}$/.test(id)).slice(0, MAX_ATTACH);
    if (ids.length) o.attach = ids;
    if (st.route && st.route !== 'auto') o.mode = st.route;
    if (st.model) o.model = st.model;
    return o;
  }
  // a new attachment list: no duplicate ids, at most MAX_ATTACH
  function addFiles(list, files) {
    const out = Array.isArray(list) ? list.slice() : [];
    for (const f of Array.isArray(files) ? files : []) if (f && typeof f.id === 'string' && !out.some(x => x.id === f.id) && out.length < MAX_ATTACH) out.push({ id: f.id, name: String(f.name || f.id), ext: String(f.ext || ''), size: Number(f.size) || 0 });
    return out;
  }
  // the one-line verdict text of an analyze reply
  function verdictLine(r) {
    if (!r || r.ok === false) return (r && r.hu) || '';
    const pct = Math.round((Number(r.score) || 0) * 100);
    const eff = r.effective && r.effective !== r.verdict ? ' → ' + (VERDICT_HU[r.effective] || r.effective) : '';
    return (VERDICT_HU[r.verdict] || r.verdict) + eff + ' · ' + pct + '% · ' + (INTENT_HU[r.intent] || r.intent || '?') + (r.model ? ' · ' + r.model : '');
  }
  // insert text at the caret of a value: { value, caret }
  function insertAt(value, start, end, text) {
    const v = String(value || ''), s = Math.max(0, Math.min(start | 0, v.length)), e = Math.max(s, Math.min(end | 0, v.length));
    const t = String(text || '');
    return { value: (v.slice(0, s) + t + v.slice(e)).slice(0, MAX_TEXT), caret: Math.min(s + t.length, MAX_TEXT) };
  }
  const helpers = { cleanState, payload, addFiles, verdictLine, insertAt, VERDICT_HU, INTENT_HU, MAX_TEXT, MAX_ATTACH };
  if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
  if (typeof document === 'undefined') return;

  // ------------------------------------------------------------ the pane
  const el = (tag, role, text, title) => { const e = document.createElement(tag); if (role) e.dataset.role = role; if (text != null) e.textContent = text; if (title) e.title = title; return e; };
  const btn = (role, text, title, fn) => { const b = el('button', role, text, title); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const sel = (role, title, opts, value, fn) => { const s = el('select', role, null, title); for (const [v, t] of opts) { const o = el('option', null, t); o.value = v; s.append(o); } s.value = value; s.addEventListener('change', () => fn(s.value)); return s; };
  const sizeText = n => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((Number(n) || 0) / 1024)) + ' KB');

  P.controller = {
    helpers,
    mount(root, state, api) {
      this.root = root; this.vrg = (api && api.vrg) || W.vrg; this.api = api || {}; this.gone = false;
      this.st = cleanState(state); this.files = []; this.preview = null; this.busy = false; this.timer = 0; this.cam = null;
      root.innerHTML = '';
      root.dataset.role = 'controller';
      root.title = 'Prompt controller';
      // section 1: the prompt
      const s1 = this.s1 = el('section', 's1');
      const head = el('div', 'head');
      head.append(el('h3', 'title', 'Vezérlő', 'Prompt controller: every prompt goes through the Előszűrő into a new session'),
        this.opts = el('div', 'opts'),
        this.modeBtn = btn('mode', '', 'Egyszerű ⇄ Részletes / Simple ⇄ Detailed', () => this.setMode(this.st.mode === 'simple' ? 'detailed' : 'simple')));
      this.tools = el('div', 'tools');                         // Részletes: the button row
      this.tools.append(
        btn('browse', 'Tallózás', 'Attach files (browse)', () => this.pick('browse')),
        btn('recent', 'Legutóbbiak', 'Recently attached files', e => this.recentMenu(e.currentTarget)),
        btn('folder', 'Mappa', 'A file from a preset folder', e => this.folderMenu(e.currentTarget)),
        btn('gallery', 'Galéria', 'Attach pictures', () => this.pick('gallery')),
        btn('photo', 'Fotó', 'Take a photo with the camera', () => this.camera('photo')),
        btn('qr', 'QR', 'Scan a QR code into the prompt', () => this.camera('qr')));
      this.opts.append(                                       // Részletes: account, route, model (in the head row: a one-row tile still shows them)
        sel('account', 'Account', [['A', 'A fiók'], ['B', 'B fiók']], this.st.account, v => { this.st.account = v; this.env = null; this.saveState(); this.drawPath(); }),
        sel('route', 'Route: the Előszűrő decides, or you do', [['auto', 'Útvonal: automatikus'], ['context', 'VRG-kontextussal'], ['independent', 'Önálló (kontextus nélkül)']], this.st.route, v => { this.st.route = v; this.saveState(); this.schedule(); }),
        sel('model', 'Model: the Előszűrő suggests one', [['', 'Modell: javasolt'], ['haiku', 'haiku'], ['sonnet', 'sonnet'], ['opus', 'opus']], this.st.model, v => { this.st.model = v; this.saveState(); }));
      const row = el('div', 'row');
      this.plus = btn('plus', '＋', 'Csatolás / Attach', e => this.plusMenu(e.currentTarget));
      this.text = el('textarea', 'text');
      this.text.placeholder = 'Mit kérsz? Az Előszűrő eldönti, kell-e hozzá VRG-kontextus, és felöltözteti a kérést.';
      this.text.maxLength = MAX_TEXT; this.text.rows = 3; this.text.value = this.st.draft;
      this.text.addEventListener('input', () => { this.st.draft = this.text.value; this.saveState(); this.schedule(); });
      this.text.addEventListener('keydown', e => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); this.send(); } });
      this.sendBtn = btn('send', 'Küldés', 'Send through the Előszűrő into a new session (Ctrl+Enter)', () => this.send());
      row.append(this.plus, this.text);
      // WP-54 Diktálás: hold 🎤 (or the push-to-talk key, F9) to dictate into the box; right-click switches dictation on / off
      if (W.VRGVoice) {
        const mic = this.mic = btn('mic', '🎤', 'Nyomva tartva diktálás (vagy F9) · jobb klikk: be / ki / Hold to dictate; right-click: on / off', () => {});
        let release = null;
        const up = () => { if (release) { const r = release; release = null; r(); } };
        mic.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); release = W.VRGVoice.hold(this.text); });
        for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) mic.addEventListener(ev, up);
        mic.addEventListener('contextmenu', async e => { e.preventDefault(); const on = !W.VRGVoice.state().enabled; const r = await W.VRGVoice.enable(on); this.say(r ? 'Diktálás bekapcsolva (F9 nyomva tartva).' : 'Diktálás kikapcsolva.'); });
        row.append(mic);
      }
      row.append(this.sendBtn);
      this.chips = el('div', 'chips');
      this.verdict = el('div', 'verdict');
      this.detail = el('details', 'preview'); this.detail.append(el('summary', null, 'Előnézet: amit az Előszűrő hozzáad'), this.pre = el('pre', 'dressed'));
      this.msg = el('p', 'msg'); this.msg.hidden = true;
      this.pathEl = el('div', 'path'); this.pathEl.hidden = true;     // WP-68: the Kokpit's path, compact, read-only
      s1.append(head, this.tools, row, this.chips, this.verdict, this.pathEl, this.detail, this.msg);
      // section 2: the Founder's next part
      const s2 = el('section', 's2');
      // section 2 (WP-64): the Kokpit — shown only when asked for
      this.kpSum = el('p', 'none');
      s2.append(el('h4', null, 'Kokpit', 'Section 2: the prompt-dressing control board'),
        el('p', 'none', 'Kapcsolókkal felöltöztetett prompt: engedélyek, szabályok, módszer, ellenőrzés, csatolmányok, több prompt egymás után.'),
        btn('kokpit', 'Kokpit megnyitása ›', 'Open the Kokpit control board', () => this.openKokpit()),
        // VM-10: the Vezérlőmező (work point + prompt + preflight + launch + andon) as a pane: main starts its server (port 8820)
        // if it is not up and opens the page, the same page START O → Z serves
        btn('mezo', 'Vezérlőmező ›', 'Open the Vezérlőmező launch board', () => this.openMezo()), this.kpSum);
      this.drawKpSum();
      this.drawPath();
      // section 3 (WP-63): the running sessions, one 2 × 2 card each
      const s3 = this.s3 = el('section', 's3');
      this.cards = el('div', 'cards');
      s3.append(el('h4', null, 'Futó munkamenetek', 'Section 3: running sessions (Munkamenet-figyelő)'), this.cards);
      root.append(s1, s2, s3);
      this.watchTick();
      this.onKey = e => { if (e.key === 'Escape') { this.closeMenu(); this.stopCamera(); } };
      root.addEventListener('keydown', this.onKey);
      this.setMode(this.st.mode, true);
      this.drawChips();
      if (this.text.value) this.schedule();
    },
    unmount() { this.closeKokpit(); clearTimeout(this.timer); clearTimeout(this.watchTimer); this.stopCamera(); this.closeMenu(); if (this.root) this.root.innerHTML = ''; this.root = null; this.gone = true; },
    state() { return { ...this.st }; },
    saveState() { if (this.api && this.api.setState) { try { this.api.setState(this.state()); } catch (e) {} } },
    say(text, bad) { this.msg.hidden = !text; this.msg.textContent = text || ''; this.msg.dataset.bad = bad ? '1' : ''; },

    // ---------------------------------------------------------- section 2: the Kokpit (PromptHarness/cockpit.js), over the whole Asztal
    // the Path view in section 1 (WP-68): only while the Kokpit is closed and its Útvonal switch is on
    openMezo() {
      const d = this.vrg && this.vrg.desktop;
      if (!d || !d.server) return this.say('A Vezérlőmező az Asztalban nyílik (vagy START O → Z).');
      Promise.resolve(d.server('vezerlomezo')).then(r => { if (r && r.ok === false) this.say(r.hu || 'A Vezérlőmező nem indult el.', true); }, () => this.say('A Vezérlőmező nem indult el.', true));
    },
    kokpitEnv() {
      if (this.env || this.envAsk || !this.vrg || !this.vrg.kokpit) return Promise.resolve(this.env);
      const acc = this.st.account;
      this.envAsk = Promise.resolve(this.vrg.kokpit.env(acc)).then(r => { this.envAsk = null; if (r && r.ok !== false && this.st.account === acc) this.env = { ...r, account: acc }; return this.env; })
        .catch(() => { this.envAsk = null; return null; });
      return this.envAsk;
    },
    drawPath() {
      const E = W.VRGHarness, P = W.VRGHarnessPath, V = W.VRGPathView;
      const ws = E && this.st.kokpit ? E.readWorkspace(this.st.kokpit) : null;
      const show = !!(ws && ws.ui.path && P && V && !this.kp);
      this.pathEl.hidden = !show;
      if (!show) return;
      V.render(this.pathEl, P.path(ws, this.preview, this.env), { compact: true });
      this.pathEl.title = 'Útvonal (a Kokpitból): a prompt útja a munkamenetig · kattints: a Kokpit nyílik a részletekkel';
      if (!this.pathEl.onclick) this.pathEl.onclick = () => this.openKokpit();   // read-only: a click only opens the Kokpit
      if (!this.env) this.kokpitEnv().then(e => { if (e && !this.gone) this.drawPath(); });
    },
    drawKpSum() {
      const k = this.st.kokpit;
      const n = k && Array.isArray(k.prompts) ? k.prompts.length : 0;
      this.kpSum.textContent = n ? 'Mentett munka: ' + n + ' prompt' + (Array.isArray(k.presets) && k.presets.length ? ' · ' + k.presets.length + ' saját sablon' : '') : '';
    },
    openKokpit() {
      if (this.kp) return;
      if (!W.VRGCockpit) { this.say('Ebben a változatban nincs Kokpit.', true); return; }
      const host = el('div', 'kokpit'); host.className = 'vrg-kokpit-overlay'; host.tabIndex = -1;
      document.body.append(host);
      const inst = W.VRGCockpit.mount(host, {
        store: { load: () => this.st.kokpit, save: ws => { this.st.kokpit = ws; this.saveState(); this.drawKpSum(); } },
        lists: () => (this.vrg && this.vrg.harness ? this.vrg.harness.lists() : { agents: [], skills: [] }),
        // WP-68 Path view: the Előszűrő's verdict on the assembled prompt (with this box's route), and main's env for this account
        analyze: this.vrg && this.vrg.gate ? text => this.vrg.gate.analyze(String(text).slice(0, MAX_TEXT), undefined, this.st.route !== 'auto' ? this.st.route : undefined) : undefined,
        env: this.vrg && this.vrg.kokpit ? () => this.kokpitEnv() : undefined,
        toController: (text, flags) => {
          this.text.value = String(text || '').slice(0, MAX_TEXT); this.st.draft = this.text.value;
          if (flags && MODELS.includes(flags.model) && flags.model) { this.st.model = flags.model; const m = this.root.querySelector('[data-role="model"]'); if (m) m.value = flags.model; }
          this.saveState(); this.schedule(); this.closeKokpit(); this.text.focus();
          if (text.length > MAX_TEXT) this.say('A prompt ' + MAX_TEXT + ' karakternél hosszabb volt: levágtam.', true);
        },
        onClose: () => this.closeKokpit(),
      });
      this.kp = { host, inst };
      this.drawPath();
      host.focus();
    },
    closeKokpit() { const k = this.kp; if (!k) return; this.kp = null; try { k.inst.unmount(); } catch (e) {} k.host.remove(); if (this.pathEl && !this.gone) this.drawPath(); },

    // ---------------------------------------------------------- section 3: the Munkamenet-figyelő cards
    async watchTick() {
      clearTimeout(this.watchTimer);
      if (this.gone) return;
      const C = W.VRGSessionCards;
      if (!C || !this.vrg || !this.vrg.watch) { this.cards.textContent = 'Ebben a változatban nincs Munkamenet-figyelő.'; return; }
      if (typeof document === 'undefined' || !document.hidden) {
        let r; try { r = await this.vrg.watch.cards(); } catch (e) { r = { ok: false, hu: 'Nem olvasható.' }; }
        if (this.gone) return;
        C.render(this.cards, r, { answer: (c, key) => this.vrg.watch.answer(c.account, c.session, key).then(x => { setTimeout(() => this.watchTick(), 400); return x; }) });
      }
      this.watchTimer = setTimeout(() => this.watchTick(), WATCH_MS);
    },

    setMode(m, quiet) {
      this.st.mode = m === 'detailed' ? 'detailed' : 'simple';
      this.root.dataset.mode = this.st.mode;
      this.modeBtn.textContent = this.st.mode === 'simple' ? 'Részletes ›' : '‹ Egyszerű';
      this.tools.hidden = this.opts.hidden = this.detail.hidden = this.st.mode === 'simple';
      this.plus.hidden = this.st.mode !== 'simple';
      if (!quiet) { this.saveState(); this.schedule(); }
    },

    // ---------------------------------------------------------- the Előszűrő preview (Részletes: live; Egyszerű: on send only)
    schedule() {
      clearTimeout(this.timer);
      if (this.st.mode !== 'detailed') { this.verdict.textContent = ''; return; }
      this.timer = setTimeout(() => this.analyze(), PREVIEW_MS);
    },
    async analyze() {
      const text = this.text.value;
      if (!text.trim() || !this.vrg || !this.vrg.gate) { this.verdict.textContent = ''; this.pre.textContent = ''; return null; }
      const p = payload(this.st, text, this.files);
      const r = await this.vrg.gate.analyze(p.text, p.attach, p.mode);
      if (this.gone || this.text.value !== text) return r;
      this.preview = r;
      this.drawVerdict(r);
      this.drawPath();
      return r;
    },
    drawVerdict(r) {
      this.verdict.replaceChildren();
      if (!r) return;
      const line = el('span', 'line', verdictLine(r));
      if (r.ok !== false) line.dataset.verdict = r.effective || r.verdict;
      this.verdict.append(line);
      if (r.ok !== false) {
        for (const a of (r.anchors || []).slice(0, 6)) this.verdict.append(el('span', 'anchor', a.title || a.id, (a.kind || '') + ' · ' + (a.source || '')));
        this.pre.textContent = (r.dressed.before ? r.dressed.before + '\n\n' : '') + '« a kérésed »' + (r.dressed.after ? '\n\n' + r.dressed.after : '') +
          '\n\n— ' + r.dressed.length + ' karakter · ' + (r.cwd === 'free' ? 'indul: kontextus nélküli mappában' : 'indul: a repóban') + (r.reasons && r.reasons.length ? '\n— ' + r.reasons.join('\n— ') : '');
      }
    },

    async send() {
      if (this.busy) return;
      const text = this.text.value;
      if (!text.trim()) { this.say('Írj be egy kérést.', true); this.text.focus(); return; }
      if (!this.vrg || !this.vrg.gate) { this.say('Ebben a változatban nincs Vezérlő szolgáltatás.', true); return; }
      this.busy = true; this.sendBtn.disabled = true; this.sendBtn.textContent = '…';
      const p = payload(this.st, text, this.files);
      const pre = await this.vrg.gate.analyze(p.text, p.attach, p.mode);
      if (this.gone) return;
      this.drawVerdict(pre);
      let r = pre;
      if (pre && pre.ok !== false) r = await this.vrg.gate.send(p);
      if (this.gone) return;
      this.busy = false; this.sendBtn.disabled = false; this.sendBtn.textContent = 'Küldés';
      if (!r || r.ok === false) { this.say((r && r.hu) || 'Nem sikerült elindítani.', true); return; }
      this.say('Új munkamenet indult: ' + p.account + ' · ' + verdictLine(pre));
      this.text.value = ''; this.st.draft = ''; this.files = []; this.drawChips(); this.saveState();
    },

    // ---------------------------------------------------------- attachments
    drawChips() {
      this.chips.replaceChildren();
      for (const f of this.files) {
        const c = el('span', 'chip', null, f.name + ' · ' + sizeText(f.size));
        c.append(el('span', 'name', f.name), btn('drop', '×', 'Eltávolítás / Remove', () => { this.files = this.files.filter(x => x.id !== f.id); this.drawChips(); this.schedule(); }));
        this.chips.append(c);
      }
      this.chips.hidden = !this.files.length;
    },
    take(r) {
      if (!r || r.ok === false) { if (r && r.err !== 'cancelled') this.say(r.hu || 'Nem csatolható.', true); return; }
      this.files = addFiles(this.files, r.files || (r.file ? [r.file] : []));
      this.say(''); this.drawChips(); this.schedule();
    },
    async pick(kind, root) { this.closeMenu(); this.take(await this.vrg.gate.pick(kind, root)); },

    // a small menu under a button: items [{ text, title?, run }]
    menu(anchor, items) {
      this.closeMenu();
      const box = el('div', 'menu');
      for (const it of items) { const b = btn('item', it.text, it.title || '', async () => { this.closeMenu(); await it.run(); }); if (it.off) b.disabled = true; box.append(b); }
      if (!items.length) box.append(el('p', 'none', 'Nincs elem.'));
      this.root.append(box);
      const a = anchor.getBoundingClientRect(), r = this.root.getBoundingClientRect();
      box.style.left = Math.max(4, Math.min(a.left - r.left, r.width - 240)) + 'px';
      box.style.top = (a.bottom - r.top + 4) + 'px';
      this.menuEl = box;
      this.outside = e => { if (!box.contains(e.target) && e.target !== anchor) this.closeMenu(); };
      setTimeout(() => document.addEventListener('pointerdown', this.outside, true), 0);
    },
    closeMenu() { if (this.menuEl) { this.menuEl.remove(); this.menuEl = null; } if (this.outside) { document.removeEventListener('pointerdown', this.outside, true); this.outside = null; } },
    plusMenu(anchor) {
      this.menu(anchor, [
        { text: 'Tallózás…', title: 'Browse files', run: () => this.pick('browse') },
        { text: 'Legutóbbiak ›', title: 'Recent files', run: () => this.recentMenu(anchor) },
        { text: 'Mappa ›', title: 'Preset folder', run: () => this.folderMenu(anchor) },
        { text: 'Galéria…', title: 'Pictures', run: () => this.pick('gallery') },
        { text: 'Fotó', title: 'Camera', run: () => this.camera('photo') },
        { text: 'QR beolvasása', title: 'Scan a QR code', run: () => this.camera('qr') },
      ]);
    },
    async recentMenu(anchor) {
      const r = await this.vrg.gate.recent();
      const files = r && r.ok !== false ? r.files || [] : [];
      this.menu(anchor, files.map(f => ({ text: f.name, title: sizeText(f.size), off: this.files.some(x => x.id === f.id), run: () => this.take({ ok: true, files: [f] }) })));
    },
    async folderMenu(anchor) {
      const r = await this.vrg.gate.folders();
      const list = r && r.ok !== false ? r.folders || [] : [];
      this.menu(anchor, list.map(f => ({ text: f.hu, title: f.id, run: () => this.pick('folder', f.id) })));
    },

    // ---------------------------------------------------------- camera: a photo (attached) or a QR code (its text goes into the prompt)
    async camera(kind) {
      this.closeMenu(); this.stopCamera();
      if (kind === 'qr' && !('BarcodeDetector' in W)) { this.say('Ezen a gépen a böngészőmotor nem tud QR-t olvasni (BarcodeDetector). Használd a telefont: VRG Mobile → QR BEOLVASÁSA.', true); return; }
      let stream;
      try { if (this.vrg.gate.camera) await this.vrg.gate.camera(); } catch (e) {}   // main lets the camera through once, for this press
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
      catch (e) { this.say('A kamera nem érhető el: ' + (e && e.name || 'hiba'), true); return; }
      const box = el('div', 'cam'), video = el('video', 'video');
      video.muted = true; video.playsInline = true; video.srcObject = stream;
      const bar = el('div', 'cam-bar');
      bar.append(kind === 'photo' ? btn('shoot', 'Fénykép', 'Take the photo', () => this.shoot()) : el('span', 'hint', 'Tartsd a QR-kódot a kamera elé…'),
        btn('cancel', 'Mégse', 'Cancel (Esc)', () => this.stopCamera()));
      box.append(video, bar);
      this.root.append(box);
      this.cam = { stream, video, box, kind, raf: 0 };
      try { await video.play(); } catch (e) {}
      if (kind === 'qr') this.scanLoop();
    },
    stopCamera() {
      const c = this.cam; if (!c) return;
      this.cam = null;
      cancelAnimationFrame(c.raf);
      try { c.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      c.box.remove();
    },
    async shoot() {
      const c = this.cam; if (!c) return;
      const v = c.video, w = Math.min(v.videoWidth || 1280, 1920), h = Math.round(w * ((v.videoHeight || 720) / (v.videoWidth || 1280)));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      cv.getContext('2d').drawImage(v, 0, 0, w, h);
      const data = cv.toDataURL('image/jpeg', 0.85);
      this.stopCamera();
      this.take(await this.vrg.gate.photo(data));
    },
    async scanLoop() {
      const c = this.cam; if (!c) return;
      let det; try { det = new W.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { this.stopCamera(); this.say('A QR-olvasó nem indult el.', true); return; }
      const tick = async () => {
        if (this.cam !== c) return;
        try {
          const codes = await det.detect(c.video);
          const raw = codes && codes[0] && codes[0].rawValue;
          if (raw) {
            this.stopCamera();
            const r = insertAt(this.text.value, this.text.selectionStart, this.text.selectionEnd, String(raw).slice(0, 2000));
            this.text.value = r.value; this.text.setSelectionRange(r.caret, r.caret); this.text.focus();
            this.st.draft = r.value; this.saveState(); this.schedule();
            this.say('QR beolvasva.');
            return;
          }
        } catch (e) {}
        c.raf = requestAnimationFrame(tick);
      };
      tick();
    },
  };
})();
