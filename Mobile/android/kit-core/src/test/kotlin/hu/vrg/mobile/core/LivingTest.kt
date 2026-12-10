package hu.vrg.mobile.core

import org.json.JSONObject
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

// Élő konzol (route A): the relay's living answer becomes a /p/<port>/ address with this phone's pass, or a reason.

class LivingTest {
    private fun relay(payload: JSONObject) = JSONObject().put("v", 1).put("from", "relay").put("type", "living").put("payload", payload).toString()
    private val token = "0123456789abcdef0123456789abcdef"

    @Test fun anOpenAnswerBecomesTheProxyAddress() {
        val o = LivingMsgs.parse(relay(JSONObject().put("ok", true).put("port", 8822).put("path", "/").put("started", true)
            .put("proxy", JSONObject().put("on", true).put("token", token))))
        assertNotNull(o); assertTrue(o.ok); assertTrue(o.started)
        assertEquals("http://192.168.1.20:47291/p/8822/?vrg_t=$token", LivingMsgs.url("ws://192.168.1.20:47291", o))
    }

    @Test fun aRefusalKeepsItsReason() {
        val o = LivingMsgs.parse(relay(JSONObject().put("ok", false).put("code", 403).put("reason", "--ports kell")))
        assertNotNull(o); assertFalse(o.ok)
        assertEquals("--ports kell", o.reason)
        assertNull(LivingMsgs.url("ws://192.168.1.20:47291", o))
    }

    @Test fun noPassNoAddress() {
        val o = LivingMsgs.parse(relay(JSONObject().put("ok", true).put("port", 8822).put("path", "/").put("proxy", JSONObject().put("on", false))))
        assertNotNull(o)
        assertNull(LivingMsgs.url("ws://192.168.1.20:47291", o))
    }

    @Test fun otherMessagesAreNotOurs() {
        assertNull(LivingMsgs.parse("""{"from":"relay","type":"driver","payload":{"ok":true}}"""))
        assertNull(LivingMsgs.parse("""{"from":"phone","type":"living","payload":{"ok":true}}"""))
        assertNull(LivingMsgs.parse("not json"))
    }

    @Test fun theRequestGoesToTheRelay() {
        val m = JSONObject(LivingMsgs.open())
        assertEquals("living.open", m.getString("type")); assertEquals("relay", m.getString("to"))
    }
}
