package hu.vrg.legeger.core

import hu.vrg.kezjel.core.HandEvent
import hu.vrg.kezjel.core.SwipeDir

// WP M76, the multi-tool controller: several input sources (the touchpad, the gyro clutch, the camera's
// hand gestures) drive ONE set of outputs (the Bluetooth HID mouse and keyboard, or the relay). Each source
// works on its own, so losing one (no camera permission, no gyroscope, a dark room) leaves the others
// whole; and the arbiter below keeps two of them from moving the pointer at the same time.
//
// The camera adds no new action tables: its swipes use the target's wrist-flick actions (Profile.flicks),
// so a swipe on the Planner is undo / redo like a flick, and a new target gets camera swipes for free.

enum class Source(val hu: String, val priority: Int) {
    CAMERA("kamera", 1),
    GYRO("giroszkóp", 2),
    PAD("érintőpad", 3),
}

/**
 * Who moves the pointer now. A source claims it with each movement; a higher priority takes it at once,
 * a lower one only after the owner has been quiet for [leaseMs]. A finger on the pad always beats the
 * camera, because a hand that touches the phone is the clearest intent there is.
 */
class PointerArbiter(var leaseMs: Long = 400) {
    private var owner: Source? = null
    private var lastMs = 0L

    fun owner(nowMs: Long): Source? = owner?.takeIf { nowMs - lastMs <= leaseMs }

    fun claim(s: Source, nowMs: Long): Boolean {
        val o = owner(nowMs)
        if (o == null || o == s || s.priority > o.priority) { owner = s; lastMs = nowMs; return true }
        return false
    }

    fun release(s: Source) { if (owner == s) owner = null }
}

/** What the camera asks the deck to do. The deck sends Pointer / Buttons over HID and Do through perform(). */
sealed interface HandOut {
    data class Pointer(val dx: Int, val dy: Int) : HandOut
    /** The held-button mask (Hid.Btn), for drags. 0 = all released. */
    data class Buttons(val mask: Int) : HandOut
    data class Do(val send: Send) : HandOut
}

/** Camera hand events → deck outputs, for the current target's profile. */
class HandBridge(private val arbiter: PointerArbiter) {
    private var accX = 0f
    private var accY = 0f
    private var mask = 0

    fun held(): Int = mask

    fun route(e: HandEvent, profile: Profile, nowMs: Long): List<HandOut> = when (e) {
        is HandEvent.Move -> {
            if (!arbiter.claim(Source.CAMERA, nowMs)) { accX = 0f; accY = 0f; emptyList() }
            else {
                accX += e.dx; accY += e.dy
                val out = ArrayList<HandOut>(1)
                // HID mouse reports carry −127..127; a fast hand is split into several.
                while (accX.toInt() != 0 || accY.toInt() != 0) {
                    val dx = accX.toInt().coerceIn(-127, 127)
                    val dy = accY.toInt().coerceIn(-127, 127)
                    accX -= dx; accY -= dy
                    out += HandOut.Pointer(dx, dy)
                }
                out
            }
        }
        is HandEvent.Button -> {
            val bit = if (e.right) Hid.Btn.RIGHT else Hid.Btn.LEFT
            if (e.down) {
                if (arbiter.claim(Source.CAMERA, nowMs)) { mask = mask or bit; listOf(HandOut.Buttons(mask)) } else emptyList()
            } else if (mask and bit != 0) {   // a release always goes through
                mask = mask and bit.inv(); listOf(HandOut.Buttons(mask))
            } else emptyList()
        }
        is HandEvent.Click ->
            if (arbiter.claim(Source.CAMERA, nowMs)) listOf(HandOut.Do(Send.Click(if (e.right) Hid.Btn.RIGHT else Hid.Btn.LEFT)))
            else emptyList()
        is HandEvent.Wheel -> listOf(HandOut.Do(Send.Wheel(e.notches)))
        is HandEvent.Swipe -> {
            val flick = when (e.dir) { SwipeDir.LEFT -> Flick.LEFT; SwipeDir.RIGHT -> Flick.RIGHT; SwipeDir.UP -> Flick.UP; SwipeDir.DOWN -> Flick.DOWN }
            listOfNotNull(profile.flicks[flick]?.takeIf { it != Send.None }?.let { HandOut.Do(it) })
        }
        HandEvent.Lost -> {
            arbiter.release(Source.CAMERA)
            accX = 0f; accY = 0f
            if (mask != 0) { mask = 0; listOf(HandOut.Buttons(0)) } else emptyList()
        }
        is HandEvent.PoseChanged, HandEvent.Armed -> emptyList()
    }
}
