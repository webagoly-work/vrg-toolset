package hu.vrg.mobile.mirror.core

// Tükör (WP M78, D-217): what the view remembers between visits. The toggles, the camera last used and the manual
// turn and flip. Session state (torch lit, still frozen, lock on, zoom) is never kept: the view always opens live,
// unlocked, unlit and at 1×.
//
// Stored as flat string pairs (feature-mirror puts them in SharedPreferences "mirror"), so this file decides the
// keys and the reading rules and the Android side only copies strings. `v` is the layout's version: a version this
// code does not know is not read at all (the defaults are used), so an older app never misreads a newer store.

data class MirrorSettings(
    /** Toggle id → on. A toggle missing here is at its default. */
    val toggles: Map<String, Boolean> = emptyMap(),
    val cam: Cam = Cam.FRONT,
    /** The manual quarter turns (clockwise), 0..3. */
    val turns: Int = 0,
    /** The manual horizontal mirror, on top of the front camera's `flip`. */
    val flip: Boolean = false,
) {
    fun isOn(t: ToggleDef): Boolean = toggles[t.id] ?: t.default

    /** On and meaningful for the camera in use: whether the control is shown. */
    fun active(t: ToggleDef): Boolean = isOn(t) && t.appliesTo(cam)

    /** An unlocked volume press freezes / releases the picture (D-214); otherwise it is the system's. */
    fun volumeFreezes(): Boolean = isOn(MirrorToggles.VOLUME) && isOn(MirrorToggles.FREEZE)

    fun with(t: ToggleDef, on: Boolean): MirrorSettings = copy(toggles = toggles + (t.id to on))

    fun withCam(c: Cam): MirrorSettings = copy(cam = c)

    /** ⟳: one more quarter turn clockwise. */
    fun turned(): MirrorSettings = copy(turns = Orient.norm(turns + 1))

    /** ⇋ */
    fun flipped(): MirrorSettings = copy(flip = !flip)

    /** The manual part reset (⟳ and ⇋ back to nothing). */
    fun straight(): MirrorSettings = copy(turns = 0, flip = false)

    /** The flat pairs to store. Every registered toggle is written, so a later default change does not flip a user's choice. */
    fun encode(): Map<String, String> = buildMap {
        put(KEY_VERSION, VERSION.toString())
        put(KEY_CAM, cam.name.lowercase())
        put(KEY_TURNS, Orient.norm(turns).toString())
        put(KEY_FLIP, if (flip) "1" else "0")
        MirrorToggles.ALL.forEach { put(TOGGLE_PREFIX + it.id, if (isOn(it)) "1" else "0") }
    }

    companion object {
        const val VERSION = 1
        const val KEY_VERSION = "v"
        const val KEY_CAM = "cam"
        const val KEY_TURNS = "turns"
        const val KEY_FLIP = "flip"
        const val TOGGLE_PREFIX = "t."

        val DEFAULT = MirrorSettings()

        /**
         * Reads what [encode] wrote. Forgiving inside its own version (a missing or garbled value is the default, an
         * unknown toggle id is dropped), strict about the version: no `v`, or another one, gives the defaults.
         */
        fun decode(stored: Map<String, String?>?): MirrorSettings {
            if (stored == null || stored[KEY_VERSION]?.trim()?.toIntOrNull() != VERSION) return DEFAULT
            val toggles = MirrorToggles.ALL.mapNotNull { t -> bool(stored[TOGGLE_PREFIX + t.id])?.let { t.id to it } }.toMap()
            val cam = Cam.entries.firstOrNull { it.name.equals(stored[KEY_CAM]?.trim(), ignoreCase = true) } ?: DEFAULT.cam
            val turns = stored[KEY_TURNS]?.trim()?.toIntOrNull()?.let(Orient::norm) ?: 0
            return MirrorSettings(toggles, cam, turns, bool(stored[KEY_FLIP]) ?: false)
        }

        private fun bool(s: String?): Boolean? = when (s?.trim()) {
            "1", "true" -> true
            "0", "false" -> false
            else -> null
        }
    }
}
