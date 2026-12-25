// Materia: the registry of forms, one entry per model (FELMERES.md part 4 holds the ranking and its reasons).
// The gallery (nooro/materia/index.html) draws itself from this list; MATERIA.md describes each form in full.
// status: 'terv' (planned) | 'épül' (being built) | 'kész' (built, tested). pages: paths relative to nooro/materia/.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MateriaForms = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const FORMS = [
    { id: 'hatszog', rank: 1, name: 'Hatszögmezők → Kristályhegység', model: 'Swift–Hohenberg + Rosensweig-küszöb + Laplace-mágnes',
      vault: ['dv.ferrocella.swift-hohenberg', 'dv.ferrocella.rosensweig-spikes', 'dv.ferrocella.laplace-field'],
      shapes: 'terep', status: 'kész', pages: { '2d': 'hatszog/index.html', '3d': 'hatszog/index.html?view=3d', 'oszlopok': 'hatszog/index.html?view=3d&cols' } },
    { id: 'orveny', rank: 2, name: 'Örvénytavak', model: 'Gross–Pitaevskii kondenzátum (GPE)', vault: ['page.orvenylabor-gpe'],
      shapes: 'víz', status: 'terv', pages: {} },
    { id: 'erdo', rank: 3, name: 'Növő erdő', model: 'sejtautomaták: Gray–Scott + erdőtűz-újranövés', vault: ['research.2026-12-09-cellular-automata'],
      shapes: 'növekedés', status: 'terv', pages: {} },
    { id: 'alapfold', rank: 4, name: 'Alapföld', model: 'Térkép-dombormű + nap-egyenlet', vault: ['dv.terkep-relief', 'vrg.mod.map-lib-relief'],
      shapes: 'fény', status: 'terv', pages: {} },
    { id: 'delej', rank: 5, name: 'Delejösvények', model: 'Laplace / Poisson + irány-térkép', vault: ['dv.ferrocella.laplace-field', 'dv.ferrocella.direction-map'],
      shapes: 'terep + fény', status: 'terv', pages: {} },
    { id: 'eloviz', rank: 6, name: 'Élő víz', model: 'FLIP folyadék', vault: ['page.flip-spike', 'research.2026-10-23-flip-fluid-simulation'],
      shapes: 'víz', status: 'terv', pages: {} },
    { id: 'gyokerhalo', rank: 7, name: 'Gyökér- és idegháló', model: 'FlyWire konnektom + térkolonizációs növesztés', vault: ['pv.content.konnektom'],
      shapes: 'növekedés + fény', status: 'terv', pages: {} },
    { id: 'evszak', rank: 8, name: 'Évszak-hullámok', model: 'ciklikus, energiakapus CA (élő konzol)', vault: ['vrg.mod.tools-living-core'],
      shapes: 'fény / szín', status: 'terv', pages: {} },
    { id: 'szindomen', rank: 9, name: 'Színdomének', model: 'többségi / kromatikus automata', vault: ['dv.ferrocella.majority-automaton', 'dv.ferrocella.chromatic-automaton'],
      shapes: 'szín', status: 'terv', pages: {} },
    { id: 'lebego', rank: 10, name: 'Lebegő kövek', model: 'Meissner + örvény-rögzítés, hiszterézis', vault: ['dv.ferrocella.meissner-shield', 'dv.ferrocella.vortex-hysteresis'],
      shapes: 'terep', status: 'terv', pages: {} },
    { id: 'fraktalpart', rank: 11, name: 'Fraktál-partok', model: 'Newton-medencék', vault: ['dv.ferrocella.holomorphy'],
      shapes: 'terep', status: 'terv', pages: {} }
  ];
  return { FORMS };
});
