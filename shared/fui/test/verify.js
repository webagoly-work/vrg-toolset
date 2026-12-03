#!/usr/bin/env node
/* FUI checks.
     node shared/fui/test/verify.js           lint + headless gallery checks (needs Playwright + Chromium)
     node shared/fui/test/verify.js --lint    lint only
   Lint: no literal colours in fui.css / xypad / hud / iso CSS (tokens.css is the only place for them),
         every var(--fui-*) used is defined in tokens.css (or is a local custom property), gallery.html current.
   Headless: no console errors, XY pads move and change tokens (pointer + keyboard), colour pickers recolour,
             mosaic draws but never under content, labels do not overlap, reduced motion switches animation off. */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DIR = path.join(__dirname, '..');
let fails = 0;
const ok = (m) => console.log('  ok   ' + m);
const bad = (m) => { fails++; console.log('  FAIL ' + m); };

// ---------------- lint ----------------
console.log('lint');
const tokens = fs.readFileSync(path.join(DIR, 'tokens.css'), 'utf8');
const defined = new Set([...tokens.matchAll(/(--fui-[\w-]+)\s*:/g)].map((m) => m[1]));
for (const f of ['fui.css', 'xypad/xypad.css', 'hud/hud.css', 'iso/iso.css']) {
  const css = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const lit = css.match(/#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?)\(/g);
  lit ? bad(f + ': literal colour ' + lit[0]) : ok(f + ': no literal colours');
  const local = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  const unknown = [...new Set([...css.matchAll(/var\((--fui-[\w-]+)/g)].map((m) => m[1]))].filter((v) => !defined.has(v) && !local.has(v));
  unknown.length ? bad(f + ': unknown tokens ' + unknown.join(', ')) : ok(f + ': every --fui-* token is defined');
}
try { execFileSync(process.execPath, [path.join(DIR, 'build.js'), '--check'], { stdio: 'pipe' }); ok('gallery.html is current'); }
catch (e) { bad('gallery.html is out of date (node shared/fui/build.js)'); }

if (process.argv.includes('--lint')) finish();
else headless().then(finish, (e) => { bad('headless run crashed: ' + e.stack); finish(); });

function finish() {
  console.log(fails ? '\n' + fails + ' check(s) failed' : '\nall checks passed');
  process.exitCode = fails ? 1 : 0;
}

// ---------------- headless ----------------
async function headless() {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { console.log('\nheadless: Playwright not found, skipped'); return; }
  console.log('\nheadless (Chromium)');
  const browser = await chromium.launch();
  const url = 'file://' + path.join(DIR, 'gallery.html');
  try {
    for (const vp of [{ width: 1600, height: 1000 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url);
      await page.waitForTimeout(900);
      const tag = vp.width + 'px: ';

      errors.length ? bad(tag + 'console errors: ' + errors.join(' | ')) : ok(tag + 'no console errors');

      const hscroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      hscroll > 1 ? bad(tag + 'horizontal scroll of ' + hscroll + ' px') : ok(tag + 'no horizontal page scroll');

      // mosaic: drawn somewhere (wide only, where corners are free), never under content
      const mos = await page.evaluate(async () => {
        const g = window.__fuiGallery, out = { under: [], total: 0 };
        const sel = '.g-head, .g-console, .g-sec';
        for (const y of [0, 1400, 3000, 99999]) {
          window.scrollTo(0, y); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          g.mosaic.redraw();
          out.total += g.mosaic.coverage({ left: 0, top: 0, width: innerWidth, height: innerHeight });
          document.querySelectorAll(sel).forEach((el) => {
            const r = el.getBoundingClientRect();
            const vis = { left: Math.max(0, r.left), top: Math.max(0, r.top), width: Math.min(innerWidth, r.right) - Math.max(0, r.left), height: Math.min(innerHeight, r.bottom) - Math.max(0, r.top) };
            if (vis.width > 0 && vis.height > 0) { const c = g.mosaic.coverage(vis); if (c) out.under.push((el.id || el.className) + ':' + c); }
          });
        }
        window.scrollTo(0, 0);
        return out;
      });
      mos.under.length ? bad(tag + 'mosaic under content: ' + mos.under.join(', ')) : ok(tag + 'mosaic never under content');
      if (vp.width > 1400) mos.total > 0 ? ok(tag + 'mosaic draws in the corners (' + mos.total + ' px)') : bad(tag + 'mosaic drew nothing');

      // XY pad A by pointer: intensity and density change
      const field = page.locator('#pad-a .fui-xy__field');
      await field.scrollIntoViewIfNeeded();
      const box = await field.boundingBox();
      const before = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--fui-k-density').trim());
      await page.mouse.move(box.x + box.width * .5, box.y + box.height * .5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * .1, box.y + box.height * .1, { steps: 6 });
      await page.mouse.up();
      const after = await page.evaluate(() => ({
        i: +getComputedStyle(document.documentElement).getPropertyValue('--fui-k-intensity'),
        d: +getComputedStyle(document.documentElement).getPropertyValue('--fui-k-density')
      }));
      (Math.abs(after.i - .1) < .03 && Math.abs(after.d - .9) < .03 && String(after.d) !== before)
        ? ok(tag + 'pad A drag sets intensity ' + after.i.toFixed(2) + ', density ' + after.d.toFixed(2))
        : bad(tag + 'pad A drag: ' + JSON.stringify(after));

      // keyboard on pad C: Home = tight tracking, PageUp = isometric; the typeface does not change with it
      await page.focus('#pad-c .fui-xy__pt');
      await page.keyboard.press('Home'); await page.keyboard.press('PageUp');
      const kc = await page.evaluate(() => ({
        type: document.documentElement.getAttribute('data-fui-type'),
        track: +getComputedStyle(document.documentElement).getPropertyValue('--fui-k-track'),
        iso: +getComputedStyle(document.documentElement).getPropertyValue('--fui-k-iso'),
        meta: document.getElementById('iso-meta').textContent
      }));
      (kc.type === null && kc.track === 0 && kc.iso === 1 && kc.meta === 't 1.00')
        ? ok(tag + 'pad C keys: tracking 0, iso 1, scene redrawn, typeface unchanged') : bad(tag + 'pad C keys: ' + JSON.stringify(kc));

      // type multi toggle: mono / mixed / sans, by click and by arrow key
      const fonts = () => page.evaluate(() => {
        const first = (el) => getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '');
        return { label: first(document.querySelector('.g-sec .fui-label')), chip: first(document.querySelector('.fui-chip')),
          num: first(document.querySelector('.fui-table td.n')), type: document.documentElement.getAttribute('data-fui-type') };
      });
      const isMono = (f) => /Mono|Consolas|monospace/i.test(f);
      const f0 = await fonts();
      await page.click('#type-seg [data-value="mixed"]'); const f1 = await fonts();
      await page.keyboard.press('ArrowRight'); const f2 = await fonts();
      const checked = await page.evaluate(() => document.querySelector('#type-seg [aria-checked="true"]').getAttribute('data-value'));
      (isMono(f0.label) && isMono(f0.chip) && f1.type === 'mixed' && !isMono(f1.label) && isMono(f1.chip) &&
        f2.type === 'sans' && !isMono(f2.label) && !isMono(f2.chip) && isMono(f2.num) && checked === 'sans')
        ? ok(tag + 'type toggle: mono -> mixed (chips stay mono) -> sans (numbers stay mono)')
        : bad(tag + 'type toggle: ' + JSON.stringify({ f0, f1, f2, checked }));
      await page.focus('#pad-c .fui-xy__pt'); await page.keyboard.press('End');
      await page.keyboard.press('ArrowLeft');
      const kv = await page.evaluate(() => document.querySelector('#pad-c .fui-xy__pt').getAttribute('aria-valuenow'));
      kv === '0.98' ? ok(tag + 'arrow key steps the point (x 0.98)') : bad(tag + 'arrow key: aria-valuenow ' + kv);

      // pad B: mosaic amount 0 hides it
      await page.focus('#pad-b .fui-xy__pt'); await page.keyboard.press('Home');
      const mosOff = await page.evaluate(() => { const g = window.__fuiGallery; g.mosaic.redraw(); return g.mosaic.coverage({ left: 0, top: 0, width: innerWidth, height: innerHeight }); });
      mosOff === 0 ? ok(tag + 'pad B at amount 0 clears the mosaic') : bad(tag + 'pad B amount 0 still paints ' + mosOff + ' px');

      // colour picker recolours the alert chip
      const col = await page.evaluate(() => {
        const chip = document.querySelector('.fui-chip[data-state="alert"]'), was = getComputedStyle(chip).color;
        const pk = document.getElementById('pk-alert'); pk.value = '#00ff00'; pk.dispatchEvent(new Event('input', { bubbles: true }));
        return { was, now: getComputedStyle(chip).color, token: getComputedStyle(document.documentElement).getPropertyValue('--fui-alert').trim() };
      });
      (col.was !== col.now && col.token === '#00ff00') ? ok(tag + 'alert picker recolours (' + col.was + ' -> ' + col.now + ')') : bad(tag + 'alert picker: ' + JSON.stringify(col));

      // theme JSON round trip + unknown format refused
      const js = await page.evaluate(() => {
        const ta = document.getElementById('theme-json'), t = JSON.parse(ta.value);
        t.colors.active = '#123456'; ta.value = JSON.stringify(t);
        document.getElementById('json-apply').click();
        const okTok = getComputedStyle(document.documentElement).getPropertyValue('--fui-active').trim();
        ta.value = JSON.stringify({ format: 'something-else', version: 1 }); document.getElementById('json-apply').click();
        return { okTok, err: document.getElementById('theme-err').textContent };
      });
      (js.okTok === '#123456' && /format/.test(js.err)) ? ok(tag + 'theme JSON applies and refuses an unknown format') : bad(tag + 'theme JSON: ' + JSON.stringify(js));
      await page.evaluate(() => document.getElementById('json-reset').click());
      await page.waitForTimeout(100);

      // labels: no two visible text boxes overlap inside one component
      const overlaps = await page.evaluate(() => {
        const sel = '.fui-label, .fui-callout__text, .fui-xy__read, .fui-xy__xlab > *, .fui-xy__ylab > *, .fui-frame__code, .fui-frame__meta, .fui-iso text, .fui-hud text, .fui-chip, .fui-step, .fui-title';
        const els = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('.fui-en') && getComputedStyle(e).visibility !== 'hidden');
        // clip each box to the scroll containers it sits in; what is scrolled away is not on screen
        const clip = (e) => {
          let r = e.getBoundingClientRect(), box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
          for (let p = e.parentElement; p; p = p.parentElement) {
            if (!/(auto|scroll|hidden)/.test(getComputedStyle(p).overflow)) continue;
            const q = p.getBoundingClientRect();
            box = { left: Math.max(box.left, q.left), top: Math.max(box.top, q.top), right: Math.min(box.right, q.right), bottom: Math.min(box.bottom, q.bottom) };
          }
          return box;
        };
        const rects = els.map((e) => ({ e, r: clip(e) })).filter((x) => x.r.right > x.r.left && x.r.bottom > x.r.top);
        const out = [];
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
          const a = rects[i], b = rects[j];
          if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
          const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
          if (w > 1.5 && h > 1.5) out.push((a.e.textContent || '').trim().slice(0, 24) + ' × ' + (b.e.textContent || '').trim().slice(0, 24));
        }
        return out;
      });
      overlaps.length ? bad(tag + overlaps.length + ' overlapping labels: ' + overlaps.slice(0, 6).join(' | ')) : ok(tag + 'no overlapping labels');

      errors.length ? bad(tag + 'console errors after interaction: ' + errors.join(' | ')) : ok(tag + 'still no console errors after interaction');

      if (vp.width > 1400) {
        fs.mkdirSync(path.join(DIR, 'test', 'out'), { recursive: true });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(DIR, 'test', 'out', 'gallery-top.png') });
        await page.screenshot({ path: path.join(DIR, 'test', 'out', 'gallery-full.png'), fullPage: true });
      } else {
        fs.mkdirSync(path.join(DIR, 'test', 'out'), { recursive: true });
        await page.screenshot({ path: path.join(DIR, 'test', 'out', 'gallery-phone.png') });
      }
      await page.close();
    }

    // reduced motion: draw-on animation is off
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(url);
    const anim = await p.evaluate(() => getComputedStyle(document.querySelector('#h-brackets .trace')).animationName);
    anim === 'none' ? ok('reduced motion: draw-on off') : bad('reduced motion: animation ' + anim);
    await ctx.close();
  } finally {
    await browser.close();
  }
}
