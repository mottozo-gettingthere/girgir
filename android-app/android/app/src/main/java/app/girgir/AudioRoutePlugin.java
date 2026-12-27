package app.girgir;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.AudioRecordingConfiguration;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.PowerManager;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

/**
 * Where Girgir's sound comes out: Capacitor.Plugins.AudioRoute.
 *
 * Auto (the default) leaves it to Android and the WebView: Bluetooth or
 * headphones when connected, otherwise the loudspeaker. Otherwise the person
 * picks the loudspeaker, the earpiece (like a phone call), a Bluetooth
 * headset or wired headphones. The choice is kept, applied only while a
 * Girgir channel is up, and applied again when the WebView or Android moves
 * the sound elsewhere (opening the microphone does) or a device comes back.
 * When the call ends everything is handed back as it was.
 *
 * Android 12+: setCommunicationDevice. Older: loudspeaker or earpiece only
 * (setSpeakerphoneOn). Events: 'routes' {chosen, current, devices}.
 */
@CapacitorPlugin(name = "AudioRoute")
public class AudioRoutePlugin extends Plugin {
    private static final String PREFS = "girgir_audio";
    private AudioManager am;
    private String chosen = "auto";
    /* For this call only: the Speaker key, or "Start calls at the ear". */
    private String callKind = "";
    private boolean callUp = false, touched = false, weSetMode = false;
    private final Handler main = new Handler(Looper.getMainLooper());
    private AudioDeviceCallback devCb;
    private Object commCb;
    private long fixWindow = 0;
    private int fixes = 0;

    /* Another app wanting the microphone (WhatsApp voice notes, a call):
       Android reports every recording going on, anonymised. The page lets
       go of its microphone while another app records, and takes it back
       when that ends (Wi-Fi 0.95, 5G 0.42). Event 'recording' {count,
       silenced}: how many recordings are going on, and how many of them
       Android is feeding silence to (one app kept quiet for another). */
    private AudioManager.AudioRecordingCallback recCb;

    /* Raise to ear (owner, 2 December; on by default, Settings): during a
       call with no headset or Bluetooth, the proximity sensor near = the
       sound goes to the earpiece and the screen goes dark (no cheek taps);
       away = back to what was chosen. The sensor is watched only while a
       call is up. ear({on}) keeps the switch (SharedPreferences "ear"). */
    private boolean earOn = true, earNear = false;
    private SensorManager sm;
    private Sensor prox;
    private SensorEventListener proxCb;
    private PowerManager.WakeLock proxLock;
    private final Runnable earSettle = this::earApply;
    private boolean earPending = false;
    /* Near as the sensor says it, before the touch rule below. */
    private boolean rawNear = false;
    /* A finger on the screen is not an ear (owner, 10 December: holding a
       friend's circle near the top edge covered the sensor and blacked the
       screen out). MainActivity tells us when a touch starts and ends. */
    private static volatile boolean touching = false;
    private static AudioRoutePlugin live;

    /** Called by MainActivity for every touch: down = a finger is on the glass. */
    static void touch(boolean down) {
        touching = down;
        final AudioRoutePlugin p = live;
        if (p != null) p.main.post(p::touchChanged);
    }

    private void touchChanged() {
        boolean near = rawNear && !touching;
        if (near == earPending) return;
        earPending = near;
        main.removeCallbacks(earSettle);
        /* A finger arriving ends it at once; lifting waits as the sensor does. */
        main.postDelayed(earSettle, near ? 400 : 0);
    }

    @PluginMethod
    public void ear(PluginCall call) {
        boolean on = call.getBoolean("on", true);
        main.post(() -> {
            earOn = on;
            prefs().edit().putBoolean("ear", on).apply();
            earWatch();
            JSObject o = new JSObject();
            o.put("on", earOn);
            o.put("sensor", prox != null);
            call.resolve(o);
        });
    }

    private boolean headsetIn() {
        if (Build.VERSION.SDK_INT >= 31) return find("bluetooth") != null || find("wired") != null || find("usb") != null;
        try { return am.isWiredHeadsetOn() || am.isBluetoothScoOn() || am.isBluetoothA2dpOn(); } catch (Exception e) { return false; }
    }

    /** The route in force: the earpiece while held to the ear, else the choice. */
    private String effective() {
        return earNear ? "earpiece" : base();
    }

    /** This call's own route, unless a headset is on; else the choice. */
    private String base() {
        return callKind.isEmpty() || headsetIn() ? chosen : callKind;
    }

    @PluginMethod
    public void callRoute(PluginCall call) {
        String k = call.getString("kind", "");
        main.post(() -> {
            boolean had = !callKind.isEmpty();
            callKind = "speaker".equals(k) || "earpiece".equals(k) ? k : "";
            fixes = 0;
            if (had || !callKind.isEmpty()) apply();
            call.resolve(state());
        });
    }

