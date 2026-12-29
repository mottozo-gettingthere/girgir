package app.girgir;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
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
 *   setFriends({list}) list of {tag, name, to}: who a wake-up's tag means,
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
        String t = call.getString("tone", "glow");
        if (!Ringer.isTone(t)) { call.reject("Unknown ringtone"); return; }
        WakeService.prefs(getContext()).edit().putString("ring_tone", t).apply();
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) Ringer.channel(getContext(), nm);
        call.resolve();
    }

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
                        .setLongLabel("Call " + name)
                        .setIcon(IconCompat.createWithAdaptiveBitmap(face(name, f.optString("color", ""))))
                        .setIntent(in)
                        .build());
                }
            }
            ShortcutManagerCompat.setDynamicShortcuts(getContext(), out);
        } catch (Exception e) { /* launcher without shortcuts */ }
        call.resolve();
    }

    /** A round initial on GirGir's dark background, for a shortcut. */
    private static Bitmap face(String name, String color) {
        int size = 216;
        Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(Color.parseColor("#0a1012"));
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        int col;
        try { col = color != null && color.matches("#[0-9a-fA-F]{6}") ? Color.parseColor(color) : Color.parseColor("#f2a93b"); }
        catch (Exception e) { col = Color.parseColor("#f2a93b"); }
        p.setColor(col);
        c.drawCircle(size / 2f, size / 2f, size * 0.30f, p);
        p.setColor(Color.parseColor("#1a1204"));
        p.setTextSize(size * 0.30f);
        p.setFakeBoldText(true);
        p.setTextAlign(Paint.Align.CENTER);
        String ch = name.substring(0, name.offsetByCodePoints(0, 1)).toUpperCase();
        Paint.FontMetrics fm = p.getFontMetrics();
        c.drawText(ch, size / 2f, size / 2f - (fm.ascent + fm.descent) / 2f, p);
        return b;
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
