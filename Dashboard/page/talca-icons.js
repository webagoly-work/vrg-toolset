// talca-icons.js — what a Talca (dock) button shows: the program's VRG Mobile icon and one word.
//   icon   VRG Mobile's own glyph for the program (talca-icons.data.js, generated from FeatureIcons.kt), found by catalogue
//          id: the Asztal id when Mobile uses the same one, else ALIAS. The grid is drawn by shared/fenyjel/icons.js
//          (FJIcons.svg), so no SVG is copied here. A program Mobile has no icon for gets null: it keeps its current glyph.
//   word   the program's short name, one word, never cut: the catalog title without the brand ("Varler Planner" →
//          "Planner") when that is one word, else the Asztal's curated word (fenyjel-home.js GLYPHS), else the first word.
// Test: Dashboard/test/talca-icons.test.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./talca-icons.data.js'), require('../../shared/fenyjel/icons.js'), require('./fenyjel-home.js'));
  else root.VRGTalcaIcons = factory(root.VRGTalcaIconsData, root.FJIcons, root.VRGFenyjelHome);
}(typeof self !== 'undefined' ? self : this, function (DATA, FJ, HOME) {
  'use strict';

  /** Asztal catalog id → VRG Mobile feature id, only where the two differ and it is the same program. */
  const ALIAS = {
    'workflow-kit': 'workflow', 'calc-general': 'calc', 'calc-panel': 'calc', 'calc-led': 'calc', sketcher: 'sketch',
    codecity: 'city', 'layer.c': 'city', 'claude-code': 'claude', chat: 'claude', devnote: 'notebook', mail: 'inbox',
    feed: 'pager', vezerlomezo: 'mezo', servers: 'ports', solomon: 'sphere', 'layer.g': 'sphere', mobile: 'devices',
    browser: 'web', atnezes: 'review', desktop: 'desk',
  };
  /** A window's pane kind (shell/lib/layout.js KINDS) → the Mobile feature that is the same thing; an app pane uses its id. */
  const KIND = { web: 'web', mail: 'inbox', stack: 'stack', chat: 'claude', note: 'notes' };
  const BRAND = /^(varler|vrg)\s+/i;

  const byFeature = (DATA && DATA.byFeature) || {};

  /** The Mobile feature id an Asztal catalog id shows, or null. */
  function featureOf(id) {
    if (!id) return null;
    if (byFeature[id]) return id;
    const a = ALIAS[id];
    return a && byFeature[a] ? a : null;
  }
  /** { glyph, family, feature } of a catalog id (or { kind } of a window), or null when Mobile has no icon for it. */
  function iconOf(o) {
    const f = featureOf(o && o.id) || (o && o.kind && o.kind !== 'app' ? KIND[o.kind] || null : null);
    const glyph = f && byFeature[f];
    const ic = glyph && FJ && FJ.ICONS && FJ.ICONS[glyph];
    return ic ? { glyph, family: ic.family, feature: f } : null;
  }
  /** The one word under the icon. */
  function wordOf(o) {
    const t = String((o && (o.hu || o.label)) || (o && o.id) || '').replace(/^[A-ZÁÉÍÓÖŐÚÜŰ]\s+·\s+/, '').replace(BRAND, '').trim();
    if (t && !/\s/.test(t)) return t;
    const g = HOME && HOME.GLYPHS && o && HOME.GLYPHS[o.id];
    if (g && g[2]) return g[2];
    return t.split(/\s+/)[0] || '?';
  }
  /** SVG markup of a catalog item's Mobile icon in its family colour, or '' without one. */
  function svgOf(o) {
    const ic = iconOf(o);
    return ic && FJ && FJ.svg ? FJ.svg(ic.glyph, { cls: 'fj-ic' }) : '';
  }

  return { ALIAS, KIND, featureOf, iconOf, wordOf, svgOf };
}));
