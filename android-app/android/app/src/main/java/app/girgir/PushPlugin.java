package app.girgir;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;
import java.util.ArrayList;
import java.util.List;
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
 *   setFriends({list}) list of {tag, name, to, color, dk}: who a wake-up's tag means,
 *                      kept on the phone so a notification can say who it
 *                      is; to = their wake-up addresses (Decline answers)
 *   pending()          -> the wake-up GirGir was opened from, once, or {}
 *   state() / ask()    -> {notify: granted|denied|prompt} (Android 13+ asks)
 *   setRing({tone})    glow | beacon | phone: what a call rings with
 *   setShortcuts({list}) up to 3 {tag, name, color}: holding GirGir's icon
 *                      offers "Call <name>"; opens GirGir with {k: dial, t}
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
        PushPlugin p = live;
        if (p != null) p.seen(m.getString("t"), "msg".equals(m.getString("k")));
        return m;
    }

    /** From WakeService: true if the page took it (GirGir on screen). */
    static boolean deliver(Map<String, String> d) {
        return onScreen && tell(d);
    }

    /** To the page whether it is in front or not. */
    static boolean tell(Map<String, String> d) {
        PushPlugin p = live;
        if (p == null) return false;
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
            if (key.startsWith("f_") || key.startsWith("w_") || key.startsWith("c_") || key.startsWith("d_")) ed.remove(key);
        }
        if (list != null) {
            for (int i = 0; i < list.length(); i++) {
                JSONObject f = list.optJSONObject(i);
                if (f == null) continue;
                String tag = f.optString("tag", ""), name = f.optString("name", "");
                if (tag.length() > 0 && tag.length() <= 64 && name.length() > 0) {
                    ed.putString("f_" + tag, name.length() > 40 ? name.substring(0, 40) : name);
                    if (f.optString("color", "").length() == 7) ed.putString("c_" + tag, f.optString("color"));
                    if (f.optString("dk", "").length() > 0) ed.putString("d_" + tag, f.optString("dk"));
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
        String t = call.getString("tone", "glow");
        if (!Ringer.isTone(t)) { call.reject("Unknown ringtone"); return; }
        WakeService.prefs(getContext()).edit().putString("ring_tone", t).apply();
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) Ringer.channel(getContext(), nm);
        call.resolve();
    }

    @PluginMethod
    public void setShortcuts(PluginCall call) {
        JSArray list = call.getArray("list");
        List<ShortcutInfoCompat> out = new ArrayList<>();
        try {
            if (list != null) {
                for (int i = 0; i < list.length() && out.size() < 3; i++) {
                    JSONObject f = list.optJSONObject(i);
                    if (f == null) continue;
                    String tag = f.optString("tag", ""), name = f.optString("name", "");
                    if (tag.length() == 0 || tag.length() > 64 || name.length() == 0) continue;
                    if (name.length() > 24) name = name.substring(0, 24);
                    Intent in = new Intent(getContext(), MainActivity.class)
                        .setAction(Intent.ACTION_VIEW)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        .putExtra("push", true)
                        .putExtra("push_k", "dial")
                        .putExtra("push_t", tag);
                    out.add(new ShortcutInfoCompat.Builder(getContext(), "call_" + tag)
                        .setShortLabel(name)
                        .setLongLabel(name)
                        .setIcon(IconCompat.createWithAdaptiveBitmap(Faces.circle(name, f.optString("color", ""), 0.6f)))
                        .setPerson(Faces.person(name, f.optString("color", "")))
                        .setLongLived(true)
                        .setIntent(in)
                        .build());
                }
            }
            ShortcutManagerCompat.setDynamicShortcuts(getContext(), out);
        } catch (Exception e) { /* launcher without shortcuts */ }
        call.resolve();
    }

    @PluginMethod
    public void pending(PluginCall call) {
        JSObject m = launch;
        launch = null;
        call.resolve(m != null ? m : new JSObject());
    }

    /** Calls missed or declined while GirGir was closed (for its call
        history); taken once. */
    @PluginMethod
    public void calls(PluginCall call) {
        JSObject o = new JSObject();
        o.put("list", Ringer.takeCallLog(getContext()));
        call.resolve(o);
    }

    /* ----- texts, and what the notifications still show ----- */

    static void textsWaiting() {
        PushPlugin p = live;
        if (p != null) p.notifyListeners("texts", new JSObject());
    }

    /** What came or was answered in a notification, for the threads; taken once. */
    @PluginMethod
    public void texts(PluginCall call) {
        JSObject o = new JSObject();
        o.put("list", Texts.take(getContext()));
        call.resolve(o);
    }

    /** A text that came over a call while GirGir is behind another app. */
    @PluginMethod
    public void note(PluginCall call) {
        String tag = call.getString("t", ""), name = WakeService.nameFor(getContext(), tag);
        if (name != null && !onScreen) Texts.note(getContext(), tag, name, call.getString("who", name), call.getString("id"), System.currentTimeMillis(), call.getString("s"), false);
        call.resolve();
    }

    private void seen(String tag, boolean text) {
        if (tag == null) return;
        Ringer.clearMissed(getContext(), tag);
        WakeService.clearPing(getContext(), tag);
        if (text) Texts.clear(getContext(), tag);
    }

    /** Seen in GirGir: {t, text}: their missed calls and pings, and their texts if text. */
    @PluginMethod
    public void clear(PluginCall call) {
        seen(call.getString("t"), Boolean.TRUE.equals(call.getBoolean("text", false)));
        call.resolve();
    }

    @PluginMethod
    public void setMsg(PluginCall call) {
        WakeService.prefs(getContext()).edit().putBoolean("msg_sound", Boolean.TRUE.equals(call.getBoolean("sound", false))).apply();
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) WakeService.channels(getContext(), nm);
        call.resolve();
    }

    /* ----- "Can this phone ring?" ----- */

    /** Everything that can keep a call quiet: true = fine. */
    @PluginMethod
    public void ready(PluginCall call) {
        Context c = getContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        JSObject o = new JSObject();
        boolean ring = true;
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            android.app.NotificationChannel ch = nm.getNotificationChannel(Ringer.channel(c, nm));
            ring = ch != null && ch.getImportance() >= NotificationManager.IMPORTANCE_HIGH && ch.getSound() != null;
        }
        android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        android.media.AudioManager au = (android.media.AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        o.put("notify", androidx.core.app.NotificationManagerCompat.from(c).areNotificationsEnabled());
        o.put("ring", ring);
        o.put("full", Build.VERSION.SDK_INT < 34 || nm == null || nm.canUseFullScreenIntent());
        o.put("back", Build.VERSION.SDK_INT < 28 || am == null || !am.isBackgroundRestricted());
        o.put("loud", au == null || (au.getRingerMode() == android.media.AudioManager.RINGER_MODE_NORMAL && au.getStreamVolume(android.media.AudioManager.STREAM_RING) > 0));
        o.put("dnd", Build.VERSION.SDK_INT < 23 || nm == null || nm.getCurrentInterruptionFilter() <= NotificationManager.INTERRUPTION_FILTER_ALL);
        o.put("address", WakeService.prefs(c).getString("token", null) != null);
        call.resolve(o);
    }

    /** The phone's own screen where that one is put right. */
    @PluginMethod
    public void fix(PluginCall call) {
        String k = call.getString("k", "");
        Context c = getContext();
        android.net.Uri me = android.net.Uri.parse("package:" + c.getPackageName());
        Intent i;
        if ("full".equals(k) && Build.VERSION.SDK_INT >= 34) i = new Intent(android.provider.Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, me);
        else if ("loud".equals(k)) i = new Intent(android.provider.Settings.ACTION_SOUND_SETTINGS);
        else if ("dnd".equals(k)) i = new Intent("android.settings.ZEN_MODE_SETTINGS");
        else i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); call.resolve(); } catch (Exception e) { call.reject("No settings screen"); }
    }

    /** Rings this phone in a few seconds, as a friend's call would. */
    @PluginMethod
    public void testRing(PluginCall call) {
        final Context c = getContext().getApplicationContext();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> Ringer.test(c), Math.min(10000, call.getInt("ms", 5000)));
        call.resolve();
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

    /**
     * Android's own settings for GirGir's notifications: kind "app" (all of
     * them) or "ring" (the incoming-call channel, where the ringtone is
     * chosen; created first if it does not exist yet).
     */
    @PluginMethod
    public void settings(PluginCall call) {
        String kind = call.getString("kind", "app");
        android.content.Context c = getContext();
        Intent i;
        if (Build.VERSION.SDK_INT >= 26 && "ring".equals(kind)) {
            /* The channel of the ringtone chosen in GirGir (one per tone). */
            String ch = Ringer.channel(c, (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE));
            i = new Intent(android.provider.Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, c.getPackageName())
                .putExtra(android.provider.Settings.EXTRA_CHANNEL_ID, ch);
        } else if (Build.VERSION.SDK_INT >= 26) {
            i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, c.getPackageName());
        } else {
            i = new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + c.getPackageName()));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { c.startActivity(i); call.resolve(); } catch (Exception e) { call.reject("No settings screen"); }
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
