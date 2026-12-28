package app.girgir;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.MediaRecorder;
import android.util.Log;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;
import org.webrtc.AudioSource;
import org.webrtc.AudioTrack;
import org.webrtc.DataChannel;
import org.webrtc.IceCandidate;
import org.webrtc.MediaConstraints;
import org.webrtc.MediaStream;
import org.webrtc.MediaStreamTrack;
import org.webrtc.PeerConnection;
import org.webrtc.PeerConnectionFactory;
import org.webrtc.RTCStats;
import org.webrtc.RtpReceiver;
import org.webrtc.RtpTransceiver;
import org.webrtc.SdpObserver;
import org.webrtc.SessionDescription;
import org.webrtc.audio.JavaAudioDeviceModule;

/**
 * The native voice engine (test, 1.00 / 0.47): Capacitor.Plugins.Voice.
 *
 * The voice and the call's data channels run in the app's own code (Google's
 * WebRTC library) instead of the WebView, so the microphone keeps working
 * with the screen off and Girgir in the background, and the phone's own echo
 * and noise cleaning is used. It speaks the same WebRTC as the website and
 * the iPhone, so nothing else changes: the page keeps doing invites and
 * the meeting point, and android-app/native-voice.js presents each link to
 * the page as an RTCPeerConnection.
 *
 * Links are named by the page (id). Offers and answers are complete (all
 * addresses gathered), as the pages expect.
 * Events: 'state' {id, state}, 'gather' {id, state, sdp?, type?},
 * 'dcnew' {id, label}, 'dcstate' {id, label, state}, 'dcmsg' {id, label, data},
 * 'track' {id}.
 */
@CapacitorPlugin(name = "Voice")
public class VoicePlugin extends Plugin {
    private static final String TAG = "GirgirVoice";
    private PeerConnectionFactory factory;
    private JavaAudioDeviceModule adm;
    private AudioSource micSource;
    private AudioTrack micTrack;
    private boolean talking = false;
    private float inVolume = 1f;
    private boolean inMuted = false;
    private int savedMode = AudioManager.MODE_NORMAL;
    private boolean modeTaken = false;
    private final Map<String, Link> links = new HashMap<>();

    private class Link {
        final String id;
        boolean hush;   // this person muted on this phone
        PeerConnection pc;
        final Map<String, DataChannel> dcs = new HashMap<>();
        final List<AudioTrack> remote = new ArrayList<>();
        volatile int seq = 0;
        Link(String id) { this.id = id; }
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", true);
        r.put("version", 1);
        call.resolve(r);
    }

