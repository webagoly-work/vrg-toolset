package hu.vrg.mobile.core

import org.json.JSONObject
import java.io.File
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNull
import kotlin.test.assertTrue

// The same cases as shared/circle/test/circle-core.test.js, against the same fixture: the two twins must agree.
class CircleTest {
    private val fixture = File("../../../shared/circle/fixtures/clips-v1.json").readText()

    private fun ring(cx: Double, cy: Double, r: Double, n: Int = 40) = (0..n).map { i -> Pt(cx + r * cos(i.toDouble() / n * 2 * PI), cy + r * sin(i.toDouble() / n * 2 * PI)) }
    private fun ok(text: String) = assertIs<Circle.Parsed.Ok>(Circle.parse(text))

    @Test fun circleIsALasso() {
        val s = Circle.selection(ring(100.0, 100.0, 50.0), 1000.0, 800.0)
        assertEquals(SelKind.LASSO, s.kind)
        assertTrue(s.rect.x <= 44 && s.rect.w >= 112, s.rect.toString())
        assertTrue(Circle.pointInPolygon(100.0, 100.0, s.poly))
        assertFalse(Circle.pointInPolygon(200.0, 200.0, s.poly))
        val edge = Circle.selection(ring(5.0, 5.0, 40.0), 300.0, 300.0)
        assertEquals(0.0, edge.rect.x); assertEquals(0.0, edge.rect.y)
    }

    @Test fun underlineAndTap() {
        val line = Circle.selection(listOf(Pt(10.0, 300.0), Pt(200.0, 302.0), Pt(400.0, 299.0)), 800.0, 800.0)
        assertEquals(SelKind.LINE, line.kind)
        assertTrue(line.rect.h >= 28 && line.rect.w >= 390)
        val tap = Circle.selection(listOf(Pt(400.0, 400.0), Pt(401.0, 401.0)), 800.0, 800.0)
        assertEquals(SelKind.TAP, tap.kind); assertEquals(180.0, tap.rect.w)
        assertEquals(SelKind.TAP, Circle.selection(emptyList(), 10.0, 10.0).kind)
        assertEquals(SelKind.LINE, Circle.selection(listOf(Pt(0.0, 0.0), Pt(300.0, 0.0), Pt(300.0, 200.0)), 800.0, 800.0).kind, "an open hook is not a circle")
    }

    @Test fun wordsInReadingOrder() {
        val words = listOf(OcrWord("B", 60.0, 10.0, 80.0, 30.0), OcrWord("A", 10.0, 12.0, 50.0, 30.0), OcrWord("C", 10.0, 50.0, 40.0, 70.0), OcrWord("kint", 500.0, 500.0, 540.0, 520.0))
        val box = listOf(Pt(0.0, 0.0), Pt(100.0, 0.0), Pt(100.0, 100.0), Pt(0.0, 100.0))
        assertEquals("A B\nC", Circle.wordsIn(words, box))
        assertEquals(3, Circle.wordsIn(words, null).split("\n").size)
    }

    @Test fun cleanTextKindAndSearch() {
        assertEquals("villanyszerelés\n\nkész", Circle.cleanText("villany-\nszerelés  \r\n\n\n\n  kész​"))
        assertEquals("NYM-J\n3x1,5", Circle.cleanText("NYM-J\n3x1,5"))
        assertEquals("url", Circle.kindOf("https://varler.hu/a"))
        assertEquals("email", Circle.kindOf("info@example.com"))
        assertEquals("phone", Circle.kindOf("+36 30 123 4567"))
        assertEquals("number", Circle.kindOf("230 V"))
        assertEquals("text", Circle.kindOf("kábel"))
        assertEquals("https://duckduckgo.com/?q=Resi9%20C16%20kismegszak%C3%ADt%C3%B3", Circle.searchUrl("Resi9  C16\nkismegszakító", "ddg"))
        assertTrue(Circle.searchUrl("x", "evil.example").startsWith(Circle.ENGINES.getValue("google")))
        assertEquals("", Circle.searchUrl("   "))
        assertEquals("https://www.google.com/search?q=(a)!%20*~'", Circle.searchUrl("(a)! *~'"), "encodeURIComponent's unreserved set")
    }

    @Test fun fixtureParsesRoundTripsAndMerges() {
        val r = ok(fixture)
        assertEquals(2, r.bundle.clips.size); assertEquals(0, r.skipped)
        assertEquals("cfx2", r.bundle.clips[0].id); assertEquals(88, r.bundle.clips[0].conf); assertEquals("Gyártói oldal", r.bundle.clips[1].label)
        val again = ok(Circle.bundle("mobile", r.bundle.clips, "2026-12-05T10:00:00.000Z"))
        assertEquals(r.bundle.clips, again.bundle.clips)
        val extra = Circle.makeClip("új", platform = "vault", source = "paste", at = "2026-12-05T11:00:00.000Z", id = "cnew1")
        val m = Circle.merge(r.bundle.clips, listOf(extra, r.bundle.clips[0]))
        assertEquals(3, m.clips.size); assertEquals(1, m.added); assertEquals("cnew1", m.clips[0].id)
    }

    @Test fun parseRefusesAndSkips() {
        assertIs<Circle.Parsed.Bad>(Circle.parse("""{"format":"vrg-postit/1","version":1,"clips":[]}"""))
        assertTrue(assertIs<Circle.Parsed.Bad>(Circle.parse("""{"format":"vrg-circle-clips","version":2,"clips":[]}""")).err.contains("version"))
        assertIs<Circle.Parsed.Bad>(Circle.parse("nem json"))
        val j = JSONObject(fixture); j.getJSONArray("clips").put(JSONObject().put("id", "x"))
        val r = ok(j.toString())
        assertEquals(2, r.bundle.clips.size); assertEquals(1, r.skipped)
    }

    @Test fun makeClipFillsAndCaps() {
        val c = Circle.makeClip(" a \n", conf = 140, engine = "mlkit-latin", w = 10, h = 4, label = "  ")
        assertNull(Circle.check(c))
        assertEquals("a", c.text); assertEquals(100, c.conf); assertNull(c.label)
        assertTrue(c.id.startsWith("c") && c.id.length in 4..40)
        assertEquals(listOf(c), Circle.readStore(Circle.bundle("mobile", listOf(c))))
        assertEquals(emptyList(), Circle.readStore(null))
    }
}
