// tools/driver/control.js - driver control: which drivers exist, their runs, start and stop (MULTI-LEVEL-CONTROL §3.2, VZ-09).
// One module for both callers: tools/driver/serve.js (port 8817, local only) and the relay's driver.* messages (VZ-13,
// relay-driver.js, in-process). It only reads run records (tools/driver/runrec.js) and starts or stops a driver the way
// START does: the driver processes are independent, so nothing here has to run all night.
//
//   drivers()                 the allow-list, Mobile/catalogue/drivers.json (vrg-drivers v1)
//   runs({limit}) / run(id)   vrg-run summaries / one record
//   start({driver, until})    an allow-listed id, until HH:mm; refused while a run of that driver is still going.
//                             Started detached through the driver's .cmd (start-night.cmd, as START C -> N -> 1)
//   stop({run})               writes the driver's STOP file (the current part finishes, the closing runs still run)
//                             and records the request in the run
// Dry run (no process started): opts.dry or VRG_DRIVER_DRY=1, which the tests and the cloud use.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const formats = require('../control/formats');
const runrec = require('./runrec');

const REPO = path.resolve(__dirname, '..', '..');
const CATALOGUE = path.join(REPO, 'Mobile', 'catalogue', 'drivers.json');
const FINISHED = ['done', 'done-partial', 'stopped', 'skipped'];

function drivers(file = CATALOGUE) {
  let j = null;
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return []; }
  return formats.validate(j, 'vrg-drivers').ok ? j.drivers : [];
}
const tokens = s => String(s).replace(/\{full\}/g, runrec.workRoot()).replace(/\{repo\}/g, REPO);

function createControl(opts = {}) {
  const env = opts.env || process.env;
  const dirOpt = { dir: opts.runsDir || runrec.runsDir(env) };
  const list = () => drivers(opts.catalogue || CATALOGUE);
  const dry = () => opts.dry || env.VRG_DRIVER_DRY === '1';
  const stopFile = d => path.resolve(opts.stopFile ? opts.stopFile(d) : tokens(d.stop));

  function runs(o = {}) { return runrec.list(Object.assign({ limit: o.limit || 10 }, dirOpt)).map(runrec.summary); }
  function run(id) { const r = runrec.read(id, dirOpt); return r ? { ok: true, run: r } : { ok: false, code: 404, reason: 'nincs ilyen futás' }; }

  function start(p = {}) {
    const d = list().find(x => x.id === p.driver);
    if (!d) return { ok: false, code: 403, reason: 'ismeretlen hajtómű (nincs a drivers.json-ban)' };
    const until = p.until == null || p.until === '' ? d.until : String(p.until);
    if (!formats.HHMM.test(until)) return { ok: false, code: 400, reason: 'a zárás HH:mm legyen' };
    const id = runrec.runIdOf(d.id, runrec.parseUntil(until, opts.now ? opts.now() : new Date()));
    const cur = runrec.read(id, dirOpt);
    if (cur && !FINISHED.includes(cur.state)) return { ok: false, code: 409, reason: 'már fut: ' + id, run: id };
    const cmd = path.join(REPO, d.start);
    if (!cmd.startsWith(REPO + path.sep) || !fs.existsSync(cmd)) return { ok: false, code: 500, reason: 'az indító nincs meg: ' + d.start };
    const sf = stopFile(d);
    if (dry()) return { ok: true, dry: true, driver: d.id, until, run: id, cmd: [cmd, until] };
    try { fs.rmSync(sf, { force: true }); } catch (e) { /* start-night removes it too */ }
    const child = process.platform === 'win32'
      ? spawn('cmd.exe', ['/d', '/c', 'start', '""', cmd, until], { cwd: path.dirname(cmd), detached: true, stdio: 'ignore', windowsHide: false })
      : spawn(cmd, [until], { cwd: path.dirname(cmd), detached: true, stdio: 'ignore' });
    child.on('error', () => { /* reported by the absent run record */ });
    child.unref();
    return { ok: true, driver: d.id, until, run: id };
  }

  function stop(p = {}) {
    const r = runrec.read(p.run, dirOpt);
    if (!r) return { ok: false, code: 404, reason: 'nincs ilyen futás' };
    const d = list().find(x => x.id === r.driver);
    if (!d) return { ok: false, code: 403, reason: 'ismeretlen hajtómű' };
    if (FINISHED.includes(r.state)) return { ok: false, code: 409, reason: 'már véget ért (' + r.state + ')' };
    const sf = stopFile(d);
    if (!dry()) {
      fs.mkdirSync(path.dirname(sf), { recursive: true });
      fs.writeFileSync(sf, 'STOP ' + new Date().toISOString() + ' (' + (p.by || 'driver control') + ')\n');
    }
    runrec.record({ event: 'stop', driver: r.driver, run: r.id }, dirOpt);
    return { ok: true, run: r.id, stopFile: dry() ? null : sf, dry: dry() || undefined };
  }

  return { drivers: list, runs, run, start, stop, runsDir: dirOpt.dir };
}

module.exports = { createControl, drivers, CATALOGUE };
