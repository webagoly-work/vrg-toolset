package hu.hexfields.phone;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Run by www.test.mjs: prints the table's answers, then tries the file actions in a throw-away folder. */
public final class HostCheck {
    static void is(boolean ok, String what) { if (!ok) throw new AssertionError(what); }
    static boolean refused(Files f, String p) { try { f.write(p, "x"); return false; } catch (IOException e) { return true; } }

    public static void main(String[] a) throws Exception {
        for (String line : new String(java.nio.file.Files.readAllBytes(new File(a[0]).toPath()), StandardCharsets.UTF_8).split("\n")) {
            String[] q = line.split(" ", 2);
            String p = Www.place(q[0], q[1]);
            System.out.println(p == null ? "null" : p + " " + Www.typeOf(q[1]));
        }
        is("shell".equals(Www.labelOf("https://shell.hex.invalid/index.html")), "shell");
        is("my-notes".equals(Www.labelOf("https://my-notes.hex.invalid/a?b#c")), "feature");
        for (String u : new String[] { "http://shell.hex.invalid/", "https://hex.invalid/", "https://a.b.hex.invalid/", "https://shell.hex.invalid.evil.com/", "https://shell.hex.invalid:8/",
            "https://x@shell.hex.invalid/", "https://example.com/", "file:///etc/passwd", "intent://x", "data:text/html,x", "nonsense" }) is(Www.labelOf(u) == null, u);
        is(Www.relOf("https://shell.hex.invalid/").equals("index.html") && Www.relOf("https://shell.hex.invalid/a/b.js?x=1").equals("a/b.js"), "rel");

        Files f = new Files(new File(a[1]));
        String p = "data/features/my-notes/note.json";
        is(f.read(p) == null, "missing");
        f.write(p, "árvíztűrő 😀");
        f.write(p, "tükörfúrógép 😀");
        is(f.read(p).equals("tükörfúrógép 😀"), "text");
        f.write(p + ".bak", "x");
        f.write(p + ".broken-2026-12-23T09-20-36-000Z", "x");
        f.write("data/shell/settings.json", "x");
        is(new File(a[1], "data/features/my-notes").list().length == 3, "no temp file is left");
        for (String bad : new String[] { "../x.json", "data/shell/../../x.json", "/etc/x.json", "data/shell/a.txt", "data/features/a/b/c.json", "data/features/A/b.json", "shared_prefs/a.json", "data/shell/a.json\n", "" }) is(refused(f, bad), bad);
        System.out.println("files ok");
    }
}
