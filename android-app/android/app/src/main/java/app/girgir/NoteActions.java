package app.girgir;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.RemoteInput;

/**
 * The buttons on GirGir's notifications that work without opening it: Mute,
 * Speaker and Hang up on the call, Reply on a text.
 */
public class NoteActions extends BroadcastReceiver {
    static final String REPLY = "reply_text";

    static PendingIntent call(Context c, String what, int code) {
        Intent i = new Intent(c, NoteActions.class).setAction("app.girgir.note." + what).putExtra("a", what);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    public void onReceive(Context ctx, Intent i) {
        final Context c = ctx.getApplicationContext();
        String a = i.getStringExtra("a");
        if (a == null) return;
        if ("reply".equals(a)) {
            Bundle in = RemoteInput.getResultsFromIntent(i);
            CharSequence s = in == null ? null : in.getCharSequence(REPLY);
            if (s == null || s.toString().trim().isEmpty()) return;
            final String tag = i.getStringExtra("t"), text = s.toString().trim();
            final PendingResult pr = goAsync();
            new Thread(() -> { try { Texts.reply(c, tag, text); } catch (Exception ignored) { } finally { pr.finish(); } }).start();
            return;
        }
        boolean heard = CallServicePlugin.act(a);
        if (!"end".equals(a)) return;
        /* The page ends the call. If it is gone or stuck, nothing stays on without it. */
        Runnable stop = () -> {
            if (!CallService.running) return;
            CallLink.end(c, android.telecom.DisconnectCause.LOCAL);
            c.stopService(new Intent(c, CallService.class));
        };
        if (heard) new Handler(Looper.getMainLooper()).postDelayed(stop, 4000);
        else stop.run();
    }
}
