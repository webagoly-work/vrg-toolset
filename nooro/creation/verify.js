#!/usr/bin/env node
// Nooro, the creation engine in the page: drive Cast mode (G) in nooro/index.html in headless Edge/Chrome over CDP,
// with real mouse, keyboard and touch input, and check what the page does. Uses the browser driver of
// nooro/records/verify.js (no dependencies). Screenshots go to docs/night-review/nooro/shots-creation.
//   node nooro/creation/verify.js            exit 1 when a check fails
//   NOORO_GL=soft node nooro/creation/verify.js   (software WebGL, for a machine without a GPU)
'use strict';
const path = require('path');
const { open } = require('../records/verify.js');
const REPO = path.resolve(__dirname, '..', '..');
const SHOTS = path.join(REPO, 'docs', 'night-review', 'nooro', 'shots-creation');

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  [' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) + ']' : ''));
}

async function main() {
  const p = await open({ shots: SHOTS }), { c, ev, key, click, shot, errors, stop, sleep } = p;
  // a stroke drawn with the mouse: points in CSS pixels, a little time between them
  const mouse = async pts => {
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pts[0][0], y: pts[0][1] });
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0][0], y: pts[0][1], button: 'left', buttons: 1, clickCount: 1 });
    for (const q of pts.slice(1)) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: q[0], y: q[1], button: 'left', buttons: 1 }); await sleep(12); }
    const l = pts[pts.length - 1];
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: l[0], y: l[1], button: 'left', buttons: 0, clickCount: 1 });
  };
  const touch = async pts => {
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0][0], y: pts[0][1], id: 1 }] });
    for (const q of pts.slice(1)) { await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: q[0], y: q[1], id: 1 }] }); await sleep(12); }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const ring = (cx, cy, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(i / n * 2 * Math.PI), cy + r * Math.sin(i / n * 2 * Math.PI)]);
  const line = (x0, y0, x1, y1, n = 30) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
  const state = () => ev(`(()=>{const N=window.__nooro,C=N.CR,l=C.last;return {on:C.on,pressed:document.getElementById('bCast').getAttribute('aria-pressed'),
    bar:!document.getElementById('cast').hidden,drift:document.getElementById('bDrift').getAttribute('aria-pressed'),ev:C.ev.length,
    drawing:C.ev.filter(e=>e.drawing).length,trace:(C.ev.find(e=>e.drawing)||C.ev[C.ev.length-1]||{trace:[]}).trace.length,strokes:C.strokes.length,
    last:l?{key:l.key,miss:l.miss,first:l.first,form:l.form||null}:null,say:document.getElementById('castS').textContent,
    journal:JSON.parse(localStorage.getItem('nooro.journal')||'{"entries":[]}').entries.filter(e=>e.k==='cast').length,
    kept:(JSON.parse(localStorage.getItem('nooro.creations')||'{"entries":[]}').entries||[]).length,err:document.getElementById('err').textContent}})()`);
  try {
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await p.goto();
    await ev(`localStorage.removeItem('nooro.creations');localStorage.removeItem('nooro.journal');1`);
    await p.goto(); await sleep(2500);
    const s0 = await state();
    check('the page loads with the engine inline: no error text, the generator global is there, the chroma shader compiles',
      !s0.err && await ev(`typeof NooroGenerator==='object'&&typeof NooroGesture==='object'&&typeof NooroWords==='object'`), s0.err || 'ok');

    // --- G turns Cast on
    await key('g'); await sleep(200);
    const s1 = await state();
    check('G turns Cast on: the button is pressed, the bar shows, the drift pauses', s1.on && s1.pressed === 'true' && s1.bar && s1.drift === 'false', s1);

    // --- a mouse stroke: grains follow it, then the cast forms
    const pts = ring(640, 520, 120);
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pts[0][0], y: pts[0][1] });
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0][0], y: pts[0][1], button: 'left', buttons: 1, clickCount: 1 });
    for (const q of pts.slice(1, 36)) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: q[0], y: q[1], button: 'left', buttons: 1 }); await sleep(12); }
    await sleep(250);
    const mid = await state(); await shot('01-drawing-a-ring');
    check('while drawing, grains of chroma sand follow the stroke on the dunes (a traced event, points laid down)', mid.drawing === 1 && mid.trace >= 8, mid);
    for (const q of pts.slice(36)) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: q[0], y: q[1], button: 'left', buttons: 1 }); await sleep(12); }
    const l = pts[pts.length - 1];
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: l[0], y: l[1], button: 'left', buttons: 0, clickCount: 1 });
    await sleep(300);
    const held = await state();
    check('on release the page waits a moment for a further stroke before it casts', held.last === null && held.strokes === 1, held);
    await sleep(1000);
    const s2 = await state();
    check('then the cast is read: a ring drawn with the mouse is a find, its result named', s2.last && !s2.last.miss && /^s:ring/.test(s2.last.key) && s2.last.form, s2.last);
    check('a find goes into the Journal as a recipe, and is kept (nooro.creations)', s2.journal === 1 && s2.kept === 1 && /recipe: ring/.test(s2.say), { journal: s2.journal, kept: s2.kept, say: s2.say });
    const jr = await ev(`(()=>{document.getElementById('bJournal').click();const t=document.getElementById('journal').textContent;document.getElementById('bJournal').click();return t})()`);
    check('the Journal shows it: the result and its recipe', /recipe: ring/.test(jr), jr.slice(0, 160));
    // the forming order, stage by stage: put the event at points of its life and look
    const plan = await ev(`(()=>{const e=window.__nooro.CR.ev.find(e=>e.res);window.__cast=e;return {w0:e.w0,w1:e.w1,w2:e.w2,w3:e.w3,order:e.res.order,arrive:e.arrive,dur:e.dur}})()`);
    const lay = plan.order.stages.filter(s => s !== 'sift');
    check('the forming order is laid out on the event\'s life in the canon\'s order (stages present get windows, in sequence)',
      plan.w3[0] === 0.82 && plan.arrive <= 0.47 && (lay[0] !== 'swirl' || plan.w0[0] < plan.w0[2]), plan);
    await sleep(600); await shot('02-found-at-once');
    // the full forming order, stage by stage: the same event shaped as a 'lifting' result with an accent and strands
    const walk = await ev(`(()=>{const N=window.__nooro,e=window.__cast,r=Object.assign({},e.res,{order:{id:'lifting',stages:['swirl','lift','soft','moulds','strands']},
      accent:'beads',arrangement:'alone',scale:'tall',motion:'spin'});N.crShape(e,r);e.age=0;return {w0:e.w0,w1:e.w1,w2:e.w2,w3:e.w3,arrive:e.arrive}})()`);
    const W = walk, half = w => (w[0] + w[1]) / 2;
    check('a lifting order lays its five stages in sequence: swirl, lift (the form arrives), soft shapes, moulds, strands, all before the motion',
      W.w0[1] <= W.w0[2] + 1e-9 && W.w0[3] <= W.w1[2] + 1e-9 && W.w1[3] <= W.w2[0] + 1e-9 && W.w2[1] <= W.w2[2] + 1e-9 && W.w2[3] <= 0.4601 && W.w1[0] === 9, W);
    for (const [f, name] of [[half(W.w0), '03-swirl'], [half(W.w0.slice(2)), '04-lift'], [half(W.w1.slice(2)), '05-soft-shapes'], [half(W.w2), '06-moulds'],
      [half(W.w2.slice(2)), '07-strands'], [0.62, '08-formed-spinning'], [0.9, '09-sifting-back']]) {
      await ev(`window.__cast.age=window.__cast.dur*${f};1`); await sleep(350); await shot(name);
    }
    // a close miss: the meant stages run as far as the miss reaches, then the sand falls and the event ends early
    const miss = await ev(`(()=>{const N=window.__nooro,e=window.__cast;N.crShape(e,{miss:true,key:'s:spiral~.-.cw.even.even;w:',
      hint:{gestures:['spiral'],formsTo:.62,form:'spiral',motion:'rise',stages:['swirl','lift']}});e.age=e.dur*e.w3[2]*.9;return {w0:e.w0,w3:e.w3,end:e.end}})()`);
    await sleep(350); await shot('09b-close-miss-forming');
    await ev(`window.__cast.age=window.__cast.dur*(window.__cast.w3[2]+.05);1`); await sleep(350); await shot('09c-close-miss-falls');
    check('a close miss forms part of what was meant (the lift is cut short), falls, and ends early', miss.w3[2] > miss.w0[2] && miss.w3[2] < miss.w0[3] && miss.end < 0.47 && miss.w3[0] === 9, miss);
    await ev(`window.__cast.age=window.__cast.dur*(window.__cast.end+.01);1`); await sleep(300);
    check('after its fall the miss is gone', (await state()).ev === 0);
    await mouse(ring(640, 520, 120)); await sleep(1400);
    await ev(`(()=>{const e=window.__nooro.CR.ev.find(e=>e.res);window.__cast=e;return 1})()`);
    await ev(`window.__cast.age=window.__cast.dur*1.01;1`); await sleep(300);
    check('at the end of its life the cast is gone (grains again)', (await state()).ev === 0);

    // --- the same ring again: the same result, known, not logged twice
    await mouse(ring(640, 520, 120)); await sleep(1400);
    const s3 = await state();
    check('the same stroke again (a third time) gives the same result, marked known, not logged twice', s3.last && s3.last.key === s2.last.key && !s3.last.first && s3.journal === 1, s3.last);

    // --- two strokes in one cast
    await mouse(line(500, 600, 780, 600)); await sleep(400); await mouse(ring(640, 480, 90)); await sleep(1400);
    const s4 = await state();
    check('two strokes drawn within the pause are one cast (its key has both, in order)', s4.last && /^s:line[^|]*\|ring/.test(s4.last.key), s4.last && s4.last.key);

    // --- keyboard: a word, typed; letters go to the field, not to the realm's keys
    await click('#castW');
    await c.send('Input.insertText', { text: 'slow h' });
    const typed = await ev(`({v:document.getElementById('castW').value,hidden:document.getElementById('ui').classList.contains('off')})`);
    check('typing in the word field types (H does not hide the instruments)', /^slow h?$/.test(typed.v) && !typed.hidden, typed);
    await ev(`document.getElementById('castW').value='slow river';1`);
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await sleep(400);
    const s5 = await state();
    check('Enter in the word field casts the words alone, and the field empties', s5.last && s5.last.key === 's:;w:river,slow' && await ev(`document.getElementById('castW').value===''`), s5.last);
    await shot('10-words-cast');
    // the stroke buttons: a keyboard way to cast a stroke
    await ev(`document.querySelector('#cast [data-g="spiral"]').focus();1`);
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await sleep(150);
    await ev(`document.getElementById('castW').focus();document.getElementById('castW').value='rise';1`);
    await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await sleep(400);
    const s6 = await state();
    check('keyboard only: a stroke picked with its button plus a word, Enter casts both', s6.last && /^s:spiral/.test(s6.last.key) && /w:rise$/.test(s6.last.key), s6.last && s6.last.key);
    // a scribble: always some answer, a miss falls
    const close = await ev(`(()=>{const N=window.__nooro;const r=N.castNow();return r})()`);
    check('Cast with nothing drawn and no word says so quietly and casts nothing', close === null && /draw on the sand/.test((await state()).say));

    // --- Esc leaves; drift comes back
    await ev(`document.getElementById('bCast').focus();1`);
    await key('Escape'); await sleep(200);
    const s7 = await state();
    check('Esc leaves Cast: the bar hides, the button is released, the drift resumes', !s7.on && s7.pressed === 'false' && !s7.bar && s7.drift === 'true', s7);
    const look = await ev(`(()=>{const a=window.__nooro.CR.ev.length;return a})()`);
    await mouse(line(300, 300, 500, 320)); await sleep(1300);
    check('with Cast off a drag looks around again (no stroke, no cast)', (await state()).ev <= look && (await state()).strokes === 0);

    // --- touch, on a phone-sized window
    await c.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await c.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await sleep(500);
    await key('g'); await sleep(200);
    const bar = await ev(`(()=>{const b=document.getElementById('cast').getBoundingClientRect(),t=document.querySelector('.ttl').getBoundingClientRect(),a=document.querySelector('.act').getBoundingClientRect();
      return {l:b.left,r:b.right,t:b.top,b:b.bottom,ttl:t.bottom,act:a.top,sw:document.documentElement.scrollWidth}})()`);
    check('390 px: the Cast bar fits the window, below the title, above the actions', bar.l >= 0 && bar.r <= 390 && bar.t >= bar.ttl && bar.b <= bar.act && bar.sw <= 390, bar);
    await touch(ring(195, 420, 70)); await sleep(1500);
    const s8 = await state();
    check('touch: a finger stroke is traced and cast', s8.last && /^s:ring/.test(s8.last.key) && !s8.last.miss, s8.last);
    await shot('11-phone-touch-cast');
    await key('g');
    await c.send('Emulation.setTouchEmulationEnabled', { enabled: false });

    // --- reduced motion
    await c.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.goto(); await sleep(1500);
    await key('g'); await mouse(ring(640, 520, 120)); await sleep(1400);
    const rm = await ev(`(()=>{const e=window.__nooro.CR.ev.find(e=>e.res);return e?{speed:e.m[2],tempo:e.res.tempo,err:document.getElementById('err').textContent}:null})()`);
    check('reduced motion: a cast still forms, at 40% of its speed and with small motion', rm && !rm.err && Math.abs(rm.speed - 0.4 * ({ quick: 1.5, even: 1, slow: 0.65 }[rm.tempo])) < 1e-9, rm);
    await c.send('Emulation.setEmulatedMedia', { features: [] });

    await sleep(300);
    check('no console errors or exceptions', errors.length === 0, errors.length ? errors : 'none');
  } finally { stop(); }
  const bad = results.filter(r => !r.ok);
  console.log('\n' + (results.length - bad.length) + '/' + results.length + ' checks passed; screenshots in ' + path.relative(REPO, SHOTS).split(path.sep).join('/'));
  process.exitCode = bad.length ? 1 : 0;
}
if (require.main === module) main().catch(e => { console.error(e.stack || e); process.exitCode = 2; }).finally(() => setTimeout(() => process.exit(), 1200));
