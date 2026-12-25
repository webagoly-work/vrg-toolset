// text.mjs: every word the shell shows, in one place.
export const T = {
  find: 'Keresés és parancsok', nav: 'Funkciólista', dividers: 'Elválasztók', settings: 'Beállítások', close: 'Bezárás',
  win: { minimize: 'Kis méret', maximize: 'Teljes méret', restore: 'Előző méret', close: 'Bezárás' },
  splitRight: 'Új panel jobbra', splitDown: 'Új panel lefelé', closePane: 'Panel bezárása', pane: 'Panel',
  emptyPane: 'Üres panel', noRoom: 'Ehhez itt nincs elég hely: a panel két fele túl kicsi lenne.', pick: 'Válassz egy funkciót', none: 'Még nincs egy funkció sem.', gone: f => `A(z) „${f}” funkció most nem érhető el.`,
  groups: { open: 'Megnyitás', shell: 'HEX' }, noHit: 'Nincs találat',
  toggleNav: 'Funkciólista ki / be', toggleDividers: 'Elválasztók ki / be',
  phone: {
    word: 'Telefon', title: 'Telefonnézet', toggle: 'Telefonnézet ki / be', device: 'Készülék', turn: 'Elforgatás', close: 'Telefonnézet bezárása', home: 'Funkciók',
    mirror: 'Tükrözés', mirrorLong: 'Tükrözés ki / be: a telefon az aktív panelt követi', never: f => `A(z) „${f}” funkciónak nincs telefonos változata.`,
  },
  look: 'Megjelenés', startMix: 'Alapkeverék', together: 'A négy együtt mindig 100%: ha az egyiket mozgatod, a többi vele változik.', axes: { west: 'West', hex: 'Hex', tech: 'Tech', machine: 'Machine', detail: 'Részlet', motion: 'Mozgás' },
  scales: {
    now: 'Most: ', next: (at, what) => `${at}: ${what}.`, top: 'Ez a teteje.', none: { detail: 'Csak a lényeg', motion: 'Minden áll' },
    calm: 'A Windows mozgáscsökkentést kér, ezért minden áll.',
    steps: {
      detail: { fall: 'árnyék', more: 'segítő szöveg', sheen: 'fénylő él és alapminta', trace: 'vezetékek és keretsarkok', extra: 'apró adatok', ticks: 'osztásjelek' },
      motion: { change: 'átmenetek', work: 'a futó munka mozog', settle: 'a kijelölés beáll', pulse: 'az élő jel lüktet', workSpecks: 'részecskék a futó munkán', lockSpecks: 'részecskék az aktív panel körül',
        burst: 'szétszóródnak kattintásra', swarm: 'raj az üres felületeken', pointer: 'a raj kitér a mutató elől' },
    },
  },
  work: 'Munkaterület', dividersLong: 'Az elválasztók húzhatók',
  connectors: 'Kapcsolatok', noConnectors: 'Még nincs egy kapcsolat sem. Minden új kapcsolat kikapcsolva indul.',
  features: 'Funkciók', faulty: 'Nem tölthető be', data: 'Adatok', dataAt: 'Minden adat ebben a mappában van:',
  files: { settings: 'A beállítások fájlja', layout: 'Az elrendezés fájlja' },
  fileState: {
    recovered: 'sérült volt, az előző mentés töltődött be.', broken: 'sérült, az alapértékek töltődtek be. A sérült fájl megmarad.',
    newer: 'újabb HEX-ből való, ezért ez a változat nem írja felül.', foreign: 'más programé, ezért a HEX nem írja felül.',
  },
  // a saved setting this HEX cannot use
  keys: { mix: 'Megjelenés', dividers: 'Elválasztók', phone: 'Telefonnézet', connectors: 'Kapcsolatok', window: 'Az ablak helye' },
  kept: name => `${name}: a mentett beállítás itt nem olvasható, ezért most az alapérték él. A fájlban megmarad, amíg meg nem változtatod.`,
  problem: p => (p.key ? T.kept(T.keys[p.key]) : T.files[p.file] + ' ' + T.fileState[p.state]),
  notSaved: 'Nem sikerült menteni.', notSavedWhy: { newer: 'Az adat újabb HEX-ből való, ezért nem írom felül.', foreign: 'A fájl más programé, ezért nem írom felül.',
    mirror: 'Ez a funkció még nem veszi át a másik nézet változásait, ezért amíg az asztalon is nyitva van, a telefonnézetből nem menthető.' },
  hold: { title: 'Bezárod a HEX-et?', stay: 'Maradok', close: 'Leállítom és bezárom' },
  busy: 'Ez a kapcsolat most dolgozik, ezért nem kapcsolható ki. Előbb állítsd le, ami fut benne.',
  failed: 'Ez most nem sikerült.',
};
