package hu.vrg.mobile.settings

import android.content.Context
import android.content.pm.PackageManager
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.pm.PackageInfoCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.LifecycleResumeEffect
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.DictMode
import hu.vrg.mobile.core.DictationPlan
import hu.vrg.mobile.core.ErrorReport
import hu.vrg.mobile.core.Redact
import hu.vrg.mobile.kit.errors.VrgErrors
import hu.vrg.mobile.kit.ui.Dictation
import hu.vrg.mobile.core.HomeMode
import hu.vrg.mobile.core.Orientation
import hu.vrg.mobile.core.InboxChannel
import hu.vrg.mobile.core.Look
import hu.vrg.mobile.kit.postit.PostItStore
import hu.vrg.mobile.kit.VrgNotify
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.ShellSettings
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.relay.Relay
import hu.vrg.mobile.kit.relay.Trust
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.Palettes
import hu.vrg.mobile.kit.ui.PaletteRow
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import hu.vrg.mobile.kit.ui.VrgSlider
import hu.vrg.mobile.kit.ui.VrgToggle
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.FjBlurb

// Beállítások (WP M1): the settings that belong to the whole app, not to one feature.
//   Megjelenés       palette and size, applied by the shell to every screen
//   Értesítések      the notification channels (M10), each opening Android's own switch
//   Indulás          reopen the last feature (D-5)
//   Párosított PC-k  filled in by QR párosítás (M2); removable here
//   Névjegy          version, build, commit, open-source notices
//   Napló            the last 200 lines of VrgLog

object SettingsFeature : VrgFeature {
    override val info = Catalogue.SETTINGS

    @OptIn(ExperimentalLayoutApi::class)
    @Composable
    override fun Screen(host: FeatureHost) {
        val s by ShellSettings.flow.collectAsStateWithLifecycle()
        val log by VrgLog.lines.collectAsStateWithLifecycle()
        val livePc by Relay.pc.collectAsStateWithLifecycle()
        val trust by Relay.trust.collectAsStateWithLifecycle()
        val ctx = LocalContext.current
        val clipboard = LocalClipboardManager.current
        val about = remember { About.read(ctx) }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            FeatureTop(host, info)
            FjBlurb("Az egész alkalmazásra érvényes")

            // ---- look ------------------------------------------------------------------------------
            VrgSectionTitle("Megjelenés — paletta")
            Palettes.ALL.forEach { p ->
                PaletteRow(p, selected = s.palette == p.id) {
                    ShellSettings.update { it.copy(palette = p.id) }
                    VrgLog.i(info.id, "Paletta: ${p.name}")
                }
            }
            Spacer(Modifier.height(6.dp))
            VrgSlider("Kezelőfelület mérete", s.uiScale, Look.SCALE, "%.2f×") { v ->
                ShellSettings.update { it.copy(uiScale = Look.scale(v)) }
            }
            Text("Minden képernyőre érvényes, a Légegérre is.", style = Melyviz.small)

            // ---- notifications (WP M10): Android owns the switches; this lists them and opens each ------
            VrgSectionTitle("Értesítések")
            var tick by remember { mutableIntStateOf(0) }
            LifecycleResumeEffect(Unit) { tick++; onPauseOrDispose { } }
            val allowed = remember(tick) { VrgNotify.allowed(ctx) }
            if (!allowed) Text("A telefonos értesítések most ki vannak kapcsolva (engedély vagy az app kapcsolója). Az Értesítések lista így is frissül.",
                style = Melyviz.small.copy(color = Melyviz.sand))
            InboxChannel.entries.forEach { c ->
                val on = remember(tick) { VrgNotify.channelOn(ctx, c) }
                Row(Modifier.fillMaxWidth().heightIn(min = 48.dp).clickable { runCatching { ctx.startActivity(VrgNotify.settingsIntent(ctx, c)) } }.padding(vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(c.title, style = Melyviz.label)
                        Text(c.blurb, style = Melyviz.small)
                    }
                    Text(if (on && allowed) "be ›" else "ki ›", style = Melyviz.readout.copy(color = if (on && allowed) Melyviz.glow else Melyviz.faint))
                }
            }
            Row(Modifier.padding(top = 4.dp)) { VrgChip("Értesítések ›") { host.open(Catalogue.INBOX.id) } }

            // ---- start -----------------------------------------------------------------------------
            VrgSectionTitle("Indulás")
            // WP M19: the Asztal or the tile home, and the manual orientation (also the Asztal's top-strip button)
            Text("Kezdőlap", style = Melyviz.label)
            FlowRow(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                HomeMode.entries.forEach { m -> VrgChip(m.label, selected = s.home == m) { ShellSettings.update { it.copy(home = m) } } }
            }
            Text("Tájolás", style = Melyviz.label)
            FlowRow(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Orientation.entries.forEach { o -> VrgChip(o.glyph + " " + o.label, selected = s.orientation == o) { ShellSettings.update { it.copy(orientation = o) } } }
            }
            VrgToggle("Az utoljára nyitott funkcióval induljon", s.startInLast) { v ->
                ShellSettings.update { it.copy(startInLast = v) }
            }

            // ---- Post-it (WP M73, docs/notes/POSTIT.md) ---------------------------------------------
            VrgSectionTitle("Post-it jegyzetek")
            val pi by PostItStore.flow.collectAsStateWithLifecycle()
            VrgToggle("Post-it jegyzetek a képernyőn", pi.enabled) { PostItStore.setEnabled(it) }
            Text(if (pi.enabled) "Bal felül két gomb, minden képernyő fölött: 👁 mutat / elrejt · 📌 élesít, a következő koppintás oda tűz egy jegyzetet. " +
                "Hosszan nyomva a 📌-t: név, küldés a fejlesztőnek, törlés."
            else "Tesztelőknek: jegyzet a képernyő egy pontjára, amit aztán elküldhetsz a fejlesztőnek.", style = Melyviz.small)
            VrgToggle("Fejlesztői réteg engedélyezése (a tesztelők jegyzetei)", pi.devAllowed) { PostItStore.setDevAllowed(it) }

            // ---- paired PCs ------------------------------------------------------------------------
            VrgSectionTitle("Párosított PC-k")
            if (s.pairedPcs.isEmpty()) {
                Text("Még nincs párosított PC. A QR párosítás tölti meg ezt a listát.", style = Melyviz.small)
            } else s.pairedPcs.forEach { pc ->
                // unpairing also removes this phone on the PC: asked once more (UI audit 5.6)
                var sure by remember(pc.pcId) { mutableStateOf(false) }
                Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(pc.name.ifBlank { pc.pcId } + if (livePc?.id == pc.pcId && trust == Trust.TRUSTED) "  ✓ vonalban" else "", style = Melyviz.label)
                        Text("${pc.relay}  ·  ${DAY.format(Date(pc.pairedAt))}", style = Melyviz.readout)
                    }
                    // also removed on the PC when it is the one connected (Relay sends unpair)
                    if (!sure) VrgChip("Törlés…") { sure = true }
                }
                if (sure) Row(Modifier.padding(bottom = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    VrgChip("Igen, törlés", true) { sure = false; Relay.forget(pc) }
                    VrgChip("Mégse") { sure = false }
                }
            }
            Row(Modifier.padding(top = 8.dp)) { VrgChip("QR párosítás ›") { host.open(Catalogue.PAIR.id) } }

