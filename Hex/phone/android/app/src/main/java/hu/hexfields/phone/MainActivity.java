package hu.hexfields.phone;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** One WebView that shows build/www from the app's own assets, and gives the shell page (and only that) two file actions. */
public final class MainActivity extends Activity {
    private final ExecutorService disk = Executors.newSingleThreadExecutor();   // one file action at a time
    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout room;
    private WebView web;
    private Files files;
    private String shellPolicy, featurePolicy;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        files = new Files(getFilesDir());
        room = new FrameLayout(this);
        // Android 15 draws an app under the system's bars; the keyboard is part of these insets too (adjustResize)
        room.setOnApplyWindowInsetsListener((v, in) -> {
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        setContentView(room);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) { say(R.string.old_webview); return; }
        try {
            JSONObject p = new JSONObject(new String(Files.all(getAssets().open("shell/policy.json")), StandardCharsets.UTF_8));
            shellPolicy = p.getString("shell").replace("{shell}", Www.SHELL);
            featurePolicy = p.getString("feature").replace("{shell}", Www.SHELL);
        } catch (IOException | JSONException e) { say(R.string.no_pages); return; }
        start();
    }

    private void say(int text) {
        TextView t = new TextView(this);
        t.setText(text);
        t.setTextSize(18);
        t.setPadding(48, 48, 48, 48);
        room.addView(t);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void start() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.ground));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);                                          // the look has its own sizes; the system's font size is not followed yet
        web.setWebViewClient(new Client());
        // addJavascriptInterface would give the object to every frame, the features too. This one goes to the shell's origin only.
        WebViewCompat.addWebMessageListener(web, "hexHost", Collections.singleton(Www.SHELL), this::asked);
        room.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(Www.SHELL + "/index.html");
    }

    // { id, do: 'read' | 'write', path, text? } → { id, ok, value? | code? }
    private void asked(WebView view, WebMessageCompat message, Uri origin, boolean isMainFrame, JavaScriptReplyProxy reply) {
        if (!isMainFrame || !Www.SHELL.equals(origin.toString()) || message.getData() == null) return;
        final String text = message.getData();
        disk.execute(() -> {
            JSONObject answer = new JSONObject();
            try {
                JSONObject m = new JSONObject(text);
                answer.put("id", m.getInt("id"));
                try {
                    String what = m.getString("do"), path = m.getString("path");
                    if (what.equals("read")) { String v = files.read(path); answer.put("value", v == null ? JSONObject.NULL : v); }
                    else if (what.equals("write")) files.write(path, m.getString("text"));
                    else throw new IOException("bad-request");
                    answer.put("ok", true);
                } catch (IOException | JSONException e) { answer.put("ok", false).put("code", "disk"); }
            } catch (JSONException e) { return; }
            main.post(() -> reply.postMessage(answer.toString()));
        });
    }

    private final class Client extends WebViewClient {
        /** Everything is answered here, so nothing is ever asked of a network; the app has no permission for one either. */
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            String url = q.getUrl().toString(), label = Www.labelOf(url);
            if (label == null) return empty(204, "No Content");      // a link to a website: the page that has it stays, and so does its text
            String rel = Www.relOf(url), file = "GET".equals(q.getMethod()) ? Www.place(label, rel) : null;
            if (file == null) return empty(404, "Not Found");
            try {
                Map<String, String> h = new HashMap<>();
                h.put("Content-Security-Policy", label.equals("shell") ? shellPolicy : featurePolicy);
                h.put("X-Content-Type-Options", "nosniff");
                h.put("Cache-Control", "no-store");
                String type = Www.typeOf(rel);
                boolean text = type.startsWith("text/") || type.equals("application/json") || type.equals("image/svg+xml");
                return new WebResourceResponse(type, text ? "utf-8" : null, 200, "OK", h, getAssets().open(file));
            } catch (IOException e) { return empty(404, "Not Found"); }
        }
        private WebResourceResponse empty(int code, String why) {
            return new WebResourceResponse("text/plain", "utf-8", code, why, Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            return q.isForMainFrame() || Www.labelOf(q.getUrl().toString()) == null;   // the window never leaves the shell; no address opens another app
        }
        /** Android took the page's process away (memory): build the page again. What was saved is on the disk. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            room.removeView(v);
            v.destroy();
            if (v == web) { web = null; if (!isFinishing()) start(); }
            return true;
        }
    }

    /** The shell goes one step back (web/phone.mjs, hexBack); when it has nowhere to go, the app is put away, not ended. */
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("globalThis.hexBack ? hexBack() : false", done -> { if (!"true".equals(done)) moveTaskToBack(true); });
    }

    @Override protected void onDestroy() {
        if (web != null) { room.removeView(web); web.destroy(); web = null; }
        disk.shutdown();                                             // what is already in the queue is still written
        super.onDestroy();
    }
}
