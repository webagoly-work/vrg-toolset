// ==========================================================================
// relay-review.js — Átnézés, the review channel for VRG Mobile (MULTI-LEVEL-CONTROL §3.2, VZ-03; the phone side is WP M74).
//
// The PC puts .md files in the review folder (tools/review/push.js: items\<id>.json + .md, vrg-review-item v1); a paired
// phone lists them, reads them, and answers the A/B/C decisions they carry. Answers are written as vrg-review-answer v1 files
// and HELD for the PC (CTL-Q1, built on the recommended B-first): tools/review/apply.js writes a confirmed one back under its
// Q row and records it in applied.json, which this module reads to tell the phone "alkalmazva".
//
//   review.list                          -> review {ok, items:[header…], roots:[{id,label}]}       (no bodies; client items held)
//   review.body {id}                     -> review.body {ok, id, sha256, md}                       (the .md, at most 512 KB)
//   review.answer {item, itemSha, decision, option, note, nonce}
//                                        -> review.answered {ok, item, decision, option, state:'held'} | {ok:false, code, reason}
//   review.seen {id}                     -> review.seen {ok}
//   review.browse {root, rel}            -> review.browse {ok, root, rel, dirs:[…], files:[{name, bytes}]}
//   review.request {root, rel}           -> review.requested {ok, id, skipped?}                    (push.js, in-process)
//   PC -> phone: {type:'review', payload:{id, kind, title}} for each new item (scan() every few seconds in the relay)
//
// Deviation from §3.2, on purpose: the body comes over the paired socket (review.body), not by a one-shot ticket on a
// GET route. The socket is already the trusted phone's, a .md is small, and one path is one thing less to get wrong.
//
// THE RULES. Trusted (M2-paired) phones only — phone-relay-server.js checks that before calling in here. An answer is
// refused unless its item exists and is listed, its sha is the item's (the text the Founder saw), the decision belongs
// to the item, the option is one of the decision's keys, the nonce is new, and the decision has not been applied already.
// The note is plain text cut to 200 characters. review.request / review.browse take a root id from
// Mobile/catalogue/review-roots.json and a relative path that must resolve inside that root (no "..", no absolute path,
// no symlink out), .md only, no secret-looking name. Nothing from the phone reaches a command line.
// ==========================================================================
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const formats = require(path.join(REPO, 'tools', 'control', 'formats.js'));
const push = require(path.join(REPO, 'tools', 'review', 'push.js'));
const ROOTS_FILE = path.join(REPO, 'Mobile', 'catalogue', 'review-roots.json');
const MAX_MD = push.MAX_BYTES;
const NOTE_MAX = 200;
const SEG = /^[^<>:"|?*\x00-\x1f\\/]{1,120}$/;

function readJson(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function writeJson(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(o, null, 2) + '\n'); fs.renameSync(tmp, f);
}
const inside = (root, p) => p === root || p.startsWith(root.endsWith(path.sep) ? root : root + path.sep);

/** The allow-listed roots (vrg-review-roots v1), their tokens resolved: {repo} the checkout, {full} the work root. */
function loadRoots(file = ROOTS_FILE, tokens = {}) {
  const j = readJson(file);
  if (!j || j.format !== 'vrg-review-roots' || !(j.version >= 1 && j.version <= 1) || !Array.isArray(j.roots)) return [];
  const t = Object.assign({ repo: REPO, full: path.dirname(REPO) }, tokens);
  return j.roots.filter(r => r && /^[a-z][a-z0-9-]{0,20}$/.test(r.id) && typeof r.path === 'string').map(r => ({
    id: r.id, label: String(r.label || r.id).slice(0, 60), deep: r.deep !== false,
    match: r.match ? new RegExp(r.match, 'i') : null,
    abs: path.resolve(r.path.replace(/\{(repo|full)\}/g, (m, k) => t[k])),
  }));
}

/**
 * opts: dir (the review folder; push.reviewDir() by default), roots (from loadRoots), now (ms clock), pushOpts (passed to push).
 */
function createReview(opts = {}) {
  const dir = path.resolve(opts.dir || push.reviewDir());
  const roots = opts.roots || loadRoots();
  const now = opts.now || (() => Date.now());
  const idir = path.join(dir, 'items'), adir = path.join(dir, 'answers');
  let nonces = null;                    // every nonce ever written, read once from answers\
  let known = null;                     // the item ids seen by scan()

  function readItem(id) {
    if (!formats.ITEM_ID.test(String(id || ''))) return null;
    const it = readJson(path.join(idir, id + '.json'));
    return it && formats.validate(it, 'vrg-review-item').ok && it.id === id ? it : null;
  }
  const listed = it => it.privacy !== 'client' || it.release === true;

  function answers() {
    const out = [];
    for (const n of (fs.existsSync(adir) ? fs.readdirSync(adir) : []).filter(n => /^[a-z0-9-]+-\d+\.json$/.test(n))) {
      const a = readJson(path.join(adir, n));
      if (a && formats.validate(a, 'vrg-review-answer').ok) out.push(Object.assign({ key: n.slice(0, -5) }, a));
    }
    return out;
  }
  function applied() {
    const j = readJson(path.join(dir, 'applied.json'));
    return j && formats.validate(j, 'vrg-review-applied').ok ? j.answers : {};
  }
  function seenMap() { const j = readJson(path.join(dir, 'seen.json')); return j && j.format === 'vrg-review-seen' && j.seen ? j.seen : {}; }

  /** The answers of one item: the latest per decision, with its state (held | applied | refused | stale). */
  function stateOf(it, all, done) {
    const by = {};
    for (const a of all.filter(a => a.item === it.id).sort((x, y) => x.at < y.at ? -1 : 1)) {
      const d = done[a.key];
      const state = d ? d.state : a.itemSha !== it.body.sha256 ? 'stale' : 'held';
      if (by[a.decision] && by[a.decision].state === 'applied') continue;    // an applied answer is never overtaken
      by[a.decision] = { decision: a.decision, option: a.option, note: a.note, at: a.at, state };
    }
    return Object.values(by);
  }

  function header(it, all, done, seen) {
    return { id: it.id, kind: it.kind, title: it.title, at: it.at, sha256: it.body.sha256, bytes: it.body.bytes,
      source: it.source ? it.source.path : '', decisions: it.decisions.map(d => ({ id: d.id, question: d.question, options: d.options })),
      answers: stateOf(it, all, done), seen: !!seen[it.id] };
  }

  function ids() { return (fs.existsSync(idir) ? fs.readdirSync(idir) : []).filter(n => n.endsWith('.json')).map(n => n.slice(0, -5)); }

  return {
    dir,
    roots: () => roots.map(r => ({ id: r.id, label: r.label })),

    /** Every listed item's header, newest first (at most 200). */
    list() {
      const all = answers(), done = applied(), seen = seenMap();
      const items = ids().map(readItem).filter(it => it && listed(it)).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 200);
      return { ok: true, items: items.map(it => header(it, all, done, seen)), roots: this.roots() };
    },

    body(id) {
      const it = readItem(id);
      if (!it || !listed(it)) return { ok: false, code: 404, reason: 'Nincs ilyen tétel (vagy ügyféladat, és vissza van tartva).' };
      let buf;
      try { buf = fs.readFileSync(path.join(idir, it.id + '.md')); } catch (e) { return { ok: false, code: 404, reason: 'A szöveg nincs meg a PC-n.' }; }
      if (buf.length > MAX_MD) return { ok: false, code: 413, reason: 'Túl nagy.' };
      const sha = crypto.createHash('sha256').update(buf).digest('hex');
      if (sha !== it.body.sha256) return { ok: false, code: 409, reason: 'A szöveg megváltozott a PC-n; küldd újra (push.js).' };
      return { ok: true, id: it.id, sha256: sha, md: buf.toString('utf8') };
    },

    /** A phone's answer; written as answers\<item>-<n>.json, held for the PC. */
    answer(p, device) {
      const b = p && typeof p === 'object' ? p : {};
      const refuse = (code, reason) => ({ ok: false, code, item: typeof b.item === 'string' ? b.item.slice(0, 100) : null,
        decision: typeof b.decision === 'string' ? b.decision.slice(0, 40) : null, reason });
      const it = readItem(b.item);
      if (!it || !listed(it)) return refuse(404, 'Nincs ilyen tétel.');
      if (b.itemSha !== it.body.sha256) return refuse(409, 'A szöveg azóta megváltozott; nyisd meg újra, és úgy dönts.');
      const d = it.decisions.find(x => x.id === b.decision);
      if (!d) return refuse(404, 'Ez a döntés nem ehhez a tételhez tartozik.');
      if (!d.options.some(o => o.key === b.option)) return refuse(400, 'Nincs ilyen válasz: ' + String(b.option).slice(0, 2));
      if (!formats.NONCE.test(String(b.nonce || ''))) return refuse(400, 'Hibás azonosító (nonce).');
      if (!nonces) nonces = new Set(answers().map(a => a.nonce));
      if (nonces.has(b.nonce)) return refuse(409, 'Ezt a választ már megkapta a PC.');
      const prev = stateOf(it, answers(), applied()).find(a => a.decision === d.id);
      if (prev && prev.state === 'applied') return refuse(409, `Már eldőlt: ${prev.option} (a PC beírta).`);
      const a = { format: 'vrg-review-answer', version: 1, item: it.id, itemSha: it.body.sha256, decision: d.id, option: b.option,
        note: typeof b.note === 'string' ? b.note.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, NOTE_MAX) : '',
        device: typeof device === 'string' && device ? device.slice(0, 80) : 'phone', at: new Date(now()).toISOString(), nonce: b.nonce };
      const v = formats.validate(a, 'vrg-review-answer');
      if (!v.ok) return refuse(400, 'Hibás válasz: ' + v.errors.join('; '));
      fs.mkdirSync(adir, { recursive: true });
      let n = 1;
      for (;;) {
        const f = path.join(adir, `${it.id}-${n}.json`);
        try { fs.writeFileSync(f, JSON.stringify(a, null, 2) + '\n', { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST') throw e; n++; }
      }
      nonces.add(a.nonce);
      return { ok: true, item: it.id, decision: d.id, option: a.option, state: 'held', key: `${it.id}-${n}` };
    },

    seen(id) {
      const it = readItem(id);
      if (!it || !listed(it)) return { ok: false, code: 404 };
      const s = seenMap(); s[it.id] = new Date(now()).toISOString();
      writeJson(path.join(dir, 'seen.json'), { format: 'vrg-review-seen', version: 1, seen: s });
      return { ok: true, id: it.id };
    },

    /** A path inside one allow-listed root, or a refusal. */
    resolve(rootId, rel, wantFile) {
      const r = roots.find(x => x.id === rootId);
      if (!r) return { ok: false, code: 404, reason: 'Nincs ilyen gyökér.' };
      const s = typeof rel === 'string' ? rel.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '') : '';
      if (s.length > 300) return { ok: false, code: 400, reason: 'Túl hosszú út.' };
      const segs = s ? s.split('/') : [];
      if (segs.some(x => x === '..' || x === '.' || !SEG.test(x) || /^\./.test(x))) return { ok: false, code: 400, reason: 'Nem engedett út.' };
      if (!r.deep && segs.length > (wantFile ? 1 : 0)) return { ok: false, code: 400, reason: 'Ebben a gyökérben nincs almappa.' };
      const abs = path.resolve(r.abs, ...segs);
      if (!inside(r.abs, abs)) return { ok: false, code: 400, reason: 'Nem engedett út.' };
      let real;
      try { real = fs.realpathSync(abs); } catch (e) { return { ok: false, code: 404, reason: 'Nincs meg.' }; }
      let rootReal; try { rootReal = fs.realpathSync(r.abs); } catch (e) { return { ok: false, code: 404, reason: 'A gyökér nincs meg ezen a PC-n.' }; }
      if (!inside(rootReal, real)) return { ok: false, code: 400, reason: 'Nem engedett út.' };
      if (wantFile) {
        const name = segs[segs.length - 1] || '';
        if (!/\.md$/i.test(name) || push.SECRET.test(real) || (r.match && segs.length === 1 && !r.match.test(name))) return { ok: false, code: 403, reason: 'Csak engedett .md fájl.' };
      }
      return { ok: true, root: r, abs: real, rel: segs.join('/') };
    },

    browse(p) {
      const b = p && typeof p === 'object' ? p : {};
      const x = this.resolve(b.root, b.rel, false);
      if (!x.ok) return x;
      let ents;
      try { ents = fs.readdirSync(x.abs, { withFileTypes: true }); } catch (e) { return { ok: false, code: 404, reason: 'Nem mappa.' }; }
      const dirs = [], files = [];
      for (const e of ents) {
        if (e.name.startsWith('.') || !SEG.test(e.name)) continue;
        if (e.isDirectory() && x.root.deep) dirs.push(e.name);
        else if (e.isFile() && /\.md$/i.test(e.name) && !push.SECRET.test(e.name) && (!x.root.match || x.rel || x.root.match.test(e.name))) {
          let bytes = 0; try { bytes = fs.statSync(path.join(x.abs, e.name)).size; } catch (err) { continue; }
          files.push({ name: e.name, bytes });
        }
      }
      dirs.sort(); files.sort((a, c) => a.name.localeCompare(c.name));
      return { ok: true, root: x.root.id, rel: x.rel, dirs: dirs.slice(0, 300), files: files.slice(0, 300) };
    },

    /** The phone asks for one .md from a root: pushed as an item (the same rules as the PC's own push). */
    request(p) {
      const b = p && typeof p === 'object' ? p : {};
      const x = this.resolve(b.root, b.rel, true);
      if (!x.ok) return x;
      const r = push.pushFile(x.abs, Object.assign({ dir, from: 'phone:request' }, opts.pushOpts || {}));
      if (!r.ok) return { ok: false, code: 400, reason: r.reason };
      const it = readItem(r.id);
      if (it && !listed(it)) return { ok: false, code: 403, reason: 'Ügyféladat: a telefonra csak a PC-ről, külön engedéllyel megy (CTL-Q7).' };
      return { ok: true, id: r.id, skipped: !!r.skipped };
    },

    /** New listed items since the last scan (the first scan only learns what is there). */
    scan() {
      const now = ids();
      if (!known) { known = new Set(now); return []; }
      const fresh = now.filter(id => !known.has(id));
      fresh.forEach(id => known.add(id));
      return fresh.map(readItem).filter(it => it && listed(it)).map(it => ({ id: it.id, kind: it.kind, title: it.title }));
    },
  };
}

module.exports = { createReview, loadRoots, ROOTS_FILE };
