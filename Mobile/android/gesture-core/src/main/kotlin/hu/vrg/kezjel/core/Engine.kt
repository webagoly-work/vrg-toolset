package hu.vrg.kezjel.core

import kotlin.math.abs
import kotlin.math.hypot

// The Kézjel engine: one hand per frame in, controller events and the feedback state out. Pure and
// deterministic: the same frames with the same timestamps always give the same events, which is what
// lets the Kotlin engine and the lab page's JS engine replay one fixture (Mobile/gesture/fixtures).
//
// The rules that keep it from clicking by itself ("Midas touch"):
//   - nothing happens until the hand has been seen steadily for [EngineTuning.armMs];
//   - a pose only counts once it has held for [EngineTuning.poseMs];
//   - the cursor moves only in POINT (and while a pinch drags); OPEN and FIST are resting poses;
//   - the pointer follows the knuckles, which a pinch does not move, so a click lands where it aimed;
//   - a pinch moves nothing until it is a drag (held [EngineTuning.holdMs] or moved [EngineTuning.dragPx]);
//   - losing the hand releases a held button, always.

enum class SwipeDir { LEFT, RIGHT, UP, DOWN }

sealed interface HandEvent {
    /** Move the cursor, in screen pixels (fractional; the sender keeps the remainder). */
    data class Move(val dx: Float, val dy: Float) : HandEvent
    /** A button pressed or released (drags). */
    data class Button(val right: Boolean, val down: Boolean) : HandEvent
    data class Click(val right: Boolean) : HandEvent
    /** Mouse wheel notches, + = scroll up. */
    data class Wheel(val notches: Int) : HandEvent
    data class Swipe(val dir: SwipeDir) : HandEvent
    data class PoseChanged(val pose: Pose) : HandEvent
    data object Armed : HandEvent
    data object Lost : HandEvent
}

/** The border colour's meaning. The UI picks the colour; the engine only says which state it is. */
enum class Ink { NONE, SEEN, READY, POINTER, PRESS, SCROLL, PAUSE, WARN }

/** The icon shown for the current pose, or flashed for a fired command. */
enum class Glyph { NO_HAND, HAND, OPEN, POINT, PINCH, PINCH2, TWO, FIST, OTHER, DRAG, CLICK, RCLICK, SWIPE_L, SWIPE_R, SWIPE_U, SWIPE_D }

/** Why the tracking may be poor right now (one at a time, the most useful first). */
enum class Hint(val hu: String) {
    NONE(""), LOW_SCORE("bizonytalan kép: több fény"), EDGE("a kéz kilóg a képből"),
    TOO_NEAR("túl közel"), TOO_FAR("túl messze"),
}

data class Feedback(
    val ink: Ink,
    val glyph: Glyph,
    val pose: Pose,
    val hint: Hint,
    /** A command fired this frame: flash this icon (and the border) briefly. */
    val flash: Glyph?,
    /** 0..1 while arming; 1 when armed. */
    val armed: Float,
)

data class Step(val events: List<HandEvent>, val feedback: Feedback, val features: Features?)

data class EngineTuning(
    val armMs: Long = 250,
    val lostMs: Long = 300,
    val poseMs: Long = 60,
    val holdMs: Long = 350,
    val minScore: Float = 0.5f,
    /** Screen pixels per hand unit (an image width) at slow speed. */
    val speed: Float = 2200f,
    /** Extra gain per hand unit per second of speed. */
    val accel: Float = 1.6f,
    /** Pinch travel (screen px) that turns a pinch into a drag before [holdMs]. */
    val dragPx: Float = 28f,
    /** Screen px of scroll motion per wheel notch. */
    val scrollPx: Float = 60f,
    /** A swipe: this far (hand units) within [swipeWindowMs], one axis 1.5× the other. */
    val swipeDist: Float = 0.12f,
    val swipeWindowMs: Long = 220,
    val swipeQuietMs: Long = 600,
    val edgeMargin: Float = 0.015f,
    val nearSpan: Float = 0.42f,
    val farSpan: Float = 0.05f,
)

