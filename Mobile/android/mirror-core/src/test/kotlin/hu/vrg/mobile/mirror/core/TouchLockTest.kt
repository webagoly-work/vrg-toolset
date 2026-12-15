package hu.vrg.mobile.mirror.core

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class TouchLockTest {

    private fun locked(): TouchLock = TouchLock().also { it.lock() }

    @Test fun unlockedPassesEverything() {
        val l = TouchLock()
        assertFalse(l.locked)
        assertFalse(l.swallows())
        l.pointers(2, false, 0)
        assertFalse(l.holding, "an unlocked view has no holds")
        assertEquals(TouchLock.Volume.PASS, l.volume(0))
        assertFalse(l.tick(5000))
    }

    @Test fun lockedSwallowsAStrayTouchAndShowsTheHint() {
        val l = locked()
        assertTrue(l.swallows())
        assertFalse(l.hint(0))
        l.pointers(1, false, 100)
        assertEquals(TouchLock.Phase.LOCKED, l.phase, "a touch off the badge starts nothing")
        assertTrue(l.hint(100))
        assertTrue(l.hint(2099))
        assertFalse(l.hint(2100), "the hint goes after 2 s")
        l.pointers(0, false, 300)
        assertFalse(l.tick(60_000), "waiting never unlocks")
        assertTrue(l.locked)
    }

    @Test fun badgeHoldUnlocks() {
        val l = locked()
        l.pointers(1, true, 1000)
        assertTrue(l.holding)
        assertEquals(TouchLock.Hold.BADGE, l.hold)
        assertFalse(l.tick(1799))
        assertEquals(0.5f, l.progress(1400), 0.001f)
        assertTrue(l.tick(1800), "0.8 s on the badge opens")
        assertFalse(l.locked)
        assertEquals(0f, l.progress(1900))
    }

    @Test fun badgeReleasedEarlyStaysLocked() {
        val l = locked()
        l.pointers(1, true, 0)
        l.pointers(0, false, 500)
        assertEquals(TouchLock.Phase.LOCKED, l.phase)
        assertTrue(l.hint(500), "an unfinished hold explains itself")
        assertFalse(l.tick(5000))
        // a new hold starts its own clock
        l.pointers(1, true, 6000)
        assertFalse(l.tick(6700))
        assertTrue(l.tick(6800))
    }

    @Test fun slidingOffTheBadgeCancels() {
        val l = locked()
        l.pointers(1, true, 0)
        l.pointers(1, false, 400)
        assertEquals(TouchLock.Phase.LOCKED, l.phase)
        assertFalse(l.tick(900))
    }

    @Test fun twoFingerHoldUnlocksAfterItsOwnTime() {
        val l = locked()
        l.pointers(2, false, 0)
        assertEquals(TouchLock.Hold.TWO_FINGERS, l.hold)
        assertFalse(l.tick(800), "two fingers need longer than the badge")
        assertFalse(l.tick(1199))
        assertTrue(l.tick(1200))
        assertFalse(l.locked)
    }

    @Test fun aGripIsNotAGesture() {
        val l = locked()
        l.pointers(2, false, 0)
        l.pointers(3, false, 500)
        assertEquals(TouchLock.Phase.LOCKED, l.phase, "a third finger = a hand gripping the screen")
        assertFalse(l.tick(5000))
        l.pointers(2, false, 5000)   // two fingers again: a fresh hold
        assertFalse(l.tick(6000))
        assertTrue(l.tick(6200))
    }

    @Test fun badgeThenSecondFingerBecomesTwoFingerHold() {
        val l = locked()
        l.pointers(1, true, 0)
        l.pointers(2, false, 300)
        assertEquals(TouchLock.Hold.TWO_FINGERS, l.hold)
        assertFalse(l.tick(1000), "the two-finger clock started at the second finger")
        assertTrue(l.tick(1500))
    }

    @Test fun oneFingerLiftedFromTwoCancels() {
        val l = locked()
        l.pointers(2, false, 0)
        l.pointers(1, false, 600)
        assertEquals(TouchLock.Phase.LOCKED, l.phase)
        assertFalse(l.tick(2000))
    }

    @Test fun volumeTwiceInTimeUnlocks() {
        val l = locked()
        assertEquals(TouchLock.Volume.ARMED, l.volume(0))
        assertTrue(l.locked)
        assertTrue(l.hint(0), "the first press says what to do")
        assertEquals(TouchLock.Volume.UNLOCKED, l.volume(700))
        assertFalse(l.locked)
        assertEquals(TouchLock.Volume.PASS, l.volume(800))
    }

    @Test fun volumeTooSlowRearms() {
        val l = locked()
        assertEquals(TouchLock.Volume.ARMED, l.volume(0))
        assertEquals(TouchLock.Volume.ARMED, l.volume(701), "too late: this press arms again")
        assertEquals(TouchLock.Volume.UNLOCKED, l.volume(1300))
    }

    @Test fun volumeWorksWhileHolding() {
        val l = locked()
        l.pointers(1, true, 0)
        assertEquals(TouchLock.Volume.ARMED, l.volume(100))
        assertEquals(TouchLock.Volume.UNLOCKED, l.volume(300))
        assertFalse(l.locked)
        assertFalse(l.holding)
    }

    @Test fun relockingForgetsAnOldVolumePress() {
        val l = locked()
        l.volume(0)
        l.unlock()
        l.lock()
        assertEquals(TouchLock.Volume.ARMED, l.volume(200), "a press from before the lock does not count")
    }

    @Test fun unlockFromOutsideAlwaysOpens() {
        val l = locked()
        l.pointers(1, true, 0)
        l.unlock()
        assertEquals(TouchLock.Phase.UNLOCKED, l.phase)
        assertFalse(l.hint(0))
        assertFalse(l.tick(10_000))
    }

    @Test fun customTimes() {
        val l = TouchLock(badgeHoldMs = 300, twoFingerHoldMs = 400, volumeWindowMs = 100)
        l.lock()
        l.pointers(1, true, 0)
        assertTrue(l.tick(300))
        l.lock()
        assertEquals(TouchLock.Volume.ARMED, l.volume(0))
        assertEquals(TouchLock.Volume.ARMED, l.volume(150))
        assertEquals(TouchLock.Volume.UNLOCKED, l.volume(200))
    }
}
