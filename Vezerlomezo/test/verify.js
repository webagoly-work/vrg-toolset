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
  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 1600, height: 1000 }, { width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:' + port });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(url);
      await page.waitForFunction(() => window.VRGMezoPage && window.VRGMezoPage.state().gate);
      const tag = vp.width + 'px: ';
      const st = () => page.evaluate(() => { const S = VRGMezoPage.state(); return { verdict: S.verdict, gate: S.gate && S.gate.effective, checks: S.checks.map(c => c.id + ':' + c.state), pack: S.pack.id }; });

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
      // VM-08: the linked sessions arrive over SSE; a stop button sends the andon for that session only
      await page.waitForFunction(() => VRGMezoPage.state().linkOn, null, { timeout: 4000 }).catch(() => null);
      const linked = await page.$$eval('#linked li', n => n.length);
      linked >= 2 ? ok(tag + 'vrg-link sessions arrive over /api/stream (' + linked + ')') : bad(tag + 'linked sessions: ' + linked);
      const stopBtn = await page.$('#linked [data-andon]');
      if (!stopBtn) bad(tag + 'no ■ Állj button on a working linked session');
      else {
        await stopBtn.click(); await page.waitForTimeout(400);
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
      errors.length ? bad(tag + 'console errors: ' + errors.join(' | ')) : ok(tag + 'no console errors');
      await ctx.close();
    }
  } finally {
    await browser.close();
    await new Promise(r => s.server.close(r));
  }
}
