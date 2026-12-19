// Ötlettér · the offline engine (shell): the prototype's offline paths, unchanged in effect (HARNESS.md §2.4).
//   embody(text)  → the body params (Otlettar.bodyOf: the prototype's helyiTest)
//   seeds(idea)   → the three templates (start small, reverse it, who would miss it)
//   fuse(a, b)    → the two texts joined, titled "A × B"
// Deterministic, no network, never evidence. F1's generative engine adds questions, revival and ranking.
'use strict';
(function (App) {
  const O = globalThis.Otlettar;
  const shortName = idea => (idea.title || O.bodyOf(idea.text || '', null).nev || (idea.text || '').split(/\s+/).slice(0, 4).join(' ')).replace(/[.,!?;:]+$/, '');
  App.engines.register('offline', {
    label: 'Helyi szabályok', offline: true, inferred: false,
    embody(text) { return O.bodyOf(text, null); },
    seeds(idea) {
      const n = shortName(idea);
      return [
        { title: 'Kicsiben kezdve', text: `Mi lenne, ha „${n}” egyetlen délután alatt kipróbálható, apró változatként indulna — mi lenne az első kézzelfogható lépés?` },
        { title: 'Fordított irány', text: `Mi lenne, ha „${n}” pont az ellenkezőjét csinálná annak, amit most tervezünk? Mi derülne ki belőle?` },
        { title: 'Kinek szólna', text: `Ki lenne az első ember, akinek „${n}” igazán hiányzik — és mit kérne tőle, amire most nem gondolunk?` },
      ];
    },
    fuse(a, b) {
      const na = shortName(a).slice(0, 40), nb = shortName(b).slice(0, 40);
      return { text: na + ' × ' + nb + '\n\n' + a.text + '\n+\n' + b.text, title: (na + ' × ' + nb).slice(0, 60) };
    },
  });
})(globalThis.OtletterApp);
