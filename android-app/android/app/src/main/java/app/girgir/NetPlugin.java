package app.girgir;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.telephony.TelephonyCallback;
import android.telephony.TelephonyDisplayInfo;
import android.telephony.TelephonyManager;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Which network the phone is using, for the badge at the top of the
 * Internet page: Capacitor.Plugins.Net.
 *
 * Wi-Fi or mobile data comes from the default network; for mobile data,
 * the generation (5G, 4G+, 4G, 3G) comes from the same information the
 * status bar uses (TelephonyDisplayInfo, Android 12 and up), which needs no
 * permission. Nothing is polled: Android calls back when either changes.
 * Events: 'net' {kind: wifi|cell|ethernet|none|other, gen}.
 */
@CapacitorPlugin(name = "Net")
public class NetPlugin extends Plugin {
    private ConnectivityManager cm;
    private ConnectivityManager.NetworkCallback netCb;
    private TelephonyManager tm;
    private Object telCb;
    private volatile String kind = "none";
    private volatile int netType = 0;
    private volatile int override = 0;
    private String lastSent = "";

    @PluginMethod
    public void watch(PluginCall call) {
        start();
        call.resolve(snapshot());
    }

    @PluginMethod
    public void unwatch(PluginCall call) {
        stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        stop();
    }

    private synchronized void start() {
        if (netCb != null) return;
        Context ctx = getContext();
        cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
        try {
            NetworkCapabilities now = cm.getNetworkCapabilities(cm.getActiveNetwork());
            kind = kindOf(now);
        } catch (Exception ignored) { }
        netCb = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onCapabilitiesChanged(Network n, NetworkCapabilities c) {
                kind = kindOf(c);
                emit();
            }

            @Override
            public void onLost(Network n) {
                kind = "none";
                emit();
            }
        };
        try { cm.registerDefaultNetworkCallback(netCb); } catch (Exception ignored) { }
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                tm = (TelephonyManager) ctx.getSystemService(Context.TELEPHONY_SERVICE);
                DisplayCb cb = new DisplayCb(this);
                tm.registerTelephonyCallback(ctx.getMainExecutor(), cb);
                telCb = cb;
            } catch (Exception ignored) { }
        }
        emit();
    }

    private synchronized void stop() {
        try { if (cm != null && netCb != null) cm.unregisterNetworkCallback(netCb); } catch (Exception ignored) { }
        netCb = null;
        if (Build.VERSION.SDK_INT >= 31 && tm != null && telCb != null) {
            try { tm.unregisterTelephonyCallback((TelephonyCallback) telCb); } catch (Exception ignored) { }
        }
        telCb = null;
        lastSent = "";
    }

    void display(int type, int over) {
        netType = type;
        override = over;
        emit();
    }

    private static String kindOf(NetworkCapabilities c) {
        if (c == null) return "none";
        if (c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return "wifi";
        if (c.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) return "cell";
        if (c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) return "ethernet";
        return "other";
    }

    /** What the status bar would say for mobile data. */
    private String gen() {
        // TelephonyDisplayInfo override types: 1 LTE_CA, 2 LTE_ADVANCED_PRO,
        // 3 NR_NSA, 4 NR_NSA_MMWAVE, 5 NR_ADVANCED.
        if (override >= 3) return "5G";
        switch (netType) {
            case TelephonyManager.NETWORK_TYPE_NR:
                return "5G";
            case TelephonyManager.NETWORK_TYPE_LTE:
                return override == 1 || override == 2 ? "4G+" : "4G";
            case TelephonyManager.NETWORK_TYPE_HSPAP:
            case TelephonyManager.NETWORK_TYPE_HSPA:
            case TelephonyManager.NETWORK_TYPE_HSDPA:
            case TelephonyManager.NETWORK_TYPE_HSUPA:
            case TelephonyManager.NETWORK_TYPE_UMTS:
            case TelephonyManager.NETWORK_TYPE_EVDO_0:
            case TelephonyManager.NETWORK_TYPE_EVDO_A:
            case TelephonyManager.NETWORK_TYPE_EVDO_B:
            case TelephonyManager.NETWORK_TYPE_EHRPD:
            case TelephonyManager.NETWORK_TYPE_TD_SCDMA:
                return "3G";
            case TelephonyManager.NETWORK_TYPE_GPRS:
            case TelephonyManager.NETWORK_TYPE_EDGE:
            case TelephonyManager.NETWORK_TYPE_CDMA:
            case TelephonyManager.NETWORK_TYPE_1xRTT:
            case TelephonyManager.NETWORK_TYPE_GSM:
                return "2G";
            default:
                return "";
        }
    }

    private JSObject snapshot() {
        JSObject o = new JSObject();
        o.put("kind", kind);
        o.put("gen", "cell".equals(kind) ? gen() : "");
        return o;
    }

    private void emit() {
        JSObject o = snapshot();
        String key = o.toString();
        if (key.equals(lastSent)) return;
        lastSent = key;
        notifyListeners("net", o);
    }

    @RequiresApi(31)
    static final class DisplayCb extends TelephonyCallback implements TelephonyCallback.DisplayInfoListener {
        private final NetPlugin plugin;

        DisplayCb(NetPlugin plugin) {
            this.plugin = plugin;
        }

        @Override
        public void onDisplayInfoChanged(TelephonyDisplayInfo info) {
            plugin.display(info.getNetworkType(), info.getOverrideNetworkType());
        }
    }
}
