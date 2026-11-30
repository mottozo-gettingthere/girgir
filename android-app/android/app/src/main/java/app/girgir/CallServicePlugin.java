package app.girgir;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** start / stop the call service from the page: Capacitor.Plugins.CallService. */
@CapacitorPlugin(name = "CallService")
public class CallServicePlugin extends Plugin {

    /*
     * While a Girgir call is up, watch for a phone call (the phone ringing,
     * or a call on the mobile network) and tell the page, which then pauses
     * Girgir: lets go of the microphone and goes quiet until the phone call
     * ends. Android's audio mode says so without any extra permission; it
     * is read every 1.5 s, only during a Girgir call.
     */
    private static final long WATCH_MS = 1500;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean watching = false;
    private boolean phoneBusy = false;
    private final Runnable watch = new Runnable() {
        @Override
        public void run() {
            checkPhoneCall();
            if (watching) handler.postDelayed(this, WATCH_MS);
        }
    };

    private void checkPhoneCall() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        int m = am.getMode();
        boolean busy = m == AudioManager.MODE_RINGTONE || m == AudioManager.MODE_IN_CALL
            || (Build.VERSION.SDK_INT >= 30 && m == AudioManager.MODE_CALL_SCREENING)
            || (Build.VERSION.SDK_INT >= 33 && m == AudioManager.MODE_CALL_REDIRECT);
        if (busy == phoneBusy) return;
        phoneBusy = busy;
        JSObject r = new JSObject();
        r.put("active", busy);
        notifyListeners("phoneCall", r);
    }

    private void startWatching() {
        if (watching) return;
        watching = true;
        handler.post(watch);
    }

    private void stopWatching() {
        watching = false;
        handler.removeCallbacks(watch);
        if (phoneBusy) {
            phoneBusy = false;
            JSObject r = new JSObject();
            r.put("active", false);
            notifyListeners("phoneCall", r);
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopWatching();
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        // The ongoing notification needs this on Android 13+. Asked once, at
        // the first call, never at launch. Without it the call still stays
        // up; only the notification is hidden.
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
            getActivity() != null) {
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 7301);
        }
        Intent i = new Intent(ctx, CallService.class);
        i.putExtra("text", call.getString("text", "In a call"));
        try {
            ContextCompat.startForegroundService(ctx, i);
        } catch (Exception e) {
            call.reject("Could not start the call service", e);
            return;
        }
        startWatching();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), CallService.class));
        stopWatching();
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", CallService.running);
        call.resolve(r);
    }
}
