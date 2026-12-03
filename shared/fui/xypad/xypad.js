/* FUI XY pad (v0.1): a square field where dragging one point sets two values at once (0..1 each).
   The Mélyvíz "triangle" idea, generalised to a 2-D vector input.

     var pad = FUI.xy.mount(el, {
       title: { hu: 'Intenzitás × sűrűség', en: 'Intensity × density' },
       x: { hu: 'intenzitás', from: 'szürke', to: 'teljes' },     // axis name + end labels
       y: { hu: 'sűrűség', from: 'levegős', to: 'sűrű' },          // y grows upward
       value: { x: .7, y: .4 }, step: .02,
       format: function (v) { return v.toFixed(2); },
       onInput: function (v) { ... }                                // { x, y } while dragging / on keys
     });
     pad.get(); pad.set({ x, y }, silent); pad.destroy();

   Keyboard (the point is one focusable role="slider"): arrows move by step, Shift+arrow by 5 steps,
   Home / End = x 0 / 1, PageDown / PageUp = y 0 / 1. The field also emits a bubbling 'fui:xy' event. */
(function () {
  'use strict';
  var FUI = window.FUI = window.FUI || {};
  if (FUI.xy) return;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function clamp(v) { return Math.min(1, Math.max(0, v)); }
  var uid = 0, INSET = 8;

  FUI.xy = {
    mount: function (el, o) {
      o = o || {};
      var x = o.x || {}, y = o.y || {}, step = o.step || 0.02;
      var fmt = o.format || function (v) { return v.toFixed(2); };
      var v = { x: clamp(o.value ? o.value.x : 0.5), y: clamp(o.value ? o.value.y : 0.5) };
      var id = 'fui-xy-' + (++uid);
      var title = o.title || {};
      el.classList.add('fui-xy');
      el.innerHTML =
        '<div class="fui-xy__title"><span class="fui-label fui-label--strong" id="' + id + '-t">' + esc(title.hu) +
        (title.en ? '<span class="fui-en fui-en--label">' + esc(title.en) + '</span>' : '') + '</span>' +
        '<span class="fui-xy__read" aria-hidden="true"></span></div>' +
        '<div class="fui-xy__ylab" aria-hidden="true"><span>' + esc(y.from) + '</span><b>' + esc(y.hu) + '</b><span>' + esc(y.to) + '</span></div>' +
        '<div class="fui-xy__field"><div class="fui-xy__h"></div><div class="fui-xy__v"></div>' +
        '<button type="button" class="fui-xy__pt" role="slider" aria-labelledby="' + id + '-t" aria-valuemin="0" aria-valuemax="1"></button></div>' +
        '<div class="fui-xy__xlab" aria-hidden="true"><span>' + esc(x.from) + '</span><b>' + esc(x.hu) + '</b><span>' + esc(x.to) + '</span></div>';
      var field = el.querySelector('.fui-xy__field'), pt = el.querySelector('.fui-xy__pt');
      var hl = el.querySelector('.fui-xy__h'), vl = el.querySelector('.fui-xy__v'), read = el.querySelector('.fui-xy__read');

      function paint() {
        // the point travels inside the field, inset by its radius, so it never covers the axis labels
        var px = 'calc(' + INSET + 'px + ' + v.x + ' * (100% - ' + 2 * INSET + 'px))', py = 'calc(' + INSET + 'px + ' + (1 - v.y) + ' * (100% - ' + 2 * INSET + 'px))';
        pt.style.left = px; pt.style.top = py; vl.style.left = px; hl.style.top = py;
        read.textContent = '[' + (x.short || 'X') + ' ' + fmt(v.x) + ' · ' + (y.short || 'Y') + ' ' + fmt(v.y) + ']';
        pt.setAttribute('aria-valuenow', v.x.toFixed(2));
        pt.setAttribute('aria-valuetext', (x.hu || 'X') + ' ' + fmt(v.x) + ', ' + (y.hu || 'Y') + ' ' + fmt(v.y));
      }
      function emit() {
        if (o.onInput) o.onInput({ x: v.x, y: v.y });
        el.dispatchEvent(new CustomEvent('fui:xy', { bubbles: true, detail: { x: v.x, y: v.y } }));
      }
      function set(nv, silent) {
        if (nv.x != null) v.x = clamp(+nv.x);
        if (nv.y != null) v.y = clamp(+nv.y);
        paint(); if (!silent) emit();
      }
      // the field's rectangle is taken once per drag: if the pad drives layout (density) and the page reflows
      // while dragging, the values still follow the pointer's travel instead of jumping
      var dragRect = null;
      function fromPointer(e) {
        var r = dragRect || field.getBoundingClientRect();
        set({ x: (e.clientX - r.left - INSET) / (r.width - 2 * INSET), y: 1 - (e.clientY - r.top - INSET) / (r.height - 2 * INSET) });
      }
      function down(e) {
        if (e.button !== 0) return;
        e.preventDefault(); pt.focus({ preventScroll: true });
        field.setPointerCapture(e.pointerId); el.setAttribute('data-dragging', 'true'); dragRect = field.getBoundingClientRect(); fromPointer(e);
      }
      function move(e) { if (el.getAttribute('data-dragging') === 'true') fromPointer(e); }
      function up(e) { dragRect = null; el.removeAttribute('data-dragging'); if (field.hasPointerCapture(e.pointerId)) field.releasePointerCapture(e.pointerId); }
      function key(e) {
        var s = e.shiftKey ? step * 5 : step, d = null;
        switch (e.key) {
          case 'ArrowLeft': d = { x: v.x - s }; break;
          case 'ArrowRight': d = { x: v.x + s }; break;
          case 'ArrowUp': d = { y: v.y + s }; break;
          case 'ArrowDown': d = { y: v.y - s }; break;
          case 'Home': d = { x: 0 }; break;
          case 'End': d = { x: 1 }; break;
          case 'PageUp': d = { y: 1 }; break;
          case 'PageDown': d = { y: 0 }; break;
        }
        if (d) { e.preventDefault(); set(d); }
      }
      field.addEventListener('pointerdown', down);
      field.addEventListener('pointermove', move);
      field.addEventListener('pointerup', up);
      field.addEventListener('pointercancel', up);
      pt.addEventListener('keydown', key);
      paint();

      return {
        el: el,
        get: function () { return { x: v.x, y: v.y }; },
        set: set,
        destroy: function () {
          field.removeEventListener('pointerdown', down); field.removeEventListener('pointermove', move);
          field.removeEventListener('pointerup', up); field.removeEventListener('pointercancel', up);
          pt.removeEventListener('keydown', key); el.innerHTML = ''; el.classList.remove('fui-xy');
        }
      };
    }
  };
})();
