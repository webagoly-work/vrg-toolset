package hu.vrg.mobile.core

// Gyorspanel (WP M77): everything VRG Mobile can reach, on one panel, one tap away. Three kinds of thing:
//
//   f:<feature id>   a VRG Mobile feature (the catalogue)                              → vrg://<id>
//   a:<app id>       a web app of Alkalmazások (DeskApps: Planner, kalkulátorok, …)    → vrg://apps/<app id>
//   pc:<launch id>   a START tool or server on the paired PC (Indítópult's list)       → launch.run on the relay
//
// Pins come first, in the user's order (long press pins or unpins; the first [WIDGET_SLOTS] pins that open on the phone
// are also the home widget's buttons); then the features in the catalogue's groups, the web apps, and the PC's START
// list when a trusted relay has sent it. One search box filters all of it, accents ignored. Pure data: QuickPanelTest.

enum class QuickKind(val prefix: String) { FEATURE("f"), APP("a"), PC("pc") }

data class QuickItem(
    /** "f:sketch", "a:calc-led", "pc:tool:1": the pin key. */
    val key: String,
    val kind: QuickKind,
    val title: String,
    /** One short word under the tile. */
    val label: String,
    /** The text glyph (emoji / Unicode) for places without the pixel icon: the widget. */
    val glyph: String,
    /** The catalogue feature whose pixel glyph and colour the tile wears (for an app: Alkalmazások; for the PC: Indítópult). */
    val iconOf: String,
    /** Extra words the search matches: the blurb, the START key, the app id. */
    val search: String,
    /** vrg://… for a feature or an app; null for a PC entry (it runs through the relay). */
    val link: String?,
    /** A PC entry only: what launch.run takes. */
    val launchId: String? = null,
    /** False dims it: a PC page that is missing, a planned feature. */
    val enabled: Boolean = true,
)

data class QuickSection(val title: String, val items: List<QuickItem>)

object QuickPanel {
    const val MAX_PINS = 16
    const val WIDGET_SLOTS = 5

    /** Where the pins live: SharedPreferences [PREFS], key [KEY_PINS] (the widget reads the same, with the app closed). */
    const val PREFS = "vrg.quick"
    const val KEY_PINS = "pins"

    /** The pins a fresh phone starts with: what the Founder reaches for first on site and at the desk. */
    val DEFAULT_PINS: List<String> = listOf(
        "f:sketch", "f:notebook", "f:tokens", "f:claude", "f:launch", "f:drop", "f:weather", "a:calc-general",
    )

    private val KEY = Regex("(f:[a-z][a-z0-9]*|a:[a-z0-9-]{1,32}|pc:(tool|server|extra):[A-Za-z0-9._-]{1,32})")

    fun validKey(k: String?): Boolean = k != null && KEY.matches(k)

    fun featureKey(id: String) = "f:$id"
    fun appKey(id: String) = "a:$id"
    fun pcKey(launchId: String) = "pc:$launchId"

    // ---- the pins, stored as one line --------------------------------------------------------------------------

    fun encodePins(pins: List<String>): String = pins.filter(::validKey).distinct().take(MAX_PINS).joinToString(",")

    /** Null (never stored) gives the defaults; an empty string is "the user unpinned everything" and stays empty. */
    fun decodePins(s: String?): List<String> =
        if (s == null) DEFAULT_PINS else s.split(',').map { it.trim() }.filter(::validKey).distinct().take(MAX_PINS)

    fun isPinned(pins: List<String>, key: String) = key in pins

    /** Pin at the end, or unpin. A full list refuses a new pin (returns it unchanged). */
    fun toggle(pins: List<String>, key: String): List<String> = when {
        !validKey(key) -> pins
        key in pins -> pins - key
        pins.size >= MAX_PINS -> pins
        else -> pins + key
    }

    /** Move a pin one place earlier (-1) or later (+1). */
    fun move(pins: List<String>, key: String, by: Int): List<String> {
        val i = pins.indexOf(key)
        val j = i + by
        if (i < 0 || j < 0 || j >= pins.size) return pins
        val m = pins.toMutableList()
        m[i] = m[j]; m[j] = key
        return m
    }

