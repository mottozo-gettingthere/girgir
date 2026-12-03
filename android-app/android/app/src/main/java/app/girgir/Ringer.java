package app.girgir;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * A friend calling while GirGir is not on screen: Android's own incoming-call
 * notification (CallStyle) with Accept / Decline, the ringtone repeating
 * until answered (FLAG_INSISTENT), and a full-screen ring screen
 * (RingActivity) over the lock screen. It stops when answered, declined, when
 * the caller cancels (then "Missed call from Ann"), or after 30 s.
 *
 * Decline is answered from here, with no page: a 'cancel' goes back to the
 * caller's phones through the Worker (their wake-up addresses come with
 * Push.setFriends, kept as w_<tag>).
 */
public class Ringer {
    static final String CH_CALL = "girgir_call_ring";
    static final int RING_NOTE = 4100;
    static final int MISSED_NOTE = 4101;
    static final long RING_MS = 30000;
    static final String WAKE_URL = "https://girgir-turn.mottozo.workers.dev/ring";

    static SharedPreferences prefs(Context c) { return WakeService.prefs(c); }

    static void channel(NotificationManager nm) {
        if (Build.VERSION.SDK_INT < 26 || nm.getNotificationChannel(CH_CALL) != null) return;
        NotificationChannel ch = new NotificationChannel(CH_CALL, "Incoming calls", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("A friend calling you on GirGir: rings until you answer");
        Uri tone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        ch.setSound(tone, new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[] { 0, 800, 600, 800, 600 });
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    /** Push extras for MainActivity: the page sees them as an opened wake-up. */
    static Intent openIntent(Context c, String tag, String id, String at, boolean answer) {
        Intent i = new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("push", true)
            .putExtra("push_k", "ring")
            .putExtra("push_t", tag)
            .putExtra("push_id", id)
            .putExtra("push_at", at);
        if (answer) i.putExtra("push_answer", "1");
        return i;
    }

    static void show(Context c, Map<String, String> d, String name) {
        String tag = d.get("t"), id = d.get("id"), at = d.get("at");
        long sent = 0;
        try { sent = Long.parseLong(at); } catch (Exception e) { sent = System.currentTimeMillis(); at = String.valueOf(sent); }
        long left = RING_MS - Math.max(0, System.currentTimeMillis() - sent);
        if (left < 2000) { missed(c, name, tag, id); return; }
        prefs(c).edit().putString("ring_tag", tag).putString("ring_id", id).putString("ring_at", at)
            .putString("ring_name", name).apply();
        if (!post(c, false)) return;
        /* Bluetooth, the car and a watch see the call too (CallLink). */
        CallLink.incoming(c, tag, id, at, name, false);
    }

    /** The ring's notification, from what show() kept; silent = no sound
        (the volume key while it rings). */
    static boolean post(Context c, boolean silent) {
        SharedPreferences p = prefs(c);
        String tag = p.getString("ring_tag", null), id = p.getString("ring_id", null);
        String at = p.getString("ring_at", null), name = p.getString("ring_name", "A friend");
        if (id == null) return false;
        long sent;
        try { sent = Long.parseLong(at); } catch (Exception e) { sent = System.currentTimeMillis(); }
        long left = RING_MS - Math.max(0, System.currentTimeMillis() - sent);
        if (left < 1000) return false;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        channel(nm);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent answer = PendingIntent.getActivity(c, 1, openIntent(c, tag, id, at, true), flags);
        Intent dec = new Intent(c, RingDecline.class).putExtra("t", tag).putExtra("id", id);
        PendingIntent decline = PendingIntent.getBroadcast(c, 2, dec, flags);
        Intent full = new Intent(c, RingActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)
            .putExtra("t", tag).putExtra("id", id).putExtra("at", at).putExtra("name", name);
        PendingIntent fullPi = PendingIntent.getActivity(c, 3, full, flags);
        Person caller = new Person.Builder().setName(name).setImportant(true).build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_CALL)
            .setSmallIcon(c.getApplicationInfo().icon)
            .setContentTitle(name)
            .setContentText("GirGir call")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(fullPi)
            .setTimeoutAfter(left)
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(caller, decline, answer));
        if (silent) b.setSilent(true).setOnlyAlertOnce(true);
        else b.setFullScreenIntent(fullPi, true);
        Notification n = b.build();
        if (!silent) n.flags |= Notification.FLAG_INSISTENT;
        try { nm.notify(RING_NOTE, n); } catch (SecurityException e) { return false; /* notifications not allowed */ }
        return true;
    }

    /** The volume key while it rings (Android's silence): no more sound. */
    static void silence(Context c) {
        if (prefs(c).getString("ring_id", null) != null) post(c, true);
    }

    /** The ring this phone is showing, if any, is for this id. */
    static boolean isRinging(Context c, String id) {
        String cur = prefs(c).getString("ring_id", null);
        return cur != null && cur.equals(id);
    }

    static void stop(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(RING_NOTE);
        prefs(c).edit().remove("ring_tag").remove("ring_id").remove("ring_at").remove("ring_name").apply();
        RingActivity.closeAll();
    }

