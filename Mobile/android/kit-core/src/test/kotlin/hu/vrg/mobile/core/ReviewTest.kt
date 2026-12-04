package hu.vrg.mobile.core

import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertIs
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// WP M74 Átnézés: the phone's rules, against the fixtures the PC's own tools made (Mobile/tests/fixtures/review-*.json: push.js wrote
// the item, relay-review.js the list, the body and the answer; tools/control/test/run.js checks them with the PC's validator).

class ReviewTest {
    private val repo = File(System.getProperty("vrg.repo") ?: "../..")
    private fun fx(name: String) = File(repo, "Mobile/tests/fixtures/$name").readText()
    private val itemFile = JSONObject(fx("review-item-v1.json"))
    private fun relay(type: String, payload: JSONObject) = JSONObject().put("v", 1).put("from", "relay").put("type", type).put("payload", payload).toString()
    private val nonce = "0123456789abcdef01234567"

    @Test fun theListFromTheFixture() {
        val n = ReviewMsgs.parse(fx("review-list-v1.json"))
        assertIs<ReviewNote.Listed>(n)
        val l = n.list
        assertTrue(l.ok && l.trusted)
        assertEquals(2, l.items.size)
        val d = l.items[0]
        assertEquals("decision", d.kind); assertEquals("Próba döntések", d.title); assertEquals(itemFile.getJSONObject("body").getString("sha256"), d.sha)
        assertEquals(listOf("FX-Q1", "FX-Q2"), d.decisions.map { it.id })
        assertEquals("A", d.decisions[0].defaultKey); assertEquals("B", d.decisions[1].defaultKey)
        assertEquals("Mehet a reggeli összefoglaló a telefonra?", d.decisions[0].question)
        assertEquals("held", d.answerOf("FX-Q1")?.state); assertEquals("B", d.answerOf("FX-Q1")?.option)
        assertEquals(1, d.open)                                  // FX-Q1 is answered (held), FX-Q2 open
        assertEquals("brief", l.items[1].kind); assertEquals(0, l.items[1].decisions.size)
        assertEquals(1, ReviewRules.openCount(l.items))
    }

    @Test fun theItemFileAndItsFormat() {
        val it = assertNotNull(ReviewMsgs.parseItemFile(itemFile))
        assertEquals("DECISIONS.md", it.source)
        assertNull(ReviewMsgs.parseItemFile(JSONObject(itemFile.toString()).put("version", 2)))
        assertNull(ReviewMsgs.parseItemFile(JSONObject(itemFile.toString()).put("format", "vrg-review-thing")))
        // a decision with a single option or a bad id is dropped, not trusted
        val bad = JSONObject(itemFile.toString())
        bad.getJSONArray("decisions").getJSONObject(0).put("id", "../x")
        assertEquals(1, ReviewMsgs.parseItemFile(bad)?.decisions?.size)
    }

    @Test fun theBodyAndTheAnswerAndTheRest() {
        val b = ReviewMsgs.parse(fx("review-body-v1.json"))
        assertIs<ReviewNote.Body>(b)
        assertTrue(b.body.ok); assertTrue(b.body.md.startsWith("# Próba döntések")); assertEquals(itemFile.getJSONObject("body").getString("sha256"), b.body.sha)
        val a = ReviewMsgs.parse(relay("review.answered", JSONObject().put("ok", false).put("code", 409).put("reason", "A szöveg azóta megváltozott")))
        assertIs<ReviewNote.Answered>(a); assertFalse(a.result.ok); assertEquals(409, a.result.code)
        val added = ReviewMsgs.parse(relay("review", JSONObject().put("id", "ri-20261204-0700-x-abc123").put("kind", "brief").put("title", "Új")))
        assertIs<ReviewNote.Added>(added); assertEquals("Új", added.item.title)
        assertNull(ReviewMsgs.parse(relay("review", JSONObject().put("id", "../etc"))))
        val br = ReviewMsgs.parse(relay("review.browse", JSONObject().put("ok", true).put("root", "go").put("rel", "")
            .put("dirs", org.json.JSONArray()).put("files", org.json.JSONArray().put(JSONObject().put("name", "GO-MAIN.md").put("bytes", 9000)))))
        assertIs<ReviewNote.Browsed>(br); assertEquals("GO-MAIN.md", br.result.files.single().name)
        assertNull(ReviewMsgs.parse(JSONObject(fx("review-list-v1.json")).put("from", "phone").toString()))
    }

