package app.girgir;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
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
    private static final long WATCH_MS = 1500, WATCH_REST_MS = 5000;
    private boolean resting = false;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean watching = false;
    private boolean phoneBusy = false;
    private final Runnable watch = new Runnable() {
        @Override
        public void run() {
            checkPhoneCall();
            if (watching) handler.postDelayed(this, resting ? WATCH_REST_MS : WATCH_MS);
        }
    };

    private void checkPhoneCall() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        int m = am.getMode();
        boolean busy = m == AudioManager.MODE_RINGTONE || m == AudioManager.MODE_IN_CALL
            || (Build.VERSION.SDK_INT >= 30 && m == AudioManager.MODE_CALL_SCREENING)
            || (Build.VERSION.SDK_INT >= 33 && m == AudioManager.MODE_CALL_REDIRECT);
        /* GirGir's own ring is not a phone call: taking it for one paused every
           answered call for a moment and showed "Back on GirGir". */
        if (m == AudioManager.MODE_RINGTONE && CallLink.ownRing()) busy = false;
        if (busy == phoneBusy) return;
        phoneBusy = busy;
        /* A phone call that put a rung GirGir call on hold is over. */
        if (!busy) CallLink.resume();
        JSObject r = new JSObject();
        r.put("active", busy);
        notifyListeners("phoneCall", r);
    }

    private void startWatching() {
        resting = false;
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

    private static CallServicePlugin live;

    @Override
    public void load() { live = this; }

    /** The page is gone, and the call with it: nothing stays on for it. */
    @Override
    protected void handleOnDestroy() {
        stopWatching();
        if (live != this) return;
        live = null;
        if (!CallService.running) return;
        CallLink.end(getContext(), android.telecom.DisconnectCause.LOCAL);
        getContext().stopService(new Intent(getContext(), CallService.class));
    }

    /** A button on the call's notification: mute, speaker or end. False: no page to hear it. */
    static boolean act(String a) {
        CallServicePlugin p = live;
        if (p == null) return false;
        JSObject o = new JSObject();
        o.put("a", a);
        p.notifyListeners("act", o);
        return true;
    }

    /** Who the call is with and how it stands, for its notification. */
    @PluginMethod
    public void say(PluginCall call) {
        CallService.say(call.getString("name", ""), call.getString("color"), call.getString("text", ""),
            call.getLong("since", 0L), Boolean.TRUE.equals(call.getBoolean("canMute", false)), Boolean.TRUE.equals(call.getBoolean("muted", false)),
            Boolean.TRUE.equals(call.getBoolean("canRoute", false)), Boolean.TRUE.equals(call.getBoolean("loud", false)));
        call.resolve();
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

    /** The call rests, or is awake again. */
    @PluginMethod
    public void rest(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        CallService.rest(on);
        handler.post(() -> {
            resting = on;
            if (on || !watching) return;
            handler.removeCallbacks(watch);
            handler.post(watch);
        });
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), CallService.class));
        stopWatching();
        call.resolve();
    }

    /**
     * A ping felt as well as heard: a vibration pattern with a strength for
     * each step (0-255), so a strong setting really is strong. timings and
     * amplitudes pair up: [off, on, off, on...] ms with 0 for the off steps.
     * Marked as an alarm, so it works with the screen off and Girgir in the
     * background. Phones without strength control just vibrate on and off.
     */
    @PluginMethod
    public void vibrate(PluginCall call) {
        try {
            JSArray t = call.getArray("timings");
            JSArray a = call.getArray("amplitudes");
            if (t == null || t.length() == 0) { call.resolve(); return; }
            int n = t.length();
            long[] timings = new long[n];
            int[] amps = new int[n];
            for (int i = 0; i < n; i++) {
                timings[i] = Math.max(0, Math.min(5000, t.getLong(i)));
                int v = a != null && i < a.length() ? a.getInt(i) : (i % 2 == 1 ? 255 : 0);
                amps[i] = Math.max(0, Math.min(255, v));
            }
            Vibrator vib;
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vib = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vib = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vib == null || !vib.hasVibrator()) { call.resolve(); return; }
            vib.cancel();
            if (Build.VERSION.SDK_INT >= 26) {
                VibrationEffect effect = vib.hasAmplitudeControl()
                    ? VibrationEffect.createWaveform(timings, amps, -1)
                    : VibrationEffect.createWaveform(timings, -1);
                if (Build.VERSION.SDK_INT >= 33) {
                    vib.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM));
                } else {
                    vib.vibrate(effect, new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                }
            } else {
                vib.vibrate(timings, -1);
            }
        } catch (Exception e) { /* no vibration this time */ }
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("running", CallService.running);
        call.resolve(r);
    }
}
