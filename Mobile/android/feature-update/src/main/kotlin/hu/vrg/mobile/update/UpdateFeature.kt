package hu.vrg.mobile.update

import android.app.Application
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.MiniState
import hu.vrg.mobile.core.MiniStatus
import hu.vrg.mobile.core.ReleaseAssets
import hu.vrg.mobile.core.UpdateInfo
import hu.vrg.mobile.core.Updates
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.Trust
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.github.Account
import hu.vrg.mobile.kit.github.Gh
import hu.vrg.mobile.kit.github.GitHub
import hu.vrg.mobile.kit.github.problem
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import hu.vrg.mobile.kit.ui.FeatureTop

// Frissítés (WP M9, D-3 = A): the app updates itself from GitHub Releases. It checks when it comes on
// screen, at most every 6 hours, and from the tile. A newer release is downloaded with the shared
// GitHub client, checked against update.json and handed to Android, which asks the user to confirm.
// A release is signed with the key in the repo secrets; an APK with another key cannot replace this one.

sealed interface UpdateState {
    data object Idle : UpdateState
    data object Checking : UpdateState
    data object UpToDate : UpdateState
    data class Available(val info: UpdateInfo) : UpdateState
    /** A newer release exists, but the release lock is on and this phone is not on the trusted list (WP M35). */
    data class Gated(val info: UpdateInfo) : UpdateState
    data class Downloading(val info: UpdateInfo, val percent: Int) : UpdateState
    data class Installing(val info: UpdateInfo) : UpdateState

    /** The home screen's "⟳ új" mark is up. */
    val waiting: Boolean get() = this is Available || this is Downloading || this is Installing
}

object UpdateFeature : VrgFeature {
    override val info = Catalogue.UPDATE
    private const val TAG = "update"
    private const val APK = "vrg-mobile.apk"

    private lateinit var app: Context
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val lock = Mutex()

    private val _state = MutableStateFlow<UpdateState>(UpdateState.Idle)
    val state: StateFlow<UpdateState> = _state
    /** Why the last step stopped; null after a clean one. */
    val problem = MutableStateFlow<String?>(null)
    /** Android's "install unknown apps" switch is off for this app. */
    val needsPermission = MutableStateFlow(false)

    /** The MINI (WP M16): a sweep while checking, the download's percent, the notch when a step failed. */
    private fun mini(s: UpdateState, why: String?): MiniStatus = when (s) {
        UpdateState.Checking, is UpdateState.Installing -> MiniStatus.running()
        is UpdateState.Downloading -> MiniStatus.running(s.percent / 100f)
        else -> if (why != null) MiniStatus(MiniState.ERROR) else MiniStatus.IDLE
    }
    override val activity: StateFlow<MiniStatus> =
        combine(_state, problem) { s, why -> mini(s, why) }.stateIn(scope, SharingStarted.Eagerly, MiniStatus.IDLE)

    private fun prefs() = app.getSharedPreferences("update", Context.MODE_PRIVATE)

    private val installed: Long get() =
        androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(app.packageManager.getPackageInfo(app.packageName, 0))

    override fun init(app: Application) {
        this.app = app
        apkFile().delete()
        // The offer found by an earlier check, unless this very install was that update
        val seen = prefs().getString("info", null)?.let { UpdateInfo.parse(it) }
        if (seen != null && Updates.isNewer(seen, installed)) _state.value = UpdateState.Available(seen)
    }

    override fun onAppVisible() {
        recoverInstall()
        if (GitHub.signedIn && Updates.checkDue(prefs().getLong("checked", 0), System.currentTimeMillis())) check()
    }

    /** The running check or download, so Mégse can stop it. */
    @Volatile private var work: Job? = null
    /** The installer session handed to Android, -1 when none. */
    @Volatile private var session = -1
    /** Android's "Install this update?" screen, kept for the page (Installer.kt: a background start may be blocked). */
    val confirm = MutableStateFlow<Intent?>(null)

    fun confirmNeeded(ask: Intent) { confirm.value = ask }

    /**
     * Back on screen while "installing": if Android no longer has the session and the old build still runs, the install was
     * lost (the confirmation was blocked or dismissed without a report) — back to the offer instead of a ring forever.
     */
    private fun recoverInstall() {
        val s = _state.value as? UpdateState.Installing ?: return
        // session -1 while installing = the APK is still being handed over (Installer.install has not returned yet)
        when (Updates.installCheck(session < 0 || Installer.alive(app, session), installed, s.info)) {
            Updates.InstallCheck.WAITING -> Unit
            Updates.InstallCheck.DONE -> { confirm.value = null; _state.value = UpdateState.UpToDate }
            Updates.InstallCheck.LOST -> {
                confirm.value = null; session = -1
                fail(UpdateState.Available(s.info), "A telepítés nem fejeződött be. Próbáld újra.")
            }
        }
    }