class Engine(
    var tuning: EngineTuning = EngineTuning(),
    var axes: AxisMap = AxisMap.FRONT_DEFAULT,
    val poses: PoseClassifier = PoseClassifier(),
) {
    private val fx = OneEuro()
    private val fy = OneEuro()
    private val fs = OneEuro(minCutoff = 0.8f, beta = 4f)

    private var seenSince = -1L
    private var lastSeen = -1L
    private var armed = false
    private var pose = Pose.NONE
    private var candidate = Pose.NONE
    private var candidateSince = 0L

    private var prev: V3? = null           // last filtered anchor (x, y, logScale)
    private var prevMs = 0L
    private var speed = 0f                 // eased hand speed, hand units / s

    private var pinchSince = 0L
    private var pressed = false
    private var pinchTravel = 0f
    private var heldDx = 0f
    private var heldDy = 0f
    private var scrollAcc = 0f

    private val trail = ArrayDeque<Triple<Long, Float, Float>>()   // OPEN-hand path, mapped hand units
    private var trailX = 0f
    private var trailY = 0f
    private var quietUntil = 0L

    private var lastFeatures: Features? = null

    fun reset() {
        seenSince = -1L; lastSeen = -1L; armed = false
        pose = Pose.NONE; candidate = Pose.NONE
        prev = null; speed = 0f; pressed = false; scrollAcc = 0f
        trail.clear(); trailX = 0f; trailY = 0f; quietUntil = 0L
        fx.reset(); fy.reset(); fs.reset(); poses.reset()
        lastFeatures = null
    }

    /** One camera frame. [hand] = null when the tracker found no hand. */
    fun step(hand: HandFrame?, nowMs: Long): Step {
        val ev = ArrayList<HandEvent>(4)
        var flash: Glyph? = null
        val t = tuning

        if (hand == null || hand.score < t.minScore) {
            // Within the grace period a lost frame changes nothing (a blink of the tracker).
            if (lastSeen >= 0 && nowMs - lastSeen > t.lostMs) {
                if (pressed) { ev += HandEvent.Button(right = false, down = false); pressed = false }
                if (armed || pose != Pose.NONE) ev += HandEvent.Lost
                reset()
            }
            val f = if (hand != null) Measure.of(hand) else null
            val hint = if (hand != null) Hint.LOW_SCORE else Hint.NONE
            val ink = if (lastSeen < 0) Ink.NONE else inkFor(pose)
            return Step(ev, Feedback(if (hint != Hint.NONE && !armed) Ink.WARN else ink,
                if (lastSeen < 0) Glyph.NO_HAND else glyphFor(pose), pose, hint, null, if (armed) 1f else 0f), f)
        }

        val f = Measure.of(hand)
        lastFeatures = f
        if (seenSince < 0) seenSince = nowMs
        lastSeen = nowMs
        val armP = ((nowMs - seenSince).toFloat() / t.armMs).coerceIn(0f, 1f)
        val raw = poses.classify(f)

        // Filtered anchor and this frame's mapped motion.
        val cur = V3(fx.filter(f.anchorX, nowMs), fy.filter(f.anchorY, nowMs), fs.filter(f.logScale, nowMs))
        var mx = 0f; var my = 0f
        val p0 = prev
        val dtS = if (p0 != null) ((nowMs - prevMs).coerceAtLeast(1L)) / 1000f else 0f
        if (p0 != null) {
            val d = cur - p0
            val (sx, sy) = axes.apply(d.x, d.y, d.z)
            mx = sx; my = sy
            speed = ease(speed, hypot(sx, sy) / dtS, dtS)
        }
        prev = cur; prevMs = nowMs

        if (!armed) {
            if (armP >= 1f) { armed = true; ev += HandEvent.Armed }
            else return Step(ev, Feedback(Ink.SEEN, Glyph.HAND, Pose.NONE, hintOf(f), null, armP), f)
        }

        // Debounced pose.
        if (raw != candidate) { candidate = raw; candidateSince = nowMs }
        val before = pose
        if (candidate != pose && nowMs - candidateSince >= t.poseMs) {
            pose = candidate
            ev += HandEvent.PoseChanged(pose)
            // Leaving a pose.
            if (before == Pose.PINCH) {
                if (pressed) { ev += HandEvent.Button(right = false, down = false); pressed = false }
                else { ev += HandEvent.Click(right = false); flash = Glyph.CLICK }
            }
            if (before == Pose.OPEN) { trail.clear(); trailX = 0f; trailY = 0f }
            // Entering a pose.
            when (pose) {
                Pose.PINCH -> { pinchSince = nowMs; pinchTravel = 0f; heldDx = 0f; heldDy = 0f; pressed = false }
                Pose.PINCH2 -> { ev += HandEvent.Click(right = true); flash = Glyph.RCLICK }
                Pose.TWO -> scrollAcc = 0f
                else -> {}
            }
        }

        val gain = t.speed * (1f + t.accel * speed)
        when (pose) {
            Pose.POINT -> if (mx != 0f || my != 0f) ev += HandEvent.Move(mx * gain, my * gain)
            Pose.PINCH -> {
                val px = mx * gain; val py = my * gain
                if (pressed) {
                    if (px != 0f || py != 0f) ev += HandEvent.Move(px, py)
                } else {
                    heldDx += px; heldDy += py
                    pinchTravel += hypot(px, py)
                    if (nowMs - pinchSince >= t.holdMs || pinchTravel >= t.dragPx) {
                        pressed = true
                        ev += HandEvent.Button(right = false, down = true)
                        if (heldDx != 0f || heldDy != 0f) ev += HandEvent.Move(heldDx, heldDy)
                        heldDx = 0f; heldDy = 0f
                    }
                }
            }
            Pose.TWO -> {
                scrollAcc += my * t.speed
                var n = 0
                while (scrollAcc <= -t.scrollPx) { scrollAcc += t.scrollPx; n++ }    // forward = up
                while (scrollAcc >= t.scrollPx) { scrollAcc -= t.scrollPx; n-- }
                if (n != 0) ev += HandEvent.Wheel(n)
            }
            Pose.OPEN -> swipe(nowMs, mx, my)?.let { d ->
                ev += HandEvent.Swipe(d)
                flash = when (d) { SwipeDir.LEFT -> Glyph.SWIPE_L; SwipeDir.RIGHT -> Glyph.SWIPE_R; SwipeDir.UP -> Glyph.SWIPE_U; SwipeDir.DOWN -> Glyph.SWIPE_D }
            }
            else -> {}
        }

        val hint = hintOf(f)
        val glyph = if (pose == Pose.PINCH && pressed) Glyph.DRAG else glyphFor(pose)
        return Step(ev, Feedback(inkFor(pose), glyph, pose, hint, flash, 1f), f)
    }

    private fun swipe(nowMs: Long, mx: Float, my: Float): SwipeDir? {
        val t = tuning
        trailX += mx; trailY += my
        trail.addLast(Triple(nowMs, trailX, trailY))
        while (trail.isNotEmpty() && nowMs - trail.first().first > t.swipeWindowMs) trail.removeFirst()
        if (nowMs < quietUntil || trail.size < 2) return null
        val dx = trailX - trail.first().second
        val dy = trailY - trail.first().third
        val ax = abs(dx); val ay = abs(dy)
        val d = when {
            ax >= t.swipeDist && ax > ay * 1.5f -> if (dx > 0) SwipeDir.RIGHT else SwipeDir.LEFT
            ay >= t.swipeDist && ay > ax * 1.5f -> if (dy > 0) SwipeDir.DOWN else SwipeDir.UP
            else -> null
        }
        if (d != null) { quietUntil = nowMs + t.swipeQuietMs; trail.clear() }
        return d
    }

    private fun hintOf(f: Features): Hint = when {
        f.score < tuning.minScore + 0.15f -> Hint.LOW_SCORE
        f.margin < tuning.edgeMargin -> Hint.EDGE
        f.span > tuning.nearSpan -> Hint.TOO_NEAR
        f.span < tuning.farSpan -> Hint.TOO_FAR
        else -> Hint.NONE
    }

    /** The current pose as the engine has accepted it (debounced). */
    fun pose(): Pose = pose
    fun isPressed(): Boolean = pressed
    fun lastFeatures(): Features? = lastFeatures

    companion object {
        fun inkFor(p: Pose): Ink = when (p) {
            Pose.NONE -> Ink.SEEN
            Pose.OPEN, Pose.OTHER -> Ink.READY
            Pose.POINT -> Ink.POINTER
            Pose.PINCH, Pose.PINCH2 -> Ink.PRESS
            Pose.TWO -> Ink.SCROLL
            Pose.FIST -> Ink.PAUSE
        }

        fun glyphFor(p: Pose): Glyph = when (p) {
            Pose.NONE -> Glyph.HAND
            Pose.OPEN -> Glyph.OPEN
            Pose.POINT -> Glyph.POINT
            Pose.PINCH -> Glyph.PINCH
            Pose.PINCH2 -> Glyph.PINCH2
            Pose.TWO -> Glyph.TWO
            Pose.FIST -> Glyph.FIST
            Pose.OTHER -> Glyph.OTHER
        }
    }
}
