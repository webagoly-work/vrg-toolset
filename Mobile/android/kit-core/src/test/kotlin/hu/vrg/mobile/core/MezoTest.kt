package hu.vrg.mobile.core

import org.json.JSONObject
import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// WP M75 Mező: the phone's rules. The mirror is the fixture the board's own builder made (Mobile/tests/fixtures/mezo-mirror-v1.json,
// checked against the live relay by Mobile/tests/relay-mezo.js), so the Kotlin parser and the board agree on the fields.

class MezoTest {
    private val repo = File(System.getProperty("vrg.repo") ?: "../..")
    private val fx = JSONObject(File(repo, "Mobile/tests/fixtures/mezo-mirror-v1.json").readText())
    private fun relay(type: String, payload: JSONObject) = JSONObject().put("v", 1).put("from", "relay").put("type", type).put("payload", payload).toString()

    @Test fun theMirrorFromTheFixture() {
        val n = MezoMsgs.parse(relay("mezo", JSONObject().put("ok", true).put("on", true).put("mirror", fx)))
        assertIs<MezoNote.Mirror>(n)
        assertTrue(n.view.ok && n.view.on)
        val m = assertNotNull(n.view.mirror)
        assertEquals(MezoRules.TRIAGE, m.counts.map { it.first })
        assertEquals(2, m.counts.first { it.first == "blocked" }.second)
        assertEquals(2, m.look)
        assertEquals(listOf("session", "link", "session", "link", "session"), m.top.map { it.kind })
        assertEquals("alert", m.top[0].ink); assertEquals(41, m.top[0].contextPct); assertEquals(4, m.top[1].turns)
        val d = m.decisions.single()
        assertEquals("link:5f0c2a91-7b1e", d.id); assertEquals("link", d.kind); assertEquals("4e6fb0ce6b6e", d.sha)
        assertEquals("A", d.defaultKey)
        assertFalse(d.acts("A")); assertTrue(d.acts("B")); assertTrue(d.acts("C"))
        val pf = assertNotNull(m.preflight)
        assertEquals("go-mobile", pf.pack); assertEquals("TARTÁS", MezoRules.verdict(pf.verdict)); assertEquals(listOf("go", "warn"), pf.checks.map { it.state })
        assertEquals("Éjszaka fut: 12/12 rész.", MezoRules.nightLine(m.night))
        assertTrue(MezoRules.containLine(m.contain[0]).endsWith("a javítás a PC-n vár átnézésre."))
    }

    @Test fun aLaunchOfferIsADecisionWithBAsTheDefault() {
        val mirror = JSONObject(fx.toString())
        mirror.getJSONArray("decisions").put(JSONObject("""{"id":"launch:0a1b2c3d4e5f","sha":"aaaaaaaaaaaa","title":"GO MOBILE","state":"offer",
            "hu":"INDÍTÁSRA VÁR","why":"main · 12 szó","question":"Indítsam ezt a csomagot a PC-n?",
            "options":[{"key":"A","hu":"Indítsd"},{"key":"B","hu":"Még ne","default":true},{"key":"C","hu":"Vond vissza"}],
            "checks":[{"id":"dirty","state":"warn","hu":"3 változás"},{"id":"x","state":"bogus","hu":"?"}]}"""))
        val m = assertNotNull(MezoMsgs.parseMirror(mirror))
        val d = m.decisions.first { it.kind == "launch" }
        assertEquals("B", d.defaultKey)
        assertTrue(d.acts("A")); assertFalse(d.acts("B")); assertFalse(d.acts("C"))
        assertEquals(listOf("dirty"), d.checks.map { it.id }, "an unknown check state is dropped")
        assertEquals(listOf(d), MezoRules.fresh(setOf("link:5f0c2a91-7b1e"), m))
        assertTrue(MezoRules.silent(d, 23)); assertFalse(MezoRules.silent(d, 14))
        assertFalse(MezoRules.silent(m.decisions.first { it.kind == "link" }, 3), "a blocked session rings at night")
    }

