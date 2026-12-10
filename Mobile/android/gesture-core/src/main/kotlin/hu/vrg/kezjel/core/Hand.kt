package hu.vrg.kezjel.core

import kotlin.math.sqrt

// One hand as the landmark model reports it (MediaPipe Hand Landmarker's 21 points, the de facto
// standard; any other tracker that gives the same 21 points plugs in unchanged).
//
//   image: x, y in 0..1 of the UNMIRRORED camera frame (x to the right, y down), z = relative depth
//          (smaller = nearer the camera), roughly in the same unit as x.
//   world: metres, origin near the hand's centre, the model's own 3D estimate. Angles and ratios are
//          measured here, because they do not change when the hand turns towards the camera.
//
// The set-up this engine is tuned for (WP M76): the phone stands where the mouse was, front camera
// towards the user; the hand hovers flat, palm down, with the fingertips often pointing AT the camera.
// That is the hardest view for a 2D measure (the fingers are foreshortened to nearly nothing), which is
// why every finger test below is a 3D one.

data class V3(val x: Float, val y: Float, val z: Float) {
    operator fun minus(o: V3) = V3(x - o.x, y - o.y, z - o.z)
    operator fun plus(o: V3) = V3(x + o.x, y + o.y, z + o.z)
    operator fun times(k: Float) = V3(x * k, y * k, z * k)
    fun dot(o: V3) = x * o.x + y * o.y + z * o.z
    fun cross(o: V3) = V3(y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x)
    fun len() = sqrt(x * x + y * y + z * z)
    fun dist(o: V3) = (this - o).len()
    fun unit(): V3 { val l = len(); return if (l < 1e-9f) this else this * (1f / l) }
}

object Lm {
    const val WRIST = 0
    const val THUMB_CMC = 1; const val THUMB_MCP = 2; const val THUMB_IP = 3; const val THUMB_TIP = 4
    const val INDEX_MCP = 5; const val INDEX_PIP = 6; const val INDEX_DIP = 7; const val INDEX_TIP = 8
    const val MIDDLE_MCP = 9; const val MIDDLE_PIP = 10; const val MIDDLE_DIP = 11; const val MIDDLE_TIP = 12
    const val RING_MCP = 13; const val RING_PIP = 14; const val RING_DIP = 15; const val RING_TIP = 16
    const val PINKY_MCP = 17; const val PINKY_PIP = 18; const val PINKY_DIP = 19; const val PINKY_TIP = 20
    const val COUNT = 21

    /** The four long fingers, each as MCP, PIP, DIP, TIP. */
    val FINGERS = listOf(
        intArrayOf(INDEX_MCP, INDEX_PIP, INDEX_DIP, INDEX_TIP),
        intArrayOf(MIDDLE_MCP, MIDDLE_PIP, MIDDLE_DIP, MIDDLE_TIP),
        intArrayOf(RING_MCP, RING_PIP, RING_DIP, RING_TIP),
        intArrayOf(PINKY_MCP, PINKY_PIP, PINKY_DIP, PINKY_TIP),
    )

    /** The bones a hand overlay draws (the lab page and the Android overlay use the same list). */
    val BONES = listOf(
        0 to 1, 1 to 2, 2 to 3, 3 to 4,
        0 to 5, 5 to 6, 6 to 7, 7 to 8,
        5 to 9, 9 to 10, 10 to 11, 11 to 12,
        9 to 13, 13 to 14, 14 to 15, 15 to 16,
        13 to 17, 0 to 17, 17 to 18, 18 to 19, 19 to 20,
    )
}

/** One camera frame's hand. score = the tracker's confidence (0..1); tMs = the frame's timestamp. */
data class HandFrame(
    val image: List<V3>,
    val world: List<V3>,
    val tMs: Long,
    val score: Float = 1f,
    /** "Left" / "Right" as the tracker labels it (on an unmirrored frame); informative only. */
    val handedness: String = "",
) {
    init {
        require(image.size == Lm.COUNT && world.size == Lm.COUNT) { "a hand has ${Lm.COUNT} landmarks" }
    }
}
