package app.girgir;

import android.content.Context;
import android.net.wifi.WifiManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The local network, for a household at home with no internet:
 * Capacitor.Plugins.Lan.
 *
 * While a household call is open, the page sends small notes (who is here,
 * and the details to link two phones) to the other phones on the same Wi-Fi
 * or hotspot, and gets theirs: UDP on port 47474, to the network's broadcast
 * addresses or straight to one phone. The notes are sealed by the page with
 * the household key, so only household phones can read them; this only
 * carries them. The voice itself then goes phone to phone over the Wi-Fi.
 *
 * A multicast lock keeps Wi-Fi delivering broadcasts with the screen off,
 * only while it runs.
 */
@CapacitorPlugin(name = "Lan")
public class LanPlugin extends Plugin {

    static final int PORT = 47474;
    private static final int MAX_BYTES = 60000;

    private volatile DatagramSocket socket;
    private volatile boolean running = false;
    private WifiManager.MulticastLock lock;
    private final ExecutorService sender = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void start(PluginCall call) {
        if (running) { call.resolve(); return; }
        try {
            DatagramSocket s = new DatagramSocket(null);
            s.setReuseAddress(true);
            s.setBroadcast(true);
            s.bind(new InetSocketAddress(PORT));
            socket = s;
            running = true;
            try {
                WifiManager wm = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    lock = wm.createMulticastLock("girgir:lan");
                    lock.setReferenceCounted(false);
                    lock.acquire();
                }
            } catch (Exception ignored) { }
            Thread reader = new Thread(() -> readLoop(s), "girgir-lan");
            reader.setDaemon(true);
            reader.start();
            call.resolve();
        } catch (Exception e) {
            stopAll();
            call.reject("Could not use the local network", e);
        }
    }

    private void readLoop(DatagramSocket s) {
        byte[] buf = new byte[65507];
        while (running && socket == s) {
            try {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                s.receive(p);
                String data = new String(p.getData(), p.getOffset(), p.getLength(), StandardCharsets.UTF_8);
                JSObject r = new JSObject();
                r.put("addr", p.getAddress().getHostAddress());
                r.put("data", data);
                notifyListeners("note", r);
            } catch (Exception e) {
                if (!running || socket != s) break;
            }
        }
    }

    /** data to one phone (addr), or to everyone on the network (no addr). */
    @PluginMethod
    public void send(PluginCall call) {
        String data = call.getString("data", "");
        String addr = call.getString("addr", "");
        DatagramSocket s = socket;
        if (!running || s == null || data == null || data.isEmpty()) { call.resolve(); return; }
        final byte[] bytes = data.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) { call.resolve(); return; }
        sender.execute(() -> {
            try {
                List<InetAddress> targets = new ArrayList<>();
                if (addr != null && !addr.isEmpty()) targets.add(InetAddress.getByName(addr));
                else targets.addAll(broadcastTargets());
                for (InetAddress t : targets) {
                    try { s.send(new DatagramPacket(bytes, bytes.length, t, PORT)); } catch (Exception ignored) { }
                }
            } catch (Exception ignored) { }
        });
        call.resolve();
    }

    /** 255.255.255.255 and the broadcast address of every network this
     *  phone is on (its Wi-Fi, or its own hotspot). */
    private List<InetAddress> broadcastTargets() throws Exception {
        List<InetAddress> out = new ArrayList<>();
        out.add(InetAddress.getByName("255.255.255.255"));
        Enumeration<NetworkInterface> it = NetworkInterface.getNetworkInterfaces();
        while (it != null && it.hasMoreElements()) {
            NetworkInterface ni = it.nextElement();
            try { if (!ni.isUp() || ni.isLoopback()) continue; } catch (Exception e) { continue; }
            for (InterfaceAddress ia : ni.getInterfaceAddresses()) {
                InetAddress b = ia.getBroadcast();
                if (b != null && !out.contains(b)) out.add(b);
            }
        }
        return out;
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopAll();
        call.resolve();
    }

    private void stopAll() {
        running = false;
        DatagramSocket s = socket;
        socket = null;
        if (s != null) { try { s.close(); } catch (Exception ignored) { } }
        try { if (lock != null && lock.isHeld()) lock.release(); } catch (Exception ignored) { }
        lock = null;
    }

    @Override
    protected void handleOnDestroy() {
        stopAll();
    }
}
