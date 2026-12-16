package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject

// Lapok (WP M20): the VRG Desktop's sheets (Dashboard/shell/lib/sheets.js, WP-46) on the phone. The same doc, the same validation and
// the same operations, ported function by function; SheetsTest mirrors Dashboard/test/wp-46.test.js on the Desktop's 4 × 4 rules.
//
// D-16: the grid is a parameter (SheetRules). The Desktop is 4 × 4; the phone is 2 columns × 4 rows, stored upright. Lying down the
// screen shows the same sheet transposed (4 × 2): a tile (c, r, w, h) is drawn at (r, c, h, w), and a cell or a grabbed edge on the
// screen is turned back before it reaches the model. A transposed layout of valid tiles is valid, so rotating never changes the doc.
//
//   doc   = { v:1|2, active, bar, sheets:[sheet], mine:[preset] }    active = a sheet id, '' = the Munkapad (the phone: the home window)
//   sheet = { id, name, wins:[win], focus }                            v2 adds face, cols, rows and an optional session
//   win   = { id, kind, open, state, c, r, w, h, max }                 state = a JSON object, kept as its text; v2 adds own
//   preset= { id, name, wins:[{ open, state, c, r, w, h, own? }], focus?, face?, cols?, rows? }   (the v2 keys only in a v2 doc)
//
// Lapok 2 (Asztal 2.0 A2-1, Raven F2, the Founder's ruling of 2026-12-16): the phone reads and keeps a v2 doc as sheets.js writes it.
// face = 'overview' | 'session' | 'free' (a 'session' sheet may carry `session`, one sheet per session); own = 'run' | 'view'. The
// phone's grid stays the rules' grid: a v2 sheet must say cols × rows = that grid (else 'grid'), as a too-wide tile is refused today.
// A v1 doc stays v1 (the phone does not migrate); in a v2 doc a new window gets own = ownOf(kind) and a new sheet face 'free' and the
// rules' grid, as sheets.js does. The v2 fields are null in a v1 doc.
//
// Every op returns a new valid doc, or the SAME doc object when it cannot apply (tests use assertSame, like the JS tests' equal()).

data class Tile(val c: Int, val r: Int, val w: Int, val h: Int) {
    /** The same tile on the other axis (D-16: the phone lying down). */
    fun transposed() = Tile(r, c, h, w)
}

data class Cell(val c: Int, val r: Int) {
    fun transposed() = Cell(r, c)
}

data class SheetWin(
    val id: String, val kind: String, val open: String, val state: String = "{}",
    val c: Int, val r: Int, val w: Int, val h: Int, val max: Boolean = false,
    /** v2: 'run' | 'view'; null in a v1 doc. */
    val own: String? = null,
) {
    val tile: Tile get() = Tile(c, r, w, h)
    fun at(t: Tile) = copy(c = t.c, r = t.r, w = t.w, h = t.h)
}

/** face, cols, rows (and the optional session) are v2's: all null in a v1 doc, face, cols and rows set in a v2 doc. */
data class Sheet(
    val id: String, val name: String, val wins: List<SheetWin> = emptyList(), val focus: String = "",
    val face: String? = null, val cols: Int? = null, val rows: Int? = null, val session: String? = null,
)

data class PresetWin(val open: String, val state: String = "{}", val c: Int, val r: Int, val w: Int, val h: Int, val own: String? = null) {
    val tile: Tile get() = Tile(c, r, w, h)
}

data class SheetPreset(
    val id: String, val name: String, val wins: List<PresetWin>, val focus: Int? = null,
    val face: String? = null, val cols: Int? = null, val rows: Int? = null,
)

data class SheetsDoc(
    val v: Int = 1,
    val active: String = "",
    val bar: String = "top",
    val sheets: List<Sheet> = emptyList(),
    val mine: List<SheetPreset> = emptyList(),
)

/** What a window resolves to when a preset opens: the page (here: the phone) decides which `open`s it can show. */
data class Resolved(val kind: String, val open: String? = null, val state: String? = null)

data class SheetView(val id: String, val rect: Tile, val max: Boolean, val covered: Boolean)

data class MoveTarget(val tile: Tile, val swap: String = "", val back: Tile? = null)

/** The grid and what a window may be. */
class SheetRules(val cols: Int, val rows: Int, val kinds: List<String>, val open: Regex) {
    val cells get() = cols * rows
    val full get() = Tile(0, 0, cols, rows)

    companion object {
        /** = layout.js KINDS */
        val DESKTOP_KINDS = listOf("home", "empty", "files", "term", "web", "mail", "stack", "chat", "note", "git", "feed", "app")
        val DESKTOP = SheetRules(4, 4, DESKTOP_KINDS, Regex("^(pane:[a-z]{1,10}|cat:[a-z0-9:_./-]{1,80})$"))
        /** The phone: 2 × 4 upright; a window may also be one of the phone's own features (`feat:<id>`, kind `feat`). */
        val PHONE = SheetRules(2, 4, DESKTOP_KINDS + "feat", Regex("^(pane:[a-z]{1,10}|cat:[a-z0-9:_./-]{1,80}|feat:[a-z0-9-]{1,24})$"))
    }
}

