package app.girgir;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationCompat;

/**
 * An update just replaced GirGir, which closed it. Reopen it: Android only
 * lets a background app start a screen on some phones, so this tries, and
 * always leaves a quiet "GirGir is updated, tap to open" notification.
 */
public class UpdatedReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (i == null || !Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) return;
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        try { c.startActivity(open); } catch (Exception ignored) { /* not allowed from the background */ }
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            WakeService.channels(c, nm);
            PendingIntent pi = PendingIntent.getActivity(c, 7, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            nm.notify(4107, new NotificationCompat.Builder(c, WakeService.msgChannel(c))
                .setSmallIcon(R.drawable.ic_stat_call)
                .setContentTitle("GirGir is updated")
                .setContentText("Tap to open the new version")
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setTimeoutAfter(10 * 60 * 1000L)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build());
        } catch (Exception ignored) { /* notifications not allowed */ }
    }
}