            // ---- dictation (WP M79): which engine first, what the phone offers, forget what failed ---------
            VrgSectionTitle("Diktálás 🎤")
            var dmode by remember { mutableStateOf(Dictation.mode(ctx)) }
            var diag by remember { mutableStateOf<List<String>?>(null) }
            FlowRow(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                DictMode.entries.forEach { m -> VrgChip(m.label, selected = dmode == m) { dmode = m; Dictation.setMode(ctx, m); diag = null } }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("Diagnózis") { diag = DictationPlan.diagnosis(Dictation.caps(ctx), dmode) }
                VrgChip("Alaphelyzet") { Dictation.reset(ctx); host.note("A diktálás elfelejtette, mi működött és mi nem.") }
            }
            diag?.let { lines ->
                lines.forEach { Text(it, style = Melyviz.readout.copy(fontSize = 11.sp)) }
                VrgChip("Másolás") { clipboard.setText(AnnotatedString(lines.joinToString("\n"))); host.note("A diagnózis a vágólapon") }
            }

            // ---- error autolog (WP M79): on/off, the repeat threshold, the screenshot, the log itself ----------
            VrgSectionTitle("Hibanapló")
            val es by VrgErrors.settings.collectAsStateWithLifecycle()
            val errs by VrgErrors.entries.collectAsStateWithLifecycle()
            VrgToggle("Ismétlődő hibánál kérdezzen (hibajelentés)", es.on) { VrgErrors.setSettings(es.copy(on = it)) }
            Text("Ugyanaz a hiba ennyiszer:", style = Melyviz.label)
            FlowRow(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(2, 3, 5).forEach { n -> VrgChip("$n×", selected = es.threshold == n) { VrgErrors.setSettings(es.copy(threshold = n)) } }
            }
            Text("ennyi időn belül:", style = Melyviz.label)
            FlowRow(Modifier.padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(30, 60, 120).forEach { s2 -> VrgChip("$s2 mp", selected = es.windowSec == s2) { VrgErrors.setSettings(es.copy(windowSec = s2)) } }
            }
            VrgToggle("Képernyőkép az app saját ablakáról (küldés előtt takarható)", es.shots) { VrgErrors.setSettings(es.copy(shots = it)) }
            Text("A napló csak ezen a telefonon van (${errs.size} bejegyzés). Semmi nem megy el magától: küldés előtt mindig megmutatja, mi menne.",
                style = Melyviz.small)
            Row(Modifier.padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("Másolás") {
                    clipboard.setText(AnnotatedString(errs.joinToString("\n") { e -> "${ErrorReport.stamp(e.at)}  ${e.feature}  ${e.kind.id}  ${e.code}  ${Redact.text(e.message)}" }))
                    host.note("A hibanapló (kitakarva) a vágólapon")
                }
                VrgChip("Törlés") { VrgErrors.clear(); host.note("A hibanapló, a képek és a jelentésfájlok törölve") }
                VrgChip("Próba") { VrgErrors.rehearse() }
            }
            if (es.muted.isNotEmpty()) Row(Modifier.padding(top = 4.dp)) {
                VrgChip("Némított hibák újra (${es.muted.size})") { VrgErrors.setSettings(es.copy(muted = emptySet())) }
            }
            errs.takeLast(8).asReversed().forEach { e ->
                Text("${ErrorReport.stamp(e.at).substring(5)}  ${e.feature}  ${e.code}", style = Melyviz.readout.copy(fontSize = 10.sp, color = Melyviz.sand))
            }

