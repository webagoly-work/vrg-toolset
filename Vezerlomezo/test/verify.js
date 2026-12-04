#!/usr/bin/env node
/* Vezérlőmező checks.
     node Vezerlomezo/test/verify.js           lint + node tests + headless page checks (needs Playwright + Chromium)
     node Vezerlomezo/test/verify.js --lint    lint + node tests only
   Lint: no literal colours in mezo.css, every --fui-* token it uses is defined (colour = status only, as in FUI).
   Headless (fixtures server, packs in a throwaway folder): no console errors at 1600 px and 390 px, no horizontal page scroll,
   the verdict and the master caution carry their status colour (computed style, not a screenshot), the keys work
   (1-4, /, Ctrl+K, K and Esc for the Kokpit), acknowledging a warning turns HOLD into GO, Enter copies the command,
   choosing the free folder against a VRG request raises the gate warning, saving a pack writes the file. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');

const DIR = path.join(__dirname, '..'), REPO = path.join(DIR, '..');
let fails = 0;
const ok = m => console.log('  ok   ' + m);
const bad = m => { fails++; console.log('  FAIL ' + m); };

console.log('lint');
const tokens = fs.readFileSync(path.join(REPO, 'shared', 'fui', 'tokens.css'), 'utf8');
const defined = new Set([...tokens.matchAll(/(--fui-[\w-]+)\s*:/g)].map(m => m[1]));
const css = fs.readFileSync(path.join(DIR, 'mezo.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const lit = css.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/g);
lit ? bad('mezo.css: literal colour ' + lit[0]) : ok('mezo.css: no literal colours');
const unknown = [...new Set([...css.matchAll(/var\((--fui-[\w-]+)/g)].map(m => m[1]))].filter(v => !defined.has(v));
unknown.length ? bad('mezo.css: unknown tokens ' + unknown.join(', ')) : ok('mezo.css: every --fui-* token is defined');

console.log('\nnode tests');
try {
  const files = fs.readdirSync(__dirname).filter(n => n.endsWith('.test.js')).map(n => path.join(__dirname, n));
  execFileSync(process.execPath, ['--test', ...files], { stdio: 'pipe' });
  ok(files.length + ' test files pass');
} catch (e) { bad('node tests failed:\n' + String(e.stdout || '').split('\n').filter(l => /not ok|Error|expected|actual/.test(l)).slice(0, 20).join('\n')); }

if (process.argv.includes('--lint')) finish();
else headless().then(finish, e => { bad('headless run crashed: ' + e.stack); finish(); });

function finish() {
  console.log(fails ? '\n' + fails + ' check(s) failed' : '\nall checks passed');
  process.exitCode = fails ? 1 : 0;
}

async function headless() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { console.log('\nheadless: Playwright not found, skipped'); return; }
  console.log('\nheadless (Chromium, fixtures)');
  const packsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-verify-'));
  for (const n of fs.readdirSync(path.join(REPO, 'control', 'launch'))) if (n.endsWith('.json')) fs.copyFileSync(path.join(REPO, 'control', 'launch', n), path.join(packsDir, n));
  const { createServer } = require('../serve.js');
  const s = createServer({ fixtures: true, packsDir, ticketsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-verify-tickets-')), rulesFile: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-verify-rules-')), 'flight-rules.json'), runsDir: fs.mkdtempSync(path.join(os.tmpdir(), 'mezo-verify-runs-')) });
  await new Promise(r => s.server.listen(0, '127.0.0.1', r));
  const port = s.server.address().port; s.server.setPort(port);
  const url = 'http://localhost:' + port + '/';
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });   // P7 E11: a fake microphone
  try {
    for (const vp of [{ width: 1600, height: 1000 }, { width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write', 'microphone'], { origin: 'http://localhost:' + port });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(url);
      await page.waitForFunction(() => window.VRGMezoPage && window.VRGMezoPage.state().gate);
      const tag = vp.width + 'px: ';
      const st = () => page.evaluate(() => { const S = VRGMezoPage.state(); return { verdict: S.verdict, gate: S.gate && S.gate.effective, checks: S.checks.map(c => c.id + ':' + c.state), pack: S.pack.id }; });

      // P7 E10: the page hands its pack and preflight to the phone's mirror (debounced 0.8 s)
      await page.waitForTimeout(1200);
      const mir = await page.evaluate(async () => (await fetch('/api/mirror')).json());
      const s0 = await st();
      mir.preflight && mir.preflight.pack === s0.pack && mir.preflight.verdict === s0.verdict && mir.preflight.checks.length === s0.checks.length
        ? ok(tag + 'the mirror carries the page\'s preflight (' + s0.pack + ', ' + s0.verdict + ')') : bad(tag + 'mirror preflight ' + JSON.stringify(mir.preflight));

      // P8: the Kerítés panel shows the fence resolved on this work line, and editing it moves the preflight's fence row
      {
        const rows = () => page.evaluate(() => [...document.querySelectorAll('#fence .mz-fence-row')].map(r => (r.dataset.kind || r.dataset.state) + ':' + r.textContent.trim()));
        const fenceRow = async () => (await st()).checks.find(c => c.startsWith('fence:'));
        const r0 = await rows();
        r0.some(r => /^writable:✎ [A-Z]:\\/.test(r)) ? ok(tag + 'Kerítés: the writable token shows as this work line\'s folder') : bad(tag + 'fence rows ' + JSON.stringify(r0));
        await page.fill('#fence-add', 'H:\\');
        await page.click('#fence-add-w');
        const r1 = await rows();
        (r1.some(r => r.startsWith('alert:▲')) && (await fenceRow()) === 'fence:nogo') ? ok(tag + 'a drive root as writable: ▲ in the panel, fence NO-GO') : bad(tag + 'fence nogo ' + JSON.stringify(r1) + ' ' + (await fenceRow()));
        const n = r1.filter(r => r.startsWith('writable:')).length;
        await page.click('#fence .mz-fence-row[data-kind="writable"]:nth-of-type(' + n + ') .mz-x');
        const back = await fenceRow();
        back !== 'fence:nogo' ? ok(tag + '× takes it out again (' + back + ')') : bad(tag + 'fence still ' + back);
        const ink = await page.evaluate(() => { const x = document.querySelector('#fence .mz-x'); return x ? getComputedStyle(x).minWidth : ''; });
        ink === '28px' ? ok(tag + 'the × buttons are 28 px targets') : bad(tag + '× min-width ' + ink);
      }

      // P8: the Modok station shows vrg-guard's blocks; unticking one lists it in the preflight, a locked one cannot be unticked
      {
        const guardOn = await page.evaluate(() => VRGMezoPage.state().pack.mods.use.includes('vrg-guard'));
        if (!guardOn) await page.evaluate(() => { const i = [...document.querySelectorAll('#mods .mz-mod input')].find(x => x.closest('label').textContent.startsWith('vrg-guard')); i.click(); });
        const crlf = '#mods .mz-blocks[data-mod="vrg-guard"] input[data-block="crlf"]';
        const lock = await page.$eval('#mods .mz-blocks[data-mod="vrg-guard"] input[data-block="fence"]', e => e.disabled && e.checked).catch(() => null);
        lock ? ok(tag + 'Modok: the locked fence block is ticked and cannot be changed') : bad(tag + 'fence block ' + lock);
        await page.click(crlf);
        const s1 = await page.evaluate(() => { const S = VRGMezoPage.state(); return { off: S.pack.mods.off, row: (S.checks.find(c => c.id === 'blocksOff') || {}).hu }; });
        (s1.off && s1.off['vrg-guard'] && s1.off['vrg-guard'].includes('crlf') && /crlf/.test(s1.row || '')) ? ok(tag + 'unticking crlf switches it off for this pack and the preflight says so') : bad(tag + 'blocks off ' + JSON.stringify(s1));
        await page.click(crlf);
        const s2 = await page.evaluate(() => { const S = VRGMezoPage.state(); return [S.pack.mods.off, S.checks.some(c => c.id === 'blocksOff')]; });
        (!s2[0] && !s2[1]) ? ok(tag + 'ticking it again leaves no off map behind') : bad(tag + 'off map left ' + JSON.stringify(s2));
        if (!guardOn) await page.evaluate(() => { const i = [...document.querySelectorAll('#mods .mz-mod input')].find(x => x.closest('label').textContent.startsWith('vrg-guard')); i.click(); });
      }

      const hscroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      hscroll > 1 ? bad(tag + 'horizontal scroll of ' + hscroll + ' px') : ok(tag + 'no horizontal page scroll');

      // status colours from the computed style: the token's ink, resolved
      const ink = name => page.evaluate(n => { const d = document.createElement('i'); d.style.color = 'var(' + n + ')'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, name);
      const [alertInk, warnInk, activeInk] = [await ink('--fui-alert-ink'), await ink('--fui-warn-ink'), await ink('--fui-active-ink')];
      const master = await page.$eval('#master', e => [e.dataset.state, getComputedStyle(e).color]);
      const want = { alert: alertInk, warn: warnInk, ok: activeInk }[master[0]];
      want === master[1] ? ok(tag + 'master caution "' + master[0] + '" carries its status colour') : bad(tag + 'master caution colour ' + master[1] + ' (want ' + want + ')');

      await page.selectOption('#pack-sel', 'go-mobile');
      await page.fill('#req', 'GO MOBILE: folytasd az M16 csomagot, a teszteket futtasd le.');
      await page.waitForTimeout(900);
      let s1 = await st();
      s1.verdict === 'hold' ? ok(tag + 'dirty main checkout → TARTÁS') : bad(tag + 'expected hold, got ' + JSON.stringify(s1));
      const vcol = await page.$eval('#verdict', e => getComputedStyle(e).color);
      vcol === warnInk ? ok(tag + 'TARTÁS is drawn in the warn ink') : bad(tag + 'TARTÁS colour ' + vcol);
      (await page.$eval('#launch', b => b.disabled)) ? ok(tag + 'INDÍTÁS disabled while held') : bad(tag + 'INDÍTÁS enabled while held');
      for (const b of await page.$$('#preflight button')) await b.click();
      s1 = await st();
      s1.verdict === 'go' ? ok(tag + 'acknowledged → GO') : bad(tag + 'expected go after ack, got ' + s1.verdict);
      const gcol = await page.$eval('#verdict', e => getComputedStyle(e).color);
      gcol === activeInk ? ok(tag + 'GO is drawn in the active ink') : bad(tag + 'GO colour ' + gcol);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      const toastText = await page.$eval('#toast', e => e.textContent);
      /Próbaindítás/.test(toastText) ? ok(tag + 'Enter at GO launches (a dry-run ticket in fixtures)') : bad(tag + 'launch toast: ' + toastText);
      (await page.$$eval('#launches li .fui-chip', n => n.length)) > 0 ? ok(tag + 'the launch log lists the ticket') : bad(tag + 'no launch log row');
      // P9: at GO the pack can be offered to the phone; the mirror then carries a launch decision, and the button withdraws it
      {
        await page.waitForFunction(() => !document.getElementById('offer').disabled, null, { timeout: 3000 }).catch(() => null);
        await page.click('#offer');
        await page.waitForFunction(() => !document.getElementById('offer-state').hidden, null, { timeout: 3000 }).catch(() => null);
        const st = await page.$eval('#offer-state', e => [e.textContent, e.dataset.state, getComputedStyle(e).color]);
        const warnInk = await page.evaluate(() => { const d = document.createElement('i'); d.style.color = 'var(--fui-warn-ink)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
        const m = await page.evaluate(async () => (await fetch('/api/mirror')).json());
        (/Felajánlva a telefonnak/.test(st[0]) && st[2] === warnInk && m.decisions.some(d => d.id.startsWith('launch:') && d.options.find(o => o.default).key === 'B'))
          ? ok(tag + '📱 Felajánlás: the offer shows in warn ink and the mirror carries launch:<id> with B as default') : bad(tag + 'offer ' + JSON.stringify(st) + ' ' + JSON.stringify(m.decisions.map(d => d.id)));
        await page.click('#offer');
        await page.waitForFunction(() => document.getElementById('offer').textContent.includes('Felajánlás'), null, { timeout: 3000 }).catch(() => null);
        const m2 = await page.evaluate(async () => (await fetch('/api/mirror')).json());
        !m2.decisions.some(d => d.id.startsWith('launch:')) ? ok(tag + '📱 Visszavonás withdraws it') : bad(tag + 'offer still in the mirror');
      }
      // VM-08: the linked sessions arrive over SSE; a stop button sends the andon for that session only
      await page.waitForFunction(() => VRGMezoPage.state().linkOn, null, { timeout: 4000 }).catch(() => null);
      const linked = await page.$$eval('#linked li', n => n.length);
      linked >= 2 ? ok(tag + 'vrg-link sessions arrive over /api/stream (' + linked + ')') : bad(tag + 'linked sessions: ' + linked);
      const stopBtn = await page.$('#linked [data-andon]');
      if (!stopBtn) bad(tag + 'no ■ Állj button on a working linked session');
      else {
        await stopBtn.click();
        await page.waitForFunction(() => [...document.querySelectorAll('#linked .fui-chip')].some(c => c.textContent === 'LEÁLLÍTÁS…'), null, { timeout: 3000 }).catch(() => null);
        const t = await page.$eval('#toast', e => e.textContent);
        const pend = await page.$$eval('#linked .fui-chip', n => n.map(c => c.textContent));
        /Leállítás kérve: 1/.test(t) && pend.includes('LEÁLLÍTÁS…') ? ok(tag + '■ Állj sends the andon (the card shows LEÁLLÍTÁS…)') : bad(tag + 'andon: ' + t + ' / ' + pend.join(','));
      }
      await page.click('#copy-cmd'); await page.waitForTimeout(150);
      const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      /claude --model opus/.test(clip) && /--settings \$vrgSettings/.test(clip) && !/bypass/.test(clip) ? ok(tag + '⧉ Parancs copies the command (effort in a settings file)') : bad(tag + 'clipboard: ' + JSON.stringify(clip.slice(0, 120)));

      await page.click('#worklines [data-id="free"]');
      await page.waitForTimeout(700);
      const s2 = await st();
      s2.checks.includes('gate:warn') ? ok(tag + 'free folder vs a VRG request → gate warning') : bad(tag + 'no gate warning: ' + JSON.stringify(s2.checks));

      // P4: 05 TANULÁS — the per-revision table, a verdict, the proposals (one rejected), key 5
      await page.waitForFunction(() => document.querySelectorAll('#revs tbody tr').length > 0, null, { timeout: 4000 }).catch(() => null);
      const revRows = await page.$$eval('#revs tbody tr:not([data-rev="?"])', n => n.map(r => r.dataset.state));
      revRows.length === 2 && revRows[1] === 'active' && revRows[0] === 'warn' ? ok(tag + 'Mérés: two revisions, the newer one marked worse') : bad(tag + 'rev rows: ' + JSON.stringify(revRows));
      const vb = await page.$('#runs li button[data-v="pass"][aria-pressed="false"]');
      if (vb) { await vb.click(); await page.waitForTimeout(400); }
      (await page.$$eval('#runs li button[data-v="pass"][aria-pressed="true"]', n => n.length)) >= 2 ? ok(tag + '✓ records a verdict on a run') : bad(tag + 'verdict not recorded');
      const nProps = await page.$$eval('#proposals li', n => n.length);   // one server for both widths: 1600 px rejects one
      nProps >= 3 ? ok(tag + 'Javaslatok: ' + nProps + ' proposals') : bad(tag + 'proposals: ' + nProps);
      if (vp.width > 1000) {
        await page.click('#proposals li[data-kind="note"][data-status="open"] [data-act="reject"]'); await page.waitForTimeout(400);
        (await page.$$eval('#proposals li[data-status="rejected"]', n => n.length)) === 1 ? ok(tag + 'Elvet marks a proposal rejected') : bad(tag + 'reject failed');
      }
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('5');
      (await page.$eval('#tanulas', e => e.getAttribute('data-focus'))) === 'true' ? ok(tag + 'key 5 focuses TANULÁS') : bad(tag + 'key 5');

      // P3 E2: a new work lane (a dry run in fixtures) and the merge checklist of a worktree line
      await page.fill('#lane-name', 'Térkép rétegek'); await page.click('#lane-add'); await page.waitForTimeout(400);
      /Próba.*wt\/terkep-retegek/.test(await page.$eval('#toast', e => e.textContent)) ? ok(tag + '+ Új munkavonal plans wt/terkep-retegek (dry run)') : bad(tag + 'lane toast: ' + await page.$eval('#toast', e => e.textContent));
      await page.click('#worklines [data-id="wt:night-quality"]'); await page.waitForTimeout(300);
      const mg = await page.$eval('#merge', e => [e.hidden, e.querySelectorAll('li').length, e.textContent]);
      !mg[0] && mg[1] >= 4 && /merge --no-ff wt\/night-quality/.test(mg[2]) ? ok(tag + 'a worktree line shows the merge checklist and its commands') : bad(tag + 'merge box: ' + JSON.stringify(mg.slice(0, 2)));
      await page.click('#worklines [data-id="main"]'); await page.waitForTimeout(300);
      (await page.$eval('#merge', e => e.hidden)) ? ok(tag + 'the main line hides the checklist') : bad(tag + 'checklist shown on main');

      // P3 E3: triage colours; E6: the flight rules panel
      const tri = await page.$$eval('#sessions [data-triage]', n => n.map(e => [e.dataset.triage, e.dataset.state]));
      tri[0] && tri[0][0] === 'blocked' && tri[0][1] === 'alert' ? ok(tag + 'triage puts the session waiting on an approval first, in alert') : bad(tag + 'triage order: ' + JSON.stringify(tri));
      const runMeta = await page.$eval('#run-meta', e => e.textContent);
      /VÁR RÁD/.test(runMeta) ? ok(tag + 'the zone meta counts what needs a look (' + runMeta + ')') : bad(tag + 'run meta: ' + runMeta);
      const nRules = await page.$$eval('#rules li', n => n.length);
      nRules >= 4 ? ok(tag + 'the flight rules panel lists ' + nRules + ' rules') : bad(tag + 'rules: ' + nRules);
      await page.click('#rules li input[type=checkbox]');
      (await page.$eval('#rules-save', b => b.disabled)) ? bad(tag + 'Mentés stays disabled after a change') : ok(tag + 'a rule change enables Mentés');
      await page.click('#rules-save'); await page.waitForTimeout(400);
      /mentve/i.test(await page.$eval('#toast', e => e.textContent)) ? ok(tag + 'the rules are saved through POST /api/rules') : bad(tag + 'rules save toast');
      await page.click('#rules li input[type=checkbox]'); await page.click('#rules-save'); await page.waitForTimeout(300);

      // VM-09: a ModKit profile sets the mods and how they load; ticking a box by hand turns it back to "egyéni"
      await page.selectOption('#mod-profile', 'night'); await page.waitForTimeout(200);
      const pm = await page.evaluate(() => { const m = VRGMezoPage.state().pack.mods; return [m.use.join(','), m.load, m.profile]; });
      pm.join('|') === 'vrg-guard,vrg-link|plugin-dir|night' ? ok(tag + 'the night profile sets guard + link via --plugin-dir') : bad(tag + 'profile: ' + pm.join('|'));
      await page.click('#mods input[type=checkbox]'); await page.waitForTimeout(150);
      (await page.$eval('#mod-profile', e => e.value)) === '' ? ok(tag + 'a hand edit shows the profile as egyéni') : bad(tag + 'profile picker did not reset');
      await page.selectOption('#mod-profile', 'founder-local'); await page.waitForTimeout(150);

      // keys
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('3');
      (await page.$eval('#hogyan', e => e.getAttribute('data-focus'))) === 'true' ? ok(tag + 'key 3 focuses HOGYAN') : bad(tag + 'key 3');
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('/');
      (await page.evaluate(() => document.activeElement.id)) === 'req' ? ok(tag + '/ focuses the request') : bad(tag + '/ key');
      await page.keyboard.press('Control+k');
      await page.keyboard.type('m65'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
      (await page.$eval('#worklines [aria-current="true"]', e => e.dataset.id)) === 'wt:m65-round2' ? ok(tag + 'Ctrl+K palette picks a work line') : bad(tag + 'palette');
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('k'); await page.waitForTimeout(400);
      const kpOpen = await page.$eval('#kokpit', e => !e.hidden) && (await page.$$('#kokpit-host .kp-root, #kokpit-host.kp-root')).length > 0;
      kpOpen ? ok(tag + 'K opens the Kokpit (cockpit.js mounted)') : bad(tag + 'Kokpit did not open');
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      (await page.$eval('#kokpit', e => e.hidden)) ? ok(tag + 'Esc closes the Kokpit') : bad(tag + 'Esc left the Kokpit open');
      const keep = await page.$eval('#req', e => e.value);
      /M16/.test(keep) ? ok(tag + 'the request survives the Kokpit round trip') : bad(tag + 'request lost: ' + keep);

      if (vp.width > 1000) {
        await page.click('#pack-new'); await page.fill('#pack-title', 'Verify csomag'); await page.click('#pack-save'); await page.waitForTimeout(500);
        fs.existsSync(path.join(packsDir, 'verify-csomag.json')) ? ok(tag + 'Mentés writes control/launch/<id>.json') : bad(tag + 'pack not saved');
      }
      // P6: 06 TELEMETRIA draws the fixture night, the Stack panel answers, key 6 focuses the zone
      await page.waitForFunction(() => VRGMezoPage.state().tele, null, { timeout: 5000 }).catch(() => {});
      const tele = await page.evaluate(() => ({ runs: document.querySelectorAll('#tele-ctx .mz-tele__run').length, bad: document.querySelectorAll('#tele-ctx .mz-tele__run--bad').length,
        lines: document.querySelectorAll('#tele-cost .mz-tele__line').length, dots: document.querySelectorAll('#tele-cost .mz-tele__dot').length, rows: document.querySelectorAll('#tele-table tbody tr').length,
        night: document.getElementById('tele-night').value, legend: document.getElementById('tele-legend').textContent,
        q: getComputedStyle(document.querySelector('#tele-cost .mz-tele__line.mz-s1')).stroke, o: getComputedStyle(document.querySelector('#tele-cost .mz-tele__line.mz-s2')).stroke }));
      tele.runs === 11 && tele.bad === 1 && tele.rows === 11 ? ok(tag + '06: 11 runs drawn, the capped one marked, a table row each') : bad(tag + '06 runs: ' + JSON.stringify(tele));
      tele.lines === 2 && tele.dots >= 10 && tele.night === '20261203' && /minőség/.test(tele.legend) && /megfigyelő/.test(tele.legend) ? ok(tag + '06: two cumulative cost lines with a legend, night 20261203') : bad(tag + '06 cost: ' + JSON.stringify(tele));
      tele.q === 'rgb(74, 159, 224)' && tele.o === 'rgb(217, 130, 43)' ? ok(tag + '06: series colours computed (blue quality, orange observer)') : bad(tag + '06 colours: ' + tele.q + ' / ' + tele.o);
      const fig = await page.$eval('#tele-cost', e => ({ box: e.getBoundingClientRect().width, svg: e.firstElementChild.getBoundingClientRect().width }));
      fig.box <= vp.width && fig.svg >= 560 ? ok(tag + '06: the plot keeps a readable width (' + Math.round(fig.svg) + ' px) and scrolls inside its box') : bad(tag + '06 plot width ' + JSON.stringify(fig));
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.keyboard.press('6'); await page.waitForTimeout(300);
      (await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('#telemetria'))) ? ok(tag + 'key 6 focuses 06 TELEMETRIA') : bad(tag + 'key 6 did not focus the zone');
      await page.fill('#req', 'GO MOBILE: az M65 második köre a telefonon'); await page.waitForTimeout(1200);
      const stackN = await page.$$eval('#stack [data-anchor]', n => n.length);
      stackN > 0 ? ok(tag + 'the Stack panel lists ' + stackN + ' anchor(s) for the request') : bad(tag + 'no Stack anchors');
      // P6 E1 + E4: agent chips on the cards, the background list, the Munkavászon link, the timeline strip
      await page.waitForFunction(() => VRGMezoPage.state().agents, null, { timeout: 5000 }).catch(() => {});
      const ag = await page.evaluate(() => ({ bg: [...document.querySelectorAll('#agents li')].map(li => li.textContent), chips: document.querySelectorAll('#sessions .mz-card__acts .fui-chip').length,
        canvas: (document.querySelector('#sessions [data-canvas]') || {}).href || '' }));
      ag.bg.length === 2 && /stack-refresh/.test(ag.bg.join()) && /m65-review/.test(ag.bg.join()) ? ok(tag + 'claude agents: 2 background sessions beside the cards') : bad(tag + 'agents list: ' + JSON.stringify(ag.bg));
      ag.chips >= 2 ? ok(tag + 'cards known to claude agents carry its chip (' + ag.chips + ')') : bad(tag + 'agent chips: ' + ag.chips);
      /^http:\/\/localhost:8810\/#s=[0-9a-f-]{36}$/.test(ag.canvas) ? ok(tag + '⏵ Munkavászon opens the session (' + ag.canvas.slice(-12) + ')') : bad(tag + 'canvas link: ' + ag.canvas);
      await page.click('#linked [data-trail="1111aaaa-0000-4000-8000-000000000001"]'); await page.waitForTimeout(400);
      const tr = await page.evaluate(() => ({ shown: !document.getElementById('trail').hidden, marks: document.querySelectorAll('#trail .mz-trail__m').length, denied: document.querySelectorAll('#trail .mz-trail__m[data-state="alert"]').length,
        ink: (() => { const m = document.querySelector('#trail .mz-trail__m[data-state="alert"]'); return m ? getComputedStyle(m).color : ''; })(),
        warnInk: getComputedStyle(document.querySelector('.fui-chip[data-state="alert"]') || document.body).color }));
      tr.shown && tr.marks >= 4 && tr.denied >= 1 ? ok(tag + 'Idővonal: ' + tr.marks + ' marks, the refusal in alert') : bad(tag + 'timeline: ' + JSON.stringify(tr));
      tr.ink && tr.ink !== 'rgb(0, 0, 0)' && tr.ink === tr.warnInk ? ok(tag + 'the refusal mark wears the alert ink (computed)') : bad(tag + 'refusal mark ink ' + tr.ink + ' (alert chip ' + tr.warnInk + ')');
      await page.click('#trail [data-trail]'); await page.waitForTimeout(200);
      (await page.$eval('#trail', e => e.hidden)) ? ok(tag + '✕ closes the timeline') : bad(tag + 'the timeline stayed open');
      // P7 E9: the karantén list; E11: hold F9 in the request box, the fake engine's words arrive and the Előszűrő judges them live
      const ct = await page.$$eval('#contained li', l => l.map(x => x.textContent));
      ct.length === 2 && /FUT/.test(ct[0]) && /KÉSZ/.test(ct[1]) && /2 fájl/.test(ct[1]) ? ok(tag + 'Karantén: the open sandbox and the finished run with its patch') : bad(tag + 'karantén list: ' + JSON.stringify(ct));
      if (vp.width > 1000) {
        await page.click('#voice-btn'); await page.waitForFunction(() => VRGVoice.state().enabled && VRGVoice.state().mic, null, { timeout: 8000 }).catch(() => {});
        const vs = await page.evaluate(() => VRGVoice.state());
        vs.enabled && vs.ready && vs.capture === 'worklet' ? ok(tag + '🎤 switches dictation on (fake engine, worklet capture)') : bad(tag + 'voice state ' + JSON.stringify(vs));
        await page.fill('#req', ''); await page.focus('#req');
        await page.keyboard.down('F9'); await page.waitForTimeout(2200);
        const live = await page.evaluate(() => ({ text: document.getElementById('req').value, verdict: (document.querySelector('[data-voice-verdict]') || {}).dataset ? document.querySelector('[data-voice-verdict]').dataset.voiceVerdict : '' }));
        await page.keyboard.up('F9'); await page.waitForTimeout(1500);
        live.text.split(' ').length >= 3 && live.verdict ? ok(tag + 'F9 held: words arrive live and the Előszűrő judges them (' + live.verdict + ')') : bad(tag + 'live dictation ' + JSON.stringify(live));
        const fin = await page.evaluate(() => ({ req: document.getElementById('req').value, pack: (s => s.ws.prompts[s.ws.active].text)(VRGMezoPage.state()), gate: VRGMezoPage.state().gate && VRGMezoPage.state().gate.effective }));
        fin.req.length > 10 && fin.pack === fin.req && fin.gate ? ok(tag + 'the final text is the request, judged: ' + fin.gate) : bad(tag + 'final dictation ' + JSON.stringify(fin));
      }
      const hs2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      hs2 > 1 ? bad(tag + 'horizontal scroll after P6 zones: ' + hs2 + ' px') : ok(tag + 'still no horizontal scroll with 06 drawn');
      errors.length ? bad(tag + 'console errors: ' + errors.join(' | ')) : ok(tag + 'no console errors');
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise(r => s.server.close(r));
  }
}
