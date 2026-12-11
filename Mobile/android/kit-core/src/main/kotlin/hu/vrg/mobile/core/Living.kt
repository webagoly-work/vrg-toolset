package hu.vrg.mobile.core

import org.json.JSONObject

// Élő konzol (docs/living/PHONE-STREAM.md, route A): the PC's living console, every Claude session and commit as a living
// cellular automaton, opened on the phone through the paired relay's /p/<port>/ proxy (relay-living.js).
//
//   living.open {} -> living {ok, port, path, started, proxy:{on, token}} | {ok:false, code, reason}
//
// The phone asks, the relay starts the living server on the PC when it is not running, and answers with the port and this
// phone's proxy pass; the phone then opens Ports.proxyUrl(...) full screen. Nothing else travels on this channel.

data class LivingOpen(val ok: Boolean, val port: Int, val path: String, val token: String?, val started: Boolean, val reason: String?)

object LivingMsgs {
    const val CAP = "living"

    fun open(): String = RelayMsgs.build("living.open", JSONObject(), "relay")

    fun parse(raw: String): LivingOpen? {
        val m = try { JSONObject(raw) } catch (e: Exception) { return null }
        if (m.optString("from") != "relay" || m.optString("type") != "living") return null
        val p = m.optJSONObject("payload") ?: return null
        val ok = p.optBoolean("ok", false)
        val reason = p.optString("reason", "").take(300).ifEmpty { null }
        if (!ok) return LivingOpen(false, 0, "/", null, false, reason ?: "Az Élő konzol nem nyitható meg.")
        val proxy = p.optJSONObject("proxy")
        val token = proxy?.takeIf { it.optBoolean("on", false) }?.optString("token", "")?.ifEmpty { null }
        val port = p.optInt("port", 0)
        val path = p.optString("path", "/").take(200).ifEmpty { "/" }
        return LivingOpen(true, port, path, token, p.optBoolean("started", false), null)
    }

    /** The address to open on the phone, or null when the answer cannot make one (no pass, a bad port or path). */
    fun url(relayWs: String, o: LivingOpen): String? = if (o.ok) Ports.proxyUrl(relayWs, o.port, o.path, o.token) else null
}
