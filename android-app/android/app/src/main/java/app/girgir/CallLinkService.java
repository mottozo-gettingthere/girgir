package app.girgir;

import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.telecom.CallAudioState;
import android.telecom.Connection;
import android.telecom.ConnectionRequest;
import android.telecom.ConnectionService;
import android.telecom.DisconnectCause;
import android.telecom.PhoneAccountHandle;
import android.telecom.TelecomManager;

/**
 * Android's calling system asks here for the one GirGir call it knows about
 * (see CallLink). Its buttons come back as onAnswer, onReject, onDisconnect,
 * onHold: from a Bluetooth headset, a car, a watch, or Android itself when a
 * phone call comes in.
 */
public class CallLinkService extends ConnectionService {
    static volatile Line line;

    private static String get(Bundle x, String k) {
        if (x == null) return null;
        String v = x.getString(k);
        if (v != null) return v;
        Bundle in = x.getBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS);
        if (in != null && in.getString(k) != null) return in.getString(k);
        Bundle out = x.getBundle(TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS);
        if (out != null) return out.getString(k);
        return null;
    }

    private static boolean getB(Bundle x, String k, boolean d) {
        if (x == null) return d;
        if (x.containsKey(k)) return x.getBoolean(k, d);
        Bundle in = x.getBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS);
        if (in != null && in.containsKey(k)) return in.getBoolean(k, d);
        Bundle out = x.getBundle(TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS);
        if (out != null && out.containsKey(k)) return out.getBoolean(k, d);
        return d;
    }

    private Line make(ConnectionRequest req, boolean incoming) {
        Bundle x = req.getExtras();
        Context c = getApplicationContext();
        String id = get(x, CallLink.X_ID);
        if (id == null || id.isEmpty()) id = Ringer.prefs(c).getString("ring_id", "");
        String tag = get(x, CallLink.X_TAG);
        if (tag == null) tag = Ringer.prefs(c).getString("ring_tag", "");
        String at = get(x, CallLink.X_AT);
        String name = get(x, CallLink.X_NAME);
        if (name == null) name = Ringer.prefs(c).getString("ring_name", "A friend");
        Line l = new Line(c, incoming, getB(x, CallLink.X_PAGE, false), tag, id, at, name);
        l.setAddress(req.getAddress() != null ? req.getAddress() : CallLink.address(tag), TelecomManager.PRESENTATION_ALLOWED);
        l.setCallerDisplayName(name, TelecomManager.PRESENTATION_ALLOWED);
        return l;
    }

    @Override
    public Connection onCreateIncomingConnection(PhoneAccountHandle acct, ConnectionRequest req) {
        Line l = make(req, true);
        /* They hung up while Android was still setting this up. */
        if (l.id != null && Ringer.isGone(getApplicationContext(), l.id)) {
            l.done = true;
            l.setDisconnected(new DisconnectCause(DisconnectCause.MISSED));
            l.destroy();
            return l;
        }
        l.setRinging();
        line = l;
        l.timers();
        return l;
    }

    @Override
    public void onCreateIncomingConnectionFailed(PhoneAccountHandle acct, ConnectionRequest req) {
        /* Busy with another call Android will not mix: the ring goes on
           without the headset buttons. */
    }

    @Override
    public Connection onCreateOutgoingConnection(PhoneAccountHandle acct, ConnectionRequest req) {
        Line l = make(req, false);
        l.setDialing();
        line = l;
        l.timers();
        return l;
    }

    @Override
    public void onCreateOutgoingConnectionFailed(PhoneAccountHandle acct, ConnectionRequest req) { }

    /** The one GirGir call. */
    static class Line extends Connection {
        final Context ctx;
        final boolean incoming, page;
        final String tag, id, at, name;
        volatile boolean on = false, held = false, done = false;
        boolean confirmed = false, routed = false;
        volatile long onAt = 0;
        private final Handler h = new Handler(Looper.getMainLooper());

        Line(Context c, boolean incoming, boolean page, String tag, String id, String at, String name) {
            this.ctx = c;
            this.incoming = incoming;
            this.page = page;
            this.tag = tag;
            this.id = id;
            this.at = at;
            this.name = name;
            setConnectionProperties(PROPERTY_SELF_MANAGED);
            setConnectionCapabilities(CAPABILITY_HOLD | CAPABILITY_SUPPORT_HOLD | CAPABILITY_MUTE);
            setAudioModeIsVoip(true);
        }

        /* Nothing rings or waits for ever: 30 s for a ring (as the Ringer
           and the caller), and a page that never comes up after answering
           (45 s) ends it too. */
        void timers() {
            long left = 32000;
            try { if (at != null) left = 32000 - Math.max(0, System.currentTimeMillis() - Long.parseLong(at)); } catch (Exception ignored) { }
            h.postDelayed(() -> {
                if (on) return;
                /* Rang out with no word from the caller: a missed call. */
                if (incoming && !page) Ringer.timedOut(ctx, id);
                finish(incoming ? DisconnectCause.MISSED : DisconnectCause.CANCELED);
            }, Math.max(3000, incoming ? left : 35000));
        }

        void goActive(boolean confirm) {
            if (done) return;
            if (confirm) confirmed = true;
            if (on) return;
            on = true;
            onAt = android.os.SystemClock.elapsedRealtime();
            h.removeCallbacksAndMessages(null);
            setActive();
            routeOnce();
            if (!confirmed) h.postDelayed(() -> { if (!confirmed) finish(DisconnectCause.LOCAL); }, 45000);
        }

        void resumeIfHeld() {
            if (done || !held) return;
            held = false;
            setActive();
        }

        void finish(int cause) {
            if (done) return;
            done = true;
            h.removeCallbacksAndMessages(null);
            try { setDisconnected(new DisconnectCause(cause)); } catch (Exception ignored) { }
            try { destroy(); } catch (Exception ignored) { }
            if (line == this) line = null;
            /* GirGir opened over the lock screen for this call: not any more. */
            MainActivity.overLock(false);
        }

        /* A rung call plays out loud like GirGir always has, unless a
           headset is on or the person picked the earpiece in Sound. */
        @SuppressWarnings("deprecation")
        private void routeOnce() {
            if (routed || !on) return;
            CallAudioState s = getCallAudioState();
            if (s == null) return;
            routed = true;
            int headset = CallAudioState.ROUTE_BLUETOOTH | CallAudioState.ROUTE_WIRED_HEADSET;
            if ((s.getRoute() & headset) != 0) return;
            android.content.SharedPreferences sound = ctx.getSharedPreferences("girgir_audio", Context.MODE_PRIVATE);
            String chosen = sound.getBoolean("call_ear", false) ? "earpiece" : sound.getString("route", "auto");
            try {
                if ("earpiece".equals(chosen)) setAudioRoute(CallAudioState.ROUTE_EARPIECE);
                else if ("auto".equals(chosen) || "speaker".equals(chosen)) setAudioRoute(CallAudioState.ROUTE_SPEAKER);
            } catch (Exception ignored) { }
        }

        @Override
        @SuppressWarnings("deprecation")
        public void onCallAudioStateChanged(CallAudioState state) { routeOnce(); }

        @Override
        public void onShowIncomingCallUi() {
            /* GirGir's ring is already up (Ringer or the page's card). */
        }

        @Override
        public void onAnswer() { answer(); }

        @Override
        public void onAnswer(int videoState) { answer(); }

        private void answer() {
            if (done || on) return;
            goActive(false);
            if (page) {
                CallsPlugin.emit("answer", tag, id);
                return;
            }
            /* GirGir is not on screen: the ring screen answers if it is up
               (it unlocks first); otherwise GirGir is opened to answer. */
            if (!RingActivity.acceptNow()) Ringer.answerFromButton(ctx, tag, id, at, name);
        }

        @Override
        public void onReject() {
            if (done) return;
            if (page) CallsPlugin.emit("decline", tag, id);
            else Ringer.decline(ctx, tag, id);
            finish(DisconnectCause.REJECTED);
        }

        @Override
        public void onDisconnect() {
            if (done) return;
            if (incoming && !on) { onReject(); return; }
            CallsPlugin.emit("hangup", tag, id);
            finish(DisconnectCause.LOCAL);
        }

        @Override
        public void onAbort() { onDisconnect(); }

        @Override
        public void onHold() {
            if (done) return;
            held = true;
            setOnHold();
        }

        @Override
        public void onUnhold() { resumeIfHeld(); }

        @Override
        public void onSilence() {
            /* Volume down while it rings: quiet, still ringing. */
            Ringer.silence(ctx);
        }
    }
}
