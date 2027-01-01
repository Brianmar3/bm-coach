package com.bmtraining.app;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.pdf.PdfDocument;
import android.graphics.pdf.PdfRenderer;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.OperationCanceledException;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class ArezPdfPrintAdapter extends PrintDocumentAdapter {
    private final File file;
    private final int count;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    ArezPdfPrintAdapter(File file, int count) { this.file = file; this.count = count; }

    @Override public void onLayout(PrintAttributes oldAttributes, PrintAttributes attributes, CancellationSignal signal, LayoutResultCallback callback, Bundle extras) {
        if (signal.isCanceled()) { callback.onLayoutCancelled(); return; }
        callback.onLayoutFinished(new PrintDocumentInfo.Builder(file.getName()).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(count).build(), false);
    }

    @Override public void onWrite(PageRange[] ranges, ParcelFileDescriptor destination, CancellationSignal signal, WriteResultCallback callback) {
        io.execute(() -> {
            List<Integer> selected = new ArrayList<>();
            try (OutputStream output = new ParcelFileDescriptor.AutoCloseOutputStream(destination)) {
                for (int index = 0; index < count; index++) for (PageRange range : ranges) if (range.getStart() <= index && range.getEnd() >= index) { selected.add(index); break; }
                signal.throwIfCanceled();
                if (selected.isEmpty()) throw new IOException("Empty page selection");
                if (selected.size() == count) {
                    // Preserve the original vector PDF for the normal all-pages print path.
                    try (FileInputStream input = new FileInputStream(file)) {
                        byte[] buffer = new byte[32768]; int read;
                        while ((read = input.read(buffer)) != -1) {
                            signal.throwIfCanceled();
                            output.write(buffer, 0, read);
                        }
                    }
                } else {
                    // Android has no vector PDF subset writer. Render requested pages only,
                    // at up to 300 dpi, using one recycled bitmap at a time (no extra library).
                    try (ParcelFileDescriptor input = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
                         PdfRenderer renderer = new PdfRenderer(input)) {
                        PdfDocument document = new PdfDocument();
                        try {
                        for (int index : selected) {
                            signal.throwIfCanceled();
                            try (PdfRenderer.Page source = renderer.openPage(index)) {
                                double scale = Math.min(300d / 72, 3508d / Math.max(source.getWidth(), source.getHeight()));
                                Bitmap bitmap = Bitmap.createBitmap(Math.max(1, (int) (source.getWidth() * scale)), Math.max(1, (int) (source.getHeight() * scale)), Bitmap.Config.ARGB_8888);
                                try {
                                    bitmap.eraseColor(Color.WHITE); source.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT);
                                    PdfDocument.Page target = document.startPage(new PdfDocument.PageInfo.Builder(source.getWidth(), source.getHeight(), index + 1).create());
                                    target.getCanvas().drawBitmap(bitmap, null, new RectF(0, 0, source.getWidth(), source.getHeight()), new Paint(Paint.FILTER_BITMAP_FLAG));
                                    document.finishPage(target);
                                } finally { bitmap.recycle(); }
                            }
                        }
                        signal.throwIfCanceled();
                        document.writeTo(output);
                        } finally { document.close(); }
                    }
                }
                output.flush();
            } catch (OperationCanceledException error) { callback.onWriteCancelled(); return;
            } catch (Exception | OutOfMemoryError error) { if (signal.isCanceled()) callback.onWriteCancelled(); else callback.onWriteFailed("No se pudo preparar la impresión del PDF."); return; }
                if (signal.isCanceled()) callback.onWriteCancelled();
                else {
                    List<PageRange> written = new ArrayList<>();
                    int start = selected.get(0), end = start;
                    for (int index : selected.subList(1, selected.size())) { if (index == end + 1) end = index; else { written.add(new PageRange(start, end)); start = end = index; } }
                    written.add(new PageRange(start, end));
                    callback.onWriteFinished(written.toArray(new PageRange[0]));
                }
        });
    }

    @Override public void onFinish() { io.shutdown(); ArezPdfPlugin.erase(file); }
}
