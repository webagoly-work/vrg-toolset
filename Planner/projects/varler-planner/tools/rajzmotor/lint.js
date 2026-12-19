#!/usr/bin/env node
// lint.js — drawing lint for generated SVG sheets (rajzmotor sketch, Dev Night Ochre 2026-12-17).
//
// What a PNG look-over missed on 2026-12-17: a printed "M 1:100" that measured ~1:54, labels under 2.5 mm, an
// unescaped "&" waiting to happen, the same <defs> ids in every sheet bound into one HTML, labels on top of labels.
//
//   lintSvg(svgText, opt)  -> [{ rule, severity: 'error'|'warn', msg }]
//   lintSet(files)         -> the same, across sheets that end up in one HTML ([{ name, svg }])
//   node tools/rajzmotor/lint.js <a.svg> [b.svg …] [--paper-mm=277] [--mm-per-unit=0.185] [--model-mm-per-unit=9.52]
//                                                  [--min-text-mm=2.5]   (exit 1 on any error)
//
// opt.mmPerUnit       paper mm per SVG user unit (or opt.paperMm = the printed width of the viewBox in mm)
// opt.modelMmPerUnit  real-world mm per SVG user unit of the drawing (enables the scale-label check)
// opt.minTextMm       smallest allowed lettering on paper (ISO 3098 / Rajztár formats.json minHeight: 2.5)
//
// A regex tag scanner, not an XML parser: texts inside a transformed group are skipped by the geometry checks
// (counted in an 'info' line), so the lint never guesses. Text widths use tools/baseline/labels.js textW.
'use strict';
const { textW } = require('../baseline/labels.js');

const ENTITY = /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g;
const attr = (s, k) => { const m = s.match(new RegExp('(?:^|\\s)' + k + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')')); return m ? (m[2] != null ? m[2] : m[3]) : null; };
const styleOf = (s, k) => { const st = attr(s, 'style'); if (!st) return null; const m = st.match(new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*([^;]+)')); return m ? m[1].trim() : null; };
const num = v => { if (v == null) return null; const n = parseFloat(String(v)); return Number.isFinite(n) ? n : null; };

// the simple CSS of generated sheets: `text{…}` and `.cls{…}` rules with font-size / text-anchor (no nesting, no media)
function cssRules(svg) {
  const R = { tag: {}, cls: {} }, blocks = svg.match(/<style[^>]*>([\s\S]*?)<\/style>/g) || [];
  for (const b of blocks) for (const m of b.replace(/<\/?style[^>]*>/g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const decl = {}; const fs = m[2].match(/font-size\s*:\s*([\d.]+)/), ta = m[2].match(/text-anchor\s*:\s*([a-z]+)/);
    if (fs) decl.size = +fs[1]; if (ta) decl.anchor = ta[1]; if (!fs && !ta) continue;
    for (const sel of m[1].split(',').map(s => s.trim())) {
      const c = sel.match(/^(?:text)?\.([\w-]+)$/); if (c) R.cls[c[1]] = Object.assign(R.cls[c[1]] || {}, decl);
      else if (sel === 'text') Object.assign(R.tag, decl);
    }
  }
  return R;
}

// walk the tags; collect texts with their inherited font-size / anchor and whether any ancestor is transformed
function scan(svg) {
  const re = /<(\/?)([a-zA-Z][\w:.-]*)([^>]*?)(\/?)>/g, stack = [], texts = [], ids = [], css = cssRules(svg);
  const fromCss = (tag, rest, k) => { let v = tag === 'text' ? css.tag[k] : undefined;
    for (const c of (attr(rest, 'class') || '').split(/\s+/)) if (c && css.cls[c] && css.cls[c][k] != null) v = css.cls[c][k];
    return v; };
  let m, root = null, cur = null;
  while ((m = re.exec(svg))) {
    const [all, close, tag, rest, self] = m;
    if (close) {
      const top = stack.pop();
      if (top && top.tag === 'text' && cur) { cur.raw = svg.slice(cur.start, m.index); texts.push(cur); cur = null; }
      continue;
    }
    const id = attr(rest, 'id'); if (id) ids.push(id);
    const parent = stack[stack.length - 1] || {};
    const node = {
      tag, transformed: !!parent.transformed || (!!attr(rest, 'transform') && tag !== 'svg'),
      size: num(styleOf(rest, 'font-size')) ?? fromCss(tag, rest, 'size') ?? num(attr(rest, 'font-size')) ?? parent.size ?? null,
      anchor: styleOf(rest, 'text-anchor') || fromCss(tag, rest, 'anchor') || attr(rest, 'text-anchor') || parent.anchor || 'start'
    };
    if (tag === 'svg' && !root) root = { viewBox: (attr(rest, 'viewBox') || '').trim().split(/[\s,]+/).map(Number), width: attr(rest, 'width') };
    if (tag === 'text' && !self) cur = { x: num(attr(rest, 'x')), y: num(attr(rest, 'y')), size: node.size, anchor: node.anchor, transformed: node.transformed, start: m.index + all.length };
    if (!self) stack.push(node);
  }
  for (const t of texts) t.text = t.raw.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
  return { root, texts, ids };
}

function boxOf(t) {
  const w = textW(t.text, t.size), h = t.size;
  const x0 = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w : t.x;
  return { x0, y0: t.y - h * 0.8, x1: x0 + w, y1: t.y + h * 0.2 };
}

function lintSvg(svg, opt = {}) {
  const out = [], push = (rule, severity, msg) => out.push({ rule, severity, msg });
  const { root, texts, ids } = scan(svg);
  if (!root) { push('svg', 'error', 'no <svg> root'); return out; }
  // 1. escaping: a bare & breaks the file for every strict reader
  const amp = svg.match(ENTITY); if (amp) push('escape', 'error', `${amp.length} unescaped "&" (write &amp;)`);
  // 2. ids unique inside the sheet
  const seen = new Set(); for (const id of ids) { if (seen.has(id)) push('id', 'error', `duplicate id "${id}"`); seen.add(id); }
  const vb = root.viewBox.length === 4 && root.viewBox.every(Number.isFinite) ? root.viewBox : null;
  const mmPerUnit = opt.mmPerUnit || (opt.paperMm && vb ? opt.paperMm / vb[2] : null);
  const geo = texts.filter(t => !t.transformed && t.x != null && t.y != null && t.size);
  const skipped = texts.length - geo.length;
  if (skipped) push('scope', 'info', `${skipped} text(s) inside a transform or without x/y/font-size: geometry not checked`);
  // 3. lettering height on paper
  if (mmPerUnit) {
    const min = opt.minTextMm || 2.5;
    const small = texts.filter(t => t.size && !t.transformed && t.size * mmPerUnit < min - 1e-9);
    if (small.length) push('text-size', 'error', `${small.length} text(s) under ${min} mm on paper, smallest ${(Math.min(...small.map(t => t.size)) * mmPerUnit).toFixed(2)} mm ("${small[0].text.slice(0, 30)}")`);
  }
  // 4. the printed scale label against the measured one
  const label = texts.map(t => t.text.match(/\bM\s*1\s*:\s*(\d+(?:[.,]\d+)?)/)).find(Boolean);
  if (label) {
    const said = parseFloat(label[1].replace(',', '.'));
    const vague = texts.some(t => /\bM\s*1\s*:\s*\d+[^]*?\b(körül|approx|kb\.?)/i.test(t.text)) || texts.some(t => /≈\s*1\s*:|M\s*≈/.test(t.text));
    if (opt.modelMmPerUnit && mmPerUnit) {
      const real = opt.modelMmPerUnit / mmPerUnit;
      if (Math.abs(real - said) / said > 0.05) push('scale', 'error', `label says M 1:${said}, the sheet measures 1:${Math.round(real)} at this paper size`);
    } else push('scale', 'warn', `label says M 1:${said}, but no model/paper scale was given to check it`);
    if (vague) push('scale', 'warn', 'scale given as approximate ("körül" / "≈"): use a true scale with a scale bar, or "nem méretarányos"');
  }
  // 5. text off the sheet
  if (vb) {
    const [X, Y, W, H] = vb;
    const off = geo.filter(t => { const b = boxOf(t); return b.x0 < X - 1 || b.y0 < Y - 1 || b.x1 > X + W + 1 || b.y1 > Y + H + 1; });
    if (off.length) push('off-sheet', 'error', `${off.length} text(s) run off the sheet ("${off[0].text.slice(0, 30)}")`);
  }
  // 6. labels on top of labels
  const B = geo.filter(t => t.text).map(t => ({ t, b: boxOf(t) })); let hits = 0, first = null;
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i].b, b = B[j].b;
    const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (ix > 0 && iy > 0 && ix * iy > 0.15 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))) { hits++; first = first || [B[i].t.text, B[j].t.text]; }
  }
  if (hits) push('overlap', 'warn', `${hits} label pair(s) overlap, e.g. "${first[0].slice(0, 24)}" / "${first[1].slice(0, 24)}"`);
  return out;
}

