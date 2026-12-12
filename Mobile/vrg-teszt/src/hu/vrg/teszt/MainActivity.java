package hu.vrg.teszt;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * VRG Teszt: the phone-side test pages in one offline app, for phones the web app cannot reach (the home phone on
 * Android 8, no Wi-Fi). The pages are served from https://appassets.androidplatform.net/ (a secure origin, so the
 * camera and microphone work); MediaPipe's library and models, normally fetched from jsDelivr and Google Storage, are
 * answered from the APK's assets/cdn/<host>/<path> copies. Files the pages download (<a download> with a blob: URL:
 * Kézjel recordings and tester results) are written to the app's Download folder.
 */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private static final String ROOT = "https://" + HOST + "/";
  private final String HOME = ROOT + startPage();
  private static final String[] CDN = { "cdn.jsdelivr.net", "storage.googleapis.com" };
  private static final int REQ_PERMS = 1, REQ_FILE = 2;

  private WebView web;
  private PermissionRequest pendingWeb;
  private ValueCallback<Uri[]> pendingFile;

  // Turns every <a download href="blob:..."> click into a call to VrgTeszt.save(name, text).
  private static final String SAVE_SHIM = "(function(){if(window.__vrgSave)return;window.__vrgSave=1;"
      + "var c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){"
      + "if(this.download&&/^blob:/.test(this.href)){var n=this.download;fetch(this.href).then(function(r){return r.text()})"
      + ".then(function(t){VrgTeszt.save(n,t)});return}return c.apply(this,arguments)}})();";

  /** The page this activity opens on (and returns to on Back); KezjelActivity opens on the tester. */
  protected String startPage() { return "index.html"; }

  /** The home-screen shortcut this activity offers: id, label, icon. */
  protected String pinId() { return "teszt"; }
  protected String pinLabel() { return "VRG Teszt"; }
  protected int pinIcon() { return R.mipmap.ic_launcher; }

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // the phone stands on a stand during tests
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);                 // the checklists and taught samples live in localStorage
    s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false); // the camera <video> plays without a tap
    s.setAllowFileAccess(false);
    web.addJavascriptInterface(new Bridge(), "VrgTeszt");
    web.setWebViewClient(new Client());
    web.setWebChromeClient(new Chrome());
    setContentView(web);
    if (state != null) web.restoreState(state); else web.loadUrl(HOME);
    askPermissionsOnce();
    askPinOnce(getIntent().getBooleanExtra("pin", false));
  }

  // ---- serving -------------------------------------------------------------------------------------------------

  private class Client extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      String host = u.getHost(), p = u.getPath();
      if (host == null || p == null || p.contains("..")) return null;
      if (host.equals(HOST)) return asset(p.equals("/") ? "index.html" : p.substring(1));
      for (String c : CDN) if (host.equals(c)) { WebResourceResponse w = asset("cdn/" + host + p); if (w != null) return w; }
      return null;   // anything else (fonts) goes to the network when there is one
    }

    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
      return !HOST.equals(r.getUrl().getHost());   // links out of the app: ignored
    }

    @Override public void onPageFinished(WebView v, String url) { v.evaluateJavascript(SAVE_SHIM, null); }
  }

  private WebResourceResponse asset(String path) {
    try {
      InputStream in = getAssets().open(path);
      Map<String, String> h = new HashMap<>();
      h.put("Access-Control-Allow-Origin", "*");   // modules, wasm and models are fetched cross-origin
      h.put("Cache-Control", "no-cache");
      return new WebResourceResponse(mime(path), mime(path).startsWith("text/") ? "utf-8" : null, 200, "OK", h, in);
    } catch (IOException e) {
      return null;
    }
  }

  private static String mime(String p) {
    if (p.endsWith(".html")) return "text/html";
    if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
    if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".json")) return "application/json";
    if (p.endsWith(".wasm")) return "application/wasm";
    if (p.endsWith(".png")) return "image/png";
    if (p.endsWith(".svg")) return "image/svg+xml";
    return "application/octet-stream";
  }

  // ---- camera, microphone, file picker ------------------------------------------------------------------------

  private class Chrome extends WebChromeClient {
    @Override public void onPermissionRequest(PermissionRequest req) {
      if (!HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
      if (hasMedia()) grant(req);
      else { pendingWeb = req; requestPermissions(new String[] { Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO }, REQ_PERMS); }
    }

    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
      if (pendingFile != null) pendingFile.onReceiveValue(null);
      pendingFile = cb;
      try { startActivityForResult(params.createIntent(), REQ_FILE); }
      catch (Exception e) { pendingFile = null; cb.onReceiveValue(null); return false; }
      return true;
    }
  }

  private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }
  private boolean hasMedia() { return has(Manifest.permission.CAMERA); }

  private void grant(PermissionRequest req) {
    List<String> ok = new ArrayList<>();
    for (String r : req.getResources()) {
      if (r.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE) && has(Manifest.permission.CAMERA)) ok.add(r);
      if (r.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE) && has(Manifest.permission.RECORD_AUDIO)) ok.add(r);
    }
    if (ok.isEmpty()) req.deny(); else req.grant(ok.toArray(new String[0]));
  }

  private void askPermissionsOnce() {
    SharedPreferences p = getSharedPreferences("vrg", MODE_PRIVATE);
    if (p.getBoolean("permsAsked", false) || (hasMedia() && has(Manifest.permission.RECORD_AUDIO))) return;
    p.edit().putBoolean("permsAsked", true).apply();
    requestPermissions(new String[] { Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO }, REQ_PERMS);
  }

  @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
    if (code == REQ_PERMS && pendingWeb != null) { grant(pendingWeb); pendingWeb = null; }
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code == REQ_FILE && pendingFile != null) {
      pendingFile.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
      pendingFile = null;
    }
  }

  // ---- downloads ----------------------------------------------------------------------------------------------

  private class Bridge {
    @JavascriptInterface public void save(String name, String text) {
      String safe = name == null ? "" : name.replaceAll("[^A-Za-z0-9._-]", "_");
      if (safe.isEmpty() || safe.startsWith(".")) safe = "vrg-teszt-" + System.currentTimeMillis() + ".json";
      File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
      String msg;
      try {
        if (dir == null || (!dir.isDirectory() && !dir.mkdirs())) throw new IOException("no storage");
        File f = new File(dir, safe);
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(text.getBytes(StandardCharsets.UTF_8)); }
        msg = "Mentve: " + f.getName() + " (Android/data/hu.vrg.teszt/files/Download)";
      } catch (IOException e) {
        msg = "Mentés sikertelen: " + e.getMessage();
      }
      final String m = msg;
      runOnUiThread(() -> Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show());
    }
  }

  // ---- shell --------------------------------------------------------------------------------------------------

  /** On first start, offer the launcher a home-screen shortcut (Android 8+); `--ez pin true` asks again. */
  private void askPinOnce(boolean force) {
    SharedPreferences p = getSharedPreferences("vrg", MODE_PRIVATE);
    String key = pinId().equals("teszt") ? "pinAsked" : "pinAsked." + pinId();
    if ((!force && p.getBoolean(key, false)) || Build.VERSION.SDK_INT < 26) return;
    p.edit().putBoolean(key, true).apply();
    ShortcutManager sm = getSystemService(ShortcutManager.class);
    if (sm == null || !sm.isRequestPinShortcutSupported()) return;
    Intent open = new Intent(Intent.ACTION_MAIN).setClass(this, getClass());
    ShortcutInfo info = new ShortcutInfo.Builder(this, pinId())
        .setShortLabel(pinLabel()).setIcon(Icon.createWithResource(this, pinIcon()))
        .setIntent(open).build();
    sm.requestPinShortcut(info, null);
  }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

  @Override public void onBackPressed() {
    if (web.canGoBack()) web.goBack();
    else if (!HOME.equals(web.getUrl())) web.loadUrl(HOME);
    else super.onBackPressed();
  }
}
