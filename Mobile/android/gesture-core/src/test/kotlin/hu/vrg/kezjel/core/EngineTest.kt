package hu.vrg.kezjel.core

import org.json.JSONObject
import java.io.File
import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class EngineTest {
    private val fixture: JSONObject by lazy {
        val path = System.getProperty("kezjel.fixture") ?: "../../gesture/fixtures/hands-v1.json"
        JSONObject(File(path).readText()).also { Replay.check(it, Replay.FIXTURE) }
    }

    private fun same(got: List<String>, want: List<String>) = got.size == want.size && want.indices.all { i ->
        when (want[i]) {
            "wheel:+" -> Regex("^wheel:[1-9]").containsMatchIn(got[i])
            "wheel:-" -> got[i].startsWith("wheel:-")
            else -> want[i] == got[i]
        }
    }

    /** Every case of the shared fixture, the same file Mobile/gesture/test.js replays through engine.js. */
    @Test fun fixtureReplaysLikeTheJsEngine() {
        val cases = fixture.getJSONArray("cases")
        assertTrue(cases.length() >= 20)
        val bad = ArrayList<String>()
        for (i in 0 until cases.length()) {
            val c = cases.getJSONObject(i)
            val want = c.getJSONObject("expect")
            val wantEv = List(want.getJSONArray("events").length()) { want.getJSONArray("events").getString(it) }
            val s = Replay.run(c)
            if (!same(s.events, wantEv) || s.move != want.getString("move")) {
                bad += "${c.getString("name")}: got ${s.events} move=${s.move}, want $wantEv move=${want.getString("move")}"
            }
        }
        assertTrue(bad.isEmpty(), bad.joinToString("\n"))
    }

    @Test fun calibrationRecoversTheTwoStrokes() {
        val r = V3(0.1f, 0.02f, 0.01f)
        val f = V3(0.01f, -0.05f, 0.12f)
        val m = assertNotNull(AxisMap.calibrated(r, f))
        val (rx, ry) = m.apply(r.x, r.y, r.z)
        val (fx, fy) = m.apply(f.x, f.y, f.z)
        assertTrue(abs(rx - r.len()) < 1e-4f && abs(ry) < 1e-4f, "right stroke → ($rx, $ry)")
        assertTrue(abs(fx) < 1e-4f && abs(fy + r.len()) < 1e-4f, "forward stroke → ($fx, $fy)")
        assertNull(AxisMap.calibrated(r, r * 2f), "parallel strokes give no map")
        assertNull(AxisMap.calibrated(V3(0.01f, 0f, 0f), f), "a tiny stroke gives no map")
    }

    @Test fun oneEuroIsStillWhenTheInputIs() {
        val f = OneEuro()
        var v = 0f
        for (i in 0..30) v = f.filter(0.5f, 1000L + i * 33)
        assertEquals(0.5f, v, 1e-6f)
        // A step is followed, not jumped to, and not overshot.
        val a = f.filter(0.6f, 2100)
        assertTrue(a > 0.5f && a < 0.6f)
    }

    @Test fun noHandNeverEmitsAnything() {
        val e = Engine()
        for (i in 0..60) {
            val s = e.step(null, 1000L + i * 33)
            assertTrue(s.events.isEmpty())
            assertEquals(Ink.NONE, s.feedback.ink)
            assertEquals(Glyph.NO_HAND, s.feedback.glyph)
        }
    }

    @Test fun inkAndGlyphFollowThePose() {
        assertEquals(Ink.POINTER, Engine.inkFor(Pose.POINT))
        assertEquals(Ink.PAUSE, Engine.inkFor(Pose.FIST))
        assertEquals(Ink.SCROLL, Engine.inkFor(Pose.TWO))
        assertEquals(Glyph.PINCH2, Engine.glyphFor(Pose.PINCH2))
    }
}
