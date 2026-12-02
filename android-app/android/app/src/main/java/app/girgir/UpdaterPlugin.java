package app.girgir;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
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
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Updates the app from its own GitHub releases: Capacitor.Plugins.Updater.
 *
 * The page finds a newer release (android-app/native.js), this downloads its
 * APK in the background and hands it to Android's installer. Android asks the
 * person to confirm each update of an app from outside the Play Store, and the
 * first time also to allow Girgir to install updates at all.
 *
 * Only APKs from this repository's releases are accepted, and only one that is
 * Girgir itself and newer than what is installed. Android itself refuses an
 * update signed with a different key.
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String RELEASES = "https://github.com/mottozo-gettingthere/girgir/releases/";
    private static final String STATUS_ACTION = "app.girgir.UPDATE_STATUS";
    private static final long MAX_BYTES = 80L * 1024 * 1024;

    private BroadcastReceiver receiver;

    @Override
    public void load() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) {
                        confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { context.startActivity(confirm); } catch (Exception e) { /* nothing to show */ }
                    }
                    return;
                }
                JSObject r = new JSObject();
                r.put("status", status == PackageInstaller.STATUS_SUCCESS ? "installed"
                    : status == PackageInstaller.STATUS_FAILURE_ABORTED ? "cancelled"
                    : status == PackageInstaller.STATUS_FAILURE_BLOCKED ? "blocked" : "failed");
                // Android's own code and words, so a failed update can say why.
                r.put("code", status);
                r.put("message", intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                notifyListeners("updateStatus", r);
            }
        };
        ContextCompat.registerReceiver(getContext(), receiver, new IntentFilter(STATUS_ACTION),
            ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        try { getContext().unregisterReceiver(receiver); } catch (Exception e) { /* not registered */ }
    }

    private long installedCode() throws PackageManager.NameNotFoundException {
        PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
    }

    private boolean mayInstall() {
        return Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
    }

    @PluginMethod
    public void info(PluginCall call) {
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("versionCode", installedCode());
            r.put("versionName", pi.versionName);
            r.put("mayInstall", mayInstall());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("No package info", e);
        }
    }

    /**
     * Invite links (https://mottozo-gettingthere.github.io/girgir/cell/...)
     * are not verified App Links, so from Android 12 they open in the browser
     * until the person turns GirGir's link on in "Open by default". {can,
     * on}: can = Android 12+ (older phones ask with a chooser), on = the
     * link is on.
     */
    @PluginMethod
    public void links(PluginCall call) {
        JSObject r = new JSObject();
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                android.content.pm.verify.domain.DomainVerificationManager m =
                    getContext().getSystemService(android.content.pm.verify.domain.DomainVerificationManager.class);
                android.content.pm.verify.domain.DomainVerificationUserState st =
                    m.getDomainVerificationUserState(getContext().getPackageName());
                Integer h = st == null ? null : st.getHostToStateMap().get(LINK_HOST);
                r.put("can", true);
                r.put("on", st != null && st.isLinkHandlingAllowed() && h != null
                    && h != android.content.pm.verify.domain.DomainVerificationUserState.DOMAIN_STATE_NONE);
            } catch (Exception e) {
                r.put("can", false);
                r.put("on", false);
            }
        } else {
            r.put("can", false);
            r.put("on", true);
        }
        call.resolve(r);
    }

    /** Opens GirGir's "Open by default" screen (Add link). */
    @PluginMethod
    public void openLinks(PluginCall call) {
        Uri pkg = Uri.parse("package:" + getContext().getPackageName());
        Intent i = Build.VERSION.SDK_INT >= 31
            ? new Intent(Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, pkg)
            : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent d = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg);
            d.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(d); } catch (Exception e2) { call.reject("No settings screen"); return; }
        }
        call.resolve();
    }

    private static final String LINK_HOST = "mottozo-gettingthere.github.io";

    /** Downloads a release APK to the app's cache. Resolves with its path. */
    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(RELEASES)) { call.reject("Not a Girgir release"); return; }
        new Thread(() -> {
            File dir = new File(getContext().getCacheDir(), "updates");
            File out = new File(dir, "Girgir-update.apk");
            File part = new File(dir, "Girgir-update.part");
            try {
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder");
                HttpURLConnection c = open(url);
                long total = 0;
                try (InputStream in = c.getInputStream(); OutputStream os = new FileOutputStream(part)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        total += n;
                        if (total > MAX_BYTES) throw new Exception("Too large");
                        os.write(buf, 0, n);
                    }
                } finally {
                    c.disconnect();
                }
                PackageInfo pi = getContext().getPackageManager().getPackageArchiveInfo(part.getPath(), 0);
                if (pi == null || !getContext().getPackageName().equals(pi.packageName)) throw new Exception("Not Girgir");
                long code = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                if (code <= installedCode()) throw new Exception("Not newer");
                if (out.exists()) out.delete();
                if (!part.renameTo(out)) throw new Exception("Could not save");
                JSObject r = new JSObject();
                r.put("path", out.getPath());
                r.put("versionCode", code);
                r.put("versionName", pi.versionName);
                r.put("bytes", total);
                call.resolve(r);
            } catch (Exception e) {
                part.delete();
                call.reject(e.getMessage() == null ? "Download failed" : e.getMessage(), e);
            }
        }).start();
    }

    /** GitHub sends release downloads on to its file host; follow those hops by hand. */
    private HttpURLConnection open(String url) throws Exception {
        for (int hops = 0; hops < 6; hops++) {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String next = c.getHeaderField("Location");
                c.disconnect();
                if (next == null || !next.startsWith("https://")) throw new Exception("Bad redirect");
                url = next;
                continue;
            }
            if (code != 200) { c.disconnect(); throw new Exception("HTTP " + code); }
            return c;
        }
        throw new Exception("Too many redirects");
    }

    /** Hands the downloaded APK to Android's installer, which asks to confirm. */
    @PluginMethod
    public void install(PluginCall call) {
        File apk = new File(getContext().getCacheDir(), "updates/Girgir-update.apk");
        if (!apk.exists()) { call.reject("Nothing downloaded"); return; }
        JSObject r = new JSObject();
        if (!mayInstall()) {
            // Once: Android's own page where the person allows Girgir to
            // install its updates.
            try {
                Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName()));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
            } catch (Exception e) { /* no such page */ }
            r.put("status", "needs-permission");
            call.resolve(r);
            return;
        }
        new Thread(() -> {
            try {
                PackageInstaller pi = getContext().getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getContext().getPackageName());
                if (Build.VERSION.SDK_INT >= 31) {
                    // Always ask: Android then offers "Open" when it is done.
                    params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
                }
                int id = pi.createSession(params);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    try (InputStream in = new FileInputStream(apk);
                         OutputStream os = s.openWrite("girgir.apk", 0, apk.length())) {
                        byte[] buf = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                        s.fsync(os);
                    }
                    Intent status = new Intent(STATUS_ACTION).setPackage(getContext().getPackageName());
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT
                        | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    PendingIntent pending = PendingIntent.getBroadcast(getContext(), id, status, flags);
                    s.commit(pending.getIntentSender());
                }
                r.put("status", "started");
                call.resolve(r);
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "Install failed" : e.getMessage(), e);
            }
        }).start();
    }
}
