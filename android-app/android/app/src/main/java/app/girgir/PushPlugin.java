package app.girgir;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.Map;
import org.json.JSONObject;

/**
 * Capacitor.Plugins.Push: this phone's wake-up address (the Firebase token)
 * and wake-ups for the page.
 *   token()            -> {token}
 *   setFriends({list}) list of {tag, name, to}: who a wake-up's tag means,
 *                      kept on the phone so a notification can say who it
 *                      is; to = their wake-up addresses (Decline answers)
 *   pending()          -> the wake-up GirGir was opened from, once, or {}
 *   state() / ask()    -> {notify: granted|denied|prompt} (Android 13+ asks)
 *   setRing({tone})    girgir | glow | beacon | phone: what a call rings with
 * Events: 'token' {token}, 'message' {k, t, id, b, ...}.
 */
@CapacitorPlugin(
    name = "Push",
    permissions = { @Permission(alias = "notify", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class PushPlugin extends Plugin {
    private static PushPlugin live;
    private static volatile boolean onScreen;
    private JSObject launch;

    @Override
    public void load() {
        live = this;
        takeIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnDestroy() { if (live == this) live = null; onScreen = false; }
    @Override
    protected void handleOnResume() { onScreen = true; }
    @Override
    protected void handleOnPause() { onScreen = false; }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        JSObject m = fromIntent(intent);
        if (m != null) notifyListeners("message", m, true);
    }

    private void takeIntent(Intent i) {
        JSObject m = fromIntent(i);
        if (m != null) { launch = m; i.removeExtra("push"); }
    }

    private static JSObject fromIntent(Intent i) {
        if (i == null || !i.getBooleanExtra("push", false)) return null;
        Bundle x = i.getExtras();
        if (x == null) return null;
        JSObject m = new JSObject();
        for (String key : x.keySet()) {
            if (key.startsWith("push_")) m.put(key.substring(5), String.valueOf(x.get(key)));
        }
        m.put("opened", true);
        return m;
    }

    /** From WakeService: true if the page took it (GirGir on screen). */
    static boolean deliver(Map<String, String> d) {
        PushPlugin p = live;
        if (p == null || !onScreen) return false;
        JSObject m = new JSObject();
        for (Map.Entry<String, String> e : d.entrySet()) m.put(e.getKey(), e.getValue());
        p.notifyListeners("message", m, true);
        return true;
    }

    static void tokenChanged(String token) {
        PushPlugin p = live;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("token", token);
        p.notifyListeners("token", o, true);
    }

    @PluginMethod
    public void token(PluginCall call) {
        try {
            FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                if (!t.isSuccessful() || t.getResult() == null) {
                    String saved = WakeService.prefs(getContext()).getString("token", null);
                    if (saved != null) { JSObject o = new JSObject(); o.put("token", saved); call.resolve(o); }
                    else call.reject("No wake-up address yet");
                    return;
                }
                String tok = t.getResult();
                WakeService.prefs(getContext()).edit().putString("token", tok).apply();
                JSObject o = new JSObject();
                o.put("token", tok);
                call.resolve(o);
            });
        } catch (Exception e) {
            call.reject("Firebase is not set up");
        }
    }

    @PluginMethod
    public void setFriends(PluginCall call) {
        JSArray list = call.getArray("list");
        SharedPreferences.Editor ed = WakeService.prefs(getContext()).edit();
        for (String key : WakeService.prefs(getContext()).getAll().keySet()) {
            if (key.startsWith("f_") || key.startsWith("w_")) ed.remove(key);
        }
        if (list != null) {
            for (int i = 0; i < list.length(); i++) {
                JSONObject f = list.optJSONObject(i);
                if (f == null) continue;
                String tag = f.optString("tag", ""), name = f.optString("name", "");
                if (tag.length() > 0 && tag.length() <= 64 && name.length() > 0) {
                    ed.putString("f_" + tag, name.length() > 40 ? name.substring(0, 40) : name);
                    org.json.JSONArray to = f.optJSONArray("to");
                    if (to != null && to.length() > 0) ed.putString("w_" + tag, to.toString());
                }
            }
        }
        ed.apply();
        call.resolve();
    }

    @PluginMethod
    public void setRing(PluginCall call) {
        String t = call.getString("tone", "girgir");
        if (!Ringer.isTone(t)) { call.reject("Unknown ringtone"); return; }
        WakeService.prefs(getContext()).edit().putString("ring_tone", t).apply();
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) Ringer.channel(getContext(), nm);
        call.resolve();
    }

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject m = launch;
        launch = null;
        call.resolve(m != null ? m : new JSObject());
    }

    @PluginMethod
    public void state(PluginCall call) {
        call.resolve(notifyState());
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notify") == PermissionState.GRANTED) {
            call.resolve(notifyState());
            return;
        }
        requestPermissionForAlias("notify", call, "asked");
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        call.resolve(notifyState());
    }

    private JSObject notifyState() {
        JSObject o = new JSObject();
        String s = Build.VERSION.SDK_INT < 33 ? "granted" : String.valueOf(getPermissionState("notify")).toLowerCase();
        o.put("notify", s);
        return o;
    }
}
