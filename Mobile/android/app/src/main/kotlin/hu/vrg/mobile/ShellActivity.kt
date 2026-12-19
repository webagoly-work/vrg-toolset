package hu.vrg.mobile

import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.core.content.IntentCompat
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.Cell
import hu.vrg.mobile.core.PhoneSheets
import hu.vrg.mobile.core.Sheets
import hu.vrg.mobile.core.SheetsDoc
import hu.vrg.mobile.core.DeskUnit
import hu.vrg.mobile.core.HomeMode
import hu.vrg.mobile.core.Kommand
import hu.vrg.mobile.core.Orientation
import hu.vrg.mobile.core.Reach
import hu.vrg.mobile.core.Links
import hu.vrg.mobile.core.Route
import hu.vrg.mobile.drop.DropFeature
import hu.vrg.mobile.kit.Access
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.ShellSettings
import hu.vrg.mobile.kit.postit.PostItLayer
import hu.vrg.mobile.kit.errors.ErrorReportLayer
import hu.vrg.mobile.kit.postit.PostItStore
import hu.vrg.mobile.core.PostIt
import hu.vrg.mobile.kit.theme.Melyviz
import hu.vrg.mobile.kit.ui.VarlerWatermark
import hu.vrg.mobile.kit.theme.MelyvizTheme
import hu.vrg.mobile.kit.theme.Palettes
import hu.vrg.mobile.sphere.SphereFeature
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import hu.vrg.mobile.core.HomeLayout
import hu.vrg.mobile.pair.PairFeature

// The one Activity. It shows either the home screen or one feature, routes links and keys to the
// feature on screen, and owns everything window-wide (system bars, keep-screen-on) so a feature
// leaving never leaves its flags behind. The look (palette, size) is the shell's too (ShellSettings,
// WP M1): it is applied here, around every screen, so no feature keeps a look of its own.

class ShellActivity : ComponentActivity(), FeatureHost {

    /** The feature on screen; null = home. Compose state. */
    private var current by mutableStateOf<String?>(null)
    private var message by mutableStateOf<String?>(null)
    /** The Asztal's dock (WP M19): the features opened in this run, newest first. */
    private var windows by mutableStateOf<List<String>>(emptyList())
    /** "Irányítópult nézet" from the Asztal's menu shows the home as one long page once, until Back (WP M38). */
    private var compactPeek by mutableStateOf(false)
    /** The Katalógus on screen (WP M38): the id of the page it opened at ("" = the first); null = not shown. */
    private var catalogAt by mutableStateOf<String?>(null)
    /** The feature a Lapok window shows full (WP M20); keys and the foreground go to it while no feature has the screen. */
    private var sheetFull by mutableStateOf<String?>(null)
    // The Varler power ON studio logo over the first screen of a cold start from the launcher (after a swipe-away too;
    // not on rotation, recreation or a link): black until tapped, then ON, then the screen the app was left on
    private var splash by mutableStateOf(false)

    private val prefs by lazy { getSharedPreferences("shell", Context.MODE_PRIVATE) }

    override val activity: ComponentActivity get() = this

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Back where the user left off (D-5): a Légegér user lands on the deck, not on a menu.
        current = savedInstanceState?.getString(KEY_CURRENT)
            ?: prefs.getString(KEY_LAST, null)?.takeIf { ShellSettings.value.startInLast && Registry.feature(it) != null }
        Melyviz.palette = Palettes.byId(ShellSettings.value.palette)
        applyOrientation(ShellSettings.value.orientation)
        SheetsStore.init(this)
        // the Asztal dock comes back after a swipe-away too (saved in onStop), not only after a recreation
        windows = savedInstanceState?.getStringArrayList(KEY_WINDOWS)
            ?: prefs.getString(KEY_WINDOWS, null).orEmpty().split(',').filter { Registry.feature(it) != null }.take(MAX_WINDOWS)
        splash = savedInstanceState == null && (intent?.action == null || intent.action == Intent.ACTION_MAIN)