            // ---- about -----------------------------------------------------------------------------
            VrgSectionTitle("Névjegy")
            Text("VRG Mobile ${about.version}", style = Melyviz.label)
            Text("build ${about.build}  ·  commit ${about.commit}", style = Melyviz.readout)
            Text("hu.vrg.mobile  ·  Android ${android.os.Build.VERSION.RELEASE}", style = Melyviz.readout)
            Spacer(Modifier.height(8.dp))
            Text("Nyílt forrású összetevők", style = Melyviz.small.copy(color = Melyviz.faint))
            NOTICES.forEach { (name, licence) ->
                Row(Modifier.fillMaxWidth()) {
                    Text(name, style = Melyviz.small, modifier = Modifier.weight(1f))
                    Text(licence, style = Melyviz.readout)
                }
            }

            // ---- log -------------------------------------------------------------------------------
            VrgSectionTitle("Napló — utolsó ${log.size} sor")
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                VrgChip("Másolás") {
                    clipboard.setText(AnnotatedString(log.joinToString("\n") { it.format() }))
                    host.note("A napló a vágólapon")
                }
                VrgChip("Törlés") { VrgLog.clear() }
            }
            Spacer(Modifier.height(6.dp))
            if (log.isEmpty()) Text("Üres. A funkciók ide írják, mi történt (kapcsolódás, bontás, hibák).", style = Melyviz.small)
            log.asReversed().forEach { l ->
                Text(l.format(), style = Melyviz.readout.copy(fontSize = 10.sp, color = if (l.warn) Melyviz.sand else Melyviz.muted))
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    private val DAY = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT)

    /** What this APK is made of. Apache 2.0 asks for the notice, not the text; ML Kit comes under Google's own terms. */
    private val NOTICES = listOf(
        "Kotlin, kotlinx.coroutines (JetBrains)" to "Apache 2.0",
        "AndroidX, Jetpack Compose, Material 3, CameraX (Google)" to "Apache 2.0",
        "OkHttp, Okio (Square)" to "Apache 2.0",
        "ML Kit vonalkód-olvasó (Google)" to "ML Kit Terms",
        // WP M16: the kit palettes' faces; the full licence texts are in the APK (assets/licenses)
        "Inter, Barlow Condensed, JetBrains Mono betűk" to "SIL OFL 1.1",
    )
}

/** Version, build number and commit, read from the installed package. */
private data class About(val version: String, val build: Long, val commit: String) {
    companion object {
        fun read(ctx: Context): About {
            val pm = ctx.packageManager
            @Suppress("DEPRECATION")
            val pi = pm.getPackageInfo(ctx.packageName, 0)
            @Suppress("DEPRECATION")
            val meta = pm.getApplicationInfo(ctx.packageName, PackageManager.GET_META_DATA).metaData
            val sha = meta?.getString("vrg.gitSha")?.removePrefix("git:") ?: "?"
            return About(pi.versionName ?: "?", PackageInfoCompat.getLongVersionCode(pi), sha)
        }
    }
}
