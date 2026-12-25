package hu.hexfields.phone;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.StandardCopyOption;
import java.util.regex.Pattern;

/** The two file actions web/store.mjs needs, inside one folder. No Android class is used here, so a plain JDK can test it. */
final class Files {
    private static final String ID = "[a-z][a-z0-9]*(-[a-z0-9]+)*";
    private static final Pattern PATH = Pattern.compile("data/(shell|features/" + ID + ")/" + ID + "\\.json(\\.bak|\\.broken-[0-9TZ-]{1,40})?");
    private final File root;

    Files(File root) { this.root = root; }

    static boolean allowed(String path) { return path != null && path.length() < 200 && PATH.matcher(path).matches(); }

    private File at(String path) throws IOException {
        if (!allowed(path)) throw new IOException("bad-request");
        return new File(root, path);
    }

    /** null when there is no such file. */
    String read(String path) throws IOException {
        File f = at(path);
        if (!f.exists()) return null;
        try (InputStream in = new FileInputStream(f)) { return new String(all(in), StandardCharsets.UTF_8); }
    }

    /** Written beside it, flushed to the disk, then renamed: after a crash the file is the old one or the new one. */
    void write(String path, String text) throws IOException {
        File f = at(path), dir = f.getParentFile(), tmp = new File(root, path + ".tmp");
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("no folder");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        }
        java.nio.file.Files.move(tmp.toPath(), f.toPath(), StandardCopyOption.ATOMIC_MOVE);   // takes the place of the old one
    }

    static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        return out.toByteArray();
    }
}
