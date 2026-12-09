package hu.vrg.mobile.core

import org.json.JSONObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Tokenek (WP M76): the relay's `tokens` answer as relay-tokens.js writes it, the number formats, and the summary line
// the home widget reads from a file.

class TokensTest {
    private val answer = """
        {"v":1,"from":"relay","type":"tokens","payload":{"ok":true,"on":true,"at":1765290600000,"day":"2026-12-09","rate":400,
         "today":{"tokens":{"input":1110,"output":1250,"cacheWrite":1000,"cacheRead":9000,"total":12360},"usd":0.0296,"huf":12,
                  "sessions":2,"hours":[0,0,0,0,0,0,0,0,0,5150,2000,0,0,0,0,5210,0,0,0,0,0,0,0,0],"models":["opus-5-5","sonnet-5-5"]},
         "sessions":[
          {"id":"A:11111111","account":"A","model":"opus-5-5","project":"myrepo","worktree":"","branch":"main","title":"Első",
           "live":true,"turns":3,"tokens":{"total":9000,"output":250},"cost":{"usd":0.02,"huf":8},
           "context":{"used":410000,"window":1000000,"pct":41},"pending":"Bash","updated":"2026-12-09T14:20:00Z"},
          {"id":"B:aaaaaaaa","account":"B","model":"sonnet","project":"x","live":false,"tokens":{"total":5},"context":{"pct":12.5}},
          {"id":"/etc/passwd","account":"A"}
         ]}}
    """.trimIndent()

    @Test fun parsesTheRelaysAnswer() {
        val r = assertNotNull(TokensMsgs.parse(answer))
        assertTrue(r.ok && r.on && r.trusted)
        val d = assertNotNull(r.today)
        assertEquals("2026-12-09", d.day)
        assertEquals(12360, d.tokens.total)
        assertEquals(1250, d.tokens.output)
        assertEquals(12, d.huf)
        assertEquals(2, d.sessions)
        assertEquals(24, d.hours.size)
        assertEquals(5210, d.hours[15])
        assertEquals(listOf("opus-5-5", "sonnet-5-5"), d.models)
        assertEquals(2, r.sessions.size, "a session id that is not account:hex is dropped")
        val s = r.sessions[0]
        assertEquals("A:11111111", s.id)
        assertEquals(41.0, s.contextPct)
        assertEquals("Bash", s.pending)
        assertTrue(s.live)
        assertNull(r.sessions[1].pending)
    }

    @Test fun refusalsAndOtherMessages() {
        val off = TokensMsgs.parse("""{"from":"relay","type":"tokens","payload":{"ok":false,"on":false,"reason":"ki"}}""")!!
        assertFalse(off.ok); assertFalse(off.on); assertNull(off.today); assertEquals("ki", off.reason)
        val untrusted = TokensMsgs.parse("""{"from":"relay","type":"tokens","payload":{"ok":false,"trusted":false}}""")!!
        assertFalse(untrusted.trusted)
        assertNull(TokensMsgs.parse("""{"from":"relay","type":"sys","payload":{"ok":true}}"""))
        assertNull(TokensMsgs.parse("""{"from":"phone","type":"tokens","payload":{"ok":true}}"""), "only the relay answers")
        assertNull(TokensMsgs.parse("nem json"))
    }

    @Test fun theAskGoesToTheRelay() {
        val m = JSONObject(TokensMsgs.list())
        assertEquals("tokens.list", m.getString("type"))
        assertEquals("relay", m.getString("to"))
        assertEquals("phone", m.getString("from"))
    }

    @Test fun formats() {
        assertEquals("950", Tokens.compact(950))
        assertEquals("12,4 e", Tokens.compact(12_400))
        assertEquals("3,2 M", Tokens.compact(3_200_000))
        assertEquals("125 M", Tokens.compact(125_000_000))
        assertEquals("1,25 Mrd", Tokens.compact(1_250_000_000))
        assertEquals("3 250 Ft", Tokens.forint(3250))
        assertEquals("12 Ft", Tokens.forint(12))
        assertEquals("1 234 567 Ft", Tokens.forint(1_234_567))
        assertEquals("$0.03", Tokens.dollars(0.0296))
        assertEquals("$12", Tokens.dollars(12.3))
        assertEquals("41%", Tokens.percent(41.0))
        assertEquals("4,5%", Tokens.percent(4.5))
        assertEquals("most", Tokens.age(20_000))
        assertEquals("3 perce", Tokens.age(3 * 60_000L))
        assertEquals("2 órája", Tokens.age(125 * 60_000L))
    }

    @Test fun cacheHitAndBars() {
        val c = TokenCount(100, 50, 100, 800)
        assertEquals(0.8, c.cacheHit!!, 1e-9)
        assertNull(TokenCount(0, 10, 0, 0).cacheHit)
        val bars = Tokens.bars(List(24) { if (it == 9) 200L else if (it == 10) 100L else 0L })
        assertEquals(1f, bars[9]); assertEquals(0.5f, bars[10]); assertEquals(0f, bars[0])
        assertEquals(List(24) { 0f }, Tokens.bars(emptyList()))
    }

    @Test fun summaryRoundTripAndAge() {
        val r = TokensMsgs.parse(answer)!!
        val now = 1_765_290_600_000L
        val s = assertNotNull(Tokens.summary(r, now))
        assertEquals(12360, s.total); assertEquals(1, s.live); assertEquals(41.0, s.fullestPct)
        val back = assertNotNull(Tokens.Summary.decode(s.encode(), now + 60_000))
        assertEquals(s, back)
        assertEquals("12,4 e token · ~12 Ft", back.headline())
        assertEquals("1 fut · kontextus 41% · 1 perce", back.detail(now + 60_000))
        assertFalse(back.stale(now + 60_000))
        assertTrue(back.stale(now + Tokens.STALE_MS + 1))
        assertNull(Tokens.Summary.decode(s.encode(), now + Tokens.MAX_AGE_MS + 1), "a day-old summary is not shown")
        assertNull(Tokens.Summary.decode("1|2|3", now))
        assertNull(Tokens.Summary.decode(null, now))
        assertNull(Tokens.summary(TokensMsgs.parse("""{"from":"relay","type":"tokens","payload":{"ok":false}}""")!!, now), "a refusal keeps the last good summary")
        val idle = Tokens.Summary(now, 5, 1, 0.01, 3, 0, null)
        assertEquals("3 munkamenet ma · most", idle.detail(now))
    }
}