sealed class Valid {
    object Ok : Valid() { override fun toString() = "ok" }
    data class Bad(val err: String) : Valid()
    val ok get() = this is Ok
}

class Sheets(val g: SheetRules) {
    companion object {
        const val MAX_SHEETS = 12
        const val MAX_PRESETS = 24
        const val MAX_STATE = 8192
        const val MAX_NAME = 40
        /** The newest doc version this port reads (sheets.js VERSION); v1 is read too. */
        const val VERSION = 2
        val FACES = listOf("overview", "session", "free")
        val OWNS = listOf("run", "view")
        /** Kinds whose window starts a process of its own (sheets.js RUN_KINDS). */
        val RUN_KINDS = listOf("term")
        private val SESSION_ID = Regex("^[A-Za-z0-9._-]{1,64}$")
        fun ownOf(kind: String) = if (kind in RUN_KINDS) "run" else "view"
        val EDGES = listOf("n", "s", "e", "w", "ne", "nw", "se", "sw")
        private val SHEET_ID = Regex("^s[0-9]{1,4}$")
        private val PANE_ID = Regex("^[a-z0-9-]{1,40}$")
        private val PRESET_ID = Regex("^[a-z0-9-]{1,24}$")
        private val CTRL = Regex("[\\u0000-\\u001f]")

        val desktop = Sheets(SheetRules.DESKTOP)
        val phone = Sheets(SheetRules.PHONE)

        /** A grabbed edge on the transposed (lying) screen → the model's edge: x on screen is r in the model, y is c. */
        fun transposeEdge(e: String): String = when (e) {
            "n" -> "w"; "w" -> "n"; "s" -> "e"; "e" -> "s"
            "ne" -> "sw"; "sw" -> "ne"
            else -> e   // nw, se
        }

        fun okName(s: String?) = s != null && s.trim().isNotEmpty() && s.length <= MAX_NAME && !CTRL.containsMatchIn(s)

        /** A state is a JSON object of at most MAX_STATE characters (the JS measures JSON.stringify's length). */
        fun okState(s: String?): Boolean {
            if (s == null || s.length > MAX_STATE * 2) return false
            return try { JSONObject(s).toString().length <= MAX_STATE } catch (e: Exception) { false }
        }

        /** Two state texts as the same object (key order and spacing ignored). */
        fun sameState(a: String, b: String): Boolean = try { canon(JSONObject(a)) == canon(JSONObject(b)) } catch (e: Exception) { a == b }

        private fun canon(v: Any?): String = when (v) {
            is JSONObject -> v.keys().asSequence().sorted().joinToString(",", "{", "}") { JSONObject.quote(it) + ":" + canon(v.opt(it)) }
            is JSONArray -> (0 until v.length()).joinToString(",", "[", "]") { canon(v.opt(it)) }
            is String -> JSONObject.quote(v)
            null, JSONObject.NULL -> "null"
            else -> v.toString()
        }
    }

    private fun int(v: Int, a: Int, b: Int) = v in a..b

    // ------------------------------------------------------------ tiles
    fun okTile(t: Tile) = int(t.c, 0, g.cols - 1) && int(t.r, 0, g.rows - 1) && int(t.w, 1, g.cols) && int(t.h, 1, g.rows) &&
        t.c + t.w <= g.cols && t.r + t.h <= g.rows

    fun overlap(a: Tile, b: Tile) = a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h

    /** The cells → the id of the window whose tile holds it ("" = free); `except` is left out. */
    fun occupancy(sheet: Sheet, except: String? = null): List<String> {
        val grid = MutableList(g.cells) { "" }
        for (w in sheet.wins) {
            if (w.id == except) continue
            for (r in w.r until w.r + w.h) for (c in w.c until w.c + w.w) grid[r * g.cols + c] = w.id
        }
        return grid
    }

    fun fits(sheet: Sheet, t: Tile, except: String? = null) = okTile(t) && sheet.wins.none { it.id != except && overlap(it.tile, t) }

    /** The cell a new window takes: `prefer` when free, else the first free cell row by row; null when the sheet is full. */
    fun freeCell(sheet: Sheet, prefer: Cell? = null): Cell? {
        val grid = occupancy(sheet)
        if (prefer != null && int(prefer.c, 0, g.cols - 1) && int(prefer.r, 0, g.rows - 1) && grid[prefer.r * g.cols + prefer.c].isEmpty()) return prefer
        val i = grid.indexOf("")
        return if (i < 0) null else Cell(i % g.cols, i / g.cols)
    }

    // ------------------------------------------------------------ validation
    private fun validWin(w: SheetWin, ids: MutableSet<String>, v1: Boolean): String {
        if (v1 == (w.own != null)) return "win-keys"            // v1 has no own, v2 requires it
        if (!PANE_ID.matches(w.id)) return "win-id"
        if (!ids.add(w.id)) return "duplicate-id"
        if (w.kind !in g.kinds) return "kind"
        if (!g.open.matches(w.open)) return "open"
        if (!okState(w.state)) return "state"
        if (!okTile(w.tile)) return "tile"
        if (!v1 && w.own !in OWNS) return "own"
        return ""
    }

