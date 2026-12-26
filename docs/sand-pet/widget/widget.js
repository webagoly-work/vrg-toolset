// Sand Fox: the Sand pet's arctic fox as a Home screen widget. A small fox with three drives, as in the host model:
// energy (falls by itself, a meal restores it), trust (earned by care, fades in a day), boredom (rises until it plays).
// What it does is the word under the label; its ears, eyes and height show the same. The diary keeps what happened.
const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
const K = { ground: P("#FFC79B", "#3C1E01"), ink: P("#321800", "#FEEFE3"), soft: P("#653E1C", "#CEB8A4"), accent: P("#6B3900", "#FFB578"), onAccent: P("#FFFFFF", "#3C1E01"), track: P("#D4A27A", "#6B5037"), paper: P("#FFFFFF", "#EDEDED") };
// SYSTEM. K: the colors. E = edge(ctx).
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const label = (K, text, icon, m = M) => Row(m, { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(6) }, icon ? Icon(icon, M.size(20), { tint: K.ink }) : null, say(text, 15, FontWeight.Normal, K.soft));
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const heroFit = room => Math.min(...["Sulking", "No more!", "Feed me!"].map(w => heroSize(w, room)));   // 1 size for every word that a size can show, with room to spare
const pill = (text, onClick, fill, ink, m = M, high = 40, icon, enabled = true) => Button(m.height(high), { onClick, enabled, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ start: icon ? 12 : 14, end: icon ? 16 : 14 }) }, icon ? [Icon(icon, M.size(20), { bold: true }), Spacer(M.width(6))] : null, say(text, 15, FontWeight.SemiBold));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));   // how many rows show whole in about this room
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });   // r 99: a pill
const shape = (path, color) => d => d.drawPath({ path: Path(path), color });
// THE FOX. Flat forms in a 100 x 100 square, feet on its floor: 2 pointed ears, a white body, 2 eyes, a nose.
// What it does is its height, its ears (up, or laid back) and its eyes (open, wide, or shut).
const STEP_H = 3 * 3600000;    // 1 step of energy lasts 3 hours, 4 steps half a day
const BORE_H = 6 * 3600000;    // 1 step of boredom comes every 6 hours without play
const TRUST_H = 24 * 3600000;  // 1 step of trust fades in a day without care
const MOOD = { happy: [0.72, 1, 1.1], fine: [0.66, 1, 1], bored: [0.62, 1, 0.6], hungry: [0.6, 1, 1.5], sulk: [0.56, 0, 0.35], sleep: [0.54, 0, 0.18] };   // body height, ears up, eye height
const fox = (mood, hop, m, says) => { const [bh, up, eye] = MOOD[mood], b = 100 * bh, top = 100 - b - (hop ? 6 : 0), e = 10, t = Math.round(top);
  const ears = up ? [shape(`M14 ${t + 22}L24 ${t - 24}L46 ${t + 6}Z`, K.paper), shape(`M86 ${t + 22}L76 ${t - 24}L54 ${t + 6}Z`, K.paper), shape(`M22 ${t + 8}L26 ${t - 10}L36 ${t + 4}Z`, K.accent), shape(`M78 ${t + 8}L74 ${t - 10}L64 ${t + 4}Z`, K.accent)]
    : [shape(`M32 ${t + 4}L12 ${t + 10}L26 ${t + 28}Z`, K.paper), shape(`M68 ${t + 4}L88 ${t + 10}L74 ${t + 28}Z`, K.paper)];
  return Canvas(m.aspectRatio(1).semantics({ contentDescription: says }), { viewport: [100, 100] }, d => paint(d, [ears, rect(14, top, 72, b, K.paper, 36),
    [34, 66].map(p => oval(p - e / 2, top + b * 0.38 - e * eye / 2, e, e * eye, K.ink)), oval(45, top + b * 0.56, 10, 7, K.ink)])); };
