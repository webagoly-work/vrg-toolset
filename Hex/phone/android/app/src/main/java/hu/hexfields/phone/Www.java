package hu.hexfields.phone;

import java.net.URI;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Which file of the app's assets answers an address. Every page has a host of its own, so its own origin:
 * https://shell.hex.invalid/ and https://&lt;feature&gt;.hex.invalid/. The name ".invalid" can never exist on the internet (RFC 2606).
 * The same table as tools/serve.mjs; test/www.test.mjs runs both on the same list. No Android class is used here, so a plain JDK can test it.
 */
final class Www {
    static final String DOMAIN = ".hex.invalid", SHELL = "https://shell" + DOMAIN;

    private static final Pattern LABEL = Pattern.compile("[a-z][a-z0-9-]*");
    private static final Pattern REL = Pattern.compile("[A-Za-z0-9_][A-Za-z0-9_.-]*(/[A-Za-z0-9_][A-Za-z0-9_.-]*)*");
    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        String[] t = { "html", "text/html", "mjs", "text/javascript", "js", "text/javascript", "css", "text/css", "json", "application/json", "txt", "text/plain",
            "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "webp", "image/webp", "woff2", "font/woff2", "wasm", "application/wasm" };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private Www() {}

    static String typeOf(String rel) { return TYPES.get(rel.substring(rel.lastIndexOf('.') + 1)); }

    /** The path inside build/www, or null. */
    static String place(String label, String rel) {
        if (!LABEL.matcher(label).matches() || !REL.matcher(rel).matches() || typeOf(rel) == null) return null;
        if (label.equals("shell")) return "shell/" + rel;
        if (rel.startsWith("ground/matter/core/")) return "shell/" + rel;
        if (rel.startsWith("_hex/design/")) return "shell/" + rel.substring(5);
        if (rel.startsWith("_hex/")) return "shell/ui/client/" + rel.substring(5);
        return "features/" + label + "/" + rel;
    }

    /** The label of one of our own hosts ("shell", "example"), or null for every other address. */
    static String labelOf(String url) {
        try {
            URI u = new URI(url);
            String host = u.getHost();
            if (!"https".equals(u.getScheme()) || host == null || u.getPort() != -1 || u.getUserInfo() != null || !host.endsWith(DOMAIN)) return null;
            String label = host.substring(0, host.length() - DOMAIN.length());
            return LABEL.matcher(label).matches() ? label : null;
        } catch (Exception e) { return null; }
    }

    static String relOf(String url) {
        try {
            String p = new URI(url).getRawPath();
            return p == null || p.length() < 2 ? "index.html" : p.substring(1);
        } catch (Exception e) { return ""; }
    }
}