    /** `v` = the doc's version: a v1 preset has none of face, cols, rows, own; a v2 preset may (its grid, if given, is the rules'). */
    fun validPreset(p: SheetPreset, v: Int = VERSION): String {
        if (v == 1 && (p.face != null || p.cols != null || p.rows != null)) return "preset-keys"
        if (!PRESET_ID.matches(p.id) || !okName(p.name)) return "preset"
        if ((p.cols != null && p.cols != g.cols) || (p.rows != null && p.rows != g.rows)) return "preset-grid"
        if (p.face != null && p.face !in FACES) return "preset-face"
        if (p.wins.size > g.cells) return "preset"
        val f = p.focus
        if (f != null && (f < 0 || f >= p.wins.size)) return "preset-focus"
        val placed = mutableListOf<Tile>()
        for (w in p.wins) {
            if (!g.open.matches(w.open) || !okState(w.state) || !okTile(w.tile)) return "preset-win"
            if (w.own != null && (v == 1 || w.own !in OWNS)) return "preset-win"
            if (placed.any { overlap(it, w.tile) }) return "preset-overlap"
            placed += w.tile
        }
        return ""
    }

    fun validate(doc: SheetsDoc): Valid {
        fun bad(e: String) = Valid.Bad(e)
        if (doc.v != 1 && doc.v != VERSION) return bad("doc")
        val v1 = doc.v == 1
        if (doc.bar != "top" && doc.bar != "bottom") return bad("bar")
        if (doc.sheets.size > MAX_SHEETS) return bad("sheets")
        if (doc.mine.size > MAX_PRESETS) return bad("mine")
        val sids = mutableSetOf<String>()
        val ids = mutableSetOf<String>()
        val sessions = mutableSetOf<String>()
        for (s in doc.sheets) {
            if (v1) { if (s.face != null || s.cols != null || s.rows != null || s.session != null) return bad("sheet-keys") }
            else {
                if (s.face == null || s.cols == null || s.rows == null) return bad("sheet-keys")
                if (s.face !in FACES) return bad("face")
                val ss = s.session
                if (ss != null && (s.face != "session" || !SESSION_ID.matches(ss))) return bad("session")
                if (s.cols != g.cols || s.rows != g.rows) return bad("grid")
            }
            if (!SHEET_ID.matches(s.id) || !sids.add(s.id)) return bad("sheet-id")
            if (!okName(s.name)) return bad("name")
            if (s.wins.size > g.cells) return bad("wins")
            for (w in s.wins) { val e = validWin(w, ids, v1); if (e.isNotEmpty()) return bad(e) }
            for (i in s.wins.indices) for (j in i + 1 until s.wins.size) if (overlap(s.wins[i].tile, s.wins[j].tile)) return bad("overlap")
            if (s.wins.count { it.max } > 1) return bad("two-max")
            if (s.focus.isNotEmpty() && s.wins.none { it.id == s.focus }) return bad("focus")
            val ss = s.session
            if (ss != null && !sessions.add(ss)) return bad("duplicate-session")
        }
        if (doc.active.isNotEmpty() && doc.active !in sids) return bad("active")
        val pids = mutableSetOf<String>()
        for (p in doc.mine) {
            val e = validPreset(p, doc.v); if (e.isNotEmpty()) return bad(e)
            if (!pids.add(p.id)) return bad("preset-id")
        }
        return Valid.Ok
    }

    // ------------------------------------------------------------ helpers over a doc
    fun empty() = SheetsDoc()
    fun sheetOf(doc: SheetsDoc, sid: String): Sheet? = doc.sheets.firstOrNull { it.id == sid }
    fun findWin(doc: SheetsDoc, wid: String): Pair<Sheet, SheetWin>? {
        for (s in doc.sheets) s.wins.firstOrNull { it.id == wid }?.let { return s to it }
        return null
    }
    fun wins(doc: SheetsDoc): List<SheetWin> = doc.sheets.flatMap { it.wins }

    /** Edit one sheet; `fn` returns null when the op does not apply → the same doc comes back. */
    private fun edit(doc: SheetsDoc, sid: String, fn: (Sheet) -> Sheet?): SheetsDoc {
        val s = sheetOf(doc, sid) ?: return doc
        val n = fn(s) ?: return doc
        val d = doc.copy(sheets = doc.sheets.map { if (it.id == sid) n else it })
        return if (validate(d).ok) d else doc
    }

    private fun editWin(doc: SheetsDoc, wid: String, fn: (SheetWin, Sheet) -> Sheet?): SheetsDoc {
        val (s, w) = findWin(doc, wid) ?: return doc
        return edit(doc, s.id) { fn(w, s) }
    }

    private fun Sheet.put(w: SheetWin) = copy(wins = wins.map { if (it.id == w.id) w else it })

    /** A window's own in this doc: none in v1, else the given one or ownOf(kind) (sheets.js). */
    private fun ownIn(doc: SheetsDoc, kind: String, own: String? = null): String? = if (doc.v == 1) null else own ?: ownOf(kind)

    /** A pane id no window and no `taken` id uses: w-<kind>-<n>. */
    fun newPaneId(doc: SheetsDoc, kind: String, taken: Collection<String> = emptyList()): String {
        val used = wins(doc).map { it.id }.toSet() + taken
        var i = 1
        while (true) { val id = "w-$kind-$i"; if (id !in used) return id; i++ }
    }