const hourOf = ctx => Number(new Intl.DateTimeFormat("en-US", { timeZone: ctx.timeZone, hour: "numeric", hourCycle: "h23" }).format(new Date(ctx.now)));
const clamp4 = v => Math.max(0, Math.min(4, v));
const energy = ctx => clamp4(ctx.state.food - (ctx.now - (ctx.state.at || ctx.now)) / STEP_H);
const boredom = ctx => clamp4((ctx.now - (ctx.state.playAt || ctx.state.born || ctx.now)) / BORE_H);
const trust = ctx => clamp4(ctx.state.trust - (ctx.now - (ctx.state.careAt || ctx.now)) / TRUST_H);
const wake = ctx => { const s = ctx.state; if (!s.born) { s.born = ctx.now; s.at = ctx.now; s.food = 1; s.trust = 1; s.careAt = ctx.now; s.playAt = ctx.now; s.log = [{ k: "meal", t: "First snack", at: ctx.now }, { k: "home", t: "Woke up", at: ctx.now }, { k: "home", t: "Came home", at: ctx.now }]; } };
const note = (ctx, k, t, say) => { const s = ctx.state; if (k) s.log = [{ k, t, at: ctx.now }, ...s.log].slice(0, 12); s.say = say; s.sayAt = ctx.now; };
const care = ctx => { ctx.state.trust = clamp4(trust(ctx) + 1); ctx.state.careAt = ctx.now; };   // each act of care earns a step of trust

