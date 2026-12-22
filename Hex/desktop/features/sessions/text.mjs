// text.mjs: every word of the session view, in one place (the connector takes its own words from here too).
const n = v => String(v);
export const T = {
  connector: {
    name: 'Claude Code',
    about: 'A gépen futó Claude Code munkameneteket mutatja, és újakat indít. A Claude naplóit csak olvassa. Kérdésre magától soha nem válaszol.',
    holds: names => `${n(names.length)} munkamenet még fut a HEX-ben: ${names.join(', ')}. Ha bezárod, leáll. A beszélgetés megmarad, és legközelebb innen folytatható.`,
  },
  title: 'Munkamenetek', fresh: 'Új munkamenet', dividers: 'Elválasztók', dividersLong: 'Elválasztók ki / be', back: 'Lista', loading: 'Olvasom a munkameneteket…',
  groups: { waiting: 'Rád vár', maybe: 'Talán rád vár', running: 'Dolgozik', idle: 'Végzett, te jössz', ended: 'Lezárult' },
  states: { waiting: 'Rád vár', maybe: 'Talán rád vár', running: 'Dolgozik', idle: 'Te jössz', ended: 'Lezárult' },
  why: {
    prompt: 'Kérdez a termináljában', permission: 'Engedélyt kér', question: 'Kérdez', plan: 'Tervet mutat jóváhagyásra', dialog: 'Kérdés van a képernyőjén',
    maybe: 'Régóta nincs válasz: talán engedélyre vár, talán még fut', late: 'Túllépte a saját idejét: valószínűleg engedélyre vár',
    tool: 'Eszközt használ', turn: 'Gondolkodik vagy ír', helper: 'Segédek dolgoznak neki', start: 'Most indul', quiet: 'Régóta csendben van',
    done: 'Befejezte a kört', unknown: 'Nem derül ki a naplóból', closed: 'A programja bezárult', cut: 'Munka közben szakadt meg', failed: 'Hibával állt le', old: 'Több mint egy napja csendes',
  },
  guess: 'becslés', guessLong: 'Ez becslés a naplóból: a Claude Code saját listája most nem mond róla biztosat.',
  counts: { waiting: v => `${v} vár rád`, running: v => `${v} dolgozik` },
  since: {
    title: 'Amióta nem nézted', nothing: 'Nincs új esemény', first: 'Most látod először', waiting: v => `${v} kérdés vár`, finished: v => `${v} végzett`, started: v => `${v} új indult`,
    done: v => `${v} kör kész`, commits: v => `${v} commit`, files: v => `${v} fájl módosult`, errors: v => `${v} hiba`, partial: 'legalább',
  },
  ask: 'A kérdés', call: 'Amit futtatna', running: 'Most ezt futtatja', last: 'Legutóbbi eredmény', noLast: 'Még nem írt semmit.', noTitle: 'Névtelen munkamenet',
  esc: 'Mégse (Esc)', notWhole: 'A kérdés eleje nem fért ki a képernyőre. Válasz előtt nézd meg a terminálban.',
  many: 'Itt több válasz is jelölhető: válaszolj a terminálban.', typed: 'Ha a válaszhoz írni is kell, a terminálban folytasd.',
  where: {
    hex: 'HEX-terminál', desktop: 'Claude alkalmazás', editor: 'Kódszerkesztő', terminal: 'Másik terminál', background: 'Háttérben fut', program: 'Egy program indította', other: 'Máshol fut',
  },
  answerAt: {
    desktop: 'Ezt a Claude alkalmazásban tudod megválaszolni.', editor: 'Ezt a kódszerkesztő Claude paneljén tudod megválaszolni.', terminal: 'Ezt abban a terminálablakban tudod megválaszolni, ahol fut.',
    background: job => (job ? `Ezt egy terminálban tudod megválaszolni:  claude attach ${job}` : 'Ezt egy terminálban tudod megválaszolni, a „claude agents” listájából.'),
    program: 'Ezt egy másik program indította, ott lehet megválaszolni.', other: 'Ez nem a HEX-ben fut, ezért innen nem válaszolható meg.',
  },
  facts: { folder: 'Mappa', branch: 'Ág', model: 'Modell', mode: 'Engedélyek', where: 'Hol fut', at: 'Utolsó jel' },
  terminal: 'Terminál', stop: 'Leállítás', stopSure: 'Biztosan leállítod?', resume: 'Folytatás', resumeWhy: 'A beszélgetés megvan, innen folytatható.',
  form: {
    title: 'Új munkamenet', folder: 'Mappa', pick: 'Tallózás…', prompt: 'Első üzenet', promptHint: 'Mit csináljon? Üresen is indítható.', name: 'Név', nameHint: 'Nem kötelező',
    model: 'Modell', mode: 'Engedélyek', start: 'Indítás', starting: 'Indul…', cancel: 'Mégse', needFolder: 'Adj meg egy mappát.',
    models: { '': 'Claude Code szerinti', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku', fable: 'Fable' },
  },
  modes: { manual: 'Kérdez (alap)', default: 'Kérdez (alap)', plan: 'Csak tervez', acceptEdits: 'Szerkeszthet kérdés nélkül', auto: 'Automata, háttérellenőrzéssel', dontAsk: 'Amihez engedély kell, elutasítja', bypassPermissions: 'Nem kérdez semmit' },
  modeHelp: {
    manual: 'Minden módosítás és parancs előtt megkérdez.', plan: 'Olvas és tervet ír, de nem módosít.', acceptEdits: 'Fájlt kérdés nélkül ír, parancs előtt kérdez.',
    auto: 'Nem kérdez minden lépésnél; egy ellenőrző szűri a kockázatos lépéseket.',
  },
  empty: 'Az elmúlt hét napban nem volt munkamenet ezen a gépen.', pickOne: 'Válassz egy munkamenetet, vagy indíts újat.', older: v => `${v} régebbi nem látszik`,
  off: 'A Claude Code kapcsolat ki van kapcsolva.', offHow: 'Kapcsold be itt: Beállítások (Ctrl ,), Kapcsolatok, Claude Code. Ez az oldal magától észreveszi.',
  listFailed: 'A Claude Code listája most nem érhető el, ezért az állapotok egy része becslés.', listNew: 'A Claude Code listájára várok, addig az állapotok egy része becslés.', noRecords: 'A Claude Code naplómappája nem olvasható.',
  errors: {
    'no-claude': 'Nem találom a Claude Code programot (claude.exe) ezen a gépen.', 'no-folder': 'Nincs ilyen mappa.', 'too-many': 'Egyszerre legfeljebb 12 munkamenet futhat a HEX-ben.',
    'not-started': 'A Claude Code nem indult el.', 'not-here': 'Ez a munkamenet már nem fut a HEX-ben.', stale: 'A kérdés közben megváltozott. Nézd meg újra.', 'not-resumable': 'Ez most nem folytatható: lehet, hogy máshol fut.',
    'bad-request': 'Valamelyik mező nem megfelelő.', other: 'Ez most nem sikerült.',
  },
  ago: { now: 'most', min: v => `${v} perce`, hour: v => `${v} órája`, day: v => `${v} napja` },
};
