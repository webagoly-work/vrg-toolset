package hu.vrg.mobile.mirror.core

// Tükör (WP M78, D-213): the touch lock. While locked every touch is swallowed, so gripping, turning and pushing the
// phone into a ceiling cannot press anything. It opens only on purpose:
//   - the lock badge held for [badgeHoldMs],
//   - two fingers held anywhere for [twoFingerHoldMs],
//   - a volume key pressed twice within [volumeWindowMs] (the fallback when the screen cannot be reached).
// A plain state machine on caller-supplied times (ms), so the JVM tests drive it without a clock or a screen.
// The UI feeds pointer changes ([pointers]) and volume presses, and calls [tick] each frame while [holding].

class TouchLock(
    val badgeHoldMs: Long = 800,
    val twoFingerHoldMs: Long = 1200,
    val volumeWindowMs: Long = 700,
    /** How long a stray touch's hint stays up. */
    val hintMs: Long = 2000,
) {
    enum class Phase { UNLOCKED, LOCKED, HOLDING }
    enum class Hold { BADGE, TWO_FINGERS }

    /** What a volume key press did. */
    enum class Volume {
        /** Not locked: the key is the view's own (freeze) or the system's. */
        PASS,
        /** Locked: swallowed, waiting for the second press. */
        ARMED,
        /** The second press in time: unlocked. */
        UNLOCKED,
    }

    var phase: Phase = Phase.UNLOCKED
        private set
    var hold: Hold? = null
        private set
    private var holdSince = 0L
    private var lastVolume: Long? = null
    private var hintUntil = 0L

    val locked: Boolean get() = phase != Phase.UNLOCKED
    val holding: Boolean get() = phase == Phase.HOLDING

    /** Whether a touch is to be swallowed (every touch, while locked). */
    fun swallows(): Boolean = locked

    fun lock() {
        phase = Phase.LOCKED; hold = null; lastVolume = null; hintUntil = 0
    }

    /** Open at once: the feature left the screen, or the lock toggle was switched off. */
    fun unlock() {
        phase = Phase.UNLOCKED; hold = null; lastVolume = null; hintUntil = 0
    }

    /**
     * The pointers changed: [down] fingers are on the glass now, [onBadge] whether the (only) finger is on the lock
     * badge. Never unlocks by itself: a hold has to last, see [tick].
     */
    fun pointers(down: Int, onBadge: Boolean, now: Long) {
        if (!locked) return
        val want = when {
            down >= 3 -> null                       // a grip, not a gesture
            down == 2 -> Hold.TWO_FINGERS
            down == 1 && onBadge -> Hold.BADGE
            else -> null
        }
        if (want == null) {
            // a finger lifted, slid off the badge, or a stray touch: back to locked; a touch that started nothing shows the hint
            if (down > 0 || phase == Phase.HOLDING) hintUntil = now + hintMs
            phase = Phase.LOCKED; hold = null
            return
        }
        if (phase == Phase.HOLDING && hold == want) return   // the same hold goes on
        phase = Phase.HOLDING; hold = want; holdSince = now
    }

    /** Called while [holding]; true when the hold has just lasted long enough and the lock opened. */
    fun tick(now: Long): Boolean {
        if (phase != Phase.HOLDING) return false
        if (now - holdSince < need()) return false
        unlock()
        return true
    }

    /** 0..1: how far the current hold is (the badge's ring); 0 when not holding. */
    fun progress(now: Long): Float {
        if (phase != Phase.HOLDING) return 0f
        return ((now - holdSince).toFloat() / need()).coerceIn(0f, 1f)
    }

    /** A volume key went down (only the first event of a press, not its repeats). */
    fun volume(now: Long): Volume {
        if (!locked) return Volume.PASS
        val last = lastVolume
        if (last != null && now - last in 0..volumeWindowMs) {
            unlock()
            return Volume.UNLOCKED
        }
        lastVolume = now
        hintUntil = now + hintMs
        return Volume.ARMED
    }

    /** Whether the "how to unlock" hint is to be shown now. */
    fun hint(now: Long): Boolean = locked && now < hintUntil

    private fun need(): Long = if (hold == Hold.TWO_FINGERS) twoFingerHoldMs else badgeHoldMs

    companion object {
        const val HINT = "Feloldás: tartsd nyomva a lakatot, vagy két ujjal a képet, vagy nyomd meg kétszer a hangerő gombot."
    }
}
