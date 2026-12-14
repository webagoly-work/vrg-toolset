package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.round

// VRG Jegyzetek · Listák (WP M78): a Listonic-style shopping / material list on top of ordinary notes.
// A list is a note whose body is task lines; one line is one item:
//
//   - [ ] Wago 221-413 · 20 db · 85 Ft · @doboz // a szürke
//         name           qty unit  unit price  category (only when set by hand)  note
//
// So a list syncs, seals, mirrors and exports exactly like any note (no new note format), stays readable in the text
// editor, and a person may type "- [ ] 2 kg alma" there too. This file reads and writes those lines, groups them by
// category (Notes/catalog/listkit.json), merges duplicates, steps quantities and suggests items from history.
// The same rules in JS: Notes/lib/notelist.js; both are tested against Notes/test/list-cases.json.

data class ListUnit(val id: String, val aliases: List<String>, val step: Double = 1.0, val dim: Boolean = false)

data class ListCategory(
    val id: String, val label: String, val sym: String, val color: String, val domain: String,
    val words: List<String>, val fallback: Boolean = false,
)

data class ListKitItem(val name: String, val unit: String?, val cat: String?)

data class ListItem(
    /** The line in the note's body. */
    val line: Int,
    val done: Boolean,
    val name: String,
    val qty: Double? = null,
    val unit: String? = null,
    /** Price of one unit, in forint. */
    val price: Double? = null,
    /** A category set by hand (`@id`); null = automatic. */
    val cat: String? = null,
    val note: String = "",
)

data class ListSuggestion(val name: String, val unit: String?, val cat: String?, val uses: Int, val onList: Boolean = false, val qty: Double? = null)

data class ListSection(val cat: ListCategory?, val items: List<ListItem>, val done: Boolean = false)

data class ListTotals(val open: Int, val done: Int, val sum: Double, val sumOpen: Int, val priced: Int, val openSum: Double) {
    val total get() = open + done
}

enum class ListSort { CATEGORY, ALPHA, MANUAL }

data class ListKit(val units: List<ListUnit>, val categories: List<ListCategory>, val items: List<ListKitItem>) {
    private val byAlias: Map<String, ListUnit> = buildMap { units.forEach { u -> (u.aliases + u.id).forEach { put(Notebook.fold(it), u) } } }

    fun unit(token: String?): ListUnit? = token?.let { byAlias[Notebook.fold(it.trim())] }
    fun category(id: String?): ListCategory? = categories.firstOrNull { it.id == id }
    val fallback: ListCategory get() = categories.firstOrNull { it.fallback } ?: ListCategory("egyeb", "Egyéb", "•", "#6b7a8c", "mind", emptyList(), true)

    /**
     * The category of an item named [name]: one learnt from the user's own lists ([learned], fold(name) → id) first,
     * then a suggested item of the kit with that name, then the longest keyword found at a word start, else Egyéb.
     */
    fun categorize(name: String, learned: Map<String, String> = emptyMap()): String {
        val f = Notebook.fold(name.trim())
        learned[f]?.let { if (category(it) != null) return it }
        items.firstOrNull { Notebook.fold(it.name) == f }?.cat?.let { if (category(it) != null) return it }
        var best: String? = null
        var len = 0
        for (c in categories) for (w in c.words) {
            val k = Notebook.fold(w)
            if (k.length > len && wordAt(f, k)) { best = c.id; len = k.length }
        }
        return best ?: fallback.id
    }

    /** [word] in [text] where a word starts (a keyword may end inside a word: "kábel" in "kábelcsatorna"). */
    private fun wordAt(text: String, word: String): Boolean {
        var i = text.indexOf(word)
        while (i >= 0) {
            if (i == 0 || !text[i - 1].isLetterOrDigit()) return true
            i = text.indexOf(word, i + 1)
        }
        return false
    }

