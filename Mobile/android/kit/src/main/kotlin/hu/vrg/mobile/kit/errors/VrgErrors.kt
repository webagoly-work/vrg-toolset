package hu.vrg.mobile.kit.errors

import android.app.Application
import android.content.Context
import android.os.Build
import hu.vrg.mobile.core.ErrEntry
import hu.vrg.mobile.core.ErrKind
import hu.vrg.mobile.core.ErrSettings
import hu.vrg.mobile.core.ErrorLog
import hu.vrg.mobile.kit.VrgLog
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.io.File

// Hibanapló (WP M79): the app-wide error autolog. Features call [report] (or [failure], [permission], [caught]) for every attempt
// that failed; uncaught exceptions come through the default handler installed by [init]. Entries are kept on the phone only
// (files/errlog/log.jsonl, kit-core ErrorLog's format); nothing leaves it unless the user says so in ErrorReportLayer.
// A repeat (ErrSettings: 3 times in 60 s by default) puts an [Ask] in [ask]; the shell's ErrorReportLayer takes the own-window
// screenshot, asks, previews, redacts and sends.

object VrgErrors {
    /** A repeat to ask about. [shot]: take the own-window screenshot (not after a crash: there was no window left). */
    data class Ask(val id: Long, val trigger: ErrEntry, val shot: Boolean)

    private const val PREFS = "errlog"
    private lateinit var ctx: Context
    private var ready = false
    private var version = "?"
    private val device = "${Build.MANUFACTURER} ${Build.MODEL} · Android ${Build.VERSION.RELEASE} (${Build.VERSION.SDK_INT})"
    private val lock = Any()
    private var log: List<ErrEntry> = emptyList()
    private var asked: Map<String, Long> = emptyMap()
    private var appended = 0

    private val _entries = MutableStateFlow<List<ErrEntry>>(emptyList())
    val entries: StateFlow<List<ErrEntry>> = _entries
    private val _settings = MutableStateFlow(ErrSettings())
    val settings: StateFlow<ErrSettings> = _settings
    private val _ask = MutableStateFlow<Ask?>(null)
    val ask: StateFlow<Ask?> = _ask

    private val dir get() = File(ctx.filesDir, "errlog")
    private val file get() = File(dir, "log.jsonl")
    /** The screenshots and the report files: the cache, shared through the kit's FileProvider only on consent. */
    val outDir: File get() = File(ctx.cacheDir, "errlog")

    /** First thing in Application.onCreate, so a crash in any later init is logged too. */
    fun init(app: Application, appVersion: String) {
        ctx = app
        version = appVersion
        val p = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        _settings.value = ErrorLog.readSettings(p.getString("settings", null))
        asked = p.getString("asked", "").orEmpty().split(';').mapNotNull { e ->
            val k = e.substringBeforeLast('=', ""); val t = e.substringAfterLast('=', "").toLongOrNull()
            if (k.isEmpty() || t == null) null else k to t
        }.toMap()
        log = try { if (file.exists()) ErrorLog.read(file.readText()) else emptyList() } catch (e: Exception) { emptyList() }
        compact()
        _entries.value = log
        ready = true
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { t, e ->
            try {
                val (code, msg, trace) = ErrorLog.fromThrowable(e, "hu.vrg")
                record(ErrorLog.entry(System.currentTimeMillis(), "app", ErrKind.CRASH, code, "${t.name}: $msg", version, device, trace), check = false)
            } catch (x: Throwable) { }
            previous?.uncaughtException(t, e)
        }
        // a crash loop from the last runs is asked about now that the app is up again
        ErrorLog.crashLoop(log, System.currentTimeMillis(), _settings.value, asked)?.let { sig ->
            log.lastOrNull { it.sig == sig }?.let { raise(it, shot = false) }
        }
    }

    /** One failed attempt. [code] is short and stable (an Android error name, an HTTP status, an exception class). */
    fun report(feature: String, kind: ErrKind, code: String, message: String, t: Throwable? = null) {
        if (!ready) return
        val (c, m, trace) = if (t != null) ErrorLog.fromThrowable(t).let { (tc, tm, tt) -> Triple(code.ifBlank { tc }, message.ifBlank { tm }, tt) }
            else Triple(code, message, "")
        VrgLog.w(feature, "Hiba ${kind.id} $c: $m")
        record(ErrorLog.entry(System.currentTimeMillis(), feature, kind, c, m, version, device, trace), check = true)
    }

    fun failure(feature: String, code: String, message: String) = report(feature, ErrKind.FAILURE, code, message)
    fun permission(feature: String, permission: String) = report(feature, ErrKind.PERMISSION, "perm." + permission.substringAfterLast('.'), "megtagadva: $permission")
    fun caught(feature: String, t: Throwable, what: String = "") = report(feature, ErrKind.FAILURE, "", what, t)

    private fun record(e: ErrEntry, check: Boolean) {
        synchronized(lock) {
            log = ErrorLog.add(log, e)
            try {
                dir.mkdirs()
                if (!file.exists() || file.length() == 0L) file.writeText(ErrorLog.header() + "\n")
                file.appendText(ErrorLog.line(e) + "\n")
                if (++appended > ErrorLog.CAPACITY) compact()
            } catch (x: Exception) { }
            _entries.value = log
        }
        if (check && ErrorLog.shouldAsk(log, e.sig, e.at, _settings.value, asked)) raise(e, shot = _settings.value.shots)
    }

    private fun raise(e: ErrEntry, shot: Boolean) {
        if (_ask.value != null) return   // one question at a time; the open one already covers this window
        asked = (asked + (e.sig to System.currentTimeMillis())).entries.sortedByDescending { it.value }.take(ErrorLog.MAX_MUTED).associate { it.toPair() }
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("asked", asked.entries.joinToString(";") { it.key + "=" + it.value }).apply()
        _ask.value = Ask(System.nanoTime(), e, shot)
    }

    /** The question is answered (sent, not now, or muted): the layer closes. */
    fun done() { _ask.value = null }

    private fun compact() {
        try { dir.mkdirs(); file.writeText(ErrorLog.write(log)); appended = 0 } catch (e: Exception) { }
    }

    fun setSettings(s: ErrSettings) {
        val c = s.clamped()
        _settings.value = c
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("settings", ErrorLog.writeSettings(c)).apply()
    }

    fun mute(sig: String) = setSettings(_settings.value.copy(muted = _settings.value.muted + sig))

    /** ⚙ → Hibanapló → Törlés: the log, the screenshots and the report files; the settings stay. */
    fun clear() {
        synchronized(lock) {
            log = emptyList(); _entries.value = log
            try { file.delete() } catch (e: Exception) { }
            clearOut()
        }
    }

    /** Deletes every screenshot and report file. */
    fun clearOut() { try { outDir.listFiles()?.forEach { it.delete() } } catch (e: Exception) { } }

    /** For the ⚙ test button: three made-up failures in a row, so the whole path can be walked through on the phone. */
    fun rehearse() {
        val msg = "Próba hiba a Beállításokból (nem valódi)"
        asked = asked - ErrorLog.signature("settings", ErrKind.FAILURE, "proba", msg)   // a rehearsal always asks
        repeat(_settings.value.clamped().threshold) { failure("settings", "proba", msg) }
    }

    val appVersion: String get() = version
}