    fun newSheetId(doc: SheetsDoc): String {
        val used = doc.sheets.map { it.id }.toSet()
        var i = 1
        while (true) { if ("s$i" !in used) return "s$i"; i++ }
    }

    fun uniqueName(doc: SheetsDoc, name: String?): String {
        val base = (name ?: "Lap").trim().take(MAX_NAME - 4).ifEmpty { "Lap" }
        val used = doc.sheets.map { it.name }.toSet()
        if (base !in used) return base
        var i = 2
        while (true) { if ("$base $i" !in used) return "$base $i"; i++ }
    }

    // ------------------------------------------------------------ sheets
    fun addSheet(doc: SheetsDoc, name: String?, wins0: List<SheetWin> = emptyList()): SheetsDoc {
        if (doc.sheets.size >= MAX_SHEETS) return doc
        val id = newSheetId(doc)
        val s = if (doc.v == 1) Sheet(id, uniqueName(doc, name), wins0, "")
            else Sheet(id, uniqueName(doc, name), wins0.map { it.copy(own = ownIn(doc, it.kind, it.own)) }, "", face = "free", cols = g.cols, rows = g.rows)
        val d = doc.copy(sheets = doc.sheets + s, active = id)
        return if (validate(d).ok) d else doc
    }

    fun removeSheet(doc: SheetsDoc, sid: String): SheetsDoc {
        val i = doc.sheets.indexOfFirst { it.id == sid }
        if (i < 0) return doc
        val rest = doc.sheets.filterIndexed { k, _ -> k != i }
        val active = if (doc.active == sid) (if (rest.isNotEmpty()) rest[minOf(i, rest.size - 1)].id else "") else doc.active
        return doc.copy(sheets = rest, active = active)
    }

    fun renameSheet(doc: SheetsDoc, sid: String, name: String?): SheetsDoc =
        if (okName(name)) edit(doc, sid) { it.copy(name = name!!.trim()) } else doc

    fun activate(doc: SheetsDoc, sid: String): SheetsDoc {
        if (sid.isNotEmpty() && sheetOf(doc, sid) == null) return doc
        if (doc.active == sid) return doc
        return doc.copy(active = sid)
    }

    fun moveSheet(doc: SheetsDoc, sid: String, delta: Int): SheetsDoc {
        val i = doc.sheets.indexOfFirst { it.id == sid }
        val j = i + delta
        if (i < 0 || j < 0 || j >= doc.sheets.size) return doc
        val l = doc.sheets.toMutableList()
        l.add(j, l.removeAt(i))
        return doc.copy(sheets = l)
    }

    fun setBar(doc: SheetsDoc, bar: String): SheetsDoc = if ((bar == "top" || bar == "bottom") && bar != doc.bar) doc.copy(bar = bar) else doc

    // ------------------------------------------------------------ windows
    /** A new window at `cell` (or the first free cell), one cell big; opened = it covers the sheet (max) unless max = false. */
    fun openWin(doc: SheetsDoc, sid: String, id: String, kind: String, open: String, state: String? = null, cell: Cell? = null, max: Boolean = true): SheetsDoc {
        val s0 = sheetOf(doc, sid) ?: return doc
        if (findWin(doc, id) != null) return doc
        val at = freeCell(s0, cell) ?: return doc
        return edit(doc, sid) { s ->
            val ws = if (max) s.wins.map { it.copy(max = false) } else s.wins
            s.copy(wins = ws + SheetWin(id, kind, open, state ?: "{}", at.c, at.r, 1, 1, max, ownIn(doc, kind)), focus = id)
        }
    }

    fun closeWin(doc: SheetsDoc, wid: String): SheetsDoc = editWin(doc, wid) { _, s ->
        val ws = s.wins.filter { it.id != wid }
        s.copy(wins = ws, focus = if (s.focus == wid) ws.lastOrNull()?.id ?: "" else s.focus)
    }

    fun focusWin(doc: SheetsDoc, wid: String): SheetsDoc = editWin(doc, wid) { _, s -> if (s.focus == wid) null else s.copy(focus = wid) }

    fun maximize(doc: SheetsDoc, wid: String): SheetsDoc = editWin(doc, wid) { w, s ->
        if (w.max) null else s.copy(wins = s.wins.map { it.copy(max = it.id == wid) }, focus = wid)
    }

    fun restore(doc: SheetsDoc, wid: String): SheetsDoc = editWin(doc, wid) { w, s -> if (!w.max) null else s.put(w.copy(max = false)) }

    /** Back to one cell at the tile's top-left (the cell is the window's own, so it is always free). */
    fun minimize(doc: SheetsDoc, wid: String): SheetsDoc = editWin(doc, wid) { w, s ->
        if (!w.max && w.w == 1 && w.h == 1) null else s.put(w.copy(max = false, w = 1, h = 1))
    }

    fun toggleMax(doc: SheetsDoc, wid: String): SheetsDoc {
        val (_, w) = findWin(doc, wid) ?: return doc
        return if (w.max) minimize(doc, wid) else maximize(doc, wid)
    }

