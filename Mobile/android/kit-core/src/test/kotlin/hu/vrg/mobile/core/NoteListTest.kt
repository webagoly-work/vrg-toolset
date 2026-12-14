package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull

// VRG Jegyzetek · Listák (WP M78): the list rules against Notes/test/list-cases.json, the cases the Desktop page's
// Notes/lib/notelist.js passes too (node --test Notes/test/*.test.js), with the real Notes/catalog/listkit.json.
class NoteListTest {
    private val repo = File(System.getProperty("vrg.repo") ?: "../../..")
    private val kit = ListKit.parse(File(repo, "Notes/catalog/listkit.json").readText())
    private val cases = JSONObject(File(repo, "Notes/test/list-cases.json").readText())

    private fun each(k: String, f: (JSONObject) -> Unit) { val a = cases.getJSONArray(k); for (i in 0 until a.length()) f(a.getJSONObject(i)) }
    private fun num(o: JSONObject, k: String): Double? = if (o.has(k) && !o.isNull(k)) o.getDouble(k) else null
    private fun str(o: JSONObject, k: String): String? = if (o.has(k) && !o.isNull(k)) o.getString(k) else null
    private fun map(o: JSONObject?): Map<String, String> = o?.keys()?.asSequence()?.associateWith { o.getString(it) } ?: emptyMap()

    /** Only the fields that are set, as the cases write them. */
    private fun only(i: ListItem): Map<String, Any> = buildMap {
        put("name", i.name)
        i.qty?.let { put("qty", it) }; i.unit?.let { put("unit", it) }; i.price?.let { put("price", it) }
        i.cat?.let { put("cat", it) }; if (i.note.isNotEmpty()) put("note", i.note)
    }
    private fun expected(o: JSONObject): Map<String, Any> = buildMap {
        put("name", o.getString("name"))
        num(o, "qty")?.let { put("qty", it) }; str(o, "unit")?.let { put("unit", it) }; num(o, "price")?.let { put("price", it) }
        str(o, "cat")?.let { put("cat", it) }; str(o, "note")?.let { put("note", it) }
    }

    @Test fun parse() = each("parse") { c -> assertEquals(expected(c.getJSONObject("out")), only(NoteList.parse(c.getString("in"), kit)), c.getString("in")) }

    @Test fun line() = each("line") { c ->
        val o = c.getJSONObject("in")
        val i = ListItem(-1, o.optBoolean("done"), o.getString("name"), num(o, "qty"), str(o, "unit"), num(o, "price"), str(o, "cat"), o.optString("note"))
        assertEquals(c.getString("out"), NoteList.line(i))
    }

    @Test fun roundTrip() = each("parse") { c ->
        val a = NoteList.parse(c.getString("in"), kit)
        assertEquals(only(a), only(NoteList.parse(NoteList.line(a).substring(6), kit)), c.getString("in"))
    }

    @Test fun categorize() = each("categorize") { c -> assertEquals(c.getString("out"), kit.categorize(c.getString("in"), map(c.optJSONObject("learned"))), c.getString("in")) }

    @Test fun isList() = each("isList") { c -> assertEquals(c.getBoolean("out"), NoteList.isList(c.getString("in")), c.getString("in")) }

    @Test fun add() = each("add") { c ->
        val r = NoteList.add(c.getString("body"), c.getString("text"), kit, map(c.optJSONObject("learned")))
        if (c.isNull("out")) assertNull(r)
        else {
            assertEquals(c.getString("out"), r!!.body, c.getString("text"))
            assertEquals(c.getBoolean("merged"), r.merged, c.getString("text"))
        }
    }

    @Test fun step() = each("step") { c -> assertEquals(c.getString("out"), NoteList.step(c.getString("body"), c.getInt("line"), c.getInt("dir"), kit)) }

    @Test fun clearDone() = each("clearDone") { c -> assertEquals(c.getString("out"), NoteList.clearDone(c.getString("body"), kit)) }

    @Test fun sections() = each("sections") { c ->
        val sort = when (c.getString("sort")) { "alpha" -> ListSort.ALPHA; "manual" -> ListSort.MANUAL; else -> ListSort.CATEGORY }
        val order = c.getJSONArray("order").let { a -> (0 until a.length()).map { a.getString(it) } }
        val got = NoteList.sections(NoteList.items(c.getString("body"), kit), kit, sort, order, hideDone = c.optBoolean("hideDone"))
            .map { s -> listOf(if (s.done) "kesz" else s.cat?.id ?: "") + s.items.map { it.name } }
        val want = c.getJSONArray("out").let { a -> (0 until a.length()).map { i -> a.getJSONArray(i).let { r -> (0 until r.length()).map { r.getString(it) } } } }
        assertEquals(want, got, c.getString("sort"))
    }

    @Test fun totals() = each("totals") { c ->
        val t = NoteList.totals(NoteList.items(c.getString("body"), kit))
        val o = c.getJSONObject("out")
        assertEquals(o.getInt("open"), t.open); assertEquals(o.getInt("done"), t.done)
        assertEquals(o.getDouble("sum"), t.sum); assertEquals(o.getInt("priced"), t.priced); assertEquals(o.getDouble("openSum"), t.openSum)
    }

    @Test fun suggest() = each("suggest") { c ->
        val bodies = c.getJSONArray("bodies").let { a -> (0 until a.length()).map { a.getString(it) } }
        val s = NoteList.suggest(c.getString("query"), bodies, NoteList.items(c.getString("current"), kit), kit)
        val want = c.getJSONArray("out").let { a -> (0 until a.length()).map { a.getString(it) } }
        assertEquals(want, s.map { it.name }, c.getString("query"))
        c.optJSONArray("onList")?.let { a -> assertEquals((0 until a.length()).map { a.getBoolean(it) }, s.map { it.onList }) }
    }

    @Test fun smallEdits() {
        val b = "# Lista\n- [ ] Tej · 2 l\n- [ ] Kenyér"
        assertEquals("# Lista\n- [x] Tej · 2 l\n- [ ] Kenyér", NoteList.toggle(b, 1, kit))
        assertEquals("# Lista\n- [ ] Tej · 2 l", NoteList.remove(b, 2, kit))
        assertEquals("# Lista\n- [ ] Kenyér\n- [ ] Tej · 2 l", NoteList.move(b, 2, 1))
        assertEquals("# Lista\n- [x] Tej · 2 l\n- [x] Kenyér", NoteList.setAll(b, true, kit))
        assertEquals(b, NoteList.toggle(b, 0, kit), "a heading is not an item")
        assertEquals("Bolt\n☐ Tej – 2 l", NoteList.plain("Bolt", NoteList.toggle(b, 2, kit), kit))
    }

    @Test fun refusesUnknownFormat() {
        assertFailsWith<IllegalArgumentException> { ListKit.parse(JSONObject().put("format", "x").put("version", 1).toString()) }
        assertFailsWith<IllegalArgumentException> { ListKit.parse(JSONObject().put("format", "vrg-listkit").put("version", 2).toString()) }
    }

    @Suppress("unused") private val keepImport = JSONArray()
}
