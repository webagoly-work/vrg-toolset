package hu.vrg.mobile.quick

import android.app.Application
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.FeatureIcons
import hu.vrg.mobile.core.LaunchEntry
import hu.vrg.mobile.core.Links
import hu.vrg.mobile.core.QuickItem
import hu.vrg.mobile.core.QuickKind
import hu.vrg.mobile.core.QuickPanel
import hu.vrg.mobile.core.Tokens
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.HomeWidget
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.kit.relay.Relay
import hu.vrg.mobile.kit.relay.Trust
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.theme.vrgBorder
import hu.vrg.mobile.kit.ui.FeatureTop
import hu.vrg.mobile.kit.ui.PixelIcon
import hu.vrg.mobile.kit.ui.RcoItem
import hu.vrg.mobile.kit.ui.RcoMenu
import hu.vrg.mobile.kit.ui.VrgSectionTitle
import hu.vrg.mobile.kit.ui.rco
import hu.vrg.mobile.launch.LaunchFeature
import hu.vrg.mobile.tokens.TokensFeature
import kotlinx.coroutines.flow.MutableStateFlow

// Gyorspanel (WP M77): everything VRG Mobile reaches, on one panel. On top the Tokenek strip (the last summary, a tap opens
// Tokenek), then one search box, then the sections kit-core's QuickPanel builds: Rögzített (the pins), the catalogue's groups,
// the web apps and, with a trusted relay, the PC's START list (Indítópult's). A tap opens or starts; a long press pins,
// unpins or moves a pin. The pins are kept in SharedPreferences "vrg.quick" so the home widget can read them with the app closed.

object QuickFeature : VrgFeature {
    override val info = Catalogue.QUICK
    private const val COLUMNS = 4

    private var app: Application? = null
    val pins = MutableStateFlow(QuickPanel.DEFAULT_PINS)

    override fun init(app: Application) {
        this.app = app
        pins.value = load(app)
    }

    /** The stored pins (the defaults on a fresh phone). The widget calls this too. */
    fun load(ctx: Context): List<String> =
        QuickPanel.decodePins(ctx.getSharedPreferences(QuickPanel.PREFS, Context.MODE_PRIVATE).getString(QuickPanel.KEY_PINS, null))

    private fun save(next: List<String>) {
        pins.value = next
        val a = app ?: return
        a.getSharedPreferences(QuickPanel.PREFS, Context.MODE_PRIVATE).edit().putString(QuickPanel.KEY_PINS, QuickPanel.encodePins(next)).apply()
        HomeWidget.refresh(a)
    }

    private fun open(item: QuickItem, host: FeatureHost, pcs: List<LaunchEntry>) {
        if (!item.enabled) { host.note("Nem érhető el: ${item.title}"); return }
        when (item.kind) {
            QuickKind.PC -> {
                val e = pcs.firstOrNull { it.id == item.launchId } ?: run { host.note("A PC listája elavult: frissítsd."); return }
                LaunchFeature.start(e)?.let(host::note)
            }
            else -> {
                val r = Links.route(item.link) ?: run { host.note("Nem nyitható: ${item.title}"); return }
                host.openRoute(r)
            }
        }
    }