    companion object {
        const val FORMAT = "vrg-listkit"

        fun parse(text: String): ListKit {
            val o = JSONObject(text)
            require(o.optString("format") == FORMAT) { "not a $FORMAT file" }
            require(o.optInt("version") == 1) { "$FORMAT version ${o.opt("version")} is not known" }
            fun arr(k: String) = o.optJSONArray(k) ?: JSONArray()
            fun strs(a: JSONArray?) = if (a == null) emptyList() else (0 until a.length()).map { a.getString(it) }
            val us = arr("units").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }.map {
                ListUnit(it.getString("id"), strs(it.optJSONArray("aliases")), it.optDouble("step", 1.0), it.optBoolean("dim"))
            }
            val cs = arr("categories").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }.map {
                ListCategory(it.getString("id"), it.optString("label"), it.optString("sym", "•"), it.optString("color", "#6b7a8c"),
                    it.optString("domain", "mind"), strs(it.optJSONArray("words")), it.optBoolean("fallback"))
            }
            val its = arr("items").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }.map {
                ListKitItem(it.getString("name"), it.optString("unit").ifEmpty { null }, it.optString("cat").ifEmpty { null })
            }
            return ListKit(us, cs, its)
        }
    }
}

object NoteList {
    private val TASK = Regex("""^(\s*[-*] )\[( |x|X)\] ?(.*)$""")
    private val NUM = Regex("""^\d+(?:[.,]\d+)?$""")
    private val NUM_UNIT = Regex("""^(\d+(?:[.,]\d+)?)(\D.*)$""")
    private val PRICE = Regex("""^(\d+(?:[.,]\d+)?)\s*(?:ft|huf)\.?$""", RegexOption.IGNORE_CASE)
    private val TAIL_PRICE = Regex("""^(.*\S)\s+(\d+(?:[.,]\d+)?)\s*(?:ft|huf)\.?$""", RegexOption.IGNORE_CASE)
    private val CAT = Regex("""^@([a-z0-9-]+)$""")
    const val SEP = " · "

    fun num(s: String): Double = s.replace(',', '.').toDouble()

    /** 2.0 → "2", 2.5 → "2,5" (Hungarian decimal comma). */
    fun fmt(d: Double): String {
        val r = round(d * 1000) / 1000
        return if (abs(r - round(r)) < 1e-9) round(r).toLong().toString() else r.toString().trimEnd('0').replace('.', ',')
    }

    // ---- one line ------------------------------------------------------------------------------------------------

    /** What a person typed (the add bar, the text after "- [ ] "): name, quantity, unit, price, category, note. */
    fun parse(text: String, kit: ListKit, line: Int = -1, done: Boolean = false): ListItem {
        var t = text.trim()
        var note = ""
        t.indexOf(" // ").takeIf { it >= 0 }?.let { note = t.substring(it + 4).trim(); t = t.substring(0, it).trim() }
        if (t.endsWith(" //")) t = t.removeSuffix(" //").trim()
        var qty: Double? = null; var unit: String? = null; var price: Double? = null; var cat: String? = null
        val segs = t.split(SEP)
        var name = segs[0].trim()
        for (raw in segs.drop(1)) {
            val s = raw.trim()
            val c = CAT.find(s)
            val pr = PRICE.find(s)
            val q = if (qty == null) quantity(s, kit) else null
            when {
                c != null -> cat = c.groupValues[1]
                pr != null -> price = num(pr.groupValues[1])
                q != null -> { qty = q.first; unit = q.second }
                else -> name = "$name$SEP$s"
            }
        }
        if (price == null) TAIL_PRICE.find(name)?.let { price = num(it.groupValues[2]); name = it.groupValues[1].trim() }
        if (qty == null) inline(name, kit)?.let { (q, u, n) -> qty = q; unit = u; name = n }
        return ListItem(line, done, name, qty, unit, price, cat, note)
    }

    /** "20 db", "20db", "2,5 m", "3" → (qty, unit id or null). */
    private fun quantity(s: String, kit: ListKit): Pair<Double, String?>? {
        val toks = s.trim().split(Regex("\\s+"))
        if (toks.size == 1) {
            if (NUM.matches(toks[0])) return num(toks[0]) to null
            NUM_UNIT.find(toks[0])?.let { m -> kit.unit(m.groupValues[2])?.let { return num(m.groupValues[1]) to it.id } }
            return null
        }
        if (toks.size == 2 && NUM.matches(toks[0])) kit.unit(toks[1])?.let { return num(toks[0]) to it.id }
        return null
    }

