package app.girgir;

import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.Window;
import android.webkit.WebView;
import java.io.File;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CallServicePlugin.class);
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(PttPlugin.class);
        registerPlugin(LanPlugin.class);
        registerPlugin(NetPlugin.class);
        registerPlugin(AudioRoutePlugin.class);
        registerPlugin(SaverPlugin.class);
        registerPlugin(VoicePlugin.class);
        registerPlugin(PushPlugin.class);
        forgetOldPagesAfterUpdate();
        // Girgir draws its own black header: never a title bar above it.
        try { supportRequestWindowFeature(Window.FEATURE_NO_TITLE); } catch (Exception ignored) { }
        super.onCreate(savedInstanceState);
        try { if (getSupportActionBar() != null) getSupportActionBar().hide(); } catch (Exception ignored) { }
        try { if (getActionBar() != null) getActionBar().hide(); } catch (Exception ignored) { }
    }

    /**
     * The WebView keeps its own cache of the pages' files, and it can outlive
     * an app update: the new app then ran an old app.js (seen 30 November
     * 2026: 5G 0.11 running in build 49, which ships 0.13). So the first time
     * a new build starts, that cache is cleared before anything loads.
     * Saved settings (localStorage) are not touched.
     */
    private void forgetOldPagesAfterUpdate() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            SharedPreferences prefs = getSharedPreferences("girgir_app", MODE_PRIVATE);
            if (prefs.getLong("pagesFor", -1) == code) return;
            // The WebView's HTTP cache folders, removed before any WebView
            // starts (creating one this early also brought up a title bar).
            deleteTree(new File(getCacheDir(), "WebView"));
            deleteTree(new File(getCacheDir(), "org.chromium.android_webview"));
            File webview = new File(getDataDir(), "app_webview");
            deleteTree(new File(webview, "Default/HTTP Cache"));
            deleteTree(new File(webview, "HTTP Cache"));
            deleteTree(new File(webview, "Cache"));
            prefs.edit().putLong("pagesFor", code).apply();
        } catch (Exception ignored) { }
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteTree(k);
        try { f.delete(); } catch (Exception ignored) { }
    }

    /** The talk button the person picked, while Girgir is on screen. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (PttPlugin.handleKey(event)) return true;
        return super.dispatchKeyEvent(event);
    }

    /**
     * While a call is up, the WebView holding it must keep running when
     * Girgir goes to the background: undo any pause the framework applied.
     * With no call, it pauses as usual and saves battery.
     */
    @Override
    public void onPause() {
        super.onPause();
        if (CallService.running && bridge != null) {
            WebView wv = bridge.getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }

    /** The floating talk button: gone while Girgir is on screen... */
    @Override
    public void onStart() {
        super.onStart();
        PttPlugin.appVisible(this, true);
    }

    /** Closed for good: the page that knew about the link is gone. */
    @Override
    public void onDestroy() {
        if (isFinishing()) PttPlugin.appGone(this);
        super.onDestroy();
    }

    /** ...and there as soon as Girgir leaves it (Home, another app). */
    @Override
    public void onStop() {
        super.onStop();
        PttPlugin.appVisible(this, false);
        if (CallService.running && bridge != null) {
            WebView wv = bridge.getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }
}
