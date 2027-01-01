package com.bmtraining.app;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "ArezPdf")
public class ArezPdfPlugin extends Plugin {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();
    private File pendingSave;

    @PluginMethod
    public void exportPdf(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!PdfExportPolicy.trustedOrigin(getBridge().getWebView().getUrl())) { call.reject("Origen no autorizado."); return; }
            String action = call.getString("action", "");
            if (!action.equals("save") && !action.equals("share") && !action.equals("print")) { call.reject("Acción no válida."); return; }
            String encoded = call.getString("base64");
            if (!PdfExportPolicy.validEncoding(encoded)) { call.reject("PDF no válido o mayor de 20 MB."); return; }
            if (!busy.compareAndSet(false, true)) { call.reject("Hay otra operación de PDF pendiente."); return; }
            io.execute(() -> prepare(call, action, encoded));
        });
    }

    private void prepare(PluginCall call, String action, String encoded) {
        File file = null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
            if (!PdfExportPolicy.validPdf(bytes)) throw new IllegalArgumentException("PDF no válido.");
            File root = new File(getContext().getCacheDir(), "routine-pdf");
            if (!root.exists() && !root.mkdirs()) throw new IllegalStateException("No se pudo preparar el archivo.");
            cleanup(root);
            File directory = new File(root, UUID.randomUUID().toString());
            if (!directory.mkdir()) throw new IllegalStateException("No se pudo preparar el archivo.");
            file = new File(directory, PdfExportPolicy.filename(call.getString("filename")));
            try (FileOutputStream output = new FileOutputStream(file)) { output.write(bytes); }
            int count; boolean landscape;
            try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY); PdfRenderer renderer = new PdfRenderer(descriptor)) {
                count = renderer.getPageCount();
                if (count < 1 || count > 1000) throw new IllegalArgumentException("El PDF debe tener entre 1 y 1000 páginas.");
                try (PdfRenderer.Page first = renderer.openPage(0)) { landscape = first.getWidth() > first.getHeight(); }
            }
            File ready = file;
            getActivity().runOnUiThread(() -> launch(call, action, ready, count, landscape));
        } catch (Exception error) { erase(file); busy.set(false); call.reject("No se pudo preparar el PDF.", error); }
    }

    private void launch(PluginCall call, String action, File file, int count, boolean landscape) {
        try {
            // Recheck after background IO; never act after navigation to an untrusted page.
            if (!PdfExportPolicy.trustedOrigin(getBridge().getWebView().getUrl())) throw new IllegalStateException("Origen no autorizado.");
            if (action.equals("save")) {
                pendingSave = file;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/pdf").putExtra(Intent.EXTRA_TITLE, file.getName());
                startActivityForResult(call, intent, "savedDocument");
                return;
            }
            if (action.equals("share")) {
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".routinepdf", file);
                Intent intent = new Intent(Intent.ACTION_SEND).setType("application/pdf")
                    .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setClipData(ClipData.newUri(getContext().getContentResolver(), file.getName(), uri));
                getActivity().startActivity(Intent.createChooser(intent, "Compartir PDF"));
            } else {
                PrintManager manager = (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                if (manager == null) throw new IllegalStateException("Impresión no disponible.");
                PrintAttributes.MediaSize paper = landscape ? PrintAttributes.MediaSize.ISO_A4.asLandscape() : PrintAttributes.MediaSize.ISO_A4.asPortrait();
                manager.print(file.getName(), new ArezPdfPrintAdapter(file, count), new PrintAttributes.Builder()
                    .setMediaSize(paper).setMinMargins(PrintAttributes.Margins.NO_MARGINS).build());
            }
            busy.set(false); resolve(call, "opened");
        } catch (Exception error) { pendingSave = null; erase(file); busy.set(false); call.reject("No se pudo abrir la acción del PDF.", error); }
    }

    @ActivityCallback
    private void savedDocument(PluginCall call, ActivityResult result) {
        File file = pendingSave; pendingSave = null;
        if (call == null) { erase(file); busy.set(false); return; }
        if (result.getResultCode() != Activity.RESULT_OK) { erase(file); busy.set(false); resolve(call, "cancelled"); return; }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (file == null || uri == null || !"content".equals(uri.getScheme())) { erase(file); busy.set(false); call.reject("No se pudo guardar el PDF. Volvé a intentarlo."); return; }
        io.execute(() -> {
            try (FileInputStream input = new FileInputStream(file); OutputStream output = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (output == null) throw new IllegalStateException("Destino no disponible.");
                byte[] buffer = new byte[32768]; int read;
                while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
                output.flush();
            } catch (Exception error) { call.reject("No se pudo guardar el PDF en la ubicación elegida.", error); return; }
            finally { erase(file); busy.set(false); }
            resolve(call, "saved");
        });
    }

    static void erase(File file) { if (file != null) { File parent = file.getParentFile(); file.delete(); if (parent != null) parent.delete(); } }
    private void cleanup(File root) throws Exception {
        File[] directories = root.listFiles(); if (directories == null) return;
        String prefix = root.getCanonicalPath() + File.separator;
        for (File directory : directories) {
            if (!directory.getName().matches("[a-f0-9-]{36}") || !directory.getCanonicalPath().startsWith(prefix) || directory.lastModified() > System.currentTimeMillis() - 86400000L) continue;
            File[] files = directory.listFiles(); if (files != null) for (File stale : files) if (stale.isFile() && stale.getCanonicalPath().startsWith(directory.getCanonicalPath() + File.separator)) stale.delete();
            directory.delete();
        }
    }
    private void resolve(PluginCall call, String status) { JSObject result = new JSObject(); result.put("status", status); call.resolve(result); }
    @Override protected void handleOnDestroy() { io.shutdown(); super.handleOnDestroy(); }
}