    /** A quantity written into the name: "2 kg alma", "3x kenyér", "2 tej", "kábel 50m", "kábel 50 m". */
    private fun inline(name: String, kit: ListKit): Triple<Double, String?, String>? {
        val toks = name.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (toks.size < 2) return null
        val t0 = toks[0]
        if (NUM.matches(t0)) {
            val u = kit.unit(toks[1])
            return if (u != null && toks.size >= 3) Triple(num(t0), u.id, toks.drop(2).joinToString(" "))
            else Triple(num(t0), null, toks.drop(1).joinToString(" "))
        }
        NUM_UNIT.find(t0)?.let { m -> kit.unit(m.groupValues[2])?.let { u -> return Triple(num(m.groupValues[1]), u.id, toks.drop(1).joinToString(" ")) } }
        // at the end only with a unit, and never a dimension: "Védőcső 20" and "Tipli 6 mm" are names
        val last = toks.last()
        NUM_UNIT.find(last)?.let { m ->
            kit.unit(m.groupValues[2])?.takeIf { !it.dim }?.let { u -> return Triple(num(m.groupValues[1]), u.id, toks.dropLast(1).joinToString(" ")) }
        }
        if (toks.size >= 3 && NUM.matches(toks[toks.size - 2])) {
            kit.unit(last)?.takeIf { !it.dim }?.let { u -> return Triple(num(toks[toks.size - 2]), u.id, toks.dropLast(2).joinToString(" ")) }
        }
        return null
    }

    /** The item as its line: "- [ ] Wago 221-413 · 20 db · 85 Ft · @doboz // a szürke". */
    fun line(i: ListItem): String = buildString {
        append("- [").append(if (i.done) "x" else " ").append("] ").append(i.name.trim())
        if (i.qty != null || i.unit != null) append(SEP).append(fmt(i.qty ?: 1.0)).append(i.unit?.let { " $it" } ?: "")
        i.price?.let { append(SEP).append(fmt(it)).append(" Ft") }
        i.cat?.let { append(SEP).append("@").append(it) }
        if (i.note.isNotBlank()) append(" // ").append(i.note.trim())
    }

    // ---- the body ------------------------------------------------------------------------------------------------

    fun items(body: String, kit: ListKit): List<ListItem> = body.lines().mapIndexedNotNull { i, l ->
        TASK.find(l)?.let { m -> m.groupValues[3].takeIf { it.isNotBlank() }?.let { parse(it, kit, i, m.groupValues[2] != " ") } }
    }

    /** A list: at least one item, and every other non-blank line is an empty item or a heading. */
    fun isList(body: String): Boolean {
        var any = false
        for (l in body.lines()) {
            if (l.isBlank() || l.trimStart().startsWith("#")) continue
            val m = TASK.find(l) ?: return false
            if (m.groupValues[3].isNotBlank()) any = true
        }
        return any
    }

    private fun lines(body: String) = if (body.isEmpty()) mutableListOf() else body.lines().toMutableList()

    private fun set(body: String, line: Int, f: (ListItem) -> ListItem?, kit: ListKit): String {
        val ls = lines(body)
        if (line !in ls.indices) return body
        val m = TASK.find(ls[line]) ?: return body
        val old = parse(m.groupValues[3], kit, line, m.groupValues[2] != " ")
        val n = f(old)
        if (n == null) ls.removeAt(line) else ls[line] = line(n)
        return ls.joinToString("\n")
    }

    data class Added(val body: String, val line: Int, val merged: Boolean, val item: ListItem)

