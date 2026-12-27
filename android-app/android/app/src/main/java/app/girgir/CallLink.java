package app.girgir;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.telecom.DisconnectCause;
import android.telecom.PhoneAccount;
import android.telecom.PhoneAccountHandle;
import android.telecom.TelecomManager;

/**
 * GirGir calls through Android's own calling system (Telecom), as a
 * "self-managed" calling app like WhatsApp. Then a Bluetooth headset, a car
 * kit or a watch sees the GirGir call: its buttons answer, decline and hang
 * up, and the car shows who is calling. A phone call coming in puts the
 * GirGir call on hold instead of fighting it.
 *
 * Only calls that ring become such calls (a friend or a group rung with
 * Call, in or out). A group link or a walkie channel does not, so the phone
 * never looks "in a call" for hours.
 *
 * The ring itself is still GirGir's own (Ringer: the notification and the
 * ring screen); Telecom only adds the buttons. Settings → "🚗 Bluetooth and
 * car buttons" (SharedPreferences girgir_calls "on", default on).
 * Android 8 (API 26) and later.
 */
public class CallLink {
    static final String PREFS = "girgir_calls";
    static final String SCHEME = "girgir";
    static final String X_TAG = "girgir_tag", X_ID = "girgir_id", X_AT = "girgir_at", X_NAME = "girgir_name", X_PAGE = "girgir_page";
    private static PhoneAccountHandle handle;
    private static boolean registered = false;

    static boolean supported() { return Build.VERSION.SDK_INT >= 26; }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean enabled(Context c) { return supported() && prefs(c).getBoolean("on", true); }

    static void setEnabled(Context c, boolean on) {
        prefs(c).edit().putBoolean("on", on).apply();
        if (!on) end(c, DisconnectCause.LOCAL);
    }

    static PhoneAccountHandle handle(Context c) {
        if (handle == null) handle = new PhoneAccountHandle(new ComponentName(c, CallLinkService.class), "girgir");
        return handle;
    }

    private static boolean mayManage(Context c) {
        return c.checkSelfPermission(Manifest.permission.MANAGE_OWN_CALLS) == PackageManager.PERMISSION_GRANTED;
    }

