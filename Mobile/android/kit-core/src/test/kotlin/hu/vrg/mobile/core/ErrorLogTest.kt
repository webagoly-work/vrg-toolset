package hu.vrg.mobile.core

import org.json.JSONObject
import java.net.URLDecoder
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class ErrorLogTest {
    private val zone = ZoneId.of("Europe/Budapest")
    private val t0 = 1_800_000_000_000L
    private fun e(at: Long, msg: String = "a hálózat nem elérhető (2)", code: String = "dict.service.2", feature: String = "notes", kind: ErrKind = ErrKind.RECOGNIZER) =
        ErrorLog.entry(at, feature, kind, code, msg, "0.9.412", "Xiaomi 23129RAA4G · Android 15 (35)")

    @Test fun theSignatureIgnoresWhatChangesBetweenRepeats() {
        val a = e(t0, "Timeout after 5012 ms at /data/user/0/hu.vrg.mobile/files/x.json (id 3fa9c2e7b1)")
        val b = e(t0 + 1, "Timeout after 4870 ms at /data/user/0/hu.vrg.mobile/files/y.json (id 99aa00ffee)")
        assertEquals(a.sig, b.sig)
        assertNotEquals(a.sig, e(t0, "Timeout after 5012 ms", code = "other").sig, "another code is another error")
        assertNotEquals(a.sig, e(t0, "Something else entirely").sig, "another message is another error")
        assertNotEquals(a.sig, e(t0, a.message, feature = "sketch").sig, "another feature is another error")
        assertTrue(a.sig.startsWith("notes:recognizer:dict.service.2:"))
        assertEquals(8, a.sig.substringAfterLast(':').length)
        assertEquals("Timeout after # ms at <path> (id <id>)", ErrorLog.normalize(a.message))
        assertEquals("811c9dc5", ErrorLog.hash8(""), "FNV-1a offset basis")
        assertEquals("e40c292c", ErrorLog.hash8("a"), "FNV-1a 32 of 'a'")
    }

    @Test fun entriesAreBoundedAndTheRingKeepsTheNewest() {
        val long = ErrorLog.entry(t0, "", ErrKind.FAILURE, "", "x".repeat(1000), "v", "d", "y".repeat(5000))
        assertEquals("app", long.feature)
        assertEquals("?", long.code)
        assertEquals(ErrorLog.MAX_MESSAGE, long.message.length)
        assertEquals(ErrorLog.MAX_TRACE, long.trace.length)
        var log = emptyList<ErrEntry>()
        repeat(ErrorLog.CAPACITY + 25) { log = ErrorLog.add(log, e(t0 + it)) }
        assertEquals(ErrorLog.CAPACITY, log.size)
        assertEquals(t0 + 25, log.first().at)
    }

    @Test fun theFileRoundTripsAndRefusesForeignFormats() {
        val log = listOf(e(t0), ErrorLog.entry(t0 + 5, "app", ErrKind.CRASH, "IllegalStateException", "boom", "0.9.412", "d", "java.lang.IllegalStateException: boom\nat hu.vrg.X.y(X.kt:1)"))
        val text = ErrorLog.write(log)
        val head = JSONObject(text.lineSequence().first())
        assertEquals("vrg-errlog", head.getString("format"))
        assertEquals(1, head.getInt("version"))
        assertEquals(log, ErrorLog.read(text))
        assertEquals(log + e(t0 + 9), ErrorLog.read(text + ErrorLog.line(e(t0 + 9)) + "\n"), "appended lines are read")
        assertEquals(log, ErrorLog.read(text + "not json\n{\"kind\":\"nope\"}\n"), "a torn last line (crash mid-write) is skipped")
        assertTrue(ErrorLog.read(text.replaceFirst("\"version\":1", "\"version\":2")).isEmpty(), "a newer version is not guessed at")
        assertTrue(ErrorLog.read("""{"format":"vrg-postit/1"}""" + "\n" + ErrorLog.line(e(t0))).isEmpty())
        assertTrue(ErrorLog.read("").isEmpty())
    }

    @Test fun threeInSixtySecondsAsksOnceThenStaysQuiet() {
        val s = ErrSettings()
        val sig = e(t0).sig
        var log = listOf(e(t0), e(t0 + 20_000))
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 20_000, s, emptyMap()), "two is not a repeat yet")
        log = log + e(t0 + 59_000)
        assertTrue(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s, emptyMap()), "the third within 60 s")
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 61_000, s, emptyMap()), "at 61 s the first fell out of the window")
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s, mapOf(sig to t0 + 1000)), "asked a minute ago: quiet")
        assertTrue(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s, mapOf(sig to t0 + 59_000 - 31 * 60_000L)), "quiet time over")
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s.copy(on = false), emptyMap()), "switched off")
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s.copy(muted = setOf(sig)), emptyMap()), "muted")
        assertFalse(ErrorLog.shouldAsk(log, sig, t0 + 59_000, s.copy(threshold = 4), emptyMap()), "the threshold is a setting")
        assertTrue(ErrorLog.shouldAsk(log.take(2), sig, t0 + 20_000, s.copy(threshold = 1), emptyMap()), "clamped up to 2, and 2 are there")
        val other = log + e(t0 + 59_500, code = "dict.dialog.102")
        assertFalse(ErrorLog.shouldAsk(other, other.last().sig, t0 + 59_500, s, emptyMap()), "different errors never add up")
    }

    @Test fun aCrashLoopIsAskedAboutAtTheNextStart() {
        val c = { at: Long -> ErrorLog.entry(at, "app", ErrKind.CRASH, "NullPointerException", "x is null", "v", "d") }
        val log = listOf(c(t0), c(t0 + 8_000), c(t0 + 16_000))
        assertEquals(log[0].sig, ErrorLog.crashLoop(log, t0 + 20_000, ErrSettings(), emptyMap()))
        assertNull(ErrorLog.crashLoop(log.take(2), t0 + 20_000, ErrSettings(), emptyMap()), "two crashes are not a loop")
        assertNull(ErrorLog.crashLoop(log, t0 + 60 * 60_000L, ErrSettings(), emptyMap()), "an old loop does not ask again at every start")
        assertNull(ErrorLog.crashLoop(log, t0 + 20_000, ErrSettings(), mapOf(log[0].sig to t0 + 17_000)))
    }

    @Test fun settingsRoundTripAndClamp() {
        val s = ErrSettings(on = false, threshold = 5, windowSec = 120, quietMin = 10, shots = false, muted = setOf("a:b:c:d"))
        assertEquals(s, ErrorLog.readSettings(ErrorLog.writeSettings(s)))
        assertEquals("vrg-errlog-settings", JSONObject(ErrorLog.writeSettings(s)).getString("format"))
        assertEquals(ErrSettings(), ErrorLog.readSettings(null))
        assertEquals(ErrSettings(), ErrorLog.readSettings("""{"format":"vrg-errlog-settings","version":9,"on":false}"""))
        val wild = ErrorLog.readSettings("""{"format":"vrg-errlog-settings","version":1,"threshold":99,"windowSec":1}""")
        assertEquals(10, wild.threshold)
        assertEquals(10, wild.windowSec)
    }

    @Test fun redactionTakesPersonalDataOut() {
        val raw = "user kovacs.janos@gmail.com called +36 30 123 4567 from 192.168.1.24 (127.0.0.1 kept), " +
            "token=abc123 ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ012345 at 47.49791, 19.04023 " +
            "https://x.hu/a?ticket=1&b=2 content://hu.vrg.mobile.files/drop/a.pdf mac 3C:22:FB:01:02:03 " +
            "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9xyz 06-20/987-6543"
        val r = Redact.text(raw)
        for (gone in listOf("kovacs", "123 4567", "192.168", "abc123", "ghp_", "47.49791", "ticket=1", "content://", "3C:22", "eyJhbG", "987-6543"))
            assertFalse(gone in r, "$gone still in: $r")
        for (kept in listOf("[email]", "[telefon]", "[ip]", "127.0.0.1 kept", "token=[token]", "[hely]", "https://x.hu/a?[…]", "[uri]", "[mac]", "Bearer [token]"))
            assertTrue(kept in r, "$kept missing in: $r")
        assertEquals("ERROR_LANGUAGE_UNAVAILABLE (13) at 2026-12-19 23:10", Redact.text("ERROR_LANGUAGE_UNAVAILABLE (13) at 2026-12-19 23:10"), "codes and times stay")
    }

    @Test fun theReportIsRedactedVersionedAndFitsAnIssueUrl() {
        var log = emptyList<ErrEntry>()
        log = ErrorLog.add(log, e(t0 - 5 * 60_000L, "Átadás: 192.168.1.24 nem válaszol", code = "drop.timeout", feature = "drop", kind = ErrKind.FAILURE))
        log = ErrorLog.add(log, e(t0 - 30 * 60_000L, "too old to matter", code = "old", feature = "map", kind = ErrKind.FAILURE))
        repeat(3) { log = ErrorLog.add(log, e(t0 + it * 10_000L, "kovacs@x.hu mondta: nem megy")) }
        val trigger = log.last()
        val d = ErrorReport.draft(log, trigger, ErrSettings())
        assertEquals(3, d.hits)
        assertEquals(listOf("drop.timeout", "dict.service.2", "dict.service.2", "dict.service.2"), d.lines.map { it.code }, "the repeats and the other error just before, oldest first")
        assertTrue(d.lines.none { "kovacs" in it.message || "192.168" in it.message })
        assertEquals("Hibajelentés: notes · dict.service.2 (3× / 60 mp)", ErrorReport.title(d))

        val j = JSONObject(ErrorReport.json(d.copy(note = "hívj: +36 30 123 4567", screenshot = "shot.png"), t0 + 30_000))
        assertEquals("vrg-error-report", j.getString("format"))
        assertEquals(1, j.getInt("version"))
        assertEquals("[telefon]", j.getString("note").substringAfter("hívj: "))
        assertEquals("shot.png", j.getString("screenshot"))
        assertEquals(4, j.getJSONArray("entries").length())
        assertTrue(JSONObject(ErrorReport.json(d, 0)).isNull("screenshot"))

        val md = ErrorReport.markdown(d, zone)
        assertTrue("3× 60 másodpercen belül" in md)
        assertTrue("Képernyőkép: nincs." in md)
        assertTrue(md.endsWith("_vrg-error-report/1 · VRG Mobile Hibanapló (WP M79)_"))

        val url = ErrorReport.issueUrl(d, zone = zone)
        assertTrue(url.startsWith("https://github.com/webagoly-work/vrg-toolset/issues/new?labels=autolog&title=Hibajelent%C3%A9s"))
        assertFalse("+" in url.substringAfter("body="), "spaces as %20: a + would stay a plus sign")
        assertTrue("drop.timeout" in URLDecoder.decode(url.substringAfter("body="), "UTF-8"))
        assertFalse("token" in url.lowercase().substringBefore("body="), "no token anywhere in the link")
        val big = d.copy(lines = List(60) { e(t0 + it, "x".repeat(250), code = "c$it") })
        val cut = ErrorReport.issueUrl(big, zone = zone, maxUrl = 4000)
        assertTrue(cut.length <= 4000)
        val body = URLDecoder.decode(cut.substringAfter("body="), "UTF-8")
        assertTrue("c59" in body && "c0 " !in body, "the newest lines are kept, the oldest dropped")
    }

    @Test fun throwablesBecomeCodeMessageAndAppFrames() {
        val t = RuntimeException("wrapper", IllegalStateException("A relé nem válaszol"))
        val (code, msg, trace) = ErrorLog.fromThrowable(t)
        assertEquals("IllegalStateException", code, "the root cause names the error")
        assertEquals("A relé nem válaszol", msg)
        assertTrue(trace.startsWith("java.lang.RuntimeException: wrapper"))
    }
}