    /** Mégse: stops a check or download, or drops an install that waits for a confirmation that never came. */
    fun cancel() {
        when (val s = _state.value) {
            UpdateState.Checking -> { work?.cancel(); _state.value = UpdateState.Idle }
            is UpdateState.Downloading -> { work?.cancel(); apkFile().delete(); _state.value = UpdateState.Available(s.info) }
            is UpdateState.Installing -> {
                Installer.abandon(app, session); session = -1; confirm.value = null
                _state.value = UpdateState.Available(s.info)
            }
            else -> return
        }
        problem.value = null
    }

    fun check() {
        val before = _state.value
        if (before is UpdateState.Downloading || before is UpdateState.Installing || before is UpdateState.Checking) return
        _state.value = UpdateState.Checking                    // at once, so a tap always shows something
        problem.value = null
        work = scope.launch {
            lock.withLock {
                // Awaited with a limit: the reads block until their own timeouts, and the trust list and the release are
                // read one after the other. A late answer still lands in prefs, harmlessly.
                val reading = scope.async { Trust.refresh(); find() }   // the release lock reads the current list
                val r = withTimeoutOrNull(Updates.CHECK_LIMIT_MS) { reading.await() }
                if (r == null) {
                    reading.cancel()
                    fail(before, "A GitHub nem válaszolt ${Updates.CHECK_LIMIT_MS / 1000} mp alatt. Próbáld újra.")
                    return@withLock
                }
                when (r) {
                    is Gh.Ok -> {
                        prefs().edit().putLong("checked", System.currentTimeMillis()).apply()
                        val found = r.value?.takeIf { Updates.isNewer(it, installed) }
                        _state.value = when {
                            found == null -> UpdateState.UpToDate
                            !Trust.updatesAllowed() -> UpdateState.Gated(found)
                            else -> UpdateState.Available(found)
                        }
                    }
                    is Gh.Failed -> {
                        if (r.code == 404) {                  // no release yet
                            prefs().edit().putLong("checked", System.currentTimeMillis()).apply()
                            _state.value = UpdateState.UpToDate
                        } else fail(before, r.problem())
                    }
                    else -> fail(before, r.problem())
                }
            }
        }
    }

    private fun fail(before: UpdateState, why: String?) {
        problem.value = why
        VrgLog.w(TAG, "Nem sikerült: $why")
        _state.value = before.takeIf { it is UpdateState.Available } ?: UpdateState.Idle
    }

    /** Reads the latest release and its update.json; Ok(null) when the release has no usable assets. */
    private suspend fun find(): Gh<UpdateInfo?> {
        val latest = GitHub.get(Updates.LATEST)
        if (latest !is Gh.Ok) return failure(latest)
        val assets = ReleaseAssets.parse(latest.value) ?: return Gh.Ok(null)
        val file = File(app.cacheDir, ReleaseAssets.UPDATE_JSON)
        val got = GitHub.download(assets.updateJsonUrl, file)
        if (got !is Gh.Ok) return failure(got)
        val text = file.readText()
        file.delete()
        val info = UpdateInfo.parse(text) ?: return Gh.Failed(0, "Érthetetlen update.json.")
        prefs().edit().putString("info", text).putString("apk", assets.apkUrl).apply()
        return Gh.Ok(info)
    }

    @Suppress("UNCHECKED_CAST")
    private fun <T> failure(r: Gh<*>): Gh<T> = r as Gh<T>

    fun install() {
        val offer = _state.value as? UpdateState.Available ?: return
        if (!app.packageManager.canRequestPackageInstalls()) { needsPermission.value = true; return }
        needsPermission.value = false
        val url = prefs().getString("apk", null) ?: return
        work = scope.launch {
            lock.withLock {
                problem.value = null
                _state.value = UpdateState.Downloading(offer.info, 0)
                val apk = apkFile()
                val got = GitHub.download(url, apk) { done ->
                    if (isActive) _state.value = UpdateState.Downloading(offer.info, (done * 100 / offer.info.size).toInt().coerceAtMost(100))
                }
                if (got !is Gh.Ok) { apk.delete(); fail(offer, got.problem()); return@withLock }
                val hash = apk.inputStream().use { Updates.sha256(it) }
                if (!Updates.verified(offer.info, apk.length(), hash)) {
                    apk.delete()
                    fail(offer, "A letöltött fájl nem azonos a kiadással, nem telepítem.")
                    return@withLock
                }
                if (!isActive) return@withLock                   // Mégse during the download
                confirm.value = null
                _state.value = UpdateState.Installing(offer.info)
                try {
                    session = Installer.install(app, apk)
                } catch (e: Exception) {
                    fail(offer, "A telepítő nem indult el: ${e.message}")
                }
            }
        }
    }

    fun installFailed(status: Int, message: String?) {
        val why = when (status) {
            PackageInstaller.STATUS_FAILURE_ABORTED -> "A telepítést megszakítottad."
            PackageInstaller.STATUS_FAILURE_CONFLICT, PackageInstaller.STATUS_FAILURE_INCOMPATIBLE ->
                "Más kulccsal aláírt build van a telefonon: egyszer el kell távolítani."
            else -> "A telepítés nem sikerült: ${message ?: status}"
        }
        confirm.value = null; session = -1
        (_state.value as? UpdateState.Installing)?.let { fail(UpdateState.Available(it.info), why) }
    }