    /**
     * Adds what was typed. An item of the same name (and the same or no unit) already on the list takes the quantity
     * instead (Listonic: duplicates merge); a checked one comes back unchecked. A first empty "- [ ] " line (the
     * Anyaglista template) is filled before a new line is written.
     */
    fun add(body: String, text: String, kit: ListKit, learned: Map<String, String> = emptyMap()): Added? {
        var p = parse(text, kit)
        if (p.name.isBlank()) return null
        p = p.copy(name = p.name.replaceFirstChar { it.uppercaseChar() })
        if (p.cat == null) learned[Notebook.fold(p.name)]?.let { c -> if (kit.categorize(p.name) != c) p = p.copy(cat = c) }
        val key = Notebook.fold(p.name)
        val same = items(body, kit).filter { Notebook.fold(it.name) == key && (it.unit == null || p.unit == null || it.unit == p.unit) }
            .sortedBy { it.done }.firstOrNull()
        if (same != null) {
            val merged = if (same.done) same.copy(done = false, qty = p.qty ?: same.qty)
            else same.copy(qty = (same.qty ?: 1.0) + (p.qty ?: 1.0))
            val out = merged.copy(unit = same.unit ?: p.unit, price = p.price ?: same.price, cat = p.cat ?: same.cat,
                note = p.note.ifBlank { same.note })
            return Added(set(body, same.line, { out }, kit), same.line, true, out)
        }
        val ls = lines(body)
        val empty = ls.indexOfFirst { l -> TASK.find(l)?.groupValues?.get(3)?.isBlank() == true }
        val at: Int
        if (empty >= 0) { ls[empty] = line(p); at = empty }
        else {
            val lastItem = ls.indexOfLast { TASK.containsMatchIn(it) }
            at = if (lastItem >= 0) lastItem + 1 else { while (ls.isNotEmpty() && ls.last().isBlank()) ls.removeAt(ls.size - 1); ls.size }
            ls.add(at, line(p))
        }
        return Added(ls.joinToString("\n"), at, false, p.copy(line = at))
    }

    fun toggle(body: String, line: Int, kit: ListKit) = set(body, line, { it.copy(done = !it.done) }, kit)
    fun update(body: String, item: ListItem, kit: ListKit) = set(body, item.line, { item }, kit)
    fun remove(body: String, line: Int, kit: ListKit) = set(body, line, { null }, kit)

    /** + / −: by the unit's step (kg 0.5, g 50 …), never below one step. */
    fun step(body: String, line: Int, dir: Int, kit: ListKit) = set(body, line, { i ->
        val s = kit.unit(i.unit)?.step ?: 1.0
        val q = round(((i.qty ?: 1.0) + dir * s) * 1000) / 1000
        if (q < s) i else i.copy(qty = q)
    }, kit)

    /** Removes every checked item (the UI keeps the old body for Visszavonás). */
    fun clearDone(body: String, kit: ListKit): String {
        val gone = items(body, kit).filter { it.done }.map { it.line }.toSet()
        return body.lines().filterIndexed { i, _ -> i !in gone }.joinToString("\n")
    }

    fun setAll(body: String, done: Boolean, kit: ListKit): String {
        var b = body
        items(body, kit).filter { it.done != done }.forEach { i -> b = set(b, i.line, { it.copy(done = done) }, kit) }
        return b
    }

    /** Manual order: the item on [from] goes to where the item on [to] is. */
    fun move(body: String, from: Int, to: Int): String {
        val ls = lines(body)
        if (from !in ls.indices || to !in ls.indices || from == to) return body
        val l = ls.removeAt(from)
        ls.add(to, l)
        return ls.joinToString("\n")
    }

    /** The unchecked items as plain text, for a share: "Wago 221-413 – 20 db". */
    fun plain(title: String, body: String, kit: ListKit): String = buildString {
        if (title.isNotBlank()) append(title.trim()).append('\n')
        items(body, kit).filter { !it.done }.forEach { i ->
            append("☐ ").append(i.name)
            if (i.qty != null || i.unit != null) append(" – ").append(fmt(i.qty ?: 1.0)).append(i.unit?.let { " $it" } ?: "")
            if (i.note.isNotBlank()) append(" (").append(i.note).append(")")
            append('\n')
        }
    }.trimEnd()

    // ---- the view ------------------------------------------------------------------------------------------------

    fun categoryOf(i: ListItem, kit: ListKit, learned: Map<String, String> = emptyMap()): ListCategory =
        kit.category(i.cat) ?: kit.category(kit.categorize(i.name, learned)) ?: kit.fallback