    /** The caller gave up (or 30 s passed on their side). */
    static void cancelled(Context c, String id) {
        if (!isRinging(c, id)) return;
        String name = prefs(c).getString("ring_name", "A friend");
        String tag = prefs(c).getString("ring_tag", "");
        stop(c);
        CallLink.endRinging(c, id, android.telecom.DisconnectCause.MISSED);
        missed(c, name, tag, id);
    }

    /** The ring ran out here with no word from the caller (offline). */
    static void timedOut(Context c, String id) {
        if (!isRinging(c, id)) return;
        String name = prefs(c).getString("ring_name", "A friend");
        String tag = prefs(c).getString("ring_tag", "");
        stop(c);
        missed(c, name, tag, id);
    }

    /* Calls GirGir's page did not see (it was closed): kept for its call
       history, which takes them with Push.calls() when GirGir opens. */
    static void logCall(Context c, String k, String tag, String id, String name) {
        try {
            SharedPreferences p = prefs(c);
            JSONArray a = new JSONArray(p.getString("call_log", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o != null && id != null && id.equals(o.optString("id")) && k.equals(o.optString("k"))) return;
            }
            JSONObject o = new JSONObject();
            o.put("k", k);
            o.put("t", tag == null ? "" : tag);
            o.put("id", id == null ? "" : id);
            o.put("at", System.currentTimeMillis());
            o.put("name", name == null ? "" : name);
            a.put(o);
            while (a.length() > 30) a.remove(0);
            p.edit().putString("call_log", a.toString()).apply();
        } catch (Exception ignored) { }
    }

    static JSONArray takeCallLog(Context c) {
        SharedPreferences p = prefs(c);
        JSONArray a;
        try { a = new JSONArray(p.getString("call_log", "[]")); } catch (Exception e) { a = new JSONArray(); }
        p.edit().remove("call_log").apply();
        return a;
    }

    static void missed(Context c, String name, String tag, String id) {
        logCall(c, "missed", tag, id, name);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        WakeService.channels(c, nm);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 4, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, WakeService.CH_PING)
            .setSmallIcon(c.getApplicationInfo().icon)
            .setContentTitle("Missed GirGir call")
            .setContentText(name)
            .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setContentIntent(pi)
            .setAutoCancel(true);
        try { nm.notify(MISSED_NOTE, b.build()); } catch (SecurityException e) { /* not allowed */ }
    }

    static void answer(Context c, String tag, String id, String at) {
        stop(c);
        CallLink.answered(c);
        c.startActivity(openIntent(c, tag, id, at, true));
    }

    static final String CH_ON = "girgir_call_on";
    static final int ANSWER_NOTE = 4102;

    /**
     * Answered with a Bluetooth headset, the car or a watch while GirGir is
     * not on screen and the ring screen is not up: GirGir opens over the lock
     * screen for the call (no unlocking, like a phone call). If Android does
     * not let it open from the background, a silent full-screen card does it
     * (or "Tap to talk" when the phone is in use); GirGir removes the card
     * when it comes on screen.
     */
    static void answerFromButton(Context c, String tag, String id, String at, String name) {
        stop(c);
        Intent i = openIntent(c, tag, id, at, true).putExtra("over_lock", true);
        try { c.startActivity(i); } catch (Exception ignored) { }
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH_ON) == null) {
            NotificationChannel ch = new NotificationChannel(CH_ON, "Answered calls", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Opens GirGir for a call you answered with a headset or in the car");
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
        PendingIntent pi = PendingIntent.getActivity(c, 5, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_ON)
            .setSmallIcon(c.getApplicationInfo().icon)
            .setContentTitle("GirGir call with " + (name == null ? "a friend" : name))
            .setContentText("Tap to talk")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .setFullScreenIntent(pi, true)
            .setSilent(true)
            .setAutoCancel(true)
            .setTimeoutAfter(45000);
        try { nm.notify(ANSWER_NOTE, b.build()); } catch (SecurityException e) { /* not allowed */ }
    }

    static void answeredShown(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(ANSWER_NOTE);
    }

    static void decline(Context c, String tag, String id) {
        logCall(c, "declined", tag, id, prefs(c).getString("ring_name", "A friend"));
        stop(c);
        CallLink.endRinging(c, id, android.telecom.DisconnectCause.REJECTED);
        String saved = prefs(c).getString("w_" + tag, null);
        if (saved == null || tag == null || id == null) return;
        final String t = tag, i = id, list = saved;
        new Thread(() -> {
            try {
                JSONArray tos = new JSONArray(list);
                for (int n = 0; n < tos.length() && n < 4; n++) {
                    JSONObject body = new JSONObject();
                    body.put("to", tos.getString(n));
                    body.put("k", "cancel");
                    body.put("t", t);
                    body.put("id", i);
                    HttpURLConnection h = (HttpURLConnection) new URL(WAKE_URL).openConnection();
                    h.setRequestMethod("POST");
                    h.setConnectTimeout(8000);
                    h.setReadTimeout(8000);
                    h.setDoOutput(true);
                    h.setRequestProperty("Content-Type", "application/json");
                    h.setRequestProperty("Origin", "https://localhost");
                    try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    h.getResponseCode();
                    h.disconnect();
                }
            } catch (Exception e) { /* offline: the caller times out after 30 s */ }
        }).start();
    }
}
