/* VRG UI Kit — components/ladder.js — the rung ladder (failure ladder L0–L8), see ladder.css.
     var l = VK.ladder.mount(el, {label:'Scout létra', rungs:[{id:'L0', state:'blocked', reason:'UAC elutasítva'},
                                                            {id:'L1', state:'here', reason:'felhasználói Pack fut', running:true}, …]})
     l.update(rungs) · l.set(id, state, reason) · l.rungs() · l.destroy()
   States: ok · here · blocked · untried ('fail' is read as blocked). VK.ladder.SCOUT = the nine rungs of PLAN-TP §3,
   all untried, as a starting list. Depends on: base (.vk-sr-only). */
(function (root) {
  'use strict';
  var VK = root.VK = root.VK || {};
  if (VK.ladder) return;

  var NS = 'http://www.w3.org/2000/svg';
  var STATES = ['ok', 'here', 'blocked', 'untried'];
  var STATE_HU = { ok: 'rendben', here: 'itt tartunk', blocked: 'blokkolt', untried: 'nem próbált' };
  var SCOUT = [
    { id: 'L0', reason: 'admin jog (UAC)' }, { id: 'L1', reason: 'felhasználói Pack' }, { id: 'L2', reason: 'nincs net → pendrive / LAN' },
    { id: 'L3', reason: 'WMI hibás → registry' }, { id: 'L4', reason: 'GPO ExecutionPolicy → parancsok IT-nek' },
    { id: 'L5', reason: 'CLM / AppLocker → csak jelentés' }, { id: 'L6', reason: 'PowerShell halott → scout.cmd' },
    { id: 'L7', reason: 'S mód → README.txt' }, { id: 'L8', reason: 'nem bootol → saját pendrive' }
  ].map(function (r) { r.state = 'untried'; return r; });
  /* flat-top hex of circumradius 10: height 17.32 = the viewBox height, so stacked rows share their horizontal edges */
  var PTS = '10,0 5,8.66 -5,8.66 -10,0 -5,-8.66 5,-8.66';

  function svg(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function norm(s) { return s === 'fail' ? 'blocked' : STATES.indexOf(s) >= 0 ? s : 'untried'; }

  function rungEl(r) {
    var st = norm(r.state);
    var li = document.createElement('li');
    li.className = 'vk-ladder__rung'; li.setAttribute('data-state', st); li.setAttribute('data-id', r.id);
    if (r.running) li.setAttribute('data-running', 'true');
    var s = svg('svg', { 'class': 'vk-ladder__hex', viewBox: '-10 -8.66 20 17.32', 'aria-hidden': 'true', focusable: 'false' }, li);
    svg('polygon', { 'class': 'vk-ladder__shape', points: PTS }, s);
    if (st === 'ok') svg('path', { 'class': 'vk-ladder__mark', d: 'M-4 0l3 3l5 -6' }, s);
    else if (st === 'blocked') svg('path', { 'class': 'vk-ladder__mark', d: 'M-3 -3l6 6M3 -3l-6 6' }, s);
    else if (st === 'here') svg('circle', { 'class': 'vk-ladder__mark vk-ladder__mark--solid', cx: 0, cy: 0, r: 2.6 }, s);
    var code = document.createElement('span'); code.className = 'vk-ladder__code'; code.textContent = r.id; li.appendChild(code);
    var why = document.createElement('span'); why.className = 'vk-ladder__reason'; why.textContent = r.reason || ''; why.title = r.reason || ''; li.appendChild(why);
    var sr = document.createElement('span'); sr.className = 'vk-sr-only'; sr.textContent = ' — ' + STATE_HU[st] + (r.running ? ', fut' : ''); li.appendChild(sr);
    return li;
  }

  function mount(el, opts) {
    opts = opts || {};
    var rungs = (opts.rungs || SCOUT).map(function (r) { return Object.assign({}, r); });
    var ol = el.tagName === 'OL' ? el : document.createElement('ol');
    ol.classList.add('vk-ladder');
    if (opts.label) ol.setAttribute('aria-label', opts.label);
    if (ol !== el) el.appendChild(ol);
    function draw() { while (ol.firstChild) ol.removeChild(ol.firstChild); rungs.forEach(function (r) { ol.appendChild(rungEl(r)); }); }
    draw();
    return {
      el: ol,
      update: function (next) { rungs = (next || []).map(function (r) { return Object.assign({}, r); }); draw(); },
      set: function (id, state, reason) {
        rungs.forEach(function (r) { if (r.id === id) { if (state) r.state = state; if (reason !== undefined) r.reason = reason; } });
        draw();
      },
      rungs: function () { return rungs.map(function (r) { r = Object.assign({}, r); r.state = norm(r.state); return r; }); },
      destroy: function () { while (ol.firstChild) ol.removeChild(ol.firstChild); if (ol !== el && ol.parentNode) ol.parentNode.removeChild(ol); }
    };
  }

  VK.ladder = { mount: mount, STATES: STATES, STATE_HU: STATE_HU, SCOUT: SCOUT };
})(typeof window !== 'undefined' ? window : this);
