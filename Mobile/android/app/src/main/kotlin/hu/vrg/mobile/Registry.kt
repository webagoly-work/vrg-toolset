package hu.vrg.mobile

import hu.vrg.legeger.AirDeckFeature
import hu.vrg.mobile.account.AccountFeature
import hu.vrg.mobile.apps.AppsFeature
import hu.vrg.mobile.archive.ArchiveFeature
import hu.vrg.mobile.claude.ClaudeFeature
import hu.vrg.mobile.mezo.MezoFeature
import hu.vrg.mobile.review.ReviewFeature
import hu.vrg.mobile.pcwin.PcWinFeature
import hu.vrg.mobile.city.CityFeature
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.devices.DevicesFeature
import hu.vrg.mobile.vault.VaultFeature
import hu.vrg.mobile.web.WebFeature
import hu.vrg.mobile.core.FeatureInfo
import hu.vrg.mobile.drop.DropFeature
import hu.vrg.mobile.inbox.InboxFeature
import hu.vrg.mobile.launch.LaunchFeature
import hu.vrg.mobile.map.MapFeature
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.net.NetFeature
import hu.vrg.mobile.notes.NotesFeature
import hu.vrg.mobile.notebook.ui.NotebookFeature
import hu.vrg.mobile.pager.app.PagerFeature
import hu.vrg.mobile.pair.PairFeature
import hu.vrg.mobile.ports.PortsFeature
import hu.vrg.mobile.pulse.PulseFeature
import hu.vrg.mobile.screen.ScreenFeature
import hu.vrg.mobile.settings.SettingsFeature
import hu.vrg.mobile.sketch.ui.PhotoFeature
import hu.vrg.mobile.sketch.ui.SketchFeature
import hu.vrg.mobile.sphere.SphereFeature
import hu.vrg.mobile.stack.StackFeature
import hu.vrg.mobile.tag.app.TagFeature
import hu.vrg.mobile.update.UpdateFeature
import hu.vrg.mobile.watch.app.WatchFeature
import hu.vrg.mobile.radar.RadarFeature
import hu.vrg.mobile.workflow.WorkflowFeature
import hu.vrg.mobile.weather.app.WeatherFeature
import hu.vrg.mobile.core.HomeLayout
import hu.vrg.mobile.quick.QuickFeature
import hu.vrg.mobile.tokens.TokensFeature

// The features built into this APK. Adding one: a feature-<id> module with an object implementing
// VrgFeature, its FeatureInfo in Catalogue (stage LIVE or BETA), a line here, and the module in
// settings.gradle.kts + app/build.gradle.kts. A catalogue entry without a line here is shown as a
// plan (PlannedScreen), so the home screen is the roadmap too.

object Registry {
    val built: List<VrgFeature> = listOf(
        AirDeckFeature,
        SettingsFeature,
        PairFeature,
        AccountFeature,
        NotesFeature,
        UpdateFeature,
        PulseFeature,
        SphereFeature,
        PortsFeature,
        LaunchFeature,
        DropFeature,
        ScreenFeature,
        CityFeature,
        StackFeature,
        ArchiveFeature,
        AppsFeature,
        ClaudeFeature,
        MezoFeature,
        ReviewFeature,
        PcWinFeature,
        SketchFeature,
        PhotoFeature,
        InboxFeature,
        NetFeature,
        PagerFeature,
        DevicesFeature,
        VaultFeature,
        WorkflowFeature,
        MapFeature,
        WeatherFeature,
        TagFeature,
        WatchFeature,
        RadarFeature,
        WebFeature,
        NotebookFeature,
        TokensFeature,
        QuickFeature,
    )

    fun feature(id: String?): VrgFeature? = built.firstOrNull { it.info.id == id }

    /**
     * Catalogue entries that are the shell itself, not a feature module: the Asztal is the home (WP M19), Lapok lives in
     * it, the Katalógus is a shell screen and the home's Planner / Kalkulátorok / Készlet tiles open web apps (WP M38).
     */
    val shellParts = setOf(Catalogue.DESK.id, Catalogue.SHEETS.id, Catalogue.CATALOG.id, Catalogue.DEVLAP.id) + HomeLayout.SHORTCUTS.keys

    fun isBuilt(info: FeatureInfo): Boolean = feature(info.id) != null || info.id in shellParts
}