    fun setState(doc: SheetsDoc, wid: String, state: String): SheetsDoc =
        if (okState(state)) editWin(doc, wid) { w, s -> if (sameState(w.state, state)) null else s.put(w.copy(state = state)) } else doc

    fun setKind(doc: SheetsDoc, wid: String, kind: String, open: String): SheetsDoc =
        if (kind in g.kinds && g.open.matches(open)) editWin(doc, wid) { w, s -> s.put(w.copy(kind = kind, open = open, state = "{}", own = ownIn(doc, kind))) } else doc

    /**
     * The tile a resize drag asks for: `edge` is the one grabbed, `cell` the cell under the pointer. The edges not grabbed stay put; a
     * grabbed edge goes to the pointer, never past the opposite edge. Of the reachable free tiles the one nearest the pull wins, the
     * larger on a tie — so a window stops against its neighbour instead of jumping over it. → a tile, or null when the edge is unknown.
     */
    fun resizeTarget(sheet: Sheet, wid: String, edge: String, cell: Cell?): Tile? {
        val w = sheet.wins.firstOrNull { it.id == wid } ?: return null
        if (edge !in EDGES || cell == null) return null
        val pc = cell.c.coerceIn(0, g.cols - 1)
        val pr = cell.r.coerceIn(0, g.rows - 1)
        val L = w.c; val R = w.c + w.w - 1; val T = w.r; val B = w.r + w.h - 1
        var wL = L; var wR = R; var wT = T; var wB = B
        if ('e' in edge) wR = maxOf(pc, L)
        if ('w' in edge) wL = minOf(pc, R)
        if ('s' in edge) wB = maxOf(pr, T)
        if ('n' in edge) wT = minOf(pr, B)
        fun span(a: Int, b: Int) = minOf(a, b)..maxOf(a, b)
        var best: Triple<Tile, Int, Int>? = null
        for (l in span(L, wL)) for (r in span(R, wR)) for (t in span(T, wT)) for (b in span(B, wB)) {
            if (r < l || b < t) continue
            val tile = Tile(l, t, r - l + 1, b - t + 1)
            if (!fits(sheet, tile, wid)) continue
            val miss = Math.abs(l - wL) + Math.abs(r - wR) + Math.abs(t - wT) + Math.abs(b - wB)
            val area = tile.w * tile.h
            val bb = best
            if (bb == null || miss < bb.second || (miss == bb.second && area > bb.third)) best = Triple(tile, miss, area)
        }
        return best?.first ?: w.tile
    }

    fun resize(doc: SheetsDoc, wid: String, edge: String, cell: Cell?): SheetsDoc {
        val (s, w) = findWin(doc, wid) ?: return doc
        if (w.max) return doc
        val t = resizeTarget(s, wid, edge, cell) ?: return doc
        if (t == w.tile) return doc
        return editWin(doc, wid) { x, sh -> sh.put(x.at(t)) }
    }

    /**
     * A move drag: the tile's top-left goes to `cell` (clamped so the tile stays on the grid). Free → it moves. Covered by exactly one
     * window of the same size that fits where this one was → the two swap. Anything else → null (refused).
     */
    fun moveTarget(sheet: Sheet, wid: String, cell: Cell?): MoveTarget? {
        val w = sheet.wins.firstOrNull { it.id == wid } ?: return null
        if (cell == null) return null
        val t = Tile(cell.c.coerceIn(0, g.cols - w.w), cell.r.coerceIn(0, g.rows - w.h), w.w, w.h)
        if (t == w.tile) return MoveTarget(t)
        if (fits(sheet, t, wid)) return MoveTarget(t)
        val hit = sheet.wins.filter { it.id != wid && overlap(it.tile, t) }
        if (hit.size == 1 && hit[0].tile == t) return MoveTarget(t, hit[0].id, w.tile)
        return null
    }

    fun move(doc: SheetsDoc, wid: String, cell: Cell?): SheetsDoc {
        val (s, w) = findWin(doc, wid) ?: return doc
        if (w.max) return doc
        val m = moveTarget(s, wid, cell) ?: return doc
        if (m.tile == w.tile && m.swap.isEmpty()) return doc
        return edit(doc, s.id) { sh ->
            sh.copy(wins = sh.wins.map {
                when (it.id) {
                    wid -> it.at(m.tile)
                    m.swap -> it.at(m.back!!)
                    else -> it
                }
            })
        }
    }

    /** A window from one sheet to another: its tile when that is free there, else the first free cell (one cell big). */
    fun moveToSheet(doc: SheetsDoc, wid: String, sid: String): SheetsDoc {
        val (from, w) = findWin(doc, wid) ?: return doc
        val to = sheetOf(doc, sid) ?: return doc
        if (from.id == sid) return doc
        var tile = w.tile
        if (!fits(to, tile)) { val at = freeCell(to) ?: return doc; tile = Tile(at.c, at.r, 1, 1) }
        val d = doc.copy(sheets = doc.sheets.map { s ->
            when (s.id) {
                from.id -> { val ws = s.wins.filter { it.id != wid }; s.copy(wins = ws, focus = if (s.focus == wid) ws.lastOrNull()?.id ?: "" else s.focus) }
                sid -> s.copy(wins = (if (w.max) s.wins.map { it.copy(max = false) } else s.wins) + w.at(tile), focus = wid)
                else -> s
            }
        })
        return if (validate(d).ok) d else doc
    }

