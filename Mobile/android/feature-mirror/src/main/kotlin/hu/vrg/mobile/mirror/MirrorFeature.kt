package hu.vrg.mobile.mirror

import android.app.Application
import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.Composable
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.kit.FeatureHost
import hu.vrg.mobile.kit.VrgFeature
import hu.vrg.mobile.mirror.core.Cam
import hu.vrg.mobile.mirror.core.MirrorSettings
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

// Tükör (WP M78): the camera mirror (front camera, mirrored) and the inspection view (rear camera: torch, zoom, freeze,
// flip / rotate), with a touch lock and keep-awake. Every function is a toggle of mirror-core's registry, kept in
// SharedPreferences "mirror" (D-217). The screen is MirrorScreen.kt; nothing is recorded or saved.

object MirrorFeature : VrgFeature {
    override val info = Catalogue.MIRROR

    private var prefs: SharedPreferences? = null
    private val _settings = MutableStateFlow(MirrorSettings.DEFAULT)
    val settings: StateFlow<MirrorSettings> = _settings

    override fun init(app: Application) {
        prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        _settings.value = load(prefs)
    }

    /** Change and keep the settings at once (a few strings; apply() writes in the background). */
    fun update(change: (MirrorSettings) -> MirrorSettings) {
        val next = change(_settings.value)
        if (next == _settings.value) return
        _settings.value = next
        prefs?.edit()?.apply { next.encode().forEach { (k, v) -> putString(k, v) } }?.apply()
    }

    /** A vrg://mirror/front or vrg://mirror/rear link opens on that camera. */
    override fun open(route: hu.vrg.mobile.core.Route): Boolean {
        when (route.path.trim('/').lowercase()) {
            "front", "tukor", "mirror" -> update { it.withCam(Cam.FRONT) }
            "rear", "vizsgalat", "inspect" -> update { it.withCam(Cam.REAR) }
            else -> return route.path.isBlank()
        }
        return true
    }

    override fun onKey(event: android.view.KeyEvent): Boolean = MirrorKeys.onKey(event)

    @Composable
    override fun Screen(host: FeatureHost) = MirrorScreen(host)

    private fun load(p: SharedPreferences?): MirrorSettings {
        val all = p?.all ?: return MirrorSettings.DEFAULT
        return MirrorSettings.decode(all.mapValues { (_, v) -> v as? String })
    }

    const val PREFS = "mirror"
}
