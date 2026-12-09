package hu.vrg.mobile.tokens

import android.app.Application
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.TokenReport
import hu.vrg.mobile.core.TokenSession
import hu.vrg.mobile.core.Tokens
import hu.vrg.mobile.core.TokensMsgs
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.HomeWidget
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.VrgLog
import hu.vrg.mobile.kit.relay.LinkState
import hu.vrg.mobile.kit.relay.Relay
import hu.vrg.mobile.kit.relay.Trust
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.vrgBorder
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.VrgChip
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import java.io.File
import java.util.Calendar

// Tokenek (WP M76): Claude Code's token use on the paired PC, live. The relay counts (relay-tokens.js), kit-core's Tokens.kt
// has the rules and the formats; this is the screen and the poll. While the screen is open it asks every 5 s; otherwise
// every minute while the relay is trusted, so the home widget stays fresh. Each good answer is kept as one summary line in
// filesDir/tokens/summary.txt, which the widget and the Gyorspanel read, and the widget is told to redraw.

object TokensFeature : VrgFeature {
    override val info = Catalogue.TOKENS
    private const val TAG = "tokens"
    private const val TICK_MS = 1_000L

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var app: Application? = null

    /** The last answer from the relay (good or refused). */
    val report = MutableStateFlow<TokenReport?>(null)
    /** The last good summary: from this run, or read back from the file. */
    val summary = MutableStateFlow<Tokens.Summary?>(null)

    @Volatile private var onScreen = false
    @Volatile private var lastAsk = 0L

    override fun init(app: Application) {
        this.app = app
        Relay.addCaps(listOf(Tokens.CAP))
        scope.launch { summary.value = read(app) }
        scope.launch { Relay.incoming.collect(::onMessage) }
        scope.launch {
            while (true) {
                delay(TICK_MS)
                val every = if (onScreen) Tokens.POLL_SCREEN_MS else Tokens.POLL_BACKGROUND_MS
                if (System.currentTimeMillis() - lastAsk >= every) ask()
            }
        }
    }

    override fun onForeground(on: Boolean) {
        onScreen = on
        if (on) ask()
    }

    override fun onAppVisible() { ask() }

    /** Asks the relay when the link is open and trusted; quietly does nothing otherwise. */
    fun ask() {
        if (Relay.state.value != LinkState.OPEN || Relay.trust.value != Trust.TRUSTED) return
        lastAsk = System.currentTimeMillis()
        Relay.send(TokensMsgs.list())
    }

    private fun onMessage(raw: String) {
        val r = TokensMsgs.parse(raw) ?: return
        report.value = r
        if (!r.ok) { VrgLog.w(TAG, r.reason ?: "elutasítva"); return }
        val s = Tokens.summary(r, System.currentTimeMillis()) ?: return
        summary.value = s
        val a = app ?: return
        try {
            val f = File(a.filesDir, Tokens.SUMMARY)
            f.parentFile?.mkdirs()
            f.writeText(s.encode())
        } catch (e: Exception) { VrgLog.w(TAG, "Az összegzés nem írható: ${e.message}") }
        HomeWidget.refresh(a)
    }

    /** The kept summary, for the widget and the Gyorspanel (null when there is none or it is a day old). */
    fun read(ctx: Context): Tokens.Summary? = try {
        val f = File(ctx.filesDir, Tokens.SUMMARY)
        if (f.exists()) Tokens.Summary.decode(f.readText(), System.currentTimeMillis()) else null
    } catch (e: Exception) { null }

