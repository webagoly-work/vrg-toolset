package hu.vrg.mobile.kct

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// WP M65 round 2: the notification rules (Q5) and the Felderítés sweep (L2). Invented sample notifications only.

class NotifyProbeTest {
    private val viber = "com.viber.voip"
    private fun n(title: String, text: String = "szia", channel: String? = "messages", pkg: String = viber, at: Long = 0) =
        Incoming(pkg, channel, title, text, at)

    private val all = NotifyRule("a", viber, "Viber", sound = "vrg:csipp")
    private val calls = NotifyRule("b", viber, "Viber", channel = "calls", prefix = "HÍVÁS", loud = true)
    private val muteGroup = NotifyRule("c", viber, "Viber", sender = "Szomszédok", toWatch = false)
    private val boss = NotifyRule("d", viber, "Viber", sender = "Főnök", keyword = "sürgős", prefix = "!!", sound = "vrg:riaszto")

    @Test fun noRuleLeavesItAlone() {
        assertNull(NotifyRules.decide(listOf(all), n("x", pkg = "com.other")))
    }

    @Test fun theMostSpecificRuleWins() {
        val rules = listOf(all, calls, muteGroup, boss)
        assertEquals("a", NotifyRules.match(rules, n("Anna"))?.id)
        assertEquals("b", NotifyRules.match(rules, n("Anna", channel = "calls"))?.id)
        assertEquals("c", NotifyRules.match(rules, n("Szomszédok: Béla"))?.id)
        assertEquals("d", NotifyRules.match(rules, n("Főnök", "SÜRGŐS: hívj"))?.id)
        // keyword alone is not enough for the boss rule
        assertEquals("a", NotifyRules.match(rules, n("Anna", "sürgős"))?.id)
    }

    @Test fun anExceptionKeepsItOffTheWatch() {
        val a = assertNotNull(NotifyRules.decide(listOf(all, muteGroup), n("Szomszédok: Béla")))
        assertNull(a.watchTitle)
        assertFalse(a.rule.toWatch)
    }

    @Test fun prefixAndHiddenText() {
        val a = assertNotNull(NotifyRules.decide(listOf(calls.copy(showText = false)), n("Anna", "hívás", channel = "calls")))
        assertEquals("HÍVÁS · Anna", a.watchTitle)
        assertEquals(NotifyRules.HIDDEN_TEXT, a.watchText)
        val long = NotifyRules.decide(listOf(all), n("T".repeat(200), "x".repeat(1000)))!!
        assertEquals(NotifyRules.MAX_TITLE, long.watchTitle!!.length)
        assertEquals(NotifyRules.MAX_TEXT, long.watchText!!.length)
    }

    @Test fun disabledRulesDoNotMatch() {
        assertNull(NotifyRules.match(listOf(all.copy(enabled = false)), n("Anna")))
    }

    @Test fun rulesSurviveStorage() {
        val rules = listOf(all, calls, muteGroup, boss.copy(prefix = "a\tb\nc é%", sound = "uri:content://x/y?z=1&w=2"))
        assertEquals(rules, NotifyRules.decode(NotifyRules.encode(rules)))
        assertEquals(emptyList(), NotifyRules.decode(null))
        assertEquals(emptyList(), NotifyRules.decode("garbage\n\t\t"))
    }

    @Test fun dedupeDropsQuickRepeats() {
        val d = NotifyDedupe(3_000)
        assertTrue(d.fresh(n("A", at = 0)))
        assertFalse(d.fresh(n("A", at = 1_000)))
        assertTrue(d.fresh(n("A", "más", at = 1_500)))
        assertTrue(d.fresh(n("A", at = 5_000)))
    }

    @Test fun theNotificationFrameIsADataFrame() {
        val xml = NotifyXml.build(1, "Viber", viber, "Anna", "szia ]]> <b>", 1_795_000_000)
        val f = assertNotNull(Frame.decode(NotifyXml.frame(xml)))
        assertEquals("DATA", f.type)
        assertTrue(Kct.isSafe(NotifyXml.frame(xml)))
        assertTrue(String(f.payload, Charsets.UTF_8).contains("<msgId>1</msgId>"))
    }

    @Test fun queryIsOnlyANumber() {
        val f = assertNotNull(Frame.decode(Kct.query(42)))
        assertEquals("GET,42", Kct.outgoingBody(f))
        assertFailsWith<IllegalArgumentException> { Kct.query(-1) }
        assertFailsWith<IllegalArgumentException> { Kct.query(1000) }
    }

    @Test fun probeNotesRepliesAgainstTheOpenQuestion() {
        val p = Probe(listOf(0, 1, 2))
        assertEquals("GET,0", Kct.outgoingBody(Frame.decode(p.next()!!)!!))
        p.heard("GET,0,2502,2.024")
        assertNotNull(p.next()); p.heard("SET,14,0")           // something else the watch said meanwhile
        assertNotNull(p.next())                                // no answer to 2
        assertNull(p.next())
        p.heard("late")                                        // after the end: dropped
        assertTrue(p.finished)
        assertEquals(listOf(true, false, false), p.results.map { it.direct })
        assertEquals(listOf(true, true, false), p.results.map { it.answered })
        assertEquals("GET,0\tGET,0,2502,2.024\nGET,1\tSET,14,0\nGET,2\t—", p.report())
    }
}
