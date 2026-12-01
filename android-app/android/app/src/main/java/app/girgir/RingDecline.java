package app.girgir;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Decline on the incoming-call notification. */
public class RingDecline extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        Ringer.decline(c, i.getStringExtra("t"), i.getStringExtra("id"));
    }
}
