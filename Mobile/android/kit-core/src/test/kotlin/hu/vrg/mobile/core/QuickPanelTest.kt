package hu.vrg.mobile.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Gyorspanel (WP M77): pins, sections, the search and the widget's buttons.

class QuickPanelTest {
    private fun entry(id: String, name: String, exists: Boolean = true, group: String = "Eszközök") =
        LaunchEntry(id, LaunchKind.TOOL, id.substringAfter(':'), name, "tipp", group, exists, null, null, "/")

    @Test fun defaultPinsAreRealAndOpenOnThePhone() {
        val items = QuickPanel.phoneItems().associateBy { it.key }
        QuickPanel.DEFAULT_PINS.forEach { assertNotNull(items[it], "default pin $it is not a feature or app") }
        assertTrue(QuickPanel.DEFAULT_PINS.size <= QuickPanel.MAX_PINS)
    }

    @Test fun pinsStoreAsOneLine() {
        assertEquals(QuickPanel.DEFAULT_PINS, QuickPanel.decodePins(null), "never stored: the defaults")
        assertEquals(emptyList(), QuickPanel.decodePins(""), "everything unpinned stays empty")
        val pins = listOf("f:sketch", "a:calc-led", "pc:tool:1")
        assertEquals(pins, QuickPanel.decodePins(QuickPanel.encodePins(pins)))
        assertEquals(listOf("f:sketch"), QuickPanel.decodePins("f:sketch,f:sketch,javascript:alert(1),F:X"), "duplicates and junk are dropped")
    }

    @Test fun toggleAndMove() {
        var p = listOf("f:sketch", "f:notebook")
        p = QuickPanel.toggle(p, "f:tokens"); assertEquals(listOf("f:sketch", "f:notebook", "f:tokens"), p)
        p = QuickPanel.toggle(p, "f:sketch"); assertEquals(listOf("f:notebook", "f:tokens"), p)
        assertEquals(p, QuickPanel.toggle(p, "nem kulcs"))
        p = QuickPanel.move(p, "f:tokens", -1); assertEquals(listOf("f:tokens", "f:notebook"), p)
        assertEquals(p, QuickPanel.move(p, "f:tokens", -1), "the first cannot go earlier")
        val full = List(QuickPanel.MAX_PINS) { "a:x$it" }
        assertEquals(full, QuickPanel.toggle(full, "f:sketch"), "a full list refuses a new pin")
    }

    @Test fun everyFeatureAndAppIsOnThePanelOnce() {
        val secs = QuickPanel.sections(emptyList())
        val keys = secs.flatMap { it.items }.map { it.key }
        assertEquals(keys.size, keys.toSet().size)
        val want = Catalogue.ALL.filter { it.id != Catalogue.QUICK.id }.map { "f:${it.id}" } + DeskApps.ALL.map { "a:${it.id}" }
        assertEquals(want.toSet(), keys.toSet(), "every feature (not the panel itself) and every web app")
        assertEquals("Webalkalmazások", secs.last().title)
    }

    @Test fun pinsComeFirstAndThePcFollowsTheApps() {
        val pcs = listOf(entry("tool:1", "Varler Planner"), entry("server:mindmap", "MindMap szerver", group = "Helyi szerverek"))
        val secs = QuickPanel.sections(listOf("pc:tool:1", "f:tokens", "f:gone"), pcEntries = pcs)
        assertEquals("Rögzített", secs.first().title)
        assertEquals(listOf("pc:tool:1", "f:tokens"), secs.first().items.map { it.key }, "a pin that no longer exists is skipped")
        assertEquals(listOf("A PC: Eszközök", "A PC: Helyi szerverek"), secs.takeLast(2).map { it.title })
        val pc = secs.first().items.first()
        assertEquals(QuickKind.PC, pc.kind); assertNull(pc.link); assertEquals("tool:1", pc.launchId)
        assertFalse(QuickPanel.sections(emptyList(), pcEntries = listOf(entry("tool:9", "Hiányzó", exists = false))).last().items.first().enabled)
    }

    @Test fun searchIgnoresAccentsAndCoversEverything() {
        val pcs = listOf(entry("tool:K", "Kódváros"))
        fun hits(q: String) = QuickPanel.sections(listOf("f:sketch"), q, pcs).single().items.map { it.key }
        assertTrue("f:weather" in hits("idojaras"), "Időjárás without accents")
        assertTrue("pc:tool:K" in hits("kodvaros"), "the PC's START list too")
        assertTrue("a:calc-led" in hits("led"), "the web apps too")
        assertTrue("f:tokens" in hits("token"))
        assertEquals("f:sketch", hits("a")[0], "pins first")
        assertTrue(hits("zzzz").isEmpty())
        assertTrue(QuickPanel.sections(emptyList(), "led").single().title.startsWith("Találatok"))
    }

    @Test fun linksOpenTheRightThing() {
        val items = QuickPanel.phoneItems().associateBy { it.key }
        assertEquals(Route("tokens"), Links.route(items.getValue("f:tokens").link))
        assertEquals(Route("apps", "calc-led"), Links.route(items.getValue("a:calc-led").link))
        items.values.forEach { assertNotNull(Links.route(it.link), "${it.key}: ${it.link}") }
        items.values.forEach { assertTrue(it.label.length <= 10 && it.label.isNotBlank(), "${it.key}: '${it.label}'") }
    }

    @Test fun widgetSlotsArePhonePinsOnly() {
        val slots = QuickPanel.widgetSlots(listOf("pc:tool:1", "f:sketch", "f:nope", "a:planner", "f:tokens", "f:claude", "f:drop", "f:map"))
        assertEquals(listOf("f:sketch", "a:planner", "f:tokens", "f:claude", "f:drop"), slots.map { it.key })
        assertEquals(QuickPanel.WIDGET_SLOTS, slots.size)
        assertTrue(QuickPanel.widgetSlots(emptyList()).isEmpty())
    }
}