    /** What is drawn: each window's tile (the full grid when max) and whether another max window hides it. */
    fun view(sheet: Sheet): List<SheetView> {
        val top = sheet.wins.firstOrNull { it.max }
        return sheet.wins.map { SheetView(it.id, if (it.max) g.full else it.tile, it.max, top != null && top.id != it.id) }
    }

    /** The view on a screen lying down (D-16): every rect transposed. */
    fun viewOn(sheet: Sheet, lying: Boolean): List<SheetView> =
        if (!lying) view(sheet) else view(sheet).map { it.copy(rect = it.rect.transposed()) }

    // ------------------------------------------------------------ presets
    /**
     * A preset's windows as they are, with fresh pane ids. `resolve(open)` → Resolved | null (an item the page cannot turn into a window is
     * left out). Without `resolve` only `pane:` items open, as their own kind. → null when the preset is invalid.
     */
    fun fromPreset(doc: SheetsDoc, preset: SheetPreset, resolve: ((PresetWin) -> Resolved?)? = null, taken: Collection<String> = emptyList()): List<SheetWin>? {
        if (validPreset(preset).isNotEmpty()) return null
        val out = mutableListOf<SheetWin>()
        val used = taken.toMutableSet()
        for (pw in preset.wins) {
            val r = if (resolve != null) resolve(pw) else if (pw.open.startsWith("pane:")) Resolved(pw.open.removePrefix("pane:"), pw.open, pw.state) else null
            if (r == null || r.kind !in g.kinds) continue
            val id = newPaneId(doc.copy(sheets = listOf(Sheet("s0", "x", out)) + doc.sheets), r.kind, used)
            used += id
            out += SheetWin(id, r.kind, r.open ?: pw.open, r.state ?: pw.state, pw.c, pw.r, pw.w, pw.h, false, ownIn(doc, r.kind, pw.own))
        }
        return out
    }

    /** The sheet as a preset of the user's own (Mentés sablonként); same id → replaced. */
    fun savePreset(doc: SheetsDoc, sid: String, id: String?, name: String?): SheetsDoc {
        val s = sheetOf(doc, sid) ?: return doc
        if (id == null || !PRESET_ID.matches(id) || !okName(name)) return doc
        val fi = s.wins.indexOfFirst { it.id == s.focus }
        // v2, as sheets.js: own only when it is not the kind's own, face only when not 'free'; the grid is the rules', so not written
        val p = SheetPreset(id, name!!.trim(), s.wins.map { PresetWin(it.open, it.state, it.c, it.r, it.w, it.h, it.own?.takeIf { o -> o != ownOf(it.kind) }) },
            if (fi >= 0) fi else null, face = s.face?.takeIf { it != "free" })
        val i = doc.mine.indexOfFirst { it.id == id }
        val mine = if (i >= 0) doc.mine.mapIndexed { k, x -> if (k == i) p else x } else { if (doc.mine.size >= MAX_PRESETS) return doc; doc.mine + p }
        val d = doc.copy(mine = mine)
        return if (validate(d).ok) d else doc
    }

    /** The window of a sheet made by fromPreset that the preset focuses ("" = none): found by its tile. */
    fun presetFocus(preset: SheetPreset?, wins: List<SheetWin>): String {
        val f = preset?.focus ?: return ""
        val pw = preset.wins.getOrNull(f) ?: return ""
        return wins.firstOrNull { it.c == pw.c && it.r == pw.r }?.id ?: ""
    }

    fun removePreset(doc: SheetsDoc, id: String): SheetsDoc =
        if (doc.mine.any { it.id == id }) doc.copy(mine = doc.mine.filter { it.id != id }) else doc

    /**
     * A preset made for another grid (the Desktop's 4 × 4) fitted onto this one (D-16): every edge is scaled to the nearest cell line
     * outward-in (start floored, end ceiled), items `keep` refuses are dropped first so they take no room, and an item that would
     * overlap one placed before it is dropped. The result is a valid preset of this grid; `focus` follows its item or is cleared.
     */
    fun fitPreset(p: SheetPreset, from: SheetRules, keep: (PresetWin) -> Boolean = { true }): SheetPreset {
        val out = mutableListOf<PresetWin>()
        var focus: Int? = null
        p.wins.forEachIndexed { i, w ->
            if (!keep(w)) return@forEachIndexed
            val c0 = w.c * g.cols / from.cols
            val c1 = ceilDiv((w.c + w.w) * g.cols, from.cols)
            val r0 = w.r * g.rows / from.rows
            val r1 = ceilDiv((w.r + w.h) * g.rows, from.rows)
            val t = Tile(c0, r0, maxOf(1, c1 - c0), maxOf(1, r1 - r0))
            if (!okTile(t) || out.any { overlap(it.tile, t) }) return@forEachIndexed
            if (p.focus == i) focus = out.size
            out += w.copy(c = t.c, r = t.r, w = t.w, h = t.h)
        }
        return p.copy(wins = out, focus = focus)
    }

    private fun ceilDiv(a: Int, b: Int) = (a + b - 1) / b
}