    /** GirGir's calling account (once per run; Android keeps it). */
    static boolean register(Context c) {
        if (!supported() || !mayManage(c)) return false;
        if (registered) return true;
        try {
            TelecomManager tm = c.getSystemService(TelecomManager.class);
            if (tm == null) return false;
            PhoneAccount.Builder b = PhoneAccount.builder(handle(c), "GirGir")
                .setCapabilities(PhoneAccount.CAPABILITY_SELF_MANAGED)
                .setShortDescription("GirGir calls")
                .setIcon(Icon.createWithResource(c, R.drawable.ic_stat_call))
                .addSupportedUriScheme(SCHEME);
            if (Build.VERSION.SDK_INT >= 30) {
                /* Show GirGir calls to the car, the watch and Bluetooth. */
                Bundle x = new Bundle();
                x.putBoolean(PhoneAccount.EXTRA_ADD_SELF_MANAGED_CALLS_TO_INCALLSERVICE, true);
                b.setExtras(x);
            }
            tm.registerPhoneAccount(b.build());
            registered = true;
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private static Bundle mine(String tag, String id, String at, String name, boolean page) {
        Bundle m = new Bundle();
        m.putString(X_TAG, tag == null ? "" : tag);
        m.putString(X_ID, id == null ? "" : id);
        m.putString(X_AT, at == null ? String.valueOf(System.currentTimeMillis()) : at);
        m.putString(X_NAME, name == null || name.isEmpty() ? "A friend" : name);
        m.putBoolean(X_PAGE, page);
        return m;
    }

    static Uri address(String tag) { return Uri.fromParts(SCHEME, tag == null || tag.isEmpty() ? "call" : tag, null); }

    /**
     * A GirGir call ringing on this phone. page: the page shows its own
     * "Bob is calling" card (GirGir on screen); otherwise the Ringer's
     * notification and ring screen are up.
     */
    static void incoming(Context c, String tag, String id, String at, String name, boolean page) {
        if (!enabled(c) || id == null || CallLinkService.line != null || !register(c)) return;
        try {
            TelecomManager tm = c.getSystemService(TelecomManager.class);
            if (Build.VERSION.SDK_INT >= 28 && !tm.isIncomingCallPermitted(handle(c))) return;
            Bundle x = mine(tag, id, at, name, page);
            x.putParcelable(TelecomManager.EXTRA_INCOMING_CALL_ADDRESS, address(tag));
            tm.addNewIncomingCall(handle(c), x);
        } catch (Exception e) { /* Android said no: the ring carries on without the buttons */ }
    }

    /** This phone is ringing a friend or a group (Call). */
    static void outgoing(Context c, String tag, String id, String name) {
        if (!enabled(c) || id == null || CallLinkService.line != null || !register(c) || !mayManage(c)) return;
        try {
            TelecomManager tm = c.getSystemService(TelecomManager.class);
            if (Build.VERSION.SDK_INT >= 28 && !tm.isOutgoingCallPermitted(handle(c))) return;
            Bundle x = new Bundle();
            x.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, handle(c));
            x.putBundle(TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS, mine(tag, id, null, name, true));
            tm.placeCall(address(tag), x);
        } catch (Exception e) { /* the call goes on without the buttons */ }
    }

    /** The call is on (the page says so): answered here, or the friend
        picked up. */
    static void active(Context c) {
        CallLinkService.Line l = CallLinkService.line;
        if (l != null) l.goActive(true);
    }

    /** Answered from GirGir's ring (notification or ring screen): on, and
        the page confirms once it links up. */
    static void answered(Context c) {
        CallLinkService.Line l = CallLinkService.line;
        if (l != null && l.incoming) l.goActive(false);
    }

    /** The call is over (or never got going). */
    static void end(Context c, int cause) {
        CallLinkService.Line l = CallLinkService.line;
        if (l != null) l.finish(cause);
    }

    /** A ringing call that this phone did not answer. */
    static void endRinging(Context c, String id, int cause) {
        CallLinkService.Line l = CallLinkService.line;
        if (l != null && l.incoming && !l.on && (id == null || id.equals(l.id))) l.finish(cause);
    }

    /** During a rung call Android's calling system owns the sound's way out
        too: the Speaker key and Raise to ear tell it, or it may put its own
        choice back. */
    @SuppressWarnings("deprecation")
    static void route(String kind) {
        CallLinkService.Line l = CallLinkService.line;
        if (l == null || !l.on) return;
        int to = "speaker".equals(kind) ? android.telecom.CallAudioState.ROUTE_SPEAKER
            : "earpiece".equals(kind) ? android.telecom.CallAudioState.ROUTE_EARPIECE
            : "bluetooth".equals(kind) ? android.telecom.CallAudioState.ROUTE_BLUETOOTH
            : "wired".equals(kind) || "usb".equals(kind) ? android.telecom.CallAudioState.ROUTE_WIRED_HEADSET : 0;
        try { if (to != 0) l.setAudioRoute(to); } catch (Exception ignored) { }
    }

    /** The phone is in ringing mode because of GirGir's own call: it rings, or
        was answered moments ago (Android takes a while to leave that mode). */
    static boolean ownRing() {
        CallLinkService.Line l = CallLinkService.line;
        return l != null && l.incoming && (!l.on || android.os.SystemClock.elapsedRealtime() - l.onAt < 6000);
    }

    /** After a phone call that held GirGir: back on. */
    static void resume() {
        CallLinkService.Line l = CallLinkService.line;
        if (l != null) l.resumeIfHeld();
    }

    static String state() {
        CallLinkService.Line l = CallLinkService.line;
        if (l == null) return "none";
        return l.on ? (l.held ? "held" : "active") : l.incoming ? "ringing" : "dialing";
    }
}
