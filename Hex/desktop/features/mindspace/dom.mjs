// dom.mjs: small helpers for the page's own elements.
import { outline } from './shapes.mjs';
export const $ = s => document.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? '' : v);
  n.append(...kids.flat(3).filter(k => k !== null && k !== undefined && k !== false));
  return n;
}
const NS = 'http://www.w3.org/2000/svg';
// the same signs as on the canvas (draw.mjs)
const MARK = { trouble: ['mark', 'M11.5 .8l4 4M15.5 .8l-4 4'], moving: ['mark', 'M2 15h12'], parked: ['mark', 'M1 15L15 1'], open: ['dot', 'M12 2.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0'] };
export function icon(shape, is = '', hollow = false) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', `icon ${is} ${is && !hollow ? 'is-' + is : ''} ${hollow ? 'hollow' : ''}`);
  const add = (d, c) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); if (c) p.setAttribute('class', c); s.append(p); };
  add(outline(shape));
  if (MARK[is]) add(MARK[is][1], MARK[is][0]);
  return s;
}
