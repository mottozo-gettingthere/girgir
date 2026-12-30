package app.girgir;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * The wake-up from Firebase (Cloudflare Worker -> Firebase -> this phone).
 *
 * Messages are data only, never Google-drawn notifications:
 *   k   what: ring | cancel | ping | msg
 *   t   the friend link's tag (a hash of its key; GirGir's pages map it to a
 *       name with Push.setFriends, so the name never leaves the phones)
 *   id  the ring's id (so cancel and answer match it)
 *   b   a sealed body for the page (optional; only the page can open it)
 *
 * With GirGir on screen the page gets it ('message' event). Otherwise a
 * notification says who it is; tapping it opens GirGir with the message.
 * The full ringing screen (lock screen, Accept / Decline) comes next.
 */
public class WakeService extends FirebaseMessagingService {
    static final String PREFS = "girgir_push";
    static final String CH_RING = "girgir_ring";
    static final String CH_PING = "girgir_ping";
    static final String CH_MSG = "girgir_msg";
    static final String CH_MSG_ON = "girgir_msg_on";
    static final int NOTE_BASE = 4200;

    @Override
    public void onNewToken(String token) {
        prefs(this).edit().putString("token", token).apply();
        PushPlugin.tokenChanged(token);
    }

    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        if (d == null || d.isEmpty()) return;
        String k = d.get("k");
        if (k == null) return;
        /* The page may be ringing with the screen off or behind another app:
           it must hear the stop as well, not only when it is in front. */
        if ("cancel".equals(k)) { Ringer.cancelled(this, d.get("id")); PushPlugin.tell(d); return; }
        if (PushPlugin.deliver(d)) return; // GirGir is on screen: the page decides
        String tag = d.get("t");
        String name = nameFor(this, tag);
        int noteId = NOTE_BASE + (tag == null ? 0 : (tag.hashCode() & 0xfff));
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (name == null) return; // not one of this phone's friends: ignore
        if ("ring".equals(k)) { Ringer.show(this, d, name); return; }
        long at = System.currentTimeMillis();
        try { at = Math.min(at, Long.parseLong(d.get("at"))); } catch (Exception ignored) { }
        if ("msg".equals(k)) { Texts.came(this, tag, name, d.get("id"), d.get("b"), at); return; }
        if (!"ping".equals(k)) return;
        channels(this, nm);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CH_PING)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setColor(Faces.colour("#f2a93b"))
            .setLargeIcon(Faces.circle(name, prefs(this).getString("c_" + tag, null), 1f))
            .setContentTitle(name)
            .setContentText("Pinged you")
            .setContentIntent(PendingIntent.getActivity(this, noteId, Texts.intent(this, "see", tag), flags))
            .addAction(R.drawable.ic_note_call, "Call", PendingIntent.getActivity(this, noteId + 0x20000, Texts.intent(this, "dial", tag), flags))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH);
        try { nm.notify("ping:" + tag, noteId, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }
    }

    static void clearPing(Context c, String tag) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && tag != null) nm.cancel("ping:" + tag, NOTE_BASE + (tag.hashCode() & 0xfff));
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static String nameFor(Context c, String tag) {
        if (tag == null) return null;
        return prefs(c).getString("f_" + tag, null);
    }

    static void channels(Context c, NotificationManager nm) {
        if (Build.VERSION.SDK_INT < 26) return;
        nm.deleteNotificationChannel(CH_RING); // never used: calls have Ringer's
        if (nm.getNotificationChannel(CH_PING) == null) {
            NotificationChannel ch = new NotificationChannel(CH_PING, "Pings and messages", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Pings and messages from friends while GirGir is closed");
            nm.createNotificationChannel(ch);
        }
        /* Texts: quiet unless sound was chosen in Settings. A channel's loudness is fixed
           once made, so there are two, and only the chosen one is kept. */
        boolean loud = msgSound(c);
        nm.deleteNotificationChannel(loud ? CH_MSG : CH_MSG_ON);
        if (nm.getNotificationChannel(msgChannel(c)) == null) {
            NotificationChannel ch = new NotificationChannel(msgChannel(c), "Texts", loud ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_LOW);
            ch.setDescription(loud ? "Texts from friends: with a sound" : "Texts from friends: shown quietly, no sound");
            nm.createNotificationChannel(ch);
        }
    }

    static boolean msgSound(Context c) { return prefs(c).getBoolean("msg_sound", false); }
    static String msgChannel(Context c) { return msgSound(c) ? CH_MSG_ON : CH_MSG; }
}