    /**
     * Open items in sections, the checked ones in one last section (Listonic: checked items leave the list's flow).
     * CATEGORY: by the user's category order ([order], then the kit's), items in list order inside; ALPHA: A–Z;
     * MANUAL: the list's own order.
     */
    fun sections(items: List<ListItem>, kit: ListKit, sort: ListSort, order: List<String> = emptyList(),
                 learned: Map<String, String> = emptyMap(), hideDone: Boolean = false): List<ListSection> {
        val open = items.filter { !it.done }
        val out = mutableListOf<ListSection>()
        when (sort) {
            ListSort.CATEGORY -> {
                val rank = (order + kit.categories.map { it.id }).distinct().withIndex().associate { it.value to it.index }
                open.groupBy { categoryOf(it, kit, learned) }.entries
                    .sortedWith(compareBy({ rank[it.key.id] ?: Int.MAX_VALUE }, { it.key.label }))
                    .forEach { (c, its) -> out += ListSection(c, its) }
            }
            ListSort.ALPHA -> if (open.isNotEmpty()) out += ListSection(null, open.sortedBy { Notebook.fold(it.name) })
            ListSort.MANUAL -> if (open.isNotEmpty()) out += ListSection(null, open)
        }
        val done = items.filter { it.done }
        if (done.isNotEmpty() && !hideDone) out += ListSection(null, done, done = true)
        return out
    }

    fun totals(items: List<ListItem>): ListTotals {
        val priced = items.filter { it.price != null }
        fun cost(i: ListItem) = (i.price ?: 0.0) * (i.qty ?: 1.0)
        return ListTotals(items.count { !it.done }, items.count { it.done }, priced.sumOf(::cost),
            priced.count { !it.done }, priced.size, priced.filter { !it.done }.sumOf(::cost))
    }

    /** Categories set by hand anywhere in [bodies]: the next "Csirkemell" goes where the user put the last one. */
    fun learned(bodies: List<String>, kit: ListKit): Map<String, String> {
        val m = mutableMapOf<String, String>()
        bodies.forEach { b -> items(b, kit).forEach { i -> i.cat?.let { m[Notebook.fold(i.name)] = it } } }
        return m
    }

    /**
     * Suggestions for the add bar: items of the user's own lists ([bodies], most used first, with their last unit),
     * then the kit's items. An empty [query] gives the most used ones (Listonic's history-first one-tap add); items
     * open on [current] are marked [ListSuggestion.onList] with their quantity.
     */
    fun suggest(query: String, bodies: List<String>, current: List<ListItem>, kit: ListKit, limit: Int = 8): List<ListSuggestion> {
        data class H(var name: String, var unit: String?, var cat: String?, var uses: Int)
        val hist = linkedMapOf<String, H>()
        bodies.forEach { b ->
            if (isList(b)) items(b, kit).forEach { i ->
                val k = Notebook.fold(i.name)
                val h = hist.getOrPut(k) { H(i.name, i.unit, i.cat, 0) }
                h.uses++; h.name = i.name; if (i.unit != null) h.unit = i.unit; if (i.cat != null) h.cat = i.cat
            }
        }
        kit.items.forEach { it2 -> hist.getOrPut(Notebook.fold(it2.name)) { H(it2.name, it2.unit, it2.cat, 0) } }
        val open = current.filter { !it.done }.associateBy { Notebook.fold(it.name) }
        val q = Notebook.fold(query.trim())
        fun score(k: String): Int = when {
            q.isEmpty() -> 1
            k == q -> 4
            k.startsWith(q) -> 3
            k.split(Regex("[^\\p{L}\\p{N}]+")).any { it.startsWith(q) } -> 2
            q.length >= 3 && k.contains(q) -> 1
            else -> 0
        }
        return hist.entries.asSequence()
            .filter { (k, h) -> if (q.isEmpty()) h.uses > 0 && k !in open else score(k) > 0 }
            .sortedWith(compareByDescending<Map.Entry<String, H>> { score(it.key) }.thenByDescending { it.value.uses }.thenBy { it.key })
            .take(limit)
            .map { (k, h) -> ListSuggestion(h.name, h.unit, h.cat, h.uses, k in open, open[k]?.qty) }
            .toList()
    }
}
