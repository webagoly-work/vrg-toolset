// mock.mjs: stands in for HEX and for the claude-code connector inside the mockup. Every session here is INVENTED.
// The records have exactly the fields of viewOf() in connectors/claude-code/index.mjs, plus the one new field, `parent`.
const MIN = 60_000, HOUR = 60 * MIN, now = Date.now();
const { scene, device } = window.MOCK;

let n = 0;
function s(id, title, state, o = {}) {
  const at = now - (o.ago ?? 1) * MIN, folder = o.folder || 'terkep-app';
  const why = o.why || { waiting: 'permission', running: 'tool', idle: 'done', ended: 'closed' }[state];
  return { id, title, cwd: 'C:\\demo\\' + folder, folder, worktree: '', branch: 'demo/' + id, model: 'claude-made-up', mode: 'default', state, why, sure: true, place: 'terminal', job: '',
    own: false, live: false, canResume: false, startedAt: now - (o.age ?? 180 + n++) * MIN, lastAt: at, doneAt: state === 'idle' || state === 'ended' ? at : now - 9 * HOUR, askedAt: state === 'waiting' ? at : 0,
    last: o.said === undefined ? null : { text: o.said, at }, prompt: null, asks: [], call: o.run ? { tool: 'Bash', what: o.run, at } : null, parent: o.parent || null, ...(o.set || {}) };
}
const other = () => [
  s('versek', 'Versek rendezése évszakok szerint', 'idle', { folder: 'versek', ago: 95, said: 'A versek négy mappában vannak, mindegyik elején tartalomjegyzékkel.' }),
  s('kert', 'Öntözési napló havi összesítője', 'ended', { folder: 'kert', ago: 1500, said: 'A havi összesítő elkészült.' }),
];
const CHIEF = 'Karmester: a térképes kiadás';
const chief = (state = 'running', o = {}) => s('karmester', CHIEF, state, { ago: 2, age: 400, why: 'turn', said: 'Szétosztottam a munkát. A csempék és a kereső párhuzamosan mehet, a nyomtatás megvárja a színeket. Ha mindegyik kész, sorban összefésülöm őket, és lefuttatom a teljes próbát.', ...o });
const p = 'karmester';
const five = () => [
  s('csempek', 'Térképcsempék hálózat nélkül', 'running', { parent: p, run: 'node --test csempek', said: 'A csempeolvasó jó a mintafájlon.' }),
  s('kereso', 'Helynévkereső ékezet nélkül is', 'running', { parent: p, why: 'turn', ago: 0, said: 'A keresés gyors, most az elgépeléseket nézem.' }),
  s('szinek', 'Éjszakai színek', 'running', { parent: p, why: 'helper', ago: 3, said: 'Két segéd a kontrasztot méri.' }),
  s('utvonal', 'Útvonal mentése fájlba', 'idle', { parent: p, ago: 25, said: 'Kész: az útvonal menthető és visszatölthető. A próbák átmennek, 14 a 14-ből.' }),
  s('nyomtatas', 'Nyomtatható térképlap', 'ended', { parent: p, ago: 70, said: 'A nyomtatható lap elkészült, A4-en és A3-on is egy oldalra fér.', set: { own: true, canResume: true, place: 'hex' } }),
];
const PROMPT = { mark: 'm1', whole: true, many: false, text: 'Bash command\n\n  npm install kitalalt-csomag\n  Egy csomag letöltése a térképhez\n\nDo you want to proceed?', options: [{ key: '1', text: 'Yes' }, { key: '2', text: 'No, and tell Claude what to do differently (esc)' }] };
const asking = () => {
  const f = five();
  Object.assign(f[0], { state: 'waiting', why: 'prompt', askedAt: now - 11 * MIN, lastAt: now - 11 * MIN, live: true, own: true, place: 'hex', prompt: PROMPT, call: { tool: 'Bash', what: 'npm install kitalalt-csomag', at: now - 11 * MIN } });
  Object.assign(f[1], { state: 'waiting', why: 'question', askedAt: now - 4 * MIN, lastAt: now - 4 * MIN, asks: [{ text: 'Két azonos nevű falu közül melyik legyen elöl a találatok között?', options: ['A közelebbi', 'A nagyobb'] }] });
  Object.assign(f[2], { state: 'waiting', why: 'maybe', sure: false, askedAt: now - 3 * MIN, call: { tool: 'Bash', what: 'node meres.mjs --minden-szin', at: now - 3 * MIN } });
  return f;
};
const nested = () => [
  s('adatok', 'Adatok: a térkép forrásai', 'running', { parent: p, why: 'turn', said: 'Három részre bontottam: domborzat, utak, helynevek.' }),
  s('domborzat', 'Domborzat átalakítása', 'running', { parent: 'adatok', folder: 'terkep-adat', run: 'node domborzat.mjs', said: 'A szintvonalak fele kész.' }),
  s('utak', 'Utak és ösvények', 'waiting', { parent: 'adatok', folder: 'terkep-adat', ago: 6, why: 'question', said: 'Az ösvények egy része két forrásban eltér.', set: { asks: [{ text: 'Melyik forrás ösvényei számítsanak, ha eltérnek?', options: ['A frissebb', 'A részletesebb', 'Mindkettő, külön színnel'] }] } }),
  s('helynevek', 'Helynevek tisztítása', 'idle', { parent: 'adatok', folder: 'terkep-adat', ago: 18, said: 'Kész: 312 kettős név összevonva, a lista a mappában van.' }),
  s('kereso', 'Helynévkereső ékezet nélkül is', 'running', { parent: p, why: 'turn', ago: 0, said: 'A keresés gyors.' }),
  s('utvonal', 'Útvonal mentése fájlba', 'ended', { parent: p, ago: 70, said: 'Az útvonal menthető és visszatölthető.' }),
];
const THIRTY = ['Csempék', 'Kereső', 'Színek', 'Útvonal', 'Nyomtatás', 'Domborzat', 'Utak', 'Helynevek', 'Iránytű', 'Méretarány', 'Jelmagyarázat', 'Mérőszalag', 'Könyvjelzők', 'Magassági rajz', 'Időjárás-réteg', 'Turistajelek', 'Források', 'Barlangok',
  'Kilátók', 'Menedékházak', 'Megosztás', 'Visszavonás', 'Gyorsbillentyűk', 'Súgó', 'Első indítás', 'Beállítások', 'Biztonsági mentés', 'Régi fájlok olvasása', 'Sebességmérés', 'Kiadási jegyzet'];