    private fun apkFile() = File(app.cacheDir, APK)

    private fun openInstallSetting(host: FeatureHost) {
        host.activity.startActivity(
            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${app.packageName}")),
        )
    }

    @Composable
    override fun Screen(host: FeatureHost) {
        val now by state.collectAsStateWithLifecycle()
        val why by problem.collectAsStateWithLifecycle()
        val blocked by needsPermission.collectAsStateWithLifecycle()
        val account by GitHub.account.collectAsStateWithLifecycle()
        val ring by activity.collectAsStateWithLifecycle()
        val ask by confirm.collectAsStateWithLifecycle()
        val pi = app.packageManager.getPackageInfo(app.packageName, 0)
        val openConfirm = { i: Intent -> try { host.activity.startActivity(i) } catch (e: Exception) { problem.value = "A telepítő nem nyílt meg: ${e.message}" } }

        // On this page Android's confirmation is opened from the foreground, where it is never blocked (Installer.kt), once.
        LaunchedEffect(ask) { ask?.let { if (now is UpdateState.Installing) openConfirm(it) } }
        // Back here from the installer (or after it was blocked): a lost install returns to the offer.
        LaunchedEffect(Unit) { recoverInstall() }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            FeatureTop(host, info)
            Text("Most: ${pi.versionName}", style = Melyviz.small)
            Spacer(Modifier.height(10.dp))

            if (account !is Account.SignedIn) {
                Text("A kiadások a repóban vannak: GitHub belépés kell (vagy a repó neve, amíg nyilvános).", style = Melyviz.small.copy(color = Melyviz.sand))
                Row(Modifier.padding(vertical = 6.dp)) { VrgChip("GitHub fiók ›") { host.open(Catalogue.ACCOUNT.id) } }
            }

            when (val s = now) {
                UpdateState.Idle -> Unit
                UpdateState.Checking -> {
                    Text("Keresés a GitHubon…", style = Melyviz.small)
                    Row(Modifier.padding(top = 8.dp)) { VrgChip("Mégse") { cancel() } }
                }
                UpdateState.UpToDate -> Text("Ez a legfrissebb verzió.", style = Melyviz.small)
                is UpdateState.Available -> Offer(s.info, host, blocked)
                is UpdateState.Gated -> {
                    Text("Új kiadás: ${s.info.name}. A frissítéshez jóváhagyott eszköz kell (a kiadások zárolva).", style = Melyviz.small.copy(color = Melyviz.sand))
                    Row(Modifier.padding(top = 8.dp)) { VrgChip("Eszközök: hozzáférés kérése ›", true) { host.open(Catalogue.DEVICES.id) } }
                }
                is UpdateState.Downloading -> {
                    Text("Letöltés: ${s.info.name} · ${s.percent} %", style = Melyviz.readout)
                    // disabled while it runs (it did nothing but looked ready); the ring shows the progress (UI audit 6.3)
                    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        VrgChip("Letöltés és telepítés", true, status = ring, enabled = false) {}
                        VrgChip("Mégse") { cancel() }
                    }
                }
                is UpdateState.Installing -> {
                    Text("A telepítő indul: ${s.info.name}", style = Melyviz.readout)
                    // the confirmation by hand, when Android's screen did not come up (or was closed); Mégse drops the install
                    Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ask?.let { i -> VrgChip("Telepítés megerősítése", true) { openConfirm(i) } }
                            ?: VrgChip("Letöltés és telepítés", true, status = ring, enabled = false) {}
                        VrgChip("Mégse") { cancel() }
                    }
                }
            }
            why?.let { Text(it, style = Melyviz.small.copy(color = Melyviz.sand), modifier = Modifier.padding(top = 6.dp)) }

            if (account is Account.SignedIn) Row(Modifier.padding(top = 12.dp)) {
                VrgChip("Keresés most", status = if (now == UpdateState.Checking) ring else null) { check() }
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    @Composable
    private fun Offer(u: UpdateInfo, host: FeatureHost, blocked: Boolean) {
        Text("Új verzió: ${u.name}", style = Melyviz.title)
        Text("${u.size / (1024 * 1024)} MB", style = Melyviz.small)
        // the action before the notes: long notes pushed it below the visible area (UI audit 5.1)
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            VrgChip("Letöltés és telepítés", true) { install() }
        }
        if (blocked) {
            Text("Az Androidnak engedélyeznie kell, hogy ez az app telepíthessen. Engedélyezd, majd gyere vissza.",
                style = Melyviz.small.copy(color = Melyviz.sand), modifier = Modifier.padding(top = 8.dp))
            Row(Modifier.padding(top = 6.dp)) { VrgChip("Engedély megnyitása") { openInstallSetting(host) } }
        }
        if (u.notes.isNotBlank()) {
            VrgSectionTitle("Mi változott")
            Text(u.notes, style = Melyviz.small)
        }
    }
}
