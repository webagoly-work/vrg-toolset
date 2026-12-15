package hu.vrg.mobile.mirror

import android.os.SystemClock
import android.view.KeyEvent
import hu.vrg.mobile.mirror.core.MirrorToggles
import hu.vrg.mobile.mirror.core.TouchLock
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow

// Tükör (WP M78): the view's session state that the hardware keys reach too, so it lives outside the composable:
// the touch lock (mirror-core TouchLock, D-213) and the volume key (D-214).
//   - locked: every volume press is swallowed; twice within 0.7 s unlocks (always, whatever the `volume` toggle says:
//     it is the fallback when the screen cannot be reached);
//   - unlocked, `volume` and `freeze` on: a press freezes / releases the picture;
//   - otherwise the key is the system's (the volume changes).
// Times are SystemClock.uptimeMillis(), the clock KeyEvent and the frame loop share.

object MirrorKeys {
    val lock = TouchLock()

    /** Bumped on every lock change, so the screen redraws (the machine itself is plain Kotlin). */
    private val _lockRev = MutableStateFlow(0)
    val lockRev: StateFlow<Int> = _lockRev

    private val _freeze = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
    /** A volume key asked to freeze / release the picture. */
    val freeze: SharedFlow<Unit> = _freeze

    /** Whether the view is on screen; keys are only taken while it is. */
    @Volatile var onScreen = false

    /** The down of the press in progress was taken, so its repeats and its up are taken too. */
    private var taking = false

    fun changed() { _lockRev.value = _lockRev.value + 1 }

    fun lockNow() { lock.lock(); changed() }

    fun unlockNow() { lock.unlock(); changed() }

    fun onKey(event: KeyEvent): Boolean {
        if (!onScreen) return false
        if (event.keyCode != KeyEvent.KEYCODE_VOLUME_UP && event.keyCode != KeyEvent.KEYCODE_VOLUME_DOWN) return false
        if (event.action != KeyEvent.ACTION_DOWN) return taking.also { if (event.action == KeyEvent.ACTION_UP) taking = false }
        if (event.repeatCount > 0) return taking
        val now = SystemClock.uptimeMillis()
        taking = when (lock.volume(now)) {
            TouchLock.Volume.ARMED, TouchLock.Volume.UNLOCKED -> { changed(); true }
            TouchLock.Volume.PASS -> {
                val s = MirrorFeature.settings.value
                if (s.isOn(MirrorToggles.VOLUME) && s.isOn(MirrorToggles.FREEZE)) { _freeze.tryEmit(Unit); true } else false
            }
        }
        return taking
    }
}