    /** "Start calls at the ear": Android's calling system reads it too (CallLinkService). */
    @PluginMethod
    public void callEar(PluginCall call) {
        prefs().edit().putBoolean("call_ear", Boolean.TRUE.equals(call.getBoolean("on", false))).apply();
        call.resolve();
    }

    private void earWatch() {
        boolean want = callUp && earOn;
        if (sm == null) sm = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sm != null && prox == null) prox = sm.getDefaultSensor(Sensor.TYPE_PROXIMITY);
        if (prox == null) return;
        if (want && proxCb == null) {
            proxCb = new SensorEventListener() {
                @Override public void onSensorChanged(SensorEvent e) {
                    rawNear = e.values.length > 0 && e.values[0] < Math.min(5f, prox.getMaximumRange());
                    boolean near = rawNear && !touching;
                    if (near == earPending) return;
                    earPending = near;
                    main.removeCallbacks(earSettle);
                    main.postDelayed(earSettle, near ? 250 : 400);
                }
                @Override public void onAccuracyChanged(Sensor s, int a) { }
            };
            sm.registerListener(proxCb, prox, SensorManager.SENSOR_DELAY_NORMAL, main);
        } else if (!want && proxCb != null) {
            sm.unregisterListener(proxCb);
            proxCb = null;
            main.removeCallbacks(earSettle);
            earPending = false;
            if (earNear) { earNear = false; earLock(false); }
        }
    }

    private void earApply() {
        boolean near = earPending && callUp && earOn && !headsetIn();
        if (near == earNear) return;
        earNear = near;
        earLock(near);
        if (near) apply();
        else if ("auto".equals(base())) backToAuto();
        else apply();
        JSObject o = new JSObject();
        o.put("near", near);
        notifyListeners("ear", o);
    }

    private void earLock(boolean on) {
        try {
            if (on) {
                if (proxLock == null) {
                    PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                    if (pm != null && pm.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) {
                        proxLock = pm.newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "girgir:ear");
                    }
                }
                if (proxLock != null && !proxLock.isHeld()) proxLock.acquire(60 * 60 * 1000L);
            } else if (proxLock != null && proxLock.isHeld()) {
                proxLock.release(PowerManager.RELEASE_FLAG_WAIT_FOR_NO_PROXIMITY);
            }
        } catch (Exception ignored) { }
    }

    @PluginMethod
    public void watchMic(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (Build.VERSION.SDK_INT < 24 || am == null) { call.resolve(); return; }
        try {
            if (on && recCb == null) {
                recCb = new AudioManager.AudioRecordingCallback() {
                    @Override
                    public void onRecordingConfigChanged(List<AudioRecordingConfiguration> configs) { emitRecording(configs); }
                };
                am.registerAudioRecordingCallback(recCb, main);
                emitRecording(am.getActiveRecordingConfigurations());
            } else if (!on && recCb != null) {
                am.unregisterAudioRecordingCallback(recCb);
                recCb = null;
            }
        } catch (Exception ignored) { }
        call.resolve();
    }

    private void emitRecording(List<AudioRecordingConfiguration> configs) {
        int count = configs == null ? 0 : configs.size(), silenced = 0;
        if (configs != null && Build.VERSION.SDK_INT >= 29) {
            for (AudioRecordingConfiguration c : configs) if (c.isClientSilenced()) silenced++;
        }
        JSObject r = new JSObject();
        r.put("count", count);
        r.put("silenced", silenced);
        notifyListeners("recording", r);
    }

    @Override
    public void load() {
        live = this;
        am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        chosen = prefs().getString("route", "auto");
        earOn = prefs().getBoolean("ear", true);
        devCb = new AudioDeviceCallback() {
            @Override
            public void onAudioDevicesAdded(AudioDeviceInfo[] added) { devicesChanged(); }

            @Override
            public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) { devicesChanged(); }
        };
        try { am.registerAudioDeviceCallback(devCb, main); } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                AudioManager.OnCommunicationDeviceChangedListener l = d -> commChanged(d);
                am.addOnCommunicationDeviceChangedListener(getContext().getMainExecutor(), l);
                commCb = l;
            } catch (Exception ignored) { }
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (live == this) live = null;
        try { am.unregisterAudioDeviceCallback(devCb); } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 31 && commCb != null) {
            try { am.removeOnCommunicationDeviceChangedListener((AudioManager.OnCommunicationDeviceChangedListener) commCb); } catch (Exception ignored) { }
        }
        callUp = false;
        earWatch();
        release();
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void list(PluginCall call) {
        main.post(() -> call.resolve(state()));
    }

    @PluginMethod
    public void set(PluginCall call) {
        String k = call.getString("kind", "auto");
        main.post(() -> {
            chosen = k == null ? "auto" : k;
            callKind = "";
            prefs().edit().putString("route", chosen).apply();
            fixes = 0;
            apply();
            call.resolve(state());
        });
    }

    /** A Girgir channel opened or closed. */
    @PluginMethod
    public void call(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        main.post(() -> {
            callUp = on;
            fixes = 0;
            earWatch();
            if (on) apply(); else release();
            call.resolve();
        });
    }

    private static String kindOf(int type) {
        switch (type) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return "speaker";
            case AudioDeviceInfo.TYPE_BUILTIN_EARPIECE: return "earpiece";
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO: return "bluetooth";
            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: return "wired";
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_DEVICE: return "usb";
            case AudioDeviceInfo.TYPE_HEARING_AID: return "hearing";
            default: break;
        }
        if (Build.VERSION.SDK_INT >= 31 && (type == AudioDeviceInfo.TYPE_BLE_HEADSET || type == AudioDeviceInfo.TYPE_BLE_SPEAKER)) return "bluetooth";
        return null;
    }

    private List<AudioDeviceInfo> devices() {
        List<AudioDeviceInfo> out = new ArrayList<>();
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                out.addAll(am.getAvailableCommunicationDevices());
            } else {
                for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    int t = d.getType();
                    if (t == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER || t == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) out.add(d);
                }
            }
        } catch (Exception ignored) { }
        return out;
    }

    private AudioDeviceInfo find(String kind) {
        for (AudioDeviceInfo d : devices()) if (kind.equals(kindOf(d.getType()))) return d;
        return null;
    }

    private JSObject state() {
        JSObject o = new JSObject();
        o.put("chosen", base());
        JSArray arr = new JSArray();
        List<String> seen = new ArrayList<>();
        boolean phone = getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_TELEPHONY);
        for (AudioDeviceInfo d : devices()) {
            String k = kindOf(d.getType());
            if (k == null || seen.contains(k)) continue;
            if ("earpiece".equals(k) && !phone) continue;
            seen.add(k);
            JSObject e = new JSObject();
            e.put("kind", k);
            CharSequence name = d.getProductName();
            if ("bluetooth".equals(k) && name != null) e.put("name", name.toString());
            arr.put(e);
        }
        o.put("devices", arr);
        String current = null;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo c = am.getCommunicationDevice();
                if (c != null) current = kindOf(c.getType());
            } else {
                current = am.isSpeakerphoneOn() ? "speaker" : null;
            }
        } catch (Exception ignored) { }
        o.put("current", current);
        return o;
    }

    private void apply() {
        if (!callUp) return;
        String want = effective();
        if ("auto".equals(want)) { backToAuto(); return; }
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo d = find(want);
                if (d == null) { backToAuto(); return; }
                ensureMode();
                am.setCommunicationDevice(d);
                CallLink.route(want);
                touched = true;
            } else if ("speaker".equals(want) || "earpiece".equals(want)) {
                ensureMode();
                am.setSpeakerphoneOn("speaker".equals(want));
                CallLink.route(want);
                touched = true;
            }
        } catch (Exception ignored) { }
    }

    /* The earpiece and a Bluetooth headset carry call audio, which needs the
       phone in its communication mode; the WebView sets it while the
       microphone is open, this keeps it for the whole call. */
    private void ensureMode() {
        try {
            if (am.getMode() == AudioManager.MODE_NORMAL) {
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                weSetMode = true;
            }
        } catch (Exception ignored) { }
    }

    /* Auto after a manual choice: what the WebView would pick (Bluetooth,
       then headphones, then the loudspeaker). Untouched, nothing is done. */
    private void backToAuto() {
        if (!touched) return;
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo d = null;
                for (String k : new String[] { "bluetooth", "wired", "usb", "speaker" }) {
                    if ((d = find(k)) == null) continue;
                    CallLink.route(k);
                    break;
                }
                if (d != null) am.setCommunicationDevice(d); else am.clearCommunicationDevice();
            } else {
                am.setSpeakerphoneOn(true);
            }
        } catch (Exception ignored) { }
    }

    private void release() {
        try {
            if (touched && Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice();
            if (weSetMode && am.getMode() == AudioManager.MODE_IN_COMMUNICATION) am.setMode(AudioManager.MODE_NORMAL);
        } catch (Exception ignored) { }
        touched = false;
        weSetMode = false;
    }

    private void devicesChanged() {
        main.postDelayed(() -> {
            notifyListeners("routes", state());
            if (earNear && headsetIn()) { earPending = false; earApply(); }
            if (callUp && !"auto".equals(effective())) apply();
        }, 400);
    }

    /* Something else moved the sound (the WebView opening the microphone
       picks its own output): put it back, a few times at most. */
    private void commChanged(AudioDeviceInfo d) {
        String want = effective();
        if (!callUp || "auto".equals(want)) return;
        if (d != null && want.equals(kindOf(d.getType()))) return;
        long now = System.currentTimeMillis();
        if (now - fixWindow > 10000) { fixWindow = now; fixes = 0; }
        if (++fixes > 6) return;
        main.postDelayed(this::apply, 250);
    }
}
