package hu.vrg.mobile.core

import org.json.JSONArray
import org.json.JSONObject

// Hajtómű panel (WP M74 Átnézés; MULTI-LEVEL-CONTROL VZ-13, §3.2, §3.3): the night drivers' runs as the PC's run records
// (`vrg-run` v1, tools/driver/runrec.js) show them, through the relay's driver.* channel (relay-driver.js). Reading is always on
// for a paired phone; starting and stopping only when the relay runs with --drivers (the list says `control`).
//
//   driver.list {}               -> driver {ok, control, drivers:[{id,title,hint,until,roles}], runs:[summary]}
//   driver.status {run}          -> driver.status {ok, run:{id, driver, state, until, stopRequested, decisions, limits, roles}}
//   driver.start {driver, until} -> driver.started {ok, run, until} | {ok:false, code, reason}
//   driver.stop {run}            -> driver.stopped {ok, run} | {ok:false, code, reason}
//
// The D-90 switches of Átnézés live here too (ReviewSettings): every feature on by default, each one switchable.

data class DriverInfo(val id: String, val title: String, val hint: String, val until: String, val roles: List<String>)

data class RoleSummary(val name: String, val state: String, val current: String?, val done: Int, val failed: Int, val skipped: Int, val total: Int)

data class RunSummary(val id: String, val driver: String, val state: String, val until: String, val updated: String, val stopRequested: Boolean,
                      val roles: List<RoleSummary>, val decisions: Int, val limits: Int) {
    val finished: Boolean get() = state in DriverRules.FINISHED
}

data class PartState(val id: String, val state: String, val attempts: Int, val note: String, val reason: String)
data class RoleDetail(val name: String, val state: String, val current: String?, val total: Int?, val parts: List<PartState>)
data class RunDetail(val id: String, val driver: String, val state: String, val until: String, val stopRequested: Boolean,
                     val decisions: List<String>, val limits: Int, val roles: List<RoleDetail>)

data class DriverList(val ok: Boolean, val trusted: Boolean, val control: Boolean, val drivers: List<DriverInfo>, val runs: List<RunSummary>, val reason: String?)
data class DriverResult(val ok: Boolean, val run: String?, val until: String?, val code: Int, val reason: String?)

sealed interface DriverNote {
    data class Listed(val list: DriverList) : DriverNote
    data class Status(val ok: Boolean, val run: RunDetail?, val reason: String?) : DriverNote
    data class Started(val result: DriverResult) : DriverNote
    data class Stopped(val result: DriverResult) : DriverNote
}

object DriverMsgs {
    val DRIVER_ID = Regex("^[a-z0-9][a-z0-9-]{1,40}$")
    val RUN_ID = Regex("^\\d{4}-\\d\\d-\\d\\d-[a-z0-9][a-z0-9-]{1,40}$")
    val HHMM = Regex("^([01]\\d|2[0-3]):[0-5]\\d$")
    private val STATES = setOf("planned", "queued", "running", "waiting-limit", "closing", "done", "done-partial", "stopped", "skipped")
    private val PART_STATES = setOf("pending", "running", "done", "failed", "skipped", "limit")

    fun list(): String = RelayMsgs.build("driver.list", JSONObject(), "relay")
    fun status(run: String): String? = if (RUN_ID.matches(run)) RelayMsgs.build("driver.status", JSONObject().put("run", run), "relay") else null
    fun start(driver: String, until: String): String? =
        if (DRIVER_ID.matches(driver) && HHMM.matches(until)) RelayMsgs.build("driver.start", JSONObject().put("driver", driver).put("until", until), "relay") else null
    fun stop(run: String): String? = if (RUN_ID.matches(run)) RelayMsgs.build("driver.stop", JSONObject().put("run", run), "relay") else null