widget = {
  initialState: { born: 0, food: 1, at: 0, trust: 1, careAt: 0, playAt: 0, log: [], hop: 0, say: "", sayAt: 0, book: {} }, refreshMinutes: 360,   // book: which low sizes show the diary
  leftOut: { small: ["play"], tall: ["book"], large: ["book"] },   // small: feed alone; tall and large: the diary is always open
  async load(ctx) { wake(ctx); },
  timeline(ctx) { const s = ctx.state, out = [], d = new Date(ctx.now), day = (n, h) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, h).getTime() + 1000;
    for (let k = Math.ceil(energy(ctx)) - 1; k >= 0; k--) out.push((s.at || ctx.now) + (s.food - k) * STEP_H + 1000);   // each lost step of energy
    for (let k = 1; k <= 4; k++) out.push((s.playAt || s.born || ctx.now) + k * BORE_H + 1000);                             // each step of boredom
    out.push(s.sayAt + 61000, day(0, 7), day(0, 22), day(1, 0), day(1, 7));   // the word goes, morning, night, 1 day older
    return [...new Set(out)].filter(at => at > ctx.now).sort((a, b) => a - b).slice(0, 12).map(at => ({ at, state: { hop: 0 } })); },
  actions: {
    feed(ctx) { wake(ctx); const c = energy(ctx); ctx.state.book[ctx.size] = 0; if (c > 3) return note(ctx, null, "", ctx.state.say === "Full!" ? "No more!" : "Full!"); ctx.state.food = Math.min(4, c + 1); ctx.state.at = ctx.now; ctx.state.hop = 0; care(ctx); note(ctx, "meal", "Meal", "Yum!"); },
    play(ctx) { wake(ctx); const c = energy(ctx); ctx.state.book[ctx.size] = 0; if (c <= 0) return note(ctx, null, "", ctx.state.say === "Feed me!" ? "Food!" : "Feed me!"); ctx.state.food = Math.max(0, c - 0.25); ctx.state.at = ctx.now; ctx.state.playAt = ctx.now; ctx.state.hop = ctx.state.hop ? 0 : 1; care(ctx); note(ctx, "play", "Play", "Whee!"); },
    book(ctx) { wake(ctx); ctx.state.book[ctx.size] = ctx.state.book[ctx.size] ? 0 : 1; },
  },
  render(ctx) { const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, E = edge(ctx), c = energy(ctx), n = Math.ceil(c), bo = Math.floor(boredom(ctx)), tr = Math.round(trust(ctx)), hr = hourOf(ctx), night = hr >= 22 || hr < 7;
    const fresh = s.say && ctx.now - s.sayAt < 60000, mood = night && !fresh ? "sleep" : n === 0 ? "sulk" : n === 1 ? "hungry" : bo >= 3 ? "bored" : n >= 3 ? "happy" : "fine";
    const word = fresh ? s.say : { sleep: "Asleep", happy: "Happy", fine: "Fine", bored: "Bored", hungry: "Hungry", sulk: "Sulking" }[mood], age = Math.floor((ctx.now - (s.born || ctx.now)) / 86400000);
    const clock = (ms, long) => new Intl.DateTimeFormat(ctx.locale, { ...(long ? { weekday: "short" } : {}), hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12, timeZone: ctx.timeZone }).format(new Date(ms));
    const last = s.log.find(e => e.k === "meal"), food = c <= 0 ? "Out of food" : "Food till " + clock((s.at || ctx.now) + s.food * STEP_H), wide = f === "wide";
    const hero = room => say(word, heroFit(room), FontWeight.Bold, K.ink);   // 1 size for every word of a size
    // The three drives as three short bars: energy, trust, calm (the less bored, the fuller). Each has 4 steps.
    const drives = (m = M) => Canvas(m.padding({ vertical: 2 }).width(56).height(18).semantics({ contentDescription: "Energy " + n + " of 4, trust " + tr + " of 4, boredom " + bo + " of 4" }), { viewport: [56, 18] }, d => paint(d, [n, tr, 4 - bo].map((v, row) => [0, 1, 2, 3].map(i => rect(i * 15, row * 7, 11, 4, i < v ? K.accent : K.track, 99)))));
    // The same three, named, one to a row: for a high cell
    const driveRows = () => Column(M.fillMaxWidth().padding({ horizontal: E, top: 12 }), [["Energy", n], ["Trust", tr], ["Calm", 4 - bo]].map(([name, v]) => Row(M.fillMaxWidth().height(32), { verticalAlignment: middle }, say(name, W < 170 ? 13 : 15, FontWeight.Normal, K.soft, M.weight(1)),
      Canvas(M.width(W < 170 ? 44 : 86).height(8).semantics({ contentDescription: name + " " + v + " of 4" }), { viewport: W < 170 ? [44, 8] : [86, 8] }, d => paint(d, [0, 1, 2, 3].map(i => rect(i * (W < 170 ? 12 : 23), 0, W < 170 ? 8 : 17, 8, i < v ? K.accent : K.track, 99)))))));
    const head = () => Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(10) }, label(K, "Fox"), drives());   // the drives beside the label
    const meta = t => say(t, 15, FontWeight.Normal, K.soft, M, { maxLines: 2 });
    const feed = m => pill("Feed", action("feed"), K.accent, K.onAccent, m, 44), round = name => disc(name === "play" ? "playFilled" : "book", name, action(name), K.track, K.ink, M, 44);
    // The fox stands on a low band that runs from edge to edge.
    const stage = (m, inset = 8, most) => Box(m.fillMaxWidth(), { contentAlignment: Alignment.BottomCenter }, Box(M.fillMaxWidth().height(f === "small" ? 12 : 20).background(K.track)), fox(mood, s.hop, (most ? M.size(most) : M.fillMaxHeight()).padding({ top: inset, bottom: f === "small" ? 6 : 12 }), "The fox, " + word));
    // The diary: whole rows of 1 size, the newest in the accent.
    const two = W < 250;   // narrow: the time under the name
    const diary = (m, two = W < 250) => LazyColumn(m, items(s.log, e => row(e, s.log.indexOf(e), two)));
    const row = (e, i, two) => ( Row(M.fillMaxWidth().height(two ? (f === "small" ? 48 : 56) : 40), { verticalAlignment: middle },
      (two ? Column : Row)(M.weight(1), two ? { verticalArrangement: Arrangement.spacedBy(4) } : { verticalAlignment: middle }, say(e.t, 15, FontWeight.Medium, i ? K.ink : K.accent, two ? M : M.weight(1)), say(clock(e.at, !two), 15, FontWeight.Normal, K.soft))));
    const root = kids => Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize(), kids));
    const keys = (...more) => Row(M.fillMaxWidth().padding({ horizontal: E, bottom: E, top: 12 }), { horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: middle }, feed(M.weight(1)), round("play"), more);
    if (wide && H < 160) { const side = W < 320 ? 0 : H - 2 * E, mini = side ? null : fox(mood, s.hop, M.size(28), "The fox, " + word);   // narrow: a small fox beside the label
      return root([Row(M.fillMaxSize().padding({ horizontal: E }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, Column(M.weight(1), Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, label(K, "Fox"), mini), hero(W - 2 * E - 126 - side)), side ? fox(mood, s.hop, M.size(side), "The fox, " + word) : null, feed(M), round("play"))]); }
    if (f === "small") { const open = s.book.small && s.log.length, hs = Math.min(28, heroSize(word, W - 2 * E)), tight = H - 116 - hs * 1.25 < 48, beside = tight;   // no room for the band: the fox stands beside the label, the word is 20
      return root([Row(M.fillMaxWidth().padding({ start: E, end: 12, top: 12 }), { verticalAlignment: middle }, label(K, "Fox", null, M.weight(1).padding({ top: E - 12 })), beside && !open ? fox(mood, s.hop, M.size(28).padding({ end: 8 }), "The fox, " + word) : null, disc("book", "book", action("book"), K.track, K.ink, M, 40)),
        open ? null : Row(M.fillMaxWidth().padding({ horizontal: E, top: 4 }), { verticalAlignment: Alignment.Bottom }, Column(M.weight(1), say(word, beside ? 20 : hs, FontWeight.Bold, K.ink))),
        open ? diary(M.weight(1).fillMaxWidth().padding({ horizontal: E }), true) : tight ? Spacer(M.weight(1)) : stage(M.weight(1), 4), Row(M.fillMaxWidth().padding({ horizontal: E, bottom: 12, top: open ? 4 : 8 }), pill("Feed", action("feed"), K.accent, K.onAccent, M.fillMaxWidth(), 40))]); }
    if (wide) { const open = s.book.wide && s.log.length, side = Math.round(W * 0.42);
      return root([Row(M.weight(1).fillMaxWidth(), Column(M.weight(1).fillMaxHeight().padding({ start: E, top: E }), head(), hero(W - side - 2 * E), H >= 190 ? meta(W < 320 ? food.replace("Food till ", "Till ") : food + " \u00B7 age " + age + " d") : null, Spacer(M.weight(1))),
        open ? diary(M.width(side).fillMaxHeight().padding({ end: E, top: E }), true) : stage(M.width(side).fillMaxHeight(), E, Math.min(side - 16, H - 76 - E - 32))), keys(round("book"))]); }
    // Tall and large: the head, the fox on its band, whole rows of the diary, the keys.
    const big = f === "large", rowsToo = H >= 480, facts = big && W >= 320, room = W - 2 * E - (facts ? 110 : 0), headH = E + (24 + heroFit(room) * 1.25 + 22) * ctx.fontScale + (rowsToo ? 108 * ctx.fontScale : 0);
    const k = Math.max(1, Math.min(s.log.length, fits(H - headH - (W < 170 ? 124 : 76) - 60, two ? 56 : 40, ctx))), shown = H - headH - (W < 170 ? 124 : 76) - k * (two ? 56 : 40) * ctx.fontScale >= 56;   // no room for the fox: the rows take it
    return root([Row(M.fillMaxWidth().padding({ horizontal: E, top: E }), { verticalAlignment: Alignment.Top }, Column(M.weight(1), head(), hero(room), meta(W < 180 ? food.replace("Food till ", "Till ") : food)),
        facts ? Column(M.width(110), { horizontalAlignment: Alignment.End, verticalArrangement: Arrangement.spacedBy(4) }, meta("Last meal"), say(last ? clock(last.at) : "None", 15, FontWeight.SemiBold, K.ink), meta("Age " + age + " d")) : null),
      rowsToo ? driveRows() : null, shown ? stage(M.weight(1)) : null, shown ? null : Spacer(M.height(8)), diary((M.fillMaxWidth().height(k * (two ? 56 : 40) * ctx.fontScale)).padding({ horizontal: E })), shown ? null : Spacer(M.weight(1)), W < 170 ? Column(M.fillMaxWidth().padding({ horizontal: E, bottom: E, top: 8 }), { verticalArrangement: Arrangement.spacedBy(8) }, feed(M.fillMaxWidth()), pill("Play", action("play"), K.track, K.ink, M.fillMaxWidth(), 44)) : keys()]);
  },
};
