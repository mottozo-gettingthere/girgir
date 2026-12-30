package app.girgir;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

/**
 * Keeps a Girgir call alive while the app is in the background or the screen
 * is off. Android lets a foreground service of type "microphone" keep
 * recording, and keeps the process (and with it the WebView holding the call)
 * running. It shows the ongoing "In a call" notification Android requires;
 * tapping it brings Girgir back. It holds a partial wake lock so the CPU keeps
 * up with the audio, and a Wi-Fi lock so Wi-Fi mode does not doze.
 *
 * Started by the page when a channel goes up, stopped when it ends (see
 * CallServicePlugin and native.js).
 */
public class CallService extends Service {

    /* "Link": its own channel at default importance, but with no sound and
       no vibration, so Android (Samsung too) shows Girgir's icon at the top
       left of the status bar for as long as the link is up. The first
       channel, "girgir_call", was low importance, which counts as silent,
       and silent notifications' icons are hidden there. */
    static final String CHANNEL_ID = "girgir_link";
    static final String OLD_CHANNEL_ID = "girgir_call";
    static final int NOTIFICATION_ID = 1;
    static volatile boolean running = false;

    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String text = intent != null ? intent.getStringExtra("text") : null;
        if (text == null || text.isEmpty()) text = "In a call";

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Link", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Girgir's icon in the status bar while a link is up");
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.enableLights(false);
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
            try { nm.deleteNotificationChannel(OLD_CHANNEL_ID); } catch (Exception ignored) { }
        }

        Notification n = build(this, text);

        try {
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE : 0;
            ServiceCompat.startForeground(this, NOTIFICATION_ID, n, type);
        } catch (Exception e) {
            // Android refused (for example, started from the background).
            // The call carries on as a plain app; nothing else to do.
            stopSelf();
            return START_NOT_STICKY;
        }

        running = true;
        current = this;
        holdLocks();
        // Not sticky: if Android kills Girgir, the call is gone with the page,
        // so there is nothing for a restarted service to keep alive.
        return START_NOT_STICKY;
    }

    private static CallService current;

    /* What the page says about the call (callNote, src/app/30f-call-note.js), for the
       notification: like the phone's own, with the time, Mute, Speaker and Hang up. */
    private static String who = "", colour = null, said = "";
    private static long since = 0;
    private static boolean canMute, muted, canRoute, loud;

    static void say(String name, String col, String text, long at, boolean cm, boolean m, boolean cr, boolean l) {
        who = name; colour = col; said = text; since = at; canMute = cm; muted = m; canRoute = cr; loud = l;
        CallService s = current;
        if (s == null) return;
        NotificationManager nm = (NotificationManager) s.getSystemService(Context.NOTIFICATION_SERVICE);
        try { if (nm != null) nm.notify(NOTIFICATION_ID, build(s, said)); } catch (Exception ignored) { }
    }

    private static Notification build(Context c, String text) {
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        PendingIntent tap = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent end = NoteActions.call(c, "end", 21);
        boolean on = since > 0;
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_call)
            .setContentTitle(who.isEmpty() ? "GirGir" : who)
            .setContentText(said.isEmpty() ? text : said)
            .setContentIntent(tap)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setColor(Faces.colour("#4fd6c0"))
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        /* Nobody there yet: a plain line, with a way out. */
        if (!on) return b.setShowWhen(false).addAction(R.drawable.ic_note_call, "Hang up", end).build();
        b.setUsesChronometer(true).setWhen(since).setShowWhen(true)
            .setStyle(NotificationCompat.CallStyle.forOngoingCall(Faces.person(who, colour), end));
        if (canMute) b.addAction(muted ? R.drawable.ic_note_micoff : R.drawable.ic_note_mic, muted ? "Unmute" : "Mute", NoteActions.call(c, "mute", 22));
        if (canRoute) b.addAction(loud ? R.drawable.ic_note_loud : R.drawable.ic_note_ear, loud ? "Ear" : "Loud", NoteActions.call(c, "speaker", 23));
        return b.build();
    }

    /* A call that rests (src/app/30d-rest.js) lets the Wi-Fi radio sleep between
       packets; the link stays up on the processor lock alone. */
    static void rest(boolean on) {
        CallService s = current;
        if (s == null) return;
        if (!on) { s.holdLocks(); return; }
        try { if (s.wifiLock != null && s.wifiLock.isHeld()) s.wifiLock.release(); } catch (Exception ignored) { }
        s.wifiLock = null;
    }

    private void holdLocks() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "girgir:call");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(6 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) { }
        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                int mode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                    ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                wifiLock = wm.createWifiLock(mode, "girgir:call");
                wifiLock.setReferenceCounted(false);
                wifiLock.acquire();
            }
        } catch (Exception ignored) { }
    }

    @Override
    public void onDestroy() {
        running = false;
        current = null;
        who = ""; colour = null; said = ""; since = 0; canMute = muted = canRoute = loud = false;
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) { }
        try { if (wifiLock != null && wifiLock.isHeld()) wifiLock.release(); } catch (Exception ignored) { }
        wakeLock = null;
        wifiLock = null;
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // Swiped away from recents: the page and the call are gone.
        CallLink.end(this, android.telecom.DisconnectCause.LOCAL);
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