const thirty = () => THIRTY.map((t, i) => {
  const state = i < 3 ? 'waiting' : i === 3 ? 'waiting' : i < 13 ? 'running' : i < 21 ? 'idle' : 'ended', id = 't' + (i + 1);
  return s(id, t, state, { parent: p, folder: 'terkep-app', ago: i < 4 ? 14 - 3 * i : i < 13 ? i % 4 : i * 6, run: state === 'running' || state === 'waiting' ? `node --test ${id}` : '', why: i === 3 ? 'maybe' : i === 1 ? 'question' : undefined,
    said: state === 'running' ? 'Halad.' : `${t}: kész, a próbák átmennek.`, set: i === 3 ? { sure: false } : i === 1 ? { asks: [{ text: 'A találatokat távolság vagy név szerint rendezzem?', options: ['Távolság', 'Név'] }] } : {} });
});
const SCENES = {
  none: () => [chief(), ...other()],
  one: () => [chief(), five()[0], ...other()],
  five: () => [chief(), ...five(), ...other()],
  live: () => [chief('running', { set: { live: true, own: true, place: 'hex' } }), ...asking().slice(1), ...other()],
  thirty: () => [chief('idle', { why: 'done', ago: 9, said: Array.from({ length: 12 }, (x, i) => `${i + 1}. lépés: ez a rész kész, a próbái átmennek, a következő indulhat.`).join('\n') }), ...thirty(), ...other()],
  nested: () => [chief(), ...nested(), ...other()],
  waiting: () => [chief(), ...asking(), ...other()],
  ended: () => [...Array.from({ length: 9 }, (x, i) => s('regi' + i, 'Régi jegyzetek, ' + (i + 1) + '. rész', 'ended', { folder: 'jegyzetek', ago: 100 + 9 * i, said: 'Rendezve.' })), chief('ended', { ago: 200, why: 'cut', said: 'Az útvonal kész, a nyomtatás is. A csempékre várok.' }), five()[0], five()[3], Object.assign(five()[4], { why: 'cut' }), ...other()],
};
const all = new Map(SCENES[scene]().map(x => [x.id, x]));