/** The doc as JSON text and back, in the Desktop's shape (desk.sheets). */
object SheetsCodec {
    fun encode(d: SheetsDoc): String = JSONObject()
        .put("v", d.v).put("active", d.active).put("bar", d.bar)
        .put("sheets", JSONArray(d.sheets.map { s ->
            JSONObject().put("id", s.id).put("name", s.name).put("focus", s.focus).put("wins", JSONArray(s.wins.map { w ->
                JSONObject().put("id", w.id).put("kind", w.kind).put("open", w.open).put("state", JSONObject(w.state))
                    .put("c", w.c).put("r", w.r).put("w", w.w).put("h", w.h).put("max", w.max).putV2("own", w.own)
            })).putV2("face", s.face).putV2("cols", s.cols).putV2("rows", s.rows).putV2("session", s.session)
        }))
        .put("mine", JSONArray(d.mine.map(::presetJson)))
        .toString()

    fun presetJson(p: SheetPreset): JSONObject {
        val o = JSONObject().put("id", p.id).put("name", p.name).put("wins", JSONArray(p.wins.map { w ->
            JSONObject().put("open", w.open).put("state", JSONObject(w.state)).put("c", w.c).put("r", w.r).put("w", w.w).put("h", w.h).putV2("own", w.own)
        }))
        p.focus?.let { o.put("focus", it) }
        o.putV2("face", p.face).putV2("cols", p.cols).putV2("rows", p.rows)
        return o
    }

    /** Text → doc, or null when it is not a doc of the expected shape (the caller then validates it with its rules). */
    fun decode(text: String?): SheetsDoc? = try {
        val o = JSONObject(text ?: return null)
        if (!o.keys().asSequence().toSet().equals(setOf("v", "active", "bar", "sheets", "mine"))) null
        else SheetsDoc(
            v = o.getInt("v"), active = o.getString("active"), bar = o.getString("bar"),
            sheets = o.getJSONArray("sheets").objects().map { s ->
                Sheet(s.getString("id"), s.getString("name"), s.getJSONArray("wins").objects().map { w ->
                    SheetWin(w.getString("id"), w.getString("kind"), w.getString("open"), w.getJSONObject("state").toString(),
                        w.getInt("c"), w.getInt("r"), w.getInt("w"), w.getInt("h"), w.getBoolean("max"), w.str("own"))
                }, s.getString("focus"), s.str("face"), s.num("cols"), s.num("rows"), s.str("session"))
            },
            mine = o.getJSONArray("mine").objects().map(::presetOf),
        )
    } catch (e: Exception) { null }

    fun presetOf(p: JSONObject): SheetPreset = SheetPreset(
        p.getString("id"), p.getString("name"),
        p.getJSONArray("wins").objects().map { w ->
            PresetWin(w.getString("open"), w.optJSONObject("state")?.toString() ?: "{}", w.getInt("c"), w.getInt("r"), w.getInt("w"), w.getInt("h"), w.str("own"))
        },
        if (p.has("focus")) p.getInt("focus") else null,
        p.str("face"), p.num("cols"), p.num("rows"),
    )

    private fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }

    /** A v2 key: written only when it has a value, so a v1 doc keeps its v1 shape. */
    private fun JSONObject.putV2(k: String, v: Any?): JSONObject = if (v == null) this else put(k, v)
    private fun JSONObject.str(k: String): String? = if (has(k)) getString(k) else null
    private fun JSONObject.num(k: String): Int? = if (has(k)) getInt(k) else null
}

/** The phone's side of Lapok: what a Desktop window becomes here, and the Desktop presets fitted to the 2 × 4 grid. */
object PhoneSheets {
    /** Desktop panes the phone has its own feature for (files = PC ablakok, M23). term and git are dev level; mail and feed stay on the PC (D-18). */
    private val PANES = mapOf("note" to Catalogue.NOTES.id, "stack" to Catalogue.STACK.id, "chat" to Catalogue.CLAUDE.id, "files" to Catalogue.PCWIN.id)

    /** Shell parts, not windows: the Asztal, Lapok, the Katalógus and the home shortcuts to the web apps (WP M38). */
    private val FRAME = setOf(Catalogue.DESK.id, Catalogue.SHEETS.id, Catalogue.CATALOG.id, Catalogue.DEVLAP.id) + HomeLayout.SHORTCUTS.keys

    /** A phone feature that can be a window: known, not only planned, not the frame. */
    fun isWindow(featureId: String): Boolean {
        val f = Catalogue.byId(featureId) ?: return false
        return f.stage != Stage.PLANNED && f.id !in FRAME
    }

    fun feat(featureId: String): Resolved? = if (isWindow(featureId)) Resolved("feat", "feat:$featureId", "{}") else null