    @Test fun anotherFormatOrVersionIsNotParsed() {
        assertNull(MezoMsgs.parseMirror(JSONObject(fx.toString()).put("version", 2)))
        assertNull(MezoMsgs.parseMirror(JSONObject(fx.toString()).put("format", "vrg-mezo-mirro")))
        val n = MezoMsgs.parse(relay("mezo", JSONObject().put("ok", true).put("on", true).put("mirror", JSONObject(fx.toString()).put("version", 2))))
        assertIs<MezoNote.Mirror>(n)
        assertFalse(n.view.ok); assertTrue(n.view.reason!!.contains("ismeretlen"))
    }

    @Test fun badDecisionsAreDropped() {
        val mirror = JSONObject(fx.toString())
        mirror.getJSONArray("decisions").put(JSONObject("""{"id":"link:../x","sha":"aaaaaaaaaaaa","options":[{"key":"A","hu":"x"}]}"""))
            .put(JSONObject("""{"id":"launch:0a1b2c3d4e5f","sha":"short","options":[{"key":"A","hu":"x"}]}"""))
            .put(JSONObject("""{"id":"launch:0a1b2c3d4e5f","sha":"aaaaaaaaaaaa","options":[{"key":"D","hu":"x"}]}"""))
        assertEquals(1, MezoMsgs.parseMirror(mirror)!!.decisions.size)
    }

    @Test fun theRelaySaysOffOrUntrusted() {
        val off = MezoMsgs.parse(relay("mezo", JSONObject().put("ok", false).put("on", false).put("reason", "--mezo kell")))
        assertIs<MezoNote.Mirror>(off); assertFalse(off.view.on); assertEquals("--mezo kell", off.view.reason)
        val un = MezoMsgs.parse(relay("mezo", JSONObject().put("ok", false).put("trusted", false).put("reason", "Párosítás kell")))
        assertIs<MezoNote.Mirror>(un); assertFalse(un.view.trusted)
        assertNull(MezoMsgs.parse(JSONObject(relay("mezo", JSONObject())).put("from", "phone").toString()), "only the relay speaks")
    }

    @Test fun answersAndTheirShape() {
        val msg = JSONObject(MezoMsgs.answer("link:5f0c2a91-7b1e", "4e6fb0ce6b6e", "B", "  állj meg  ")!!)
        assertEquals("mezo.answer", msg.getString("type")); assertEquals("relay", msg.getString("to"))
        val p = msg.getJSONObject("payload")
        assertEquals("B", p.getString("choice")); assertEquals("állj meg", p.getString("note"))
        assertFalse(JSONObject(MezoMsgs.answer("launch:0a1b2c3d4e5f", "4e6fb0ce6b6e", "A")!!).getJSONObject("payload").has("note"))
        assertEquals(200, JSONObject(MezoMsgs.answer("link:5f0c2a91-7b1e", "4e6fb0ce6b6e", "A", "x".repeat(500))!!).getJSONObject("payload").getString("note").length)
        assertNull(MezoMsgs.answer("link:5f0c2a91-7b1e", "4e6fb0ce6b6e", "D"))
        assertNull(MezoMsgs.answer("rm -rf:aaaaaaaa", "4e6fb0ce6b6e", "A"))
        assertNull(MezoMsgs.answer("link:5f0c2a91-7b1e", "XYZ", "A"))
        assertEquals("mezo.mirror", JSONObject(MezoMsgs.mirror()).getString("type"))
    }

    @Test fun anAnsweredChangedCarriesTheNewSha() {
        val n = MezoMsgs.parse(relay("mezo.answered", JSONObject("""{"ok":false,"id":"link:5f0c2a91-7b1e","choice":"B","applied":false,
            "err":"changed","sha":"0123456789ab","hu":"A helyzet közben változott: frissítsd a tükröt."}""")))
        assertIs<MezoNote.Answered>(n)
        val a = n.result
        assertFalse(a.ok); assertEquals("changed", a.err); assertEquals("0123456789ab", a.sha)
        assertTrue(MezoRules.answerLine(a).endsWith("Frissítve: nézd meg újra."))
        val ok = (MezoMsgs.parse(relay("mezo.answered", JSONObject("""{"ok":true,"id":"launch:0a1b2c3d4e5f","choice":"A","applied":true,"hu":"Elindult a PC-n: t1."}""")))
            as MezoNote.Answered).result
        assertEquals("Alkalmazva. Elindult a PC-n: t1.", MezoRules.answerLine(ok))
    }
}