    private synchronized void ensureFactory() {
        if (factory != null) return;
        Context ctx = getContext().getApplicationContext();
        PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(ctx).createInitializationOptions());
        adm = JavaAudioDeviceModule.builder(ctx)
            .setUseHardwareAcousticEchoCanceler(true)
            .setUseHardwareNoiseSuppressor(true)
            .setAudioSource(MediaRecorder.AudioSource.VOICE_COMMUNICATION)
            .createAudioDeviceModule();
        factory = PeerConnectionFactory.builder().setAudioDeviceModule(adm).createPeerConnectionFactory();
        MediaConstraints mc = new MediaConstraints();
        mc.mandatory.add(new MediaConstraints.KeyValuePair("googEchoCancellation", "true"));
        mc.mandatory.add(new MediaConstraints.KeyValuePair("googNoiseSuppression", "true"));
        mc.mandatory.add(new MediaConstraints.KeyValuePair("googAutoGainControl", "true"));
        micSource = factory.createAudioSource(mc);
        micTrack = factory.createAudioTrack("girgir-mic", micSource);
        micTrack.setEnabled(talking);
    }

    /* Call mode while a link is up, so the phone's echo cancelling works and
       other apps know a call is on; the loudspeaker unless a headset or
       Bluetooth is there (a walkie-talkie is heard from the speaker). */
    private void takeAudio() {
        if (modeTaken) return;
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            savedMode = am.getMode();
            am.setMode(AudioManager.MODE_IN_COMMUNICATION);
            boolean headset = false;
            for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                int t = d.getType();
                if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES
                    || t == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                    || t == AudioDeviceInfo.TYPE_USB_HEADSET) headset = true;
            }
            if (!headset) am.setSpeakerphoneOn(true);
            modeTaken = true;
        } catch (Exception e) { Log.w(TAG, "audio mode", e); }
    }

    private void giveAudio() {
        if (!modeTaken) return;
        try {
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            am.setSpeakerphoneOn(false);
            am.setMode(savedMode);
        } catch (Exception e) { Log.w(TAG, "audio mode back", e); }
        modeTaken = false;
    }

    private Link link(PluginCall call) {
        String id = call.getString("id");
        Link l = id == null ? null : links.get(id);
        if (l == null) call.reject("no such link");
        return l;
    }

    @PluginMethod
    public void create(PluginCall call) {
        String id = call.getString("id");
        if (id == null) { call.reject("id needed"); return; }
        try {
            ensureFactory();
            List<PeerConnection.IceServer> servers = new ArrayList<>();
            JSArray ice = call.getArray("ice", new JSArray());
            for (int i = 0; i < ice.length(); i++) {
                JSONObject s = ice.getJSONObject(i);
                List<String> urls = new ArrayList<>();
                Object u = s.opt("urls");
                if (u instanceof org.json.JSONArray) {
                    org.json.JSONArray a = (org.json.JSONArray) u;
                    for (int k = 0; k < a.length(); k++) urls.add(a.getString(k));
                } else if (u != null) urls.add(String.valueOf(u));
                if (urls.isEmpty()) continue;
                PeerConnection.IceServer.Builder b = PeerConnection.IceServer.builder(urls);
                if (s.has("username")) b.setUsername(s.getString("username"));
                if (s.has("credential")) b.setPassword(s.getString("credential"));
                servers.add(b.createIceServer());
            }
            PeerConnection.RTCConfiguration cfg = new PeerConnection.RTCConfiguration(servers);
            cfg.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN;
            final Link l = new Link(id);
            l.pc = factory.createPeerConnection(cfg, new Watcher(l));
            if (l.pc == null) { call.reject("could not make a link"); return; }
            l.pc.addTrack(micTrack, Collections.singletonList("girgir"));
            synchronized (links) { links.put(id, l); }
            takeAudio();
            call.resolve();
        } catch (Exception e) {
            Log.e(TAG, "create", e);
            call.reject("create failed: " + e.getMessage());
        }
    }

    private class Watcher implements PeerConnection.Observer {
        final Link l;
        Watcher(Link l) { this.l = l; }
        @Override public void onSignalingChange(PeerConnection.SignalingState s) {}
        @Override public void onIceConnectionChange(PeerConnection.IceConnectionState s) {}
        @Override public void onIceConnectionReceivingChange(boolean b) {}
        @Override public void onIceGatheringChange(PeerConnection.IceGatheringState s) {
            JSObject r = new JSObject();
            r.put("id", l.id);
            r.put("state", s == PeerConnection.IceGatheringState.COMPLETE ? "complete" : s == PeerConnection.IceGatheringState.GATHERING ? "gathering" : "new");
            r.put("seq", l.seq);
            if (s == PeerConnection.IceGatheringState.COMPLETE && l.pc != null) {
                SessionDescription d = l.pc.getLocalDescription();
                if (d != null) { r.put("sdp", d.description); r.put("type", d.type.canonicalForm()); }
            }
            notifyListeners("gather", r);
        }
        @Override public void onIceCandidate(IceCandidate c) {}
        @Override public void onIceCandidatesRemoved(IceCandidate[] c) {}
        @Override public void onAddStream(MediaStream s) {}
        @Override public void onRemoveStream(MediaStream s) {}
        @Override public void onRenegotiationNeeded() {}
        @Override public void onConnectionChange(PeerConnection.PeerConnectionState s) {
            JSObject r = new JSObject();
            r.put("id", l.id);
            r.put("state", s.name().toLowerCase());
            notifyListeners("state", r);
        }
        @Override public void onAddTrack(RtpReceiver rx, MediaStream[] streams) {
            MediaStreamTrack t = rx.track();
            if (t instanceof AudioTrack) {
                AudioTrack a = (AudioTrack) t;
                a.setVolume(inMuted || l.hush ? 0 : inVolume);
                synchronized (l.remote) { l.remote.add(a); }
            }
            JSObject r = new JSObject();
            r.put("id", l.id);
            notifyListeners("track", r);
        }
        @Override public void onDataChannel(DataChannel dc) {
            wireChannel(l, dc);
            JSObject r = new JSObject();
            r.put("id", l.id);
            r.put("label", dc.label());
            notifyListeners("dcnew", r);
        }
    }

    private void wireChannel(final Link l, final DataChannel dc) {
        final String label = dc.label();
        synchronized (l.dcs) { l.dcs.put(label, dc); }
        dc.registerObserver(new DataChannel.Observer() {
            @Override public void onBufferedAmountChange(long prev) {}
            @Override public void onStateChange() {
                JSObject r = new JSObject();
                r.put("id", l.id);
                r.put("label", label);
                r.put("state", dc.state().name().toLowerCase());
                notifyListeners("dcstate", r);
            }
            @Override public void onMessage(DataChannel.Buffer b) {
                ByteBuffer data = b.data;
                byte[] bytes = new byte[data.remaining()];
                data.get(bytes);
                JSObject r = new JSObject();
                r.put("id", l.id);
                r.put("label", label);
                r.put("data", new String(bytes, StandardCharsets.UTF_8));
                notifyListeners("dcmsg", r);
            }
        });
    }

    private abstract static class Sdp implements SdpObserver {
        @Override public void onCreateSuccess(SessionDescription d) {}
        @Override public void onSetSuccess() {}
        @Override public void onCreateFailure(String e) {}
        @Override public void onSetFailure(String e) {}
    }

    private void make(final PluginCall call, boolean offer) {
        final Link l = link(call);
        if (l == null) return;
        Sdp o = new Sdp() {
            @Override public void onCreateSuccess(SessionDescription d) {
                JSObject r = new JSObject();
                r.put("type", d.type.canonicalForm());
                r.put("sdp", d.description);
                call.resolve(r);
            }
            @Override public void onCreateFailure(String e) { call.reject(e); }
        };
        MediaConstraints mc = new MediaConstraints();
        if (offer && Boolean.TRUE.equals(call.getBoolean("iceRestart", false))) mc.mandatory.add(new MediaConstraints.KeyValuePair("IceRestart", "true"));
        if (offer) l.pc.createOffer(o, mc); else l.pc.createAnswer(o, mc);
    }

    @PluginMethod public void createOffer(PluginCall call) { make(call, true); }
    @PluginMethod public void createAnswer(PluginCall call) { make(call, false); }

    private void setDesc(final PluginCall call, final boolean local) {
        final Link l = link(call);
        if (l == null) return;
        String type = call.getString("type", "offer");
        SessionDescription d = new SessionDescription(SessionDescription.Type.fromCanonicalForm(type), call.getString("sdp", ""));
        if (local) l.seq++;
        Sdp o = new Sdp() {
            @Override public void onSetSuccess() {
                JSObject r = new JSObject();
                SessionDescription now = local ? l.pc.getLocalDescription() : null;
                if (now != null) { r.put("type", now.type.canonicalForm()); r.put("sdp", now.description); }
                PeerConnection.IceGatheringState g = l.pc.iceGatheringState();
                r.put("seq", l.seq);
                r.put("gathering", g == PeerConnection.IceGatheringState.COMPLETE ? "complete" : g == PeerConnection.IceGatheringState.GATHERING ? "gathering" : "new");
                call.resolve(r);
            }
            @Override public void onSetFailure(String e) { call.reject(e); }
        };
        if (local) l.pc.setLocalDescription(o, d); else l.pc.setRemoteDescription(o, d);
    }

    @PluginMethod public void setLocal(PluginCall call) { setDesc(call, true); }
    @PluginMethod public void setRemote(PluginCall call) { setDesc(call, false); }

    @PluginMethod
    public void dcCreate(PluginCall call) {
        Link l = link(call);
        if (l == null) return;
        DataChannel.Init init = new DataChannel.Init();
        init.ordered = call.getBoolean("ordered", true);
        DataChannel dc = l.pc.createDataChannel(call.getString("label", "ctl"), init);
        if (dc == null) { call.reject("no channel"); return; }
        wireChannel(l, dc);
        call.resolve();
    }

    @PluginMethod
    public void dcSend(PluginCall call) {
        Link l = link(call);
        if (l == null) return;
        DataChannel dc;
        synchronized (l.dcs) { dc = l.dcs.get(call.getString("label", "ctl")); }
        if (dc == null || dc.state() != DataChannel.State.OPEN) { call.reject("channel not open"); return; }
        byte[] b = call.getString("data", "").getBytes(StandardCharsets.UTF_8);
        boolean ok = dc.send(new DataChannel.Buffer(ByteBuffer.wrap(b), false));
        JSObject r = new JSObject();
        r.put("ok", ok);
        r.put("buffered", dc.bufferedAmount());
        call.resolve(r);
    }

    @PluginMethod
    public void dcClose(PluginCall call) {
        Link l = link(call);
        if (l == null) return;
        DataChannel dc;
        synchronized (l.dcs) { dc = l.dcs.get(call.getString("label", "ctl")); }
        if (dc != null) dc.close();
        call.resolve();
    }

    @PluginMethod
    public void close(PluginCall call) {
        String id = call.getString("id");
        Link l;
        synchronized (links) { l = links.remove(id); }
        if (l != null) {
            synchronized (l.dcs) { for (DataChannel dc : l.dcs.values()) { try { dc.close(); } catch (Exception e) {} } }
            try { l.pc.close(); } catch (Exception e) {}
            try { l.pc.dispose(); } catch (Exception e) {}
        }
        boolean none;
        synchronized (links) { none = links.isEmpty(); }
        if (none) giveAudio();
        call.resolve();
    }

    /* Talking: the microphone's track is sent only while on (hands-free keeps
       it on). The microphone itself stays with the call, the phone's call
       mode, so the first word is never cut. */
    @PluginMethod
    public void talk(PluginCall call) {
        talking = call.getBoolean("on", false);
        if (micTrack != null) micTrack.setEnabled(talking);
        call.resolve();
    }

    @PluginMethod
    public void incoming(PluginCall call) {
        inMuted = call.getBoolean("muted", inMuted);
        Double v = call.getDouble("volume");
        if (v != null) inVolume = (float) Math.max(0, Math.min(4, v));
        synchronized (links) {
            Link one = links.get(call.getString("id", ""));
            if (one != null) one.hush = Boolean.TRUE.equals(call.getBoolean("hush", false));
            for (Link l : links.values()) synchronized (l.remote) { for (AudioTrack a : l.remote) a.setVolume(inMuted || l.hush ? 0 : inVolume); }
        }
        call.resolve();
    }

    /* The numbers the page reads from getStats: round trip, sound lost and
       received, level and energy, and whether the route is straight between
       phones on the same network. */
    @PluginMethod
    public void stats(final PluginCall call) {
        final Link l = link(call);
        if (l == null) return;
        l.pc.getStats(report -> {
            JSObject r = new JSObject();
            Map<String, RTCStats> m = report.getStatsMap();
            String pairLocal = null, pairRemote = null;
            for (RTCStats s : m.values()) {
                Map<String, Object> v = s.getMembers();
                if (s.getType().equals("candidate-pair") && "succeeded".equals(String.valueOf(v.get("state"))) && Boolean.TRUE.equals(v.get("nominated"))) {
                    Object rtt = v.get("currentRoundTripTime");
                    if (rtt instanceof Number) r.put("rtt", ((Number) rtt).doubleValue());
                    pairLocal = String.valueOf(v.get("localCandidateId"));
                    pairRemote = String.valueOf(v.get("remoteCandidateId"));
                }
                if (s.getType().equals("inbound-rtp") && "audio".equals(String.valueOf(v.get("kind")))) {
                    putNum(r, "lost", v.get("packetsLost"));
                    putNum(r, "recv", v.get("packetsReceived"));
                    putNum(r, "level", v.get("audioLevel"));
                    putNum(r, "energy", v.get("totalAudioEnergy"));
                    putNum(r, "concealed", v.get("concealedSamples"));
                    putNum(r, "samples", v.get("totalSamplesReceived"));
                }
                if (s.getType().equals("media-source") && "audio".equals(String.valueOf(v.get("kind")))) {
                    putNum(r, "micLevel", v.get("audioLevel"));
                }
            }
            if (pairLocal != null && m.get(pairLocal) != null) r.put("localType", String.valueOf(m.get(pairLocal).getMembers().get("candidateType")));
            if (pairRemote != null && m.get(pairRemote) != null) r.put("remoteType", String.valueOf(m.get(pairRemote).getMembers().get("candidateType")));
            call.resolve(r);
        });
    }

    private static void putNum(JSObject r, String k, Object v) {
        if (v instanceof Number) r.put(k, ((Number) v).doubleValue());
    }

    /* The voice's data rate (Data saver, long range). */
    @PluginMethod
    public void bitrate(PluginCall call) {
        Link l = link(call);
        if (l == null) return;
        Integer bps = call.getInt("bps");
        for (RtpTransceiver t : l.pc.getTransceivers()) {
            if (t.getMediaType() != MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO) continue;
            org.webrtc.RtpParameters p = t.getSender().getParameters();
            for (org.webrtc.RtpParameters.Encoding e : p.encodings) {
                e.maxBitrateBps = bps;
                e.networkPriority = 3; // high: DSCP expedited, Wi-Fi voice queue
                e.bitratePriority = 4.0;
            }
            t.getSender().setParameters(p);
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        synchronized (links) {
            for (Link l : links.values()) { try { l.pc.close(); l.pc.dispose(); } catch (Exception e) {} }
            links.clear();
        }
        giveAudio();
    }
}
