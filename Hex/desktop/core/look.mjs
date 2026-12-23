// look.mjs: the look. The shell asks tokensFor(mix) and uses nothing else for its colours, fonts and shapes.
// The engine is HexSuit's (Hex/design, docs/hex/DESIGN.md), used in place, not copied. It is a plain script: Node hands it over as the
// module's default export, a page finds it on globalThis. '../../design/' is Hex/design/ on disk and hex-app://shell/design/ in the page.
import '../../design/cores.js';
import * as engine from '../../design/hex-mix.js';

const HexMix = engine['default'] || globalThis.HexMix;

export const DEFAULT_MIX = HexMix.DEFAULT;
export const tokensFor = mix => HexMix.mix(mix).vars;              // never throws: a record it cannot use gives the default mix
export const specksFor = mix => HexMix.mix(mix).specks;            // what design/hex-specks.js needs: how many, how fast, in which core's way
export const lookOf = mix => { const r = HexMix.mix(mix); return { tokens: r.vars, specks: r.specks }; };   // both, out of one mix
export const STEPS = { detail: HexMix.DETAIL, motion: HexMix.MOTION };   // from where on the scale each thing appears
export const ROLES = Object.keys(tokensFor(DEFAULT_MIX));

// Only custom properties named --hx-* with plain text values ever reach a page.
export const validTokens = t => !!t && typeof t === 'object'
  && Object.entries(t).every(([k, v]) => /^--hx-[a-z0-9-]+$/.test(k) && typeof v === 'string' && v.length < 2000)
  && ROLES.every(r => typeof t[r] === 'string');
