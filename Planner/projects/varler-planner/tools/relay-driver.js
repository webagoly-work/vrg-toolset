// relay-driver.js - the Hajtómű channel of the phone relay (MULTI-LEVEL-CONTROL §3.2, VZ-13; WP M74 Átnézés, the Hajtómű panel).
//
// The same module as tools/driver/serve.js (tools/driver/control.js), in-process: no second server. Trusted (paired) phones only.
//   driver.list {}              -> driver {ok, control, drivers:[{id,title,hint,until,roles}], runs:[summary]}
//   driver.status {run}         -> driver.status {ok, run:{id, driver, state, until, stopRequested, decisions, limits,
//                                                         roles:{<name>:{state, current, parts:[{id, state, attempts, note}]}}}}
//   driver.start {driver, until} -> driver.started {ok, run, until} | {ok:false, code, reason}
//   driver.stop {run}           -> driver.stopped {ok, run} | {ok:false, code, reason}
// Reading is always on (it only reads the run records). Starting and stopping are OFF unless the relay runs with --drivers
// (RELAY_DRIVERS=1), as --claude gates M22: only drivers in Mobile/catalogue/drivers.json, until as HH:mm, started detached
// through the driver's own .cmd (start-night.cmd, as START C -> N -> 1); stop writes the STOP file.
'use strict';
const path = require('path');

const REPO = path.resolve(__dirname, '..', '..', '..', '..');
const RUN_ID = /^\d{4}-\d\d-\d\d-[a-z0-9][a-z0-9-]{1,40}$/;

function createDriverRelay(opts = {}) {
  const control = opts.control || require(path.join(REPO, 'tools', 'driver', 'control.js')).createControl(opts.controlOpts || {});
  const enabled = !!opts.enabled;
  const off = { ok: false, code: 403, control: false,
    reason: 'A Hajtómű indítása/leállítása ki van kapcsolva: a relét --drivers kapcsolóval kell indítani (Mobile\\mobile.cmd relay indítja így).' };

  function list() {
    const drivers = control.drivers().map(d => ({ id: d.id, title: d.title, hint: d.hint || '', until: d.until, roles: d.roles }));
    return { ok: true, control: enabled, drivers, runs: control.runs({ limit: 8 }) };
  }

  function status(p = {}) {
    const id = String(p.run || '');
    if (!RUN_ID.test(id)) return { ok: false, code: 400, reason: 'hibás futás-azonosító' };
    const r = control.run(id);
    if (!r.ok) return r;
    const run = r.run;
    const roles = {};
    for (const [name, v] of Object.entries(run.roles)) {
      roles[name] = { state: v.state, current: v.current || null, total: v.total != null ? v.total : null,
        parts: Object.entries(v.parts).map(([pid, x]) => Object.assign({ id: pid, state: x.state, attempts: x.attempts || 0 },
          x.note ? { note: String(x.note).slice(0, 120) } : {}, x.reason ? { reason: String(x.reason).slice(0, 60) } : {})).slice(0, 80) };
    }
    return { ok: true, run: { id: run.id, driver: run.driver, state: run.state, until: run.until, stopRequested: run.stopRequested || null,
      decisions: (run.decisions || []).slice(0, 40), limits: (run.limits || []).length, roles } };
  }

  function start(p = {}) {
    if (!enabled) return off;
    const r = control.start({ driver: String(p.driver || ''), until: p.until == null ? '' : String(p.until) });
    return r.ok ? { ok: true, run: r.run, driver: r.driver, until: r.until, dry: r.dry || undefined } : r;
  }

  function stop(p = {}) {
    if (!enabled) return off;
    if (!RUN_ID.test(String(p.run || ''))) return { ok: false, code: 400, reason: 'hibás futás-azonosító' };
    const r = control.stop({ run: String(p.run), by: opts.by || 'telefon' });
    return r.ok ? { ok: true, run: r.run } : r;
  }

  return { list, status, start, stop, enabled, runsDir: control.runsDir };
}

module.exports = { createDriverRelay };