    private fun str(o: JSONObject?, k: String, max: Int = 200): String =
        if (o == null || !o.has(k) || o.isNull(k)) "" else o.optString(k).take(max)
    private fun <T> objects(a: JSONArray?, f: (JSONObject) -> T?): List<T> = buildList {
        if (a != null) for (i in 0 until a.length()) a.optJSONObject(i)?.let(f)?.let(::add)
    }
    private fun strings(a: JSONArray?, max: Int): List<String> = buildList {
        if (a != null) for (i in 0 until a.length()) a.optString(i).take(max).takeIf { it.isNotEmpty() }?.let(::add)
    }
    private fun state(o: JSONObject?, k: String = "state") = str(o, k, 20).takeIf { it in STATES } ?: "running"
    /** A role map ({name: {...}}) in a stable order: the PC's own order. */
    private fun <T> roles(o: JSONObject?, f: (String, JSONObject) -> T?): List<T> = buildList {
        if (o != null) for (k in o.keys()) if (Regex("^[a-z][a-z0-9-]{0,30}$").matches(k)) o.optJSONObject(k)?.let { f(k, it) }?.let(::add)
    }

    fun summary(o: JSONObject): RunSummary? {
        val id = str(o, "id", 60).takeIf { RUN_ID.matches(it) } ?: return null
        return RunSummary(id, str(o, "driver", 41), state(o), str(o, "until", 20), str(o, "updated", 40), !o.isNull("stopRequested") && o.has("stopRequested"),
            roles(o.optJSONObject("roles")) { n, r -> RoleSummary(n, state(r), str(r, "current", 60).ifEmpty { null },
                r.optInt("done"), r.optInt("failed"), r.optInt("skipped"), r.optInt("total")) },
            o.optInt("decisions"), o.optInt("limits"))
    }

    fun detail(o: JSONObject): RunDetail? {
        val id = str(o, "id", 60).takeIf { RUN_ID.matches(it) } ?: return null
        return RunDetail(id, str(o, "driver", 41), state(o), str(o, "until", 20), !o.isNull("stopRequested") && o.has("stopRequested"),
            strings(o.optJSONArray("decisions"), 41), o.optInt("limits"),
            roles(o.optJSONObject("roles")) { n, r ->
                RoleDetail(n, state(r), str(r, "current", 60).ifEmpty { null }, if (r.has("total") && !r.isNull("total")) r.optInt("total") else null,
                    objects(r.optJSONArray("parts")) { p ->
                        val pid = str(p, "id", 60).ifEmpty { return@objects null }
                        PartState(pid, str(p, "state", 12).takeIf { it in PART_STATES } ?: "pending", p.optInt("attempts"), str(p, "note", 120), str(p, "reason", 60))
                    })
            })
    }

    private fun result(p: JSONObject, ok: Boolean, reason: String?) =
        DriverResult(ok, str(p, "run", 60).ifEmpty { null }, str(p, "until", 5).ifEmpty { null }, p.optInt("code", 0), reason)

    fun parse(raw: String): DriverNote? {
        val m = try { JSONObject(raw) } catch (e: Exception) { return null }
        if (m.optString("from") != "relay") return null
        val p = m.optJSONObject("payload") ?: return null
        val ok = p.optBoolean("ok", false)
        val reason = str(p, "reason").ifEmpty { null }
        return when (m.optString("type")) {
            "driver" -> DriverNote.Listed(DriverList(ok, p.optBoolean("trusted", true), ok && p.optBoolean("control", false),
                if (ok) objects(p.optJSONArray("drivers")) { d ->
                    val id = str(d, "id", 41).takeIf { DRIVER_ID.matches(it) } ?: return@objects null
                    DriverInfo(id, str(d, "title", 80).ifEmpty { id }, str(d, "hint", 200), str(d, "until", 5).takeIf { HHMM.matches(it) } ?: "07:00",
                        strings(d.optJSONArray("roles"), 30))
                } else emptyList(),
                if (ok) objects(p.optJSONArray("runs"), ::summary) else emptyList(), reason))
            "driver.status" -> DriverNote.Status(ok, if (ok) p.optJSONObject("run")?.let(::detail) else null, reason)
            "driver.started" -> DriverNote.Started(result(p, ok, reason))
            "driver.stopped" -> DriverNote.Stopped(result(p, ok, reason))
            else -> null
        }
    }
}

object DriverRules {
    val FINISHED = setOf("done", "done-partial", "stopped", "skipped")