// sheets bound into one HTML share one id space
function lintSet(files) {
  const owner = new Map(), out = [];
  for (const f of files) for (const id of new Set(scan(f.svg).ids)) {
    if (owner.has(id)) out.push({ rule: 'id-set', severity: 'error', msg: `id "${id}" in both ${owner.get(id)} and ${f.name}: prefix ids per sheet` });
    else owner.set(id, f.name);
  }
  return out;
}

module.exports = { lintSvg, lintSet, scan };

if (require.main === module) {
  const fs = require('fs'), path = require('path');
  const args = process.argv.slice(2), opt = {};
  const val = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? +a.split('=')[1] : undefined; };
  opt.paperMm = val('paper-mm'); opt.mmPerUnit = val('mm-per-unit'); opt.modelMmPerUnit = val('model-mm-per-unit'); opt.minTextMm = val('min-text-mm');
  const files = args.filter(a => !a.startsWith('--')).map(f => ({ name: path.basename(f), svg: fs.readFileSync(f, 'utf8') }));
  if (!files.length) { console.log('usage: node lint.js <a.svg> [b.svg …] [--paper-mm=N | --mm-per-unit=N] [--model-mm-per-unit=N] [--min-text-mm=2.5]'); process.exit(2); }
  let errors = 0;
  for (const f of files) for (const r of lintSvg(f.svg, opt)) { if (r.severity === 'error') errors++; console.log(`${f.name}  ${r.severity.padEnd(5)} ${r.rule.padEnd(10)} ${r.msg}`); }
  if (files.length > 1) for (const r of lintSet(files)) { errors++; console.log(`(set)  ${r.severity.padEnd(5)} ${r.rule.padEnd(10)} ${r.msg}`); }
  console.log(`${files.length} sheet(s), ${errors} error(s)`); process.exit(errors ? 1 : 0);
}
