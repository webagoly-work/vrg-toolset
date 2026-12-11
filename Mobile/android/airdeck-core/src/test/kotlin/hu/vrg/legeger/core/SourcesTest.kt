package hu.vrg.legeger.core

import hu.vrg.kezjel.core.HandEvent
import hu.vrg.kezjel.core.SwipeDir
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class SourcesTest {
    @Test fun padBeatsCameraAndCameraWaitsForTheLease() {
        val a = PointerArbiter(leaseMs = 400)
        assertTrue(a.claim(Source.CAMERA, 0))
        assertTrue(a.claim(Source.PAD, 10), "a higher priority takes the pointer at once")
        assertEquals(false, a.claim(Source.CAMERA, 300), "the camera waits while the pad is active")
        assertTrue(a.claim(Source.CAMERA, 500), "after the lease the camera may move again")
    }

    @Test fun movesAreSplitIntoHidReportsAndKeepTheRemainder() {
        val b = HandBridge(PointerArbiter())
        val out = b.route(HandEvent.Move(300.6f, -0.4f), Profiles.GENERAL, 0)
        assertEquals(listOf(HandOut.Pointer(127, 0), HandOut.Pointer(127, 0), HandOut.Pointer(46, 0)), out)
        val more = b.route(HandEvent.Move(0.5f, -0.7f), Profiles.GENERAL, 33)
        assertEquals(listOf(HandOut.Pointer(1, -1)), more, "the remainders add up")
    }

    @Test fun cameraIsIgnoredWhileThePadMoves() {
        val a = PointerArbiter()
        val b = HandBridge(a)
        a.claim(Source.PAD, 0)
        assertTrue(b.route(HandEvent.Move(50f, 0f), Profiles.GENERAL, 100).isEmpty())
        assertTrue(b.route(HandEvent.Click(false), Profiles.GENERAL, 100).isEmpty())
    }

    @Test fun losingTheHandReleasesADrag() {
        val b = HandBridge(PointerArbiter())
        assertEquals(listOf(HandOut.Buttons(Hid.Btn.LEFT)), b.route(HandEvent.Button(false, true), Profiles.GENERAL, 0))
        assertEquals(listOf(HandOut.Buttons(0)), b.route(HandEvent.Lost, Profiles.GENERAL, 900))
        assertTrue(b.route(HandEvent.Button(false, false), Profiles.GENERAL, 901).isEmpty(), "nothing left to release")
    }

    @Test fun swipesUseTheTargetsFlicks() {
        val b = HandBridge(PointerArbiter())
        assertEquals(listOf(HandOut.Do(Send.Key("Alt+Left"))), b.route(HandEvent.Swipe(SwipeDir.LEFT), Profiles.GENERAL, 0))
        assertEquals(listOf(HandOut.Do(Send.Cmd("edit.undo"))), b.route(HandEvent.Swipe(SwipeDir.LEFT), Profiles.PLANNER, 0))
    }
}
