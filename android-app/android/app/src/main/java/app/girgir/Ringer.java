package app.girgir;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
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
 *
 * It rings with the ringtone chosen in Settings (Push.setRing, kept as
 * ring_tone): Glow by default, Beacon (res/raw, made by
 * scripts/render-ringtones.mjs from the pages' own code), or the phone's own
 * ringtone. (GirGir's signature tune is kept for later in the pages' code.) A channel's sound is fixed once made, so each has its own
 * channel; only the chosen one is kept, so Android's settings show one
 * "Incoming calls".
 */
public class Ringer {
    static final String CH_CALL = "girgir_call_ring";   // the phone's own ringtone
    static final String CH_TONE = "girgir_ring_";       // + glow or beacon
    static final String[] TONES = { "glow", "beacon", "phone" };
    static final int RING_NOTE = 4100;
    static final int MISSED_NOTE = 4101;
    static final long RING_MS = 30000;
    static final String WAKE_URL = "https://girgir-turn.mottozo.workers.dev/ring";

    static SharedPreferences prefs(Context c) { return WakeService.prefs(c); }

    static boolean isTone(String t) {
        for (String x : TONES) if (x.equals(t)) return true;
        return false;
    }

    /** The chosen ringtone; Glow until one is chosen. */
    static String tone(Context c) {
        String t = prefs(c).getString("ring_tone", "glow");
        return isTone(t) ? t : "glow";
    }

    static Uri toneUri(Context c, String t) {
        if ("phone".equals(t)) return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        int res = "beacon".equals(t) ? R.raw.ring_beacon : R.raw.ring_glow;
        return Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + c.getPackageName() + "/" + res);
    }

    /** Each tone buzzes with its own notes, one cycle with its pause (wait,
     *  on, off, ...; printed by render-ringtones.mjs). Beacon is felt as CQ
     *  in Morse, Glow as soft taps. */
    static long[] toneFeel(String t) {
        switch (t) {
            case "beacon": return new long[] { 0, 195, 65, 70, 60, 195, 65, 70, 190, 195, 65, 195, 65, 70, 60, 195, 455 };
            case "phone": return new long[] { 0, 800, 600, 800, 600 };
            default: return new long[] { 0, 90, 270, 90, 270, 90, 270, 90, 270, 90, 990, 90, 270, 90, 1230 };
        }
    }

    static String toneWord(String t) {
        switch (t) {
            case "beacon": return "Beacon, the loud one";
            case "phone": return "the phone's own ringtone";
            default: return "Glow, the gentle one";
        }
    }

    /** The ring channel for the chosen tone, made if needed; the others go. */
    static String channel(Context c, NotificationManager nm) {
        String t = tone(c), id = "phone".equals(t) ? CH_CALL : CH_TONE + t;
        if (Build.VERSION.SDK_INT < 26) return id;
        for (NotificationChannel old : nm.getNotificationChannels()) {
            String x = old.getId();
            if (!x.equals(id) && (x.equals(CH_CALL) || x.startsWith(CH_TONE))) nm.deleteNotificationChannel(x);
        }
        if (nm.getNotificationChannel(id) != null) return id;
        NotificationChannel ch = new NotificationChannel(id, "Incoming calls", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("A friend calling you on GirGir: rings with " + toneWord(t) + " until you answer");
        ch.setSound(toneUri(c, t), new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.enableVibration(true);
        ch.setVibrationPattern(toneFeel(t));
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
        return id;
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
        /* Messages can overtake each other: the caller has already hung up. */
        if (left < 2000 || isGone(c, id)) { missed(c, name, tag, id); return; }
        prefs(c).edit().putString("ring_tag", tag).putString("ring_id", id).putString("ring_at", at)
            .putString("ring_name", name).apply();
        if (!post(c, false)) return;
        /* Bluetooth, the car and a watch see the call too (CallLink). */
        if (!TEST.equals(tag)) CallLink.incoming(c, tag, id, at, name, false);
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
        String ch = channel(c, nm);
        String tone = tone(c);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent answer = PendingIntent.getActivity(c, 1, openIntent(c, tag, id, at, true), flags);
        Intent dec = new Intent(c, RingDecline.class).putExtra("t", tag).putExtra("id", id);
        PendingIntent decline = PendingIntent.getBroadcast(c, 2, dec, flags);
        Intent full = new Intent(c, RingActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION)
            .putExtra("t", tag).putExtra("id", id).putExtra("at", at).putExtra("name", name);
        PendingIntent fullPi = PendingIntent.getActivity(c, 3, full, flags);
        Person caller = Faces.of(c, tag, name);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, ch)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setContentTitle(name)
            .setContentText("GirGir call")
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(fullPi)
            .setTimeoutAfter(left)
            .setSound(toneUri(c, tone), AudioManager.STREAM_RING)   // before Android 8 (no channels)
            .setVibrate(toneFeel(tone))
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(caller, decline, answer));
        /* Always with the full-screen intent: Android refuses a call
           notification without one, and that crashed GirGir when the volume
           key silenced a ring. */
        b.setFullScreenIntent(fullPi, true);
        if (silent) b.setSilent(true).setOnlyAlertOnce(true);
        Notification n = b.build();
        if (!silent) n.flags |= Notification.FLAG_INSISTENT;
        try { nm.notify(RING_NOTE, n); } catch (SecurityException | IllegalArgumentException e) { return false; /* notifications not allowed */ }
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

    /** The caller took this ring back. */
    static boolean isGone(Context c, String id) {
        return id != null && !id.isEmpty() && (" " + prefs(c).getString("ring_gone", "") + " ").contains(" " + id + " ");
    }

    /** The caller gave up (or 30 s passed on their side). */
    static void cancelled(Context c, String id) {
        if (id != null && !id.isEmpty() && !isGone(c, id)) {
            String old = prefs(c).getString("ring_gone", "");
            prefs(c).edit().putString("ring_gone", (id + " " + old).substring(0, Math.min(400, id.length() + 1 + old.length()))).commit();
        }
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

    /** One a caller, counting; Call back and Message work from it. */
    static void missed(Context c, String name, String tag, String id) {
        if (TEST.equals(tag)) return;
        logCall(c, "missed", tag, id, name);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        WakeService.channels(c, nm);
        int n = 1, code = 4000 + ((tag == null ? 0 : tag.hashCode()) & 0xffff), flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        if (Build.VERSION.SDK_INT >= 23) {
            try {
                for (android.service.notification.StatusBarNotification s : nm.getActiveNotifications()) {
                    if (s.getId() != MISSED_NOTE || !missedTag(tag).equals(s.getTag())) continue;
                    if (id != null && id.equals(s.getNotification().extras.getString("gg_id"))) return;
                    n = s.getNotification().extras.getInt("gg_n", 1) + 1;
                }
            } catch (Exception ignored) { }
        }
        android.os.Bundle x = new android.os.Bundle();
        x.putInt("gg_n", n);
        x.putString("gg_id", id);
        PendingIntent back = PendingIntent.getActivity(c, code + 0x10000, Texts.intent(c, "dial", tag), flags);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, WakeService.CH_PING)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setColor(Faces.colour("#e5484d"))
            .setLargeIcon(Faces.circle(name, prefs(c).getString("c_" + tag, null), 1f))
            .setContentTitle(name)
            .setContentText(n > 1 ? n + " missed calls" : "Missed call")
            .setNumber(n)
            .setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setContentIntent(PendingIntent.getActivity(c, code, Texts.intent(c, "see", tag), flags))
            .addExtras(x)
            .addAction(R.drawable.ic_note_call, "Call back", back)
            .setAutoCancel(true);
        if (Texts.friend(c, tag)) b.addAction(R.drawable.ic_note_text, "Message", PendingIntent.getActivity(c, code + 0x20000, Texts.intent(c, "msg", tag), flags));
        try { nm.notify(missedTag(tag), MISSED_NOTE, b.build()); } catch (SecurityException e) { /* not allowed */ }
    }
    private static String missedTag(String tag) { return "missed:" + tag; }
    static void clearMissed(Context c, String tag) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(missedTag(tag), MISSED_NOTE);
    }

    /** Answered (Accept on the pop-up opens GirGir directly, so nothing else
        stops the ring), or GirGir itself took the call or ended it. */
    static void taken(Context c, String id) {
        String cur = prefs(c).getString("ring_id", null);
        if (cur == null || (id != null && !id.equals(cur))) return;
        stop(c);
        CallLink.answered(c);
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
            .setSmallIcon(R.drawable.ic_stat_call)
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
        if (TEST.equals(tag)) { stop(c); return; }
        logCall(c, "declined", tag, id, prefs(c).getString("ring_name", "A friend"));
        stop(c);
        CallLink.endRinging(c, id, android.telecom.DisconnectCause.REJECTED);
        final Context app = c.getApplicationContext();
        /* Offline: the caller times out after 30 s. */
        new Thread(() -> Wake.send(app, tag, "cancel", id, null)).start();
    }

    /* ----- "Can this phone ring?" (Settings): the real ring, with nobody calling ----- */
    static final String TEST = "test";
    static void test(Context c) {
        java.util.HashMap<String, String> d = new java.util.HashMap<>();
        d.put("t", TEST);
        d.put("id", TEST + System.currentTimeMillis());
        d.put("at", String.valueOf(System.currentTimeMillis() - RING_MS + 12000));
        show(c, d, "GirGir test");
    }
}