        setContent {
            val look by ShellSettings.flow.collectAsStateWithLifecycle()
            // Fényjel R3: an open feature wears its family colour (Palettes.forFeature leaves every other palette alone)
            LaunchedEffect(look.palette, current) { Melyviz.palette = Palettes.forFeature(Palettes.byId(look.palette), current) }
            LaunchedEffect(look.orientation) { applyOrientation(look.orientation) }
            // UI size: every screen scales together, text included
            val d = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(d.density * look.uiScale, d.fontScale)) { MelyvizTheme {
                LaunchedEffect(Unit) { snapshotFlow { Melyviz.palette }.collect { applyBars() } }
                Box(Modifier.fillMaxSize().background(Melyviz.water)) {
                    val id = current
                    val feature = Registry.feature(id)
                    if (Access.locked && id !in LOCK_OPEN) {
                        LockScreen(onOpen = ::open)
                    } else if (feature != null) {
                        BackHandler { home() }
                        DisposableEffect(id) { onDispose { keepScreenOn(false) } }
                        // imePadding: edge-to-edge (targetSdk 35) no longer resizes the window for the keyboard (UI audit 4.4)
                        Box(Modifier.fillMaxSize().systemBarsPadding().imePadding()) { feature.Screen(this@ShellActivity) }
                    } else {
                        val planned = Catalogue.byId(id)
                        val at = catalogAt
                        if (at != null) {
                            BackHandler { catalogAt = null }
                            Box(Modifier.fillMaxSize().systemBarsPadding()) {
                                CatalogScreen(at, onBack = { catalogAt = null }, onOpen = { fid -> catalogAt = null; open(fid) })
                            }
                        } else if (planned != null) {
                            BackHandler { home() }
                            PlannedScreen(planned, onBack = ::home)
                        } else {
                            HomePages(look.home)
                        }
                    }
                    Note(message, Modifier.align(Alignment.BottomCenter))
                    // WP M73 Post-it: last in the root Box, so above every feature, the Asztal and the Katalógus (off = draws nothing)
                    PostItLayer(screen = postItScreen(look.home), onNote = ::note)
                    // WP M79 Hibanapló: a repeated error → own-window screenshot → "Küldesz hibajelentést?" (draws nothing until then)
                    ErrorReportLayer(this@ShellActivity, onNote = ::note)
                    // last of all: the power ON splash covers everything until it ends, then fades away
                    AnimatedVisibility(visible = splash, enter = EnterTransition.None, exit = fadeOut(tween(380))) { PowerSplash { splash = false } }
                }
            } }
        }
        handleLink(intent)
    }

    /** The screen key a Post-it anchors to (POSTIT.md §3.2): what the shell shows now. Reads Compose state, so it follows. */
    private fun postItScreen(home: HomeMode): String = PostIt.screen(when {
        Access.locked && current !in LOCK_OPEN -> "lock"
        Registry.feature(current) != null -> current!!
        catalogAt != null -> "catalog"
        current != null -> "planned/$current"
        sheetFull != null -> "sheet/$sheetFull"
        compactPeek || home == HomeMode.COMPACT -> "home/compact"
        else -> "home"
    })

    /** Home, and the Gömb one swipe to its right (WP M14). The sphere's own drags stay inside its disc. */
    @Composable
    private fun HomePages(mode: HomeMode) {
        val pages = rememberPagerState { 2 }
        val scope = rememberCoroutineScope()
        val toHome: () -> Unit = { scope.launch { pages.animateScrollToPage(0) } }
        BackHandler(pages.currentPage != 0, toHome)
        val sheets by SheetsStore.flow.collectAsStateWithLifecycle()
        // a sheet's windows have drags of their own (move, resize, a full feature's touchpad): no page swipe while a sheet
        // is up; the paged home swipes its own pages (Gömb is on its page 7), so only the one long page swipes to Gömb
        val list = mode == HomeMode.COMPACT || compactPeek
        val onSheet = sheets.active.isNotEmpty()
        HorizontalPager(pages, Modifier.fillMaxSize(), userScrollEnabled = !onSheet && (list || pages.currentPage != 0)) { page ->
            if (page != 0) Box(Modifier.fillMaxSize().systemBarsPadding()) { SphereFeature.Page(back = toHome, signIn = { open(Catalogue.ACCOUNT.id) }) }
            else Box(Modifier.fillMaxSize()) {
                VarlerWatermark()        // the Varler mark, faint, in the palette's glow, behind both homes
                BackHandler(compactPeek) { compactPeek = false }
                // Fényjel (R2): its own home, Vezérlőpult and dock; a sheet that is up keeps the Asztal around it
                if (Melyviz.palette.fenyjel && !onSheet) FenyjelShell(windows, desk, ::note) else Desk(sheets, list)
            }
        }
    }

    /** The Asztal with its Lapok (WP M20): the tabs in the top strip, the active sheet in the sheet area, the panels over it. */
    @Composable
    private fun Desk(sheets: SheetsDoc, list: Boolean) {
        var pickAt by remember { mutableStateOf<Cell?>(null) }
        var picking by remember { mutableStateOf(false) }
        var adding by remember { mutableStateOf(false) }
        var menuFor by remember { mutableStateOf<String?>(null) }
        Box(Modifier.fillMaxSize()) {
            DeskScreen(
                windows, desk, list,
                sheetArea = if (Sheets.phone.sheetOf(sheets, sheets.active) == null) null
                else { m -> SheetArea(m, sheets, sheetsHost) { c -> pickAt = c; picking = true } },
                tabs = { SheetTabs(sheets, onAdd = { adding = true }, onMenu = { menuFor = it }, onHomeLong = ::toggleHomeView, modifier = Modifier.weight(1f, fill = false)) },
            )
            if (picking) SheetPicker(pickAt) { picking = false }
            if (adding) NewSheetPanel(sheets) { adding = false }
            menuFor?.let { SheetMenu(sheets, it) { menuFor = null } }
        }
    }

    private val sheetsHost by lazy { SheetsHost(this, current = { current }, onFull = { sheetFull = it }) }

    @Composable
    private fun Note(text: String?, modifier: Modifier) {
        if (text == null) return
        // read out by TalkBack, above the dock, a little longer, and a tap puts it away (UI audit 6.5, 8.5)
        LaunchedEffect(text) { delay(6000); if (message == text) message = null }
        Text(
            text, style = Melyviz.label,
            modifier = modifier.systemBarsPadding().padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 72.dp)
                .background(Melyviz.raised, RoundedCornerShape(Melyviz.radiusSmall))
                .clickable(onClickLabel = "elrejtés") { if (message == text) message = null }
                .semantics { liveRegion = LiveRegionMode.Polite }
                .padding(horizontal = 14.dp, vertical = 10.dp),
        )
    }

    // ---- the Asztal (WP M19) ------------------------------------------------------------------------

    private val desk = DeskActions(open = ::open, openUnit = ::openUnit, runKommand = ::runKommand,
        cycleOrientation = { ShellSettings.update { it.copy(orientation = it.orientation.next()) }.also { note("Tájolás: " + ShellSettings.value.orientation.label) } },
        // the dock's RCO: a window leaves the bar (the dock only shows on the Asztal, so none of them is on screen)
        closeWindow = { id -> windows = windows - id },
        closeOthers = { keep -> windows = windows.filter { it == keep } },
        openApp = { id -> openRoute(Route(Catalogue.APPS.id, id)) },
        openRoute = { r -> openRoute(r) },
        describe = { id -> catalogAt = id },
        scan = { PairFeature.scan(); open(Catalogue.PAIR.id) })

    /** A long press on ⌂ (WP M38): the swiped pages ⇄ one long page, the same order. Kept as the Kezdőlap setting. */
    private fun toggleHomeView() {
        compactPeek = false
        val next = if (ShellSettings.value.home == HomeMode.DESK) HomeMode.COMPACT else HomeMode.DESK
        ShellSettings.update { it.copy(home = next) }
        note("Kezdőlap: " + next.label.lowercase())
    }

    private fun applyOrientation(o: Orientation) {
        requestedOrientation = when (o) {
            Orientation.AUTO -> ActivityInfo.SCREEN_ORIENTATION_FULL_USER
            Orientation.PORTRAIT -> ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            Orientation.LANDSCAPE -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        }
    }

    /** A Desktop unit from the ◣ menu or Kommand: the phone's feature, an M21 app, the relay's side, or why not. */
    private fun openUnit(u: DeskUnit) {
        when (u.reach) {
            Reach.NATIVE -> when (u.target) {
                "desk" -> { compactPeek = false; note("Ez az Asztal.") }
                "kompakt" -> compactPeek = true
                "kommand" -> note("A Kommand a felső sávban van.")
                "browser" -> open(Catalogue.WEB.id)
                else -> open(u.target)
            }
            Reach.WEBAPP -> openRoute(Route(Catalogue.APPS.id, u.target))
            Reach.PC -> when {
                u.target.startsWith("port:") -> open(Catalogue.PORTS.id)
                // a PC folder unit (M23): PC ablakok at the unit's own folder (Munkák → Full\jobs, …), else at the roots
                u.target == Catalogue.PCWIN.id && u.id in hu.vrg.mobile.core.PcFiles.PLACES -> openRoute(Route(u.target, u.id))
                else -> open(u.target)
            }
            Reach.NONE -> if (u.id == "mail") mailApp() else note("${u.hu}: ${u.target}")
        }
    }

    private fun runKommand(id: String) {
        if (id.startsWith("url:")) { browse(id.removePrefix("url:")); return }
        ShellSettings.update { it.copy(kommandRecent = Kommand.remember(it.kommandRecent, id)) }
        when {
            id.startsWith("win:") -> open(id.removePrefix("win:"))
            id.startsWith("feat:") -> open(id.removePrefix("feat:"))
            id.startsWith("cat:") -> hu.vrg.mobile.core.DeskCatalog.UNITS.firstOrNull { it.id == id.removePrefix("cat:") }?.let(::openUnit)
        }
    }

    override fun openRoute(route: Route) {
        if (route.feature == Catalogue.SHEETS.id && route.path.isNotEmpty()) { openSheetPreset(route.path); return }
        open(route.feature)
        Registry.feature(route.feature)?.open(route)
    }

    /** vrg://sheets/<preset id>: the Asztal on that Lap (the open one of that name, or a new one), e.g. vrg://sheets/figyelo. */
    private fun openSheetPreset(id: String) {
        open(Catalogue.DESK.id)
        val d = SheetsStore.value
        val n = PhoneSheets.openPreset(d, id.lowercase())
        when {
            n == null -> note("Lapok: nincs ilyen lap: $id")
            n === d && d.sheets.size >= Sheets.MAX_SHEETS -> note("Nincs hely új lapnak (legfeljebb ${Sheets.MAX_SHEETS}). Zárj be egy lapot.")
            else -> SheetsStore.update { PhoneSheets.openPreset(it, id.lowercase()) ?: it }
        }
    }

    /** A web address (the Kommand's URLs): the Böngésző (WP M68) opens http / https in the app; anything else the phone's browser. */
    private fun browse(url: String) {
        if (hu.vrg.mobile.core.WebRules.isWebUrl(url) && Registry.feature(Catalogue.WEB.id) != null) {
            val r = Route(Catalogue.WEB.id, "", mapOf("u" to url))
            open(r.feature)
            if (Registry.feature(r.feature)?.open(r) == true) return
        }
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (e: Exception) { note("Nincs böngésző a telefonon.") }
    }

    private fun mailApp() {
        try { startActivity(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_EMAIL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        catch (e: Exception) { note("Posta: nincs levelezőalkalmazás a telefonon.") }
    }

    private fun applyBars() {
        val p = Melyviz.palette
        @Suppress("DEPRECATION")
        window.statusBarColor = p.abyss.toArgb()
        @Suppress("DEPRECATION")
        window.navigationBarColor = p.abyss.toArgb()
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = p.light
            isAppearanceLightNavigationBars = p.light
        }
    }

    // ---- FeatureHost -------------------------------------------------------------------------------

    override fun keepScreenOn(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun home() {
        Registry.feature(current)?.onForeground(false)
        current = null
        prefs.edit().remove(KEY_LAST).apply()
    }

    override fun open(featureId: String) {
        catalogAt = null
        if (featureId == Catalogue.DESK.id) {   // the Asztal is the home itself
            home(); compactPeek = false
            return
        }
        if (featureId == Catalogue.CATALOG.id) { home(); catalogAt = ""; return }   // WP M38: a shell screen over the home
        HomeLayout.SHORTCUTS[featureId]?.let { apps ->   // WP M38: a home tile for web apps of Alkalmazások
            if (apps.size == 1) openRoute(Route(Catalogue.APPS.id, apps[0])) else openRoute(Route(Catalogue.APPS.id))
            return
        }
        if (featureId == Catalogue.DEVLAP.id) {   // M66: the home's DevLap tile shows the DevLap sheet (the open one, or a new one)
            open(Catalogue.DESK.id)
            val d = SheetsStore.value
            if (d.sheets.none { it.name == Catalogue.DEVLAP.title } && d.sheets.size >= Sheets.MAX_SHEETS)
                note("Nincs hely új lapnak (legfeljebb ${Sheets.MAX_SHEETS}). Zárj be egy lapot.")
            else SheetsStore.update { PhoneSheets.openDevLap(it) }
            return
        }
        if (featureId == Catalogue.SHEETS.id) {   // Lapok lives in the Asztal: show a sheet (the first one, or a new blank one)
            open(Catalogue.DESK.id)
            SheetsStore.update { d ->
                if (d.sheets.isEmpty()) Sheets.phone.addSheet(d, "Lap")
                else if (d.active.isEmpty()) Sheets.phone.activate(d, d.sheets.first().id) else d
            }
            return
        }
        if (featureId == current) return
        Registry.feature(current)?.onForeground(false)
        current = featureId
        val f = Registry.feature(featureId)
        if (f != null) {
            windows = (listOf(featureId) + windows.filter { it != featureId }).take(MAX_WINDOWS)
            prefs.edit().putString(KEY_LAST, featureId).apply()
            f.onForeground(true)
        }
    }

    override fun note(text: String) { message = text }

    // ---- links, keys, lifecycle --------------------------------------------------------------------

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleLink(intent)
    }

    private fun handleLink(i: Intent?) {
        // "Megosztás → PC-re" (the ShareToPc alias): files to the PC's board, text to its clipboard (Átadás, M12)
        if (i != null && i.component?.className?.endsWith(".ShareToPc") == true &&
            (i.action == Intent.ACTION_SEND || i.action == Intent.ACTION_SEND_MULTIPLE)) {
            val uris = if (i.action == Intent.ACTION_SEND_MULTIPLE)
                IntentCompat.getParcelableArrayListExtra(i, Intent.EXTRA_STREAM, Uri::class.java).orEmpty()
            else listOfNotNull(IntentCompat.getParcelableExtra(i, Intent.EXTRA_STREAM, Uri::class.java))
            open(Catalogue.DROP.id)
            DropFeature.share(uris, i.getStringExtra(Intent.EXTRA_TEXT))
            return
        }
        // "Megosztás → VRG Mobile" with text from any app: a note in VRG Jegyzetek (M69), origin Megosztás
        if (i?.action == Intent.ACTION_SEND && i.type?.startsWith("text/") == true) {
            val text = i.getStringExtra(Intent.EXTRA_TEXT) ?: return
            // a tester's Post-it export shared as text goes to the overlay's inbox, not to VRG Jegyzetek (WP M73)
            if (PostIt.looksLikeBundle(text)) { note(PostItStore.importText(text)); return }
            val r = Route(Catalogue.NOTES.id, "new", mapOf("text" to text, "from" to "megosztas"))
            open(r.feature)
            Registry.feature(r.feature)?.open(r)
            return
        }
        val link = i?.dataString ?: return
        val r = Links.route(link)
        if (r == null) { note("Ismeretlen link: $link"); return }
        if (r.feature == Catalogue.SHEETS.id && r.path.isNotEmpty()) { openSheetPreset(r.path); return }
        open(r.feature)
        val f = Registry.feature(r.feature)
        if (f != null && !f.open(r) && r.path.isNotEmpty()) note("${f.info.title}: ezt a linket nem ismeri")
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean =
        Registry.feature(current ?: sheetFull)?.onKey(event) == true || super.dispatchKeyEvent(event)

    override fun onResume() {
        super.onResume()
        Registry.feature(current ?: sheetFull)?.onForeground(true)
        Registry.built.forEach { it.onAppVisible() }
    }

    override fun onPause() {
        Registry.feature(current ?: sheetFull)?.onForeground(false)
        super.onPause()
    }

    /** Leaving the screen: the home-screen icon takes the palette's colours (switched here, not while choosing). */
    override fun onStop() {
        LauncherIcon.apply(this, ShellSettings.value.palette)
        prefs.edit().putString(KEY_WINDOWS, windows.joinToString(",")).apply()
        super.onStop()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(KEY_CURRENT, current)
        outState.putStringArrayList(KEY_WINDOWS, ArrayList(windows))
    }

    private companion object {
        const val KEY_CURRENT = "current"
        const val KEY_LAST = "last"
        const val KEY_WINDOWS = "windows"
        const val MAX_WINDOWS = 8
    }
}
