package com.bmtraining.app;

import java.net.URI;
import java.nio.charset.StandardCharsets;

/** Pure rules, shared by the bridge and JVM regression tests. */
public final class PdfExportPolicy {
    public static final int MAX_BYTES = 20 * 1024 * 1024;
    public static boolean trustedOrigin(String url) {
        try {
            URI uri = new URI(url);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getUserInfo() == null
                && (uri.getPort() == -1 || uri.getPort() == 443)
                && ("app.arezges.com".equalsIgnoreCase(uri.getHost()) || "bm-training-app.vercel.app".equalsIgnoreCase(uri.getHost()));
        } catch (Exception error) { return false; }
    }
    public static boolean validEncoding(String encoded) {
        return encoded != null && !encoded.isEmpty() && encoded.length() <= ((MAX_BYTES + 2L) / 3) * 4
            && encoded.length() % 4 == 0 && encoded.matches("[A-Za-z0-9+/]*={0,2}");
    }
    public static boolean validPdf(byte[] bytes) {
        return bytes != null && bytes.length >= 8 && bytes.length <= MAX_BYTES
            && new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-");
    }
    public static String filename(String value) {
        String name = value == null ? "Rutina" : value.replaceAll("[<>:\"/\\\\|?*\\p{Cntrl}\\u202A-\\u202E\\u2066-\\u2069]", "-").trim();
        if (name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) name = name.substring(0, name.length() - 4);
        name = name.replaceAll("^[. ]+|[. ]+$", "");
        if (name.isEmpty()) name = "Rutina";
        return name.substring(0, Math.min(110, name.length())) + ".pdf";
    }
    private PdfExportPolicy() {}
}
