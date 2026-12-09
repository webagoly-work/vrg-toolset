package hu.vrg.mobile

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import hu.vrg.mobile.core.Catalogue
import hu.vrg.mobile.core.QuickPanel
import hu.vrg.mobile.quick.QuickFeature
import hu.vrg.mobile.tokens.TokensFeature

// VRG Mobile's home-screen widget (WP M76 Tokenek + WP M77 Gyorspanel). Plain RemoteViews, no extra library.
// Top: today's Claude Code tokens on the paired PC, from the summary Tokenek keeps in a file (so it draws with the app
// closed; greyed when older than 5 minutes, blank when a day old); a tap opens Tokenek. Right: ⚡ opens the Gyorspanel.
// Bottom: the first five pins that open on the phone (QuickPanel.widgetSlots), each a vrg:// link into the shell.
// Redrawn by the app on every new token summary and pin change (kit HomeWidget hook, set in MobileApp), and every
// 30 minutes by Android so the "n perce" age stays honest.

class VrgWidget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, manager: AppWidgetManager, ids: IntArray) {
        val views = render(ctx)
        ids.forEach { manager.updateAppWidget(it, views) }
    }

    companion object {
        private val SLOTS = intArrayOf(R.id.w_slot0, R.id.w_slot1, R.id.w_slot2, R.id.w_slot3, R.id.w_slot4)

        /** Redraws every placed widget; cheap and safe to call from any thread, does nothing with none placed. */
        fun updateAll(ctx: Context) {
            val app = ctx.applicationContext
            val m = AppWidgetManager.getInstance(app) ?: return
            val ids = m.getAppWidgetIds(ComponentName(app, VrgWidget::class.java))
            if (ids.isEmpty()) return
            val views = render(app)
            ids.forEach { m.updateAppWidget(it, views) }
        }

        private fun link(ctx: Context, code: Int, url: String): PendingIntent {
            val i = Intent(Intent.ACTION_VIEW, Uri.parse(url), ctx, ShellActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            return PendingIntent.getActivity(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        }

        private fun render(ctx: Context): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_vrg)
            val now = System.currentTimeMillis()

            val s = TokensFeature.read(ctx)
            if (s != null) {
                v.setTextViewText(R.id.w_head, "Ma: ${s.headline()}")
                v.setTextViewText(R.id.w_detail, s.detail(now))
                v.setTextColor(R.id.w_head, if (s.stale(now)) 0xFFA9B7C4.toInt() else 0xFF3FE0D0.toInt())
            } else {
                v.setTextViewText(R.id.w_head, ctx.getString(R.string.widget_tokens_none))
                v.setTextViewText(R.id.w_detail, ctx.getString(R.string.widget_tokens_hint))
            }
            v.setOnClickPendingIntent(R.id.w_tokens, link(ctx, 100, "vrg://${Catalogue.TOKENS.id}"))
            v.setOnClickPendingIntent(R.id.w_quick, link(ctx, 101, "vrg://${Catalogue.QUICK.id}"))

            val slots = QuickPanel.widgetSlots(QuickFeature.load(ctx))
            SLOTS.forEachIndexed { i, id ->
                val item = slots.getOrNull(i)
                val url = item?.link
                if (item == null || url == null) { v.setViewVisibility(id, View.GONE); return@forEachIndexed }
                v.setViewVisibility(id, View.VISIBLE)
                v.setTextViewText(id, "${item.glyph}\n${item.label}")
                v.setContentDescription(id, item.title)
                v.setOnClickPendingIntent(id, link(ctx, 110 + i, url))
            }
            return v
        }
    }
}
