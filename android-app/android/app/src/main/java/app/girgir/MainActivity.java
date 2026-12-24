package app.girgir;

import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.Window;
import android.webkit.WebView;
import java.io.File;
import java.lang.ref.WeakReference;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static WeakReference<MainActivity> me = new WeakReference<>(null);

    /**
     * A GirGir call answered with a Bluetooth headset, the car or a watch
     * while the phone was locked: GirGir shows over the lock screen for that
     * call only, like a phone call's screen (CallLink ends it with the call).
     */
    static void overLock(boolean on) {
        MainActivity a = me.get();
        if (a != null) a.runOnUiThread(() -> a.setOverLock(on));
    }

    private void setOverLock(boolean on) {
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(on);
        else if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
    }

    /* Accept on the pop-up opens GirGir straight away: the ring stops now,
       not when the page has loaded. */
    private void stopRing(Intent i) {
        if (i != null && "1".equals(i.getStringExtra("push_answer"))) Ringer.taken(this, i.getStringExtra("push_id"));
    }

    private void takeOverLock(Intent i) {
        if (i != null && i.getBooleanExtra("over_lock", false) && CallLinkService.line != null) {
            setOverLock(true);
            i.removeExtra("over_lock");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        stopRing(intent);
        super.onNewIntent(intent);
        takeOverLock(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        Ringer.answeredShown(this);
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        if (savedInstanceState == null) stopRing(getIntent());
        registerPlugin(CallServicePlugin.class);
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(PttPlugin.class);
        registerPlugin(LanPlugin.class);
        registerPlugin(NetPlugin.class);
        registerPlugin(AudioRoutePlugin.class);
        registerPlugin(SaverPlugin.class);
        registerPlugin(VoicePlugin.class);
        registerPlugin(PushPlugin.class);
        registerPlugin(CallsPlugin.class);
        forgetOldPagesAfterUpdate();
        // Girgir draws its own black header: never a title bar above it.
        try { supportRequestWindowFeature(Window.FEATURE_NO_TITLE); } catch (Exception ignored) { }
        super.onCreate(savedInstanceState);
        me = new WeakReference<>(this);
        takeOverLock(getIntent());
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

    /** Raise to ear must not mistake a finger on the screen for an ear. */
    @Override
    public boolean dispatchTouchEvent(MotionEvent ev) {
        int a = ev.getActionMasked();
        if (a == MotionEvent.ACTION_DOWN) AudioRoutePlugin.touch(true);
        else if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) AudioRoutePlugin.touch(false);
        return super.dispatchTouchEvent(ev);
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