    // ---- the items ----------------------------------------------------------------------------------------------

    fun feature(f: FeatureInfo): QuickItem = QuickItem(featureKey(f.id), QuickKind.FEATURE, f.title, FeatureIcons.label(f), f.glyph, f.id,
        "${f.blurb} ${f.id} ${f.group.label}", "vrg://${f.id}", enabled = f.stage != Stage.PLANNED)

    fun app(a: DeskApp): QuickItem = QuickItem(appKey(a.id), QuickKind.APP, a.hu, shortApp(a), "▤", Catalogue.APPS.id,
        "${a.id} alkalmazás web", "vrg://${Catalogue.APPS.id}/${a.id}")

    fun pc(e: LaunchEntry): QuickItem = QuickItem(pcKey(e.id), QuickKind.PC, e.name, e.name.take(10), "▶", Catalogue.LAUNCH.id,
        "${e.key} ${e.hint.orEmpty()} ${e.group} pc start", null, launchId = e.id, enabled = e.exists)

    /** A web app's one word: the last word of its name, at most 10 characters ("LED árkalkulátor" → "LED"). */
    private fun shortApp(a: DeskApp): String = when (a.id) {
        "planner" -> "Planner"
        "calc-panel" -> "Panel"
        "calc-general" -> "Általános"
        "calc-led" -> "LED"
        else -> a.hu.substringAfterLast(' ').take(10)
    }

    /** Every phone-side item: the catalogue (not the panel itself) and the web apps. */
    fun phoneItems(features: List<FeatureInfo> = Catalogue.ALL, apps: List<DeskApp> = DeskApps.ALL): List<QuickItem> =
        features.filter { it.id != Catalogue.QUICK.id }.map(::feature) + apps.map(::app)

    // ---- the panel ----------------------------------------------------------------------------------------------

    /**
     * The sections in order: Rögzített (the pins that still exist), the catalogue's groups, Webalkalmazások, and
     * "A PC: START" when the relay has listed it. With a query: one section of everything that matches, pins first.
     */
    fun sections(pins: List<String>, query: String = "", pcEntries: List<LaunchEntry> = emptyList(),
                 features: List<FeatureInfo> = Catalogue.ALL, apps: List<DeskApp> = DeskApps.ALL): List<QuickSection> {
        val phone = phoneItems(features, apps)
        val pcs = pcEntries.map(::pc)
        val all = (phone + pcs).associateBy { it.key }
        val pinned = pins.mapNotNull { all[it] }
        val q = Kommand.fold(query).trim()
        if (q.isNotEmpty()) {
            val words = q.split(Regex("\\s+"))
            val hit = (pinned + (phone + pcs).filter { it.key !in pins }).filter { item ->
                val hay = Kommand.fold("${item.title} ${item.label} ${item.search}")
                words.all { hay.contains(it) }
            }
            return listOf(QuickSection("Találatok (${hit.size})", hit))
        }
        val out = ArrayList<QuickSection>()
        if (pinned.isNotEmpty()) out += QuickSection("Rögzített", pinned)
        Group.entries.forEach { g ->
            val items = features.filter { it.group == g && it.id != Catalogue.QUICK.id }.map(::feature)
            if (items.isNotEmpty()) out += QuickSection(g.label, items)
        }
        if (apps.isNotEmpty()) out += QuickSection("Webalkalmazások", apps.map(::app))
        if (pcs.isNotEmpty()) pcEntries.groupBy { it.group }.forEach { (g, es) -> out += QuickSection("A PC: $g", es.map(::pc)) }
        return out
    }

    /** The home widget's buttons: the first pins that open on the phone (a PC entry needs the app and the relay). */
    fun widgetSlots(pins: List<String>, features: List<FeatureInfo> = Catalogue.ALL, apps: List<DeskApp> = DeskApps.ALL): List<QuickItem> {
        val all = phoneItems(features, apps).associateBy { it.key }
        return pins.mapNotNull { all[it] }.filter { it.link != null && it.enabled }.take(WIDGET_SLOTS)
    }
}