    @Composable
    override fun Screen(host: FeatureHost) {
        val pinned by pins.collectAsStateWithLifecycle()
        val trust by Relay.trust.collectAsStateWithLifecycle()
        val launch by LaunchFeature.list.collectAsStateWithLifecycle()
        val tokens by TokensFeature.summary.collectAsStateWithLifecycle()
        var query by rememberSaveable { mutableStateOf("") }
        LaunchedEffect(trust) { if (trust == Trust.TRUSTED && launch == null) LaunchFeature.refresh() }

        val pcs = launch?.takeIf { it.ok }?.entries.orEmpty()
        val sections = remember(pinned, query, pcs) { QuickPanel.sections(pinned, query, pcs) }

        Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp)) {
            FeatureTop(host, info)
            TokenStrip(tokens, host)
            OutlinedTextField(
                value = query, onValueChange = { query = it }, singleLine = true,
                modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                placeholder = { Text("Keresés: funkció, alkalmazás, PC eszköz…", style = Melyviz.small) },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = Melyviz.glow, unfocusedBorderColor = Melyviz.line,
                    focusedTextColor = Melyviz.ink, unfocusedTextColor = Melyviz.ink, cursorColor = Melyviz.glow,
                ),
            )
            if (query.isBlank() && trust != Trust.TRUSTED)
                Text("Párosított PC-vel itt jelennek meg a START eszközei is.", style = Melyviz.small.copy(color = Melyviz.faint), modifier = Modifier.padding(top = 6.dp))
            sections.forEach { sec ->
                VrgSectionTitle(sec.title)
                if (sec.items.isEmpty()) Text("Nincs találat.", style = Melyviz.small)
                sec.items.chunked(COLUMNS).forEach { row ->
                    Row(Modifier.fillMaxWidth()) {
                        row.forEach { item -> Tile(item, item.key in pinned, pinned, Modifier.weight(1f)) { open(item, host, pcs) } }
                        repeat(COLUMNS - row.size) { Spacer(Modifier.weight(1f)) }
                    }
                }
            }
            Text("Hosszú nyomás: rögzítés, levétel, sorrend. A rögzítettek első ${QuickPanel.WIDGET_SLOTS} telefonos eleme a kezdőképernyő-widget gombja.",
                style = Melyviz.small.copy(color = Melyviz.faint), modifier = Modifier.padding(top = 14.dp))
            Spacer(Modifier.height(24.dp))
        }
    }

    @Composable
    private fun TokenStrip(s: Tokens.Summary?, host: FeatureHost) {
        val shape = RoundedCornerShape(Melyviz.radiusSmall)
        val now = System.currentTimeMillis()
        Row(
            Modifier.fillMaxWidth().padding(top = 4.dp).heightIn(min = 48.dp).background(Melyviz.surface, shape).vrgBorder(1.dp, Melyviz.line, shape)
                .clickable(role = Role.Button, onClickLabel = "Tokenek megnyitása") { host.open(Catalogue.TOKENS.id) }.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            FeatureIcons.of(Catalogue.TOKENS)?.let { PixelIcon(it, 20.dp) }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                if (s == null) Text("Tokenek: még nincs adat a PC-ről", style = Melyviz.label)
                else {
                    Text("Ma: ${s.headline()}", style = Melyviz.label.copy(color = if (s.stale(now)) Melyviz.muted else Melyviz.ink))
                    Text(s.detail(now), style = Melyviz.small)
                }
            }
            Text("›", style = Melyviz.label.copy(color = Melyviz.muted))
        }
    }

    @Composable
    private fun Tile(item: QuickItem, isPinned: Boolean, pinned: List<String>, modifier: Modifier, onTap: () -> Unit) {
        var menu by remember { mutableStateOf(false) }
        Box(modifier.padding(2.dp)) {
            Column(
                Modifier.fillMaxWidth().heightIn(min = 72.dp)
                    .rco(onClick = onTap, onLong = { menu = true }, longLabel = "rögzítés és sorrend", onClickLabel = item.title)
                    .alpha(if (item.enabled) 1f else 0.45f).padding(vertical = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                val px = FeatureIcons.of(item.iconOf)
                if (px != null) PixelIcon(px, 28.dp, contentDescription = null) else Text(item.glyph, style = Melyviz.glyph)
                Text(
                    (if (isPinned) "★ " else "") + item.label + if (item.kind == QuickKind.PC) " ⇢" else "",
                    style = Melyviz.small.copy(color = Melyviz.ink, fontSize = 11.sp), textAlign = TextAlign.Center,
                    maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 4.dp),
                )
            }
            val idx = pinned.indexOf(item.key)
            RcoMenu(menu, { menu = false }, item.title, buildList {
                add(RcoItem("▶", if (item.kind == QuickKind.PC) "Indítás a PC-n" else "Megnyitás", enabled = item.enabled) { onTap() })
                add(RcoItem(if (isPinned) "☆" else "★", if (isPinned) "Levétel a rögzítettek közül" else "Rögzítés") { save(QuickPanel.toggle(pinned, item.key)) })
                if (isPinned && idx > 0) add(RcoItem("‹", "Előrébb") { save(QuickPanel.move(pinned, item.key, -1)) })
                if (isPinned && idx >= 0 && idx < pinned.size - 1) add(RcoItem("›", "Hátrébb") { save(QuickPanel.move(pinned, item.key, +1)) })
            })
        }
    }
}
