package app.girgir;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Photos, videos and voice notes sent in a call land straight on the phone:
 * Capacitor.Plugins.Saver.
 *
 * The page hands over each piece as it arrives (start, append in order,
 * finish); finish puts the whole thing where the phone keeps such things
 * (Pictures/Girgir, Movies/Girgir, Music/Girgir; Android 10+ through
 * MediaStore, so no storage permission), and open shows it in the phone's
 * own app. Papers (DOCS: PDF, Word, Excel, text and the like, asked for by the
 * owner on 29 December) and GirGir's own backup file go to Downloads/GirGir under
 * their own name. Nothing else is accepted: never a program or a web page.
 */
@CapacitorPlugin(name = "Saver")
public class SaverPlugin extends Plugin {
    private static final long MAX_BYTES = 2L * 1024 * 1024 * 1024;
    private final Map<String, File> parts = new HashMap<>();
    private final Map<String, String> names = new HashMap<>();
    private final Map<String, String> mimes = new HashMap<>();

    private static final java.util.Set<String> DOCS = new java.util.HashSet<>(java.util.Arrays.asList(
        "application/x-girgir-backup", "text/plain", "text/csv", "text/calendar", "text/x-vcard", "application/pdf", "application/rtf",
        "application/msword", "application/vnd.ms-excel", "application/vnd.ms-powerpoint", "application/epub+zip", "application/gpx+xml", "application/zip",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/vnd.oasis.opendocument.text",
        "application/vnd.oasis.opendocument.spreadsheet", "application/vnd.oasis.opendocument.presentation"));

    private static String kindOf(String mime) {
        if (mime == null) return null;
        if (mime.startsWith("image/")) return "image";
        if (mime.startsWith("video/")) return "video";
        if (mime.startsWith("audio/")) return "audio";
        if (DOCS.contains(mime)) return "backup";
        return null;
    }

    @PluginMethod
    public void start(PluginCall call) {
        String mime = call.getString("mime", "");
        if (kindOf(mime) == null) { call.reject("Not a kind that is kept"); return; }
        try {
            String id = UUID.randomUUID().toString();
            File f = File.createTempFile("in", ".part", getContext().getCacheDir());
            parts.put(id, f);
            mimes.put(id, mime);
            String name = call.getString("name", "girgir");
            names.put(id, name == null ? "girgir" : name.replaceAll("[^\\p{L}\\p{N}._ -]", "_"));
            JSObject r = new JSObject();
            r.put("id", id);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Could not start saving");
        }
    }

    @PluginMethod
    public void append(PluginCall call) {
        File f = parts.get(call.getString("id", ""));
        if (f == null) { call.reject("Unknown"); return; }
        try (FileOutputStream out = new FileOutputStream(f, true)) {
            byte[] b = Base64.decode(call.getString("b64", ""), Base64.DEFAULT);
            if (f.length() + b.length > MAX_BYTES) { call.reject("Too big"); return; }
            out.write(b);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not save");
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id", "");
        File f = parts.remove(id);
        names.remove(id);
        mimes.remove(id);
        if (f != null) f.delete();
        call.resolve();
    }

    @PluginMethod
    public void finish(PluginCall call) {
        String id = call.getString("id", "");
        File f = parts.remove(id);
        String mime = mimes.remove(id), name = names.remove(id);
        if (f == null || mime == null) { call.reject("Unknown"); return; }
        String kind = kindOf(mime);
        String display = "backup".equals(kind) ? name : "Girgir_" + System.currentTimeMillis() + "_" + name;
        Context ctx = getContext();
        try {
            Uri uri;
            if (Build.VERSION.SDK_INT >= 29) {
                Uri coll;
                String dir;
                if ("image".equals(kind)) { coll = MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY); dir = Environment.DIRECTORY_PICTURES; }
                else if ("video".equals(kind)) { coll = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY); dir = Environment.DIRECTORY_MOVIES; }
                else if ("backup".equals(kind)) { coll = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY); dir = Environment.DIRECTORY_DOWNLOADS; }
                else { coll = MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY); dir = Environment.DIRECTORY_MUSIC; }
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, display);
                v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, dir + ("backup".equals(kind) ? "/GirGir" : "/Girgir"));
                v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                ContentResolver cr = ctx.getContentResolver();
                uri = cr.insert(coll, v);
                if (uri == null) throw new Exception("no uri");
                try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(uri)) {
                    copy(in, out);
                }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(uri, v, null, null);
            } else {
                String dir = "image".equals(kind) ? Environment.DIRECTORY_PICTURES
                    : "video".equals(kind) ? Environment.DIRECTORY_MOVIES
                    : "backup".equals(kind) ? Environment.DIRECTORY_DOWNLOADS : Environment.DIRECTORY_MUSIC;
                File folder = new File(ctx.getExternalFilesDir(dir), "Girgir");
                folder.mkdirs();
                File dest = new File(folder, display);
                try (InputStream in = new FileInputStream(f); OutputStream out = new FileOutputStream(dest)) {
                    copy(in, out);
                }
                MediaScannerConnection.scanFile(ctx, new String[] { dest.getAbsolutePath() }, new String[] { mime }, null);
                uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", dest);
            }
            JSObject r = new JSObject();
            r.put("uri", uri.toString());
            r.put("where", "image".equals(kind) ? "Gallery" : "video".equals(kind) ? "Gallery" : "backup".equals(kind) ? "Downloads" : "Music");
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Could not save it on this phone");
        } finally {
            f.delete();
        }
    }

    /** Shows something saved here in the phone's own app. */
    @PluginMethod
    public void open(PluginCall call) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(Uri.parse(call.getString("uri", "")), call.getString("mime", "*/*"));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("No app can open it");
        }
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[64 * 1024];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }
}