    @Test fun answersAreBuiltOnlyInTheRelaysShape() {
        val sha = itemFile.getJSONObject("body").getString("sha256")
        val ok = QueuedAnswer(itemFile.getString("id"), sha, "FX-Q2", "B", "  csak hétköznap " + "x".repeat(300), nonce, 1L)
        val raw = assertNotNull(ReviewMsgs.answer(ok))
        val p = JSONObject(raw).getJSONObject("payload")
        assertEquals("review.answer", JSONObject(raw).getString("type")); assertEquals("relay", JSONObject(raw).getString("to"))
        assertEquals(200, p.getString("note").length); assertTrue(p.getString("note").startsWith("csak"))
        assertNull(ReviewMsgs.answer(ok.copy(option = "G")))
        assertNull(ReviewMsgs.answer(ok.copy(itemSha = "abc")))
        assertNull(ReviewMsgs.answer(ok.copy(nonce = "short")))
        assertNull(ReviewMsgs.answer(ok.copy(item = "ri-../x")))
        assertNull(ReviewMsgs.request("docs", "../CLAUDE.md")); assertNull(ReviewMsgs.request("docs", "a.txt")); assertNull(ReviewMsgs.browse("docs", ".git"))
        assertNotNull(ReviewMsgs.request("go", "GO-MAIN.md"))
        assertEquals("0001ff" + "00".repeat(9), ReviewRules.nonce(byteArrayOf(0, 1, -1) + ByteArray(13)))
    }

    @Test fun theOfflineQueueAndStaleAnswers() {
        val items = (ReviewMsgs.parse(fx("review-list-v1.json")) as ReviewNote.Listed).list.items
        val d = items[0]
        var q = ReviewQueue()
        q = q.add(QueuedAnswer(d.id, d.sha, "FX-Q2", "A", "", nonce, 1))
        q = q.add(QueuedAnswer(d.id, d.sha, "FX-Q2", "C", "", nonce.reversed(), 2))      // the last word counts
        assertEquals(listOf("C"), q.answers.map { it.option })
        q = q.add(QueuedAnswer(d.id, "f".repeat(64), "FX-Q1", "A", "", "abcdefabcdefabcdef", 3))  // read an older text
        q = q.add(QueuedAnswer("ri-20261204-0000-gone-000000", d.sha, "FX-Q1", "A", "", "1234567890abcdef", 4))
        val back = ReviewQueue.fromJson(q.toJson())
        assertEquals(q, back)
        val (keep, stale) = back.prune(items)
        assertEquals(listOf("FX-Q2"), keep.answers.map { it.decision })
        assertEquals(2, stale.size)
        assertEquals(0, keep.done(nonce.reversed()).answers.size)
        assertEquals(ReviewQueue(), ReviewQueue.fromJson("not json"))
        assertTrue(ReviewRules.stateLine(keep.of(d.id, "FX-Q2"), null)!!.contains("elküldésre vár"))
        assertTrue(ReviewRules.stateLine(null, d.answerOf("FX-Q1"))!!.contains("rögzítve"))
        assertNull(ReviewRules.stateLine(null, null))
    }

    @Test fun mergeKeepsTheCacheAndGroupsByDay() {
        val items = (ReviewMsgs.parse(fx("review-list-v1.json")) as ReviewNote.Listed).list.items
        val old = items[1].copy(id = "ri-20261101-0700-old-000000", at = "2026-11-01T06:00:00.000Z")
        val merged = ReviewRules.merge(listOf(old, items[0].copy(title = "régi cím")), items)
        assertEquals(listOf(items[0].id, items[1].id, old.id), merged.map { it.id })
        assertEquals("Próba döntések", merged[0].title)                      // the PC's fresh word wins
        assertEquals(2, ReviewRules.merge(listOf(old), items, archived = setOf(old.id)).size)
        assertEquals(3, ReviewRules.merge(listOf(old), items, archived = setOf(old.id), withArchived = true).size)
        val z = ZoneId.of("Europe/Budapest")
        assertEquals("Ma", ReviewRules.group(items[0].at, LocalDate.of(2026, 12, 4), z))
        assertEquals("Tegnap", ReviewRules.group(items[0].at, LocalDate.of(2026, 12, 5), z))
        assertEquals("Korábban", ReviewRules.group("nem dátum", LocalDate.of(2026, 12, 5), z))
        assertEquals("Döntés", ReviewRules.kindLabel("decision")); assertEquals("Összefoglaló", ReviewRules.kindLabel("brief"))
    }
}
