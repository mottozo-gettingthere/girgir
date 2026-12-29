package app.girgir;

import android.telecom.DisconnectCause;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The page's side of CallLink: Capacitor.Plugins.Calls.
 *   incoming({t, id, name})  the page's "Bob is calling" card is up
 *   outgoing({t, id, name})  this phone rings a friend or a group
 *   active()                 the call is on
 *   end({why})               over: 'missed', 'declined' or anything else
 *   resume()                 a phone call that held GirGir has ended
 *   state()                  {supported, on, call: none|ringing|dialing|active|held}
 *   enable({on})             Settings → Bluetooth and car buttons
 * Events: 'answer' {t, id}, 'decline' {t, id}, 'hangup' {t, id}: a headset,
 * car or watch button (or Android) did it.
 */
@CapacitorPlugin(name = "Calls")
public class CallsPlugin extends Plugin {
    private static CallsPlugin live;

    @Override
    public void load() {
        live = this;
        if (CallLink.enabled(getContext())) CallLink.register(getContext());
    }

    @Override
    protected void handleOnDestroy() { if (live == this) live = null; }

    static void emit(String what, String tag, String id) {
        CallsPlugin p = live;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("t", tag);
        o.put("id", id);
        p.notifyListeners(what, o, true);
    }

    @PluginMethod
    public void incoming(PluginCall call) {
        /* GirGir is in front and rings itself: not twice. */
        if (Ringer.isRinging(getContext(), call.getString("id"))) Ringer.stop(getContext());
        CallLink.incoming(getContext(), call.getString("t", ""), call.getString("id"),
            String.valueOf(System.currentTimeMillis()), call.getString("name", "A friend"), true);
        call.resolve();
    }

    @PluginMethod
    public void outgoing(PluginCall call) {
        CallLink.outgoing(getContext(), call.getString("t", ""), call.getString("id"), call.getString("name", "A friend"));
        call.resolve();
    }

    @PluginMethod
    public void active(PluginCall call) {
        /* Answered in GirGir itself while the pop-up still rang. */
        Ringer.taken(getContext(), null);
        CallLink.active(getContext());
        call.resolve();
    }

    @PluginMethod
    public void end(PluginCall call) {
        String why = call.getString("why", "");
        /* Over for the page: the pop-up does not go on ringing. */
        Ringer.stop(getContext());
        int cause = "missed".equals(why) ? DisconnectCause.MISSED
            : "declined".equals(why) ? DisconnectCause.REJECTED
            : "cancelled".equals(why) ? DisconnectCause.CANCELED
            : "busy".equals(why) ? DisconnectCause.BUSY
            : DisconnectCause.LOCAL;
        CallLink.end(getContext(), cause);
        call.resolve();
    }

    @PluginMethod
    public void resume(PluginCall call) {
        CallLink.resume();
        call.resolve();
    }

    @PluginMethod
    public void state(PluginCall call) {
        JSObject o = new JSObject();
        o.put("supported", CallLink.supported());
        o.put("on", CallLink.enabled(getContext()));
        o.put("call", CallLink.state());
        call.resolve(o);
    }

    @PluginMethod
    public void enable(PluginCall call) {
        boolean on = call.getBoolean("on", true);
        CallLink.setEnabled(getContext(), on);
        if (on) CallLink.register(getContext());
        JSObject o = new JSObject();
        o.put("on", CallLink.enabled(getContext()));
        call.resolve(o);
    }
}
