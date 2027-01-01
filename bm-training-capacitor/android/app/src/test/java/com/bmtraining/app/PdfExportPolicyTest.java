package com.bmtraining.app;

import org.junit.Test;
import static org.junit.Assert.*;
import java.nio.charset.StandardCharsets;

public class PdfExportPolicyTest {
    @Test public void acceptsOnlyTheExistingTrustedHttpsOrigins() {
        assertTrue(PdfExportPolicy.trustedOrigin("https://app.arezges.com/rutinas"));
        assertTrue(PdfExportPolicy.trustedOrigin("https://bm-training-app.vercel.app:443/rutinas"));
        for (String url : new String[] {"http://app.arezges.com", "https://app.arezges.com.evil.test", "https://evil.test", "https://user@app.arezges.com", "https://app.arezges.com:444", "blob:https://app.arezges.com/id", "file:///tmp/x", "not a url"}) assertFalse(url, PdfExportPolicy.trustedOrigin(url));
    }
    @Test public void validatesPayloadBeforeAnyFileIsWritten() {
        assertTrue(PdfExportPolicy.validEncoding("JVBERi0xLjQ="));
        assertFalse(PdfExportPolicy.validEncoding("data:application/pdf;base64,JVBERi0="));
        assertFalse(PdfExportPolicy.validEncoding("JVBE Ri0="));
        assertFalse(PdfExportPolicy.validEncoding(null));
        assertFalse(PdfExportPolicy.validPdf("<html>not PDF".getBytes(StandardCharsets.UTF_8)));
        assertTrue(PdfExportPolicy.validPdf("%PDF-1.7\n%%EOF".getBytes(StandardCharsets.UTF_8)));
        assertFalse(PdfExportPolicy.validPdf(new byte[PdfExportPolicy.MAX_BYTES + 1]));
    }
    @Test public void filenameCannotEscapePrivateCacheOrChangeTheExtension() {
        for (String value : new String[] {"../../secret.pdf", "C:\\secrets\\account.pdf", "   ", "...", "Rutina\u202Eexe.pdf", "<a>\u0000.pdf"}) {
            String result = PdfExportPolicy.filename(value);
            assertFalse(result.contains("/")); assertFalse(result.contains("\\")); assertFalse(result.startsWith("."));
            assertTrue(result.endsWith(".pdf")); assertTrue(result.length() <= 114);
        }
        assertEquals("Rutina Ágil.pdf", PdfExportPolicy.filename("Rutina Ágil.pdf"));
        assertEquals("Rutina.pdf", PdfExportPolicy.filename(null));
    }
}
