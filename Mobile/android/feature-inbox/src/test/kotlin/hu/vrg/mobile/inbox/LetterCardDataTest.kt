package hu.vrg.mobile.inbox

import java.io.File
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class LetterCardDataTest {
    // the same files the Node tests read; Gradle runs a unit test in the module's folder
    private fun example(name: String) = File("../../../Levelezo/card/examples/$name.card.json").readText()

    @Test
    fun everyExampleParses() {
        for (name in listOf("holiday", "notice", "night")) assertNotNull(LetterCardData.parse(example(name)), name)
        val c = LetterCardData.parse(example("holiday"))!!
        assertEquals("holiday-2026", c.id)
        assertEquals(0xd97757, c.accent)
        assertEquals("✳ Happy holidays ✳", c.title)
        assertEquals("Levél: VRG → The whole crew", c.preview)
        assertEquals("https://example.com/vrg/2026", c.front.links.single().url)
        assertNotNull(c.back)
        assertNull(LetterCardData.parse(example("notice"))!!.back)
        assertTrue(LetterCardData.parse(example("night"))!!.crt)
    }

    @Test
    fun ordinaryInboxTextIsNotACard() {
        for (text in listOf("", "main · #12 · build", "{}", "{ vrg-card", """{"format":"vplan","note":"vrg-card"}"""))
            assertNull(LetterCardData.parse(text), text)
    }

    @Test
    fun whatTheFormatRefuses() {
        val good = example("holiday")
        val bad = listOf(
            "\"version\": 1" to "\"version\": 2",
            "\"version\": 1" to "\"version\": \"1\"",
            "\"version\": 1" to "\"version\": 1, \"extra\": 1",
            "2026-12-24" to "2026-02-30",
            "#d97757" to "red",
            "\"plain\"" to "\"neon\"",
            "holiday-2026\"" to "../x\"",
            "\"VRG\"" to "\"\"",
            "Happy holidays" to "Happy \\u001b[2J",
            "https://example.com/vrg/2026" to "javascript:alert(1)",
            "https://example.com/vrg/2026" to "https://user:pw@example.com/",
            "https://example.com/vrg/2026" to "file:///sdcard/x",
        )
        for ((from, to) in bad) {
            assertTrue(from in good, from)
            assertNull(LetterCardData.parse(good.replace(from, to)), to)
        }
    }
}