    fun stateLabel(s: String): String = when (s) {
        "planned" -> "tervezett"; "queued" -> "sorban"; "running" -> "fut"; "waiting-limit" -> "keretre vár"
        "closing" -> "zárás"; "done" -> "kész"; "done-partial" -> "részben kész"; "stopped" -> "leállítva"; "skipped" -> "kihagyva"
        else -> s
    }
    fun partLabel(s: String): String = when (s) {
        "pending" -> "vár"; "running" -> "fut"; "done" -> "kész"; "failed" -> "hibás"; "skipped" -> "kihagyva"; "limit" -> "keretre vár"
        else -> s
    }
    /** done / total over every role, for the bar: (done, failed or skipped, total). */
    fun progress(r: RunSummary): Triple<Int, Int, Int> =
        Triple(r.roles.sumOf { it.done }, r.roles.sumOf { it.failed + it.skipped }, r.roles.sumOf { maxOf(it.total, it.done + it.failed + it.skipped) })
    /** The run the panel shows first: one still going, else the newest. */
    fun current(runs: List<RunSummary>): RunSummary? = runs.firstOrNull { !it.finished } ?: runs.firstOrNull()
    fun canStart(list: DriverList, driver: String): Boolean =
        list.control && list.runs.none { it.driver == driver && !it.finished }
    fun canStop(list: DriverList, run: RunSummary?): Boolean = list.control && run != null && !run.finished && !run.stopRequested
}

/**
 * The D-90 switches of Átnézés (MULTI-LEVEL-CONTROL §4.4): every feature built in and on; each can be turned off. The module
 * itself is switched in the app's Beállítások like every feature; these are its parts.
 *   decisions   Döntésgombok: the A/B/C cards above a text (off: the text only, answered on the PC)
 *   driverPanel Hajtómű panel: the runs, Indítás ma éjjel / Leállítás
 *   notify      Értesítések: one per new item
 *   autoNotes   Automatikus mentés a Jegyzetekbe: every opened item is kept in Jegyzetek too
 *   hideClient  Ügyféladat elrejtése: items from a client path are not even listed by title
 */
data class ReviewSettings(
    val decisions: Boolean = true, val driverPanel: Boolean = true, val notify: Boolean = true,
    val autoNotes: Boolean = false, val hideClient: Boolean = true,
) {
    fun toJson(): String = JSONObject().put("format", FORMAT).put("version", 1).put("decisions", decisions).put("driverPanel", driverPanel)
        .put("notify", notify).put("autoNotes", autoNotes).put("hideClient", hideClient).toString()

    companion object {
        const val FORMAT = "vrg-review-settings"
        /** Unknown keys are ignored and missing ones take their default; another format or a newer version gives the defaults. */
        fun fromJson(raw: String?): ReviewSettings {
            val o = try { JSONObject(raw ?: return ReviewSettings()) } catch (e: Exception) { return ReviewSettings() }
            if (o.optString("format") != FORMAT || o.optInt("version", -1) !in 1..1) return ReviewSettings()
            val d = ReviewSettings()
            return ReviewSettings(o.optBoolean("decisions", d.decisions), o.optBoolean("driverPanel", d.driverPanel), o.optBoolean("notify", d.notify),
                o.optBoolean("autoNotes", d.autoNotes), o.optBoolean("hideClient", d.hideClient))
        }
        val LABELS = listOf(
            "decisions" to "Döntésgombok", "driverPanel" to "Hajtómű panel", "notify" to "Értesítések",
            "autoNotes" to "Automatikus mentés a Jegyzetekbe", "hideClient" to "Ügyféladat elrejtése",
        )
    }

    fun get(key: String): Boolean = when (key) {
        "decisions" -> decisions; "driverPanel" -> driverPanel; "notify" -> notify; "autoNotes" -> autoNotes; "hideClient" -> hideClient; else -> false
    }
    fun with(key: String, on: Boolean): ReviewSettings = when (key) {
        "decisions" -> copy(decisions = on); "driverPanel" -> copy(driverPanel = on); "notify" -> copy(notify = on)
        "autoNotes" -> copy(autoNotes = on); "hideClient" -> copy(hideClient = on); else -> this
    }
}
