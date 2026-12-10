package hu.vrg.kezjel.core

// The hand poses the controller knows. Few on purpose: each one has to survive the fingertips-at-the-
// lens view, and each one has a different job, so a misread pose costs a pause, never a wrong click.
//
//   OPEN   flat hand, 4 fingers out      command hand: swipes, cursor stands still (rest here)
//   POINT  index out, others in          the cursor follows the knuckles
//   PINCH  thumb tip on index tip        left button (short = click, held = drag), cursor still follows
//   PINCH2 thumb tip on middle tip       right click
//   TWO    index + middle out ("V")      scroll: forward / back = wheel
//   FIST   all in                        clutch off: move the hand anywhere, nothing moves (a lifted mouse)
//   OTHER  anything else                 neutral, nothing happens

enum class Pose(val hu: String) {
    NONE("nincs kéz"), OPEN("nyitott tenyér"), POINT("mutatás"), PINCH("csippentés"),
    PINCH2("csippentés középsővel"), TWO("két ujj"), FIST("ököl"), OTHER("egyéb"),
}

data class PoseTuning(
    /** A finger counts as out above this straightness, and stays out until it drops below [outExit]. */
    val outEnter: Float = 0.86f,
    val outExit: Float = 0.80f,
    /** Pinch: thumb tip within this share of the palm length of the fingertip; released beyond [pinchExit]. */
    val pinchEnter: Float = 0.30f,
    val pinchExit: Float = 0.45f,
    /**
     * A middle pinch also needs the middle finger at least this straight: it reaches for the thumb.
     * Without it a pointing hand or a fist, whose tucked thumb rests on the curled middle finger, would
     * read as a right click.
     */
    val pinch2Middle: Float = 0.6f,
)

/** Pose from features, with hysteresis per finger and per pinch so a borderline hand does not flicker. */
class PoseClassifier(var tuning: PoseTuning = PoseTuning()) {
    private val out = BooleanArray(4)
    private var pinch = false
    private var pinch2 = false

    fun reset() { out.fill(false); pinch = false; pinch2 = false }

    /** The fingers judged out after the last [classify] (index, middle, ring, pinky). */
    fun extended(): BooleanArray = out.copyOf()

    fun classify(f: Features): Pose {
        val t = tuning
        for (i in 0 until 4) out[i] = if (out[i]) f.straight[i] > t.outExit else f.straight[i] > t.outEnter
        pinch = if (pinch) f.pinchIndex < t.pinchExit else f.pinchIndex < t.pinchEnter
        // A middle pinch only while the index is clearly NOT pinched: thumb on both = an index pinch.
        pinch2 = !pinch && (if (pinch2) f.pinchMiddle < t.pinchExit else f.pinchMiddle < t.pinchEnter) &&
            f.pinchIndex > t.pinchExit && f.straight[1] > t.pinch2Middle
        if (pinch) return Pose.PINCH
        if (pinch2) return Pose.PINCH2
        val n = out.count { it }
        return when {
            n == 0 -> Pose.FIST
            n >= 4 -> Pose.OPEN
            out[0] && n == 1 -> Pose.POINT
            out[0] && out[1] && n == 2 -> Pose.TWO
            else -> Pose.OTHER
        }
    }
}
