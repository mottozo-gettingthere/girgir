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
        channels(this, nm);
        boolean ring = "ring".equals(k);
        String text = ring ? name + " is calling" : "ping".equals(k) ? name + " pinged you" : "Message from " + name;
        Intent open = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        for (Map.Entry<String, String> e : d.entrySet()) open.putExtra("push_" + e.getKey(), e.getValue());
        open.putExtra("push", true);
        PendingIntent pi = PendingIntent.getActivity(this, noteId, open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, ring ? CH_RING : "msg".equals(k) ? CH_MSG : CH_PING)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("GirGir")
            .setContentText(text)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .setCategory(ring ? NotificationCompat.CATEGORY_CALL : NotificationCompat.CATEGORY_MESSAGE)
            .setPriority("msg".equals(k) ? NotificationCompat.PRIORITY_LOW : NotificationCompat.PRIORITY_HIGH);
        if (ring) b.setTimeoutAfter(30000);
        try { nm.notify(noteId, b.build()); } catch (SecurityException e) { /* notifications not allowed */ }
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
        if (nm.getNotificationChannel(CH_RING) == null) {
            NotificationChannel ch = new NotificationChannel(CH_RING, "Calls", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("A friend calling you on GirGir");
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_PING) == null) {
            NotificationChannel ch = new NotificationChannel(CH_PING, "Pings and messages", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Pings and messages from friends while GirGir is closed");
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CH_MSG) == null) {
            /* Texts: quiet. No sound, no pop-up over what you are doing. */
            NotificationChannel ch = new NotificationChannel(CH_MSG, "Texts", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Texts from friends: shown quietly, no sound");
            nm.createNotificationChannel(ch);
        }
    }
}