    @Composable
    override fun Screen(host: FeatureHost) {
        val now by report.collectAsStateWithLifecycle()
        val link by Relay.state.collectAsStateWithLifecycle()
        val trust by Relay.trust.collectAsStateWithLifecycle()
        val pc by Relay.pc.collectAsStateWithLifecycle()
        LaunchedEffect(trust) { if (trust == Trust.TRUSTED) ask() }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp)) {
            FeatureTop(host, info) { if (trust == Trust.TRUSTED) VrgChip("⟳ Frissítés") { ask() } }
            pc?.let { Text("${it.name} · élő, 5 másodpercenként", style = Melyviz.readout) }
            when {
                link != LinkState.OPEN -> Gate("Nincs relé kapcsolat. Indítsd a relét a PC-n, és párosítsd a telefont.", host)
                trust == Trust.CHECKING -> Text("Azonosítás…", style = Melyviz.small, modifier = Modifier.padding(top = 8.dp))
                trust != Trust.TRUSTED -> Gate("Ez a telefon nincs párosítva ezzel a PC-vel: a tokenek csak párosított telefonnak látszanak.", host)
                else -> {
                    val r = now
                    when {
                        r == null -> Text("Tokenek olvasása…", style = Melyviz.small, modifier = Modifier.padding(top = 8.dp))
                        !r.ok -> Text(r.reason ?: "A relé elutasította.", style = Melyviz.small.copy(color = Melyviz.sand), modifier = Modifier.padding(top = 8.dp))
                        else -> Body(r)
                    }
                }
            }
            Spacer(Modifier.height(24.dp))
        }
    }

    @Composable
    private fun Gate(text: String, host: FeatureHost) {
        Text(text, style = Melyviz.small.copy(color = Melyviz.sand), modifier = Modifier.padding(top = 8.dp))
        summary.value?.let { Text("Utoljára: ${it.headline()} · ${Tokens.age(System.currentTimeMillis() - it.savedMs)}", style = Melyviz.small, modifier = Modifier.padding(top = 6.dp)) }
        Row(Modifier.padding(vertical = 6.dp)) { VrgChip("QR párosítás ›") { host.open(Catalogue.PAIR.id) } }
    }

    @Composable
    private fun Body(r: TokenReport) {
        val d = r.today
        val shape = RoundedCornerShape(Melyviz.radius)
        if (d != null) {
            Column(Modifier.fillMaxWidth().padding(top = 8.dp).background(Melyviz.surface, shape).vrgBorder(1.dp, Melyviz.line, shape).padding(14.dp)) {
                Text("MA · ${d.day}", style = Melyviz.small.copy(letterSpacing = 1.4.sp))
                Text("${Tokens.compact(d.tokens.total)} token", style = Melyviz.title.copy(fontSize = 30.sp, color = Melyviz.glow))
                Text("~${Tokens.forint(d.huf)} · ${Tokens.dollars(d.usd)}", style = Melyviz.label)
                val hit = d.tokens.cacheHit
                Text("${d.sessions} munkamenet" + (hit?.let { " · cache ${Tokens.percent(it * 100)}" } ?: "") +
                    (if (d.models.isNotEmpty()) " · " + d.models.joinToString(", ") else ""),
                    style = Melyviz.small, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Row(Modifier.fillMaxWidth().padding(top = 10.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                    Kind("bemenet", d.tokens.input); Kind("kimenet", d.tokens.output)
                    Kind("cache írás", d.tokens.cacheWrite); Kind("cache olvasás", d.tokens.cacheRead)
                }
                Hours(d.hours)
            }
        }
        Text(Tokens.ESTIMATE_NOTE, style = Melyviz.small.copy(color = Melyviz.faint), modifier = Modifier.padding(top = 6.dp))

        VrgSectionTitle("Futó munkamenetek (${r.sessions.size})")
        if (r.sessions.isEmpty()) Text("Az elmúlt 15 percben nem írt munkamenet a PC-n.", style = Melyviz.small)
        r.sessions.forEach { Session(it) }
    }

    @Composable
    private fun Kind(label: String, n: Long) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(Tokens.compact(n), style = Melyviz.label)
            Text(label, style = Melyviz.small.copy(fontSize = 10.sp))
        }
    }

    /** 24 bars, one an hour of the PC's day; the current hour is lit. */
    @Composable
    private fun Hours(hours: List<Long>) {
        val bars = Tokens.bars(hours)
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        val peak = hours.withIndex().maxByOrNull { it.value }
        val said = if (peak == null || peak.value <= 0) "Ma még nincs tokenhasználat." else "Óránként; a legtöbb ${peak.index} órakor: ${Tokens.compact(peak.value)}."
        Row(Modifier.fillMaxWidth().height(64.dp).padding(top = 12.dp).semantics { contentDescription = said }, verticalAlignment = Alignment.Bottom) {
            bars.forEachIndexed { i, f ->
                Box(Modifier.weight(1f).padding(horizontal = 1.dp).fillMaxHeight(if (f > 0f) f.coerceAtLeast(0.06f) else 0.02f)
                    .background(if (i == hour) Melyviz.glow else Melyviz.glowDim, RoundedCornerShape(1.dp)))
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            listOf("0", "6", "12", "18", "24").forEach { Text(it, style = Melyviz.readout.copy(fontSize = 9.sp)) }
        }
    }

    @Composable
    private fun Session(s: TokenSession) {
        val shape = RoundedCornerShape(Melyviz.radiusSmall)
        Column(Modifier.fillMaxWidth().padding(vertical = 4.dp).background(Melyviz.surface, shape).vrgBorder(1.dp, Melyviz.line, shape).padding(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(if (s.live) "● " else "○ ", style = Melyviz.label.copy(color = if (s.live) Melyviz.glow else Melyviz.faint))
                Text(s.title.ifBlank { s.project.ifBlank { s.id } }, style = Melyviz.label, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f))
                Text(if (s.live) "fut" else "áll", style = Melyviz.small, modifier = Modifier.padding(start = 6.dp))
            }
            Text(listOf(s.model, s.project, s.worktree.takeIf { it.isNotBlank() }?.let { "fa: $it" }, s.branch.takeIf { it.isNotBlank() }, s.id)
                .filter { !it.isNullOrBlank() }.joinToString(" · "), style = Melyviz.readout, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text("${Tokens.compact(s.total)} token · ~${Tokens.forint(s.huf)} · ${s.turns} kérés" + (s.pending?.let { " · vár: $it" } ?: ""),
                style = Melyviz.small, modifier = Modifier.padding(top = 2.dp))
            val pct = s.contextPct
            Row(Modifier.fillMaxWidth().padding(top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.weight(1f).height(6.dp).background(Melyviz.line, RoundedCornerShape(3.dp))) {
                    Box(Modifier.fillMaxWidth((pct / 100.0).toFloat().coerceIn(0f, 1f)).fillMaxHeight().background(fill(pct), RoundedCornerShape(3.dp)))
                }
                Text("kontextus ${Tokens.percent(pct)} · ${Tokens.compact(s.contextUsed)}/${Tokens.compact(s.contextWindow)}",
                    style = Melyviz.readout.copy(fontSize = 10.sp), modifier = Modifier.padding(start = 8.dp))
            }
        }
    }

    /** The context bar's colour: calm, then sand past 60 %, coral past 80 % (the fill is also written as a number). */
    private fun fill(pct: Double): Color = when {
        pct >= 80 -> Melyviz.coral
        pct >= 60 -> Melyviz.sand
        else -> Melyviz.glow
    }
}
