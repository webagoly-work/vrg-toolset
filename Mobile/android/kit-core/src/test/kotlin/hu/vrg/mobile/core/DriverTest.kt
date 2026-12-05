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

// Hajtómű panel (WP M74, VZ-13): the phone's rules against the fixtures the PC's own relay module made
// (Mobile/tests/fixtures/driver-*.json: relay-driver.js over run records written by tools/driver/runrec.js).

class DriverTest {
    private val repo = File(System.getProperty("vrg.repo") ?: "../..")
    private fun fx(name: String) = File(repo, "Mobile/tests/fixtures/$name").readText()
    private fun relay(type: String, payload: JSONObject) = JSONObject().put("v", 1).put("from", "relay").put("type", type).put("payload", payload).toString()

    @Test fun theListFromTheFixture() {
        val n = DriverMsgs.parse(fx("driver-list-v1.json"))
        assertIs<DriverNote.Listed>(n)
        val l = n.list
        assertTrue(l.ok && l.control)
        assertEquals("night-review", l.drivers.single().id)
        assertEquals("07:00", l.drivers.single().until)
        assertEquals(setOf("quality", "observer"), l.drivers.single().roles.toSet())
        val r = l.runs.single()
        assertEquals("2026-12-04-night-review", r.id); assertEquals("running", r.state); assertFalse(r.finished)
        val q = r.roles.first { it.name == "quality" }
        assertEquals("waiting-limit", q.state); assertEquals("launcher", q.current); assertEquals(1, q.done); assertEquals(3, q.total)
        assertEquals(2, r.decisions); assertEquals(1, r.limits)
        val (done, bad, total) = DriverRules.progress(r)
        assertEquals(2, done); assertEquals(1, bad); assertEquals(6, total)
        assertEquals(r, DriverRules.current(l.runs))
        assertFalse(DriverRules.canStart(l, "night-review"), "a run of that driver is going")
        assertTrue(DriverRules.canStop(l, r))
    }

    @Test fun theStatusFromTheFixture() {
        val n = DriverMsgs.parse(fx("driver-status-v1.json"))
        assertIs<DriverNote.Status>(n)
        val d = assertNotNull(n.run)
        assertEquals(listOf("NGT-Q8", "NGT-Q9"), d.decisions)
        val q = d.roles.first { it.name == "quality" }
        assertEquals(listOf("planner-src:done", "launcher:limit"), q.parts.map { it.id + ":" + it.state })
        assertTrue(q.parts[0].note.contains("turns=41"))
        val o = d.roles.first { it.name == "observer" }
        assertEquals("stop", o.parts.first { it.id == "tools" }.reason)
        assertEquals("keretre vár", DriverRules.partLabel("limit")); assertEquals("részben kész", DriverRules.stateLabel("done-partial"))
    }

    @Test fun requestsAreBuiltOnlyInTheRelaysShape() {
        assertNotNull(DriverMsgs.start("night-review", "07:00"))
        assertNull(DriverMsgs.start("night-review", "7:00")); assertNull(DriverMsgs.start("night-review", "24:00"))
        assertNull(DriverMsgs.start("../x", "07:00"))
        assertNull(DriverMsgs.stop("../etc")); assertNotNull(DriverMsgs.stop("2026-12-04-night-review"))
        assertNull(DriverMsgs.status("x"))
        val p = JSONObject(DriverMsgs.start("night-review", "05:30")!!)
        assertEquals("driver.start", p.getString("type")); assertEquals("relay", p.getString("to")); assertEquals("05:30", p.getJSONObject("payload").getString("until"))
    }

    @Test fun refusalsAndAnswers() {
        val off = DriverMsgs.parse(relay("driver.started", JSONObject().put("ok", false).put("code", 403).put("reason", "--drivers kell")))
        assertIs<DriverNote.Started>(off); assertFalse(off.result.ok); assertEquals(403, off.result.code)
        val st = DriverMsgs.parse(relay("driver.stopped", JSONObject().put("ok", true).put("run", "2026-12-04-night-review")))
        assertIs<DriverNote.Stopped>(st); assertEquals("2026-12-04-night-review", st.result.run)
        val untrusted = DriverMsgs.parse(relay("driver", JSONObject().put("ok", false).put("trusted", false)))
        assertIs<DriverNote.Listed>(untrusted); assertFalse(untrusted.list.trusted); assertFalse(untrusted.list.control)
        assertNull(DriverMsgs.parse(JSONObject(fx("driver-list-v1.json")).put("from", "phone").toString()))
        // a list from a relay without --drivers: nothing can be started
        val ro = JSONObject(fx("driver-list-v1.json")); ro.getJSONObject("payload").put("control", false)
        val l = (DriverMsgs.parse(ro.toString()) as DriverNote.Listed).list
        assertFalse(DriverRules.canStop(l, l.runs.first())); assertFalse(DriverRules.canStart(l, "other"))
    }

    @Test fun theD90Switches() {
        val d = ReviewSettings()
        assertTrue(d.decisions && d.driverPanel && d.notify && d.hideClient)
        val s = d.with("driverPanel", false).with("autoNotes", true)
        assertEquals(s, ReviewSettings.fromJson(s.toJson()))
        assertFalse(s.get("driverPanel")); assertTrue(s.get("autoNotes"))
        assertEquals(ReviewSettings(), ReviewSettings.fromJson("nem json"))
        assertEquals(ReviewSettings(), ReviewSettings.fromJson(JSONObject(s.toJson()).put("version", 2).toString()))
        assertEquals(ReviewSettings.LABELS.map { it.first }.toSet(), setOf("decisions", "driverPanel", "notify", "autoNotes", "hideClient"))
        assertEquals(s, s.with("nincs-ilyen", true))
    }
}
