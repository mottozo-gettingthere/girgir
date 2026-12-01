package app.girgir;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Talking without opening Girgir: Capacitor.Plugins.Ptt.
 *
 * Two ways in, both only while a Girgir call is up:
 * - the floating talk button (TalkBubble), a round button over other apps
 *   and the home screen: hold it to talk;
 * - a phone button the person picks (an extra side key such as an XCover or
 *   rugged-phone PTT key, or a Bluetooth button): hold it to talk while
 *   Girgir is on screen (MainActivity passes keys here).
 * Power, volume, Home, Back and Recents are never taken.
 *
 * No accessibility service: Google Play Protect blocks installing an app
 * from outside the Play Store that asks for one ("App blocked to protect
 * your device"), so keys in the background are not possible this way.
 *
 * Each press goes to the page as a "ptt" event ({ down: true/false }).
 */
@CapacitorPlugin(name = "Ptt")
public class PttPlugin extends Plugin {

    private static final String PREFS = "girgir_ptt";
    private static final String KEY_CODE = "keyCode";

    private static PttPlugin instance;
    private static volatile boolean active = false;
    private static volatile int keyCode = 0;
    /* The floating talk button is turned on (Settings). It shows when Girgir
       leaves the screen (Home, another app) and goes when Girgir is back. */
    private static volatile boolean bubbleOn = false;
    /* Girgir is on screen (MainActivity onStart / onStop). */
    private static volatile boolean appShown = true;
    /* Dropped on the ✕: gone until Girgir is next left. */
    static volatile boolean dismissed = false;
    private static final String BUBBLE_ON = "bubbleOn";
    private static PluginCall learning;
    private static boolean keyDown = false;

    @Override
    public void load() {
        instance = this;
        keyCode = prefs(getContext()).getInt(KEY_CODE, 0);
        bubbleOn = prefs(getContext()).getBoolean(BUBBLE_ON, false);
    }

    @Override
    protected void handleOnDestroy() {
        TalkBubble.hide();
        if (instance == this) instance = null;
    }

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** A press or a release, from the bubble or a key. */
    static void emit(boolean down, String source) {
        TalkBubble.setTalking(down);
        PttPlugin p = instance;
        if (p == null) return;
        JSObject r = new JSObject();
        r.put("down", down);
        r.put("source", source);
        p.notifyListeners("ptt", r);
    }

    static boolean allowedKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_UNKNOWN:
            case KeyEvent.KEYCODE_POWER:
            case KeyEvent.KEYCODE_VOLUME_UP:
            case KeyEvent.KEYCODE_VOLUME_DOWN:
            case KeyEvent.KEYCODE_VOLUME_MUTE:
            case KeyEvent.KEYCODE_HOME:
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_APP_SWITCH:
            case KeyEvent.KEYCODE_SLEEP:
            case KeyEvent.KEYCODE_WAKEUP:
            case KeyEvent.KEYCODE_SOFT_SLEEP:
                return false;
            default:
                return true;
        }
    }

    /**
     * A key from the activity or the accessibility service. True when Girgir
     * used it (it then goes no further).
     */
    static synchronized boolean handleKey(KeyEvent e) {
        int code = e.getKeyCode();
        if (learning != null) {
            if (!allowedKey(code)) return false;
            if (e.getAction() == KeyEvent.ACTION_UP) {
                PluginCall call = learning;
                learning = null;
                JSObject r = new JSObject();
                r.put("code", code);
                r.put("name", KeyEvent.keyCodeToString(code));
                call.resolve(r);
            }
            return true;
        }
        if (!active || keyCode == 0 || code != keyCode) return false;
        if (e.getAction() == KeyEvent.ACTION_DOWN) {
            if (!keyDown && e.getRepeatCount() == 0) { keyDown = true; emit(true, "key"); }
        } else if (e.getAction() == KeyEvent.ACTION_UP) {
            if (keyDown) { keyDown = false; emit(false, "key"); }
        }
        return true;
    }

    /** From MainActivity: Girgir came on screen, or left it. */
    static void appVisible(Context ctx, boolean visible) {
        PttPlugin p = instance;
        if (p != null) {
            JSObject r = new JSObject();
            r.put("visible", visible);
            p.notifyListeners("appVisible", r);
        }
        appShown = visible;
        if (visible) dismissed = false;
        followBubble(ctx);
    }

    /** Girgir's screen is closed for good (swiped away, or Back on the start
        screen): nobody can be linked through it any more, so no bubble and no
        talk key until a page says a link is up again (0.94 / 0.41). */
    static void appGone(Context ctx) {
        active = false;
        keyDown = false;
        appShown = false;
        new Handler(Looper.getMainLooper()).post(TalkBubble::hide);
    }

    /* The bubble shows only while Girgir is off screen AND someone else is
       linked; an empty channel or a household waiting alone shows nothing. */
    private static void followBubble(Context ctx) {
        if (ctx == null) return;
        final Context app = ctx.getApplicationContext();
        new Handler(Looper.getMainLooper()).post(() -> {
            if (appShown || dismissed || !active || !bubbleOn || !canOverlay(app)) { TalkBubble.hide(); return; }
            TalkBubble.show(app);
            TalkBubble.setLinked(true);
        });
    }

    static boolean canOverlay(Context ctx) {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx);
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("overlay", canOverlay(getContext()));
        r.put("keyCode", keyCode);
        r.put("keyName", keyCode == 0 ? "" : KeyEvent.keyCodeToString(keyCode));
        call.resolve(r);
    }

    /** A call is up (keys and the bubble work) or not. */
    @PluginMethod
    public void setActive(PluginCall call) {
        active = call.getBoolean("on", false);
        if (!active && keyDown) { keyDown = false; emit(false, "key"); }
        followBubble(getContext());
        call.resolve();
    }

    @PluginMethod
    public void askOverlay(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) { /* no such page */ }
        call.resolve();
    }

    /** The other person started or stopped talking (the bubble glows). */
    @PluginMethod
    public void setHearing(PluginCall call) {
        TalkBubble.setHearing(call.getBoolean("on", false));
        call.resolve();
    }

    /** The floating talk button turned on or off in Settings. */
    @PluginMethod
    public void setBubble(PluginCall call) {
        bubbleOn = call.getBoolean("on", false);
        prefs(getContext()).edit().putBoolean(BUBBLE_ON, bubbleOn).apply();
        if (!bubbleOn) getActivity().runOnUiThread(TalkBubble::hide);
        call.resolve();
    }

    @PluginMethod
    public void showBubble(PluginCall call) {
        if (!canOverlay(getContext())) { call.reject("Not allowed to show over other apps"); return; }
        boolean linked = call.getBoolean("linked", false);
        getActivity().runOnUiThread(() -> {
            TalkBubble.show(getContext().getApplicationContext());
            TalkBubble.setLinked(linked);
            call.resolve();
        });
    }

    @PluginMethod
    public void hideBubble(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            TalkBubble.hide();
            call.resolve();
        });
    }

    /** Waits for the next allowed key press and resolves with its code. */
    @PluginMethod
    public void learnKey(PluginCall call) {
        synchronized (PttPlugin.class) {
            if (learning != null) learning.reject("Replaced");
            call.setKeepAlive(false);
            learning = call;
        }
    }

    @PluginMethod
    public void cancelLearn(PluginCall call) {
        synchronized (PttPlugin.class) {
            if (learning != null) { learning.reject("Cancelled"); learning = null; }
        }
        call.resolve();
    }

    @PluginMethod
    public void setKey(PluginCall call) {
        int code = call.getInt("code", 0);
        if (code != 0 && !allowedKey(code)) { call.reject("That button is kept for the phone"); return; }
        keyCode = code;
        prefs(getContext()).edit().putInt(KEY_CODE, code).apply();
        call.resolve();
    }
}