    /** An `open` → what the phone shows, or null (left out, as the Desktop leaves out a cat: item it cannot open). */
    fun resolve(open: String, state: String = "{}"): Resolved? = when {
        open == "pane:home" -> Resolved("home", open, state)
        open.startsWith("pane:") -> PANES[open.removePrefix("pane:")]?.let(::feat)
        open.startsWith("feat:") -> feat(open.removePrefix("feat:"))?.copy(state = state)
        open.startsWith("cat:") -> DeskCatalog.UNITS.firstOrNull { it.id == open.removePrefix("cat:") }?.let { u ->
            when (u.reach) {
                Reach.NATIVE -> feat(u.target)
                // a web app (M21): the Desktop's own window kind, opened by its owner id (Ügyfélnézet → the Planner's origin)
                Reach.WEBAPP -> if (isWindow(Catalogue.APPS.id) && DeskApps.ALL.any { it.id == u.target }) Resolved("app", "cat:${u.target}", "{}") else null
                // a PC folder unit (M23): the PC ablakok window (Munkák, BRIDGE, Workflow Kit open at their folder from the ◣ menu)
                Reach.PC -> if (u.target == Catalogue.PCWIN.id) feat(u.target) else null
                else -> null
            }
        }
        else -> null
    }

    /**
     * The phone's own presets, made for its 2 × 4 grid (D-172). DevLap: where the dev work stands and where to pick it up — Haladás
     * (main, open work, CI) on top, then the Claude sessions, Értesítések, Gyorsjegyzet (the chat log) and the Archívum. The Desktop
     * has its own DevLap (Dashboard/config/sheets.json, Dev level), which the phone does not fit: its windows are PC tools.
     */
    val OWN: List<SheetPreset> = listOf(
        SheetPreset("devlap", "DevLap", listOf(
            PresetWin("feat:${Catalogue.PULSE.id}", "{}", 0, 0, 2, 2),
            PresetWin("feat:${Catalogue.CLAUDE.id}", "{}", 0, 2, 1, 1),
            PresetWin("feat:${Catalogue.INBOX.id}", "{}", 1, 2, 1, 1),
            PresetWin("feat:${Catalogue.NOTES.id}", "{}", 0, 3, 1, 1),
            PresetWin("feat:${Catalogue.ARCHIVE.id}", "{}", 1, 3, 1, 1),
        ), focus = 0),
        // Figyelő: the phone's side of the Desktop's Figyelő Lap (Dev level) — watching the work run. Haladás (main, CI) and the
        // Mező (the Vezérlőmező's band and decisions, M75) on top, the Claude sessions and the PC's screen, Értesítések and the
        // Rétegverem, Localhost (the PC's Figyelő / Kokpit servers through the relay) and the Kódváros.
        SheetPreset("figyelo", "Figyelő", listOf(
            PresetWin("feat:${Catalogue.PULSE.id}", "{}", 0, 0, 1, 1),
            PresetWin("feat:${Catalogue.MEZO.id}", "{}", 1, 0, 1, 1),
            PresetWin("feat:${Catalogue.CLAUDE.id}", "{}", 0, 1, 1, 1),
            PresetWin("feat:${Catalogue.SCREEN.id}", "{}", 1, 1, 1, 1),
            PresetWin("feat:${Catalogue.INBOX.id}", "{}", 0, 2, 1, 1),
            PresetWin("feat:${Catalogue.STACK.id}", "{}", 1, 2, 1, 1),
            PresetWin("feat:${Catalogue.PORTS.id}", "{}", 0, 3, 1, 1),
            PresetWin("feat:${Catalogue.CITY.id}", "{}", 1, 3, 1, 1),
        ), focus = 1),
    )

    /**
     * What Lapok → + offers: the phone's own presets first ([OWN]: DevLap is at the top of the list, where it is seen without
     * scrolling), then the Desktop's User-level presets on the phone's grid (what the phone cannot show takes no room, then
     * fitPreset, D-16).
     */
    val PRESETS: List<SheetPreset> by lazy {
        OWN + DeskSheets.PRESETS.map { Sheets.phone.fitPreset(it, SheetRules.DESKTOP) { w -> resolve(w.open, w.state) != null } }
    }

    /**
     * The home's DevLap tile (M66): the DevLap sheet made active — the one already open (by its name, "DevLap"), else a new
     * one from the preset with its focus. Returns the same doc when there is no room for a new sheet.
     */
    fun openDevLap(doc: SheetsDoc): SheetsDoc = openPreset(doc, "devlap") ?: doc

    /**
     * A preset made active by its id (the link vrg://sheets/<id>, 2026-11-29: a phone that refuses taps from the PC could not
     * be put on the Figyelő Lap): the sheet of that name already open, else a new one with the preset's focus. Null for an id
     * no preset has; the same doc when there is no room for a new sheet.
     */
    fun openPreset(doc: SheetsDoc, id: String): SheetsDoc? {
        val p = PRESETS.firstOrNull { it.id == id } ?: return null
        doc.sheets.firstOrNull { it.name == p.name }?.let { return Sheets.phone.activate(doc, it.id) }
        if (doc.sheets.size >= Sheets.MAX_SHEETS) return doc
        val wins = windows(doc, p)
        val n = Sheets.phone.addSheet(doc, p.name, wins)
        val f = Sheets.phone.presetFocus(p, wins)
        return if (f.isNotEmpty()) Sheets.phone.focusWin(n, f) else n
    }

    /** A preset's windows ready for a new sheet. */
    fun windows(doc: SheetsDoc, p: SheetPreset): List<SheetWin> =
        Sheets.phone.fromPreset(doc, p, { resolve(it.open, it.state) }).orEmpty()
}