const news = [];
const emit = m => news.forEach(f => f(m));
const status = { records: 'ok', older: 0, list: 'ok' };
const since = { csempek: [1, 2, 5, 0], kereso: [1, 1, 3, 1], utvonal: [2, 3, 6, 0], nyomtatas: [1, 1, 2, 0], karmester: [2, 1, 0, 0] };
const no = code => { throw Object.assign(new Error(code), { code }); };
const actions = {
  list: () => ({ sessions: [...all.values()], status, claude: true }),
  detail: ({ id }) => { const [done, commits, files, errors] = since[id] || [1, 1, 3, 0]; return { done, commits, files, errors, names: files ? ['terkep.js', 'terkep.test.js'] : [], partial: false }; },
  answer({ id, key }) {
    const x = all.get(id), yes = key === '1';
    Object.assign(x, { state: 'running', why: yes ? 'tool' : 'turn', prompt: null, askedAt: 0, lastAt: Date.now(), call: yes ? { tool: 'Bash', what: 'npm install kitalalt-csomag', at: Date.now() } : null, last: { at: Date.now(), text: yes ? 'Köszönöm, telepítem.' : 'Rendben, csomag nélkül próbálom.' } });
    setTimeout(() => emit({ kind: 'sessions', changed: [x], gone: [], status }), 150);
  },
  stop: ({ id }) => { const x = all.get(id); Object.assign(x, { state: 'ended', why: 'closed', live: false, canResume: true, prompt: null, call: null, doneAt: Date.now(), lastAt: Date.now() }); setTimeout(() => emit({ kind: 'sessions', changed: [x], gone: [], status }), 150); },
  resume: ({ id }) => { const x = all.get(id); Object.assign(x, { state: 'running', why: 'start', live: true, canResume: false, lastAt: Date.now() }); setTimeout(() => emit({ kind: 'sessions', changed: [x], gone: [], status }), 150); return { id }; },
};
const kept = { seen: { version: 1, data: { look: now - 50 * MIN, at: { karmester: now - 50 * MIN, csempek: now - 3 * HOUR, kereso: now - 3 * HOUR, utvonal: now - 3 * HOUR, nyomtatas: now - 3 * HOUR } } } };

export async function connect() {
  const root = document.documentElement;
  root.dataset.hexDevice = device; root.dataset.hexReady = '';
  return {
    feature: 'sessions', device,
    read: async name => kept[name] || null, write: async () => {},
    connector: async (id, action, args) => (actions[action] ? structuredClone(actions[action](args || {})) ?? null : no('other')),
    onConnector: (id, f) => { news.push(m => f(structuredClone(m))); }, onDocument() {}, onCommand() {}, onFlush() {}, onLook() {},
  };
}
// the terminal is a still picture here: a real one needs a real program behind it
export function createTerminal({ box }) {
  let id = null;
  return { get id() { return id; }, news() {}, focus() {}, look() {}, text: () => '',
    show(next) { if (next === id) return; id = next; box.replaceChildren(); if (id) { const t = document.createElement('pre'); t.textContent = '● Itt a munkamenet terminálja látszik.\n\n  A makett nem indít programot.'; box.append(t); } } };
}
