package app.girgir;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.util.Base64;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Texts from friends while GirGir is not on screen: one notification a friend, with what
 * they wrote, Reply and Call. The words are locked with the friend link's own key, which the
 * page hands over (Push.setFriends, d_<tag>) and which stays in GirGir's private storage.
 * What came and what was answered here waits in text_log until the page takes it
 * (Push.texts), so the thread is complete whichever way it is read.
 */
final class Texts {
    static final int NOTE = 4700;
    private static final String TAG = "msg:";
    private Texts() { }

    private static byte[] key(Context c, String tag) {
        String k = tag == null ? null : WakeService.prefs(c).getString("d_" + tag, null);
        if (k == null) return null;
        try { byte[] b = Base64.decode(k, Base64.URL_SAFE); return b.length == 32 ? b : null; } catch (Exception e) { return null; }
    }

    static boolean friend(Context c, String tag) { return key(c, tag) != null; }

    static JSONObject open(Context c, String tag, String sealed) {
        byte[] k = key(c, tag);
        if (k == null || sealed == null) return null;
        try {
            byte[] b = Base64.decode(sealed, Base64.URL_SAFE);
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.DECRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, b, 0, 12));
            JSONObject o = new JSONObject(new String(x.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8));
            return "dm1".equals(o.optString("t")) ? o : null;
        } catch (Exception e) { return null; }
    }

    private static String seal(byte[] k, JSONObject o) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
        x.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv));
        byte[] ct = x.doFinal(o.toString().getBytes(StandardCharsets.UTF_8)), out = Arrays.copyOf(iv, 12 + ct.length);
        System.arraycopy(ct, 0, out, 12, ct.length);
        return Base64.encodeToString(out, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
    }

    /* ----- for the page ----- */

    private static synchronized boolean log(Context c, boolean mine, String tag, String id, long at, String s, boolean sent) {
        try {
            SharedPreferences p = WakeService.prefs(c);
            JSONArray a = new JSONArray(p.getString("text_log", "[]"));
            for (int i = 0; i < a.length(); i++) if (id.equals(a.getJSONObject(i).optString("id"))) return false;
            a.put(new JSONObject().put("me", mine).put("t", tag).put("id", id).put("at", at).put("s", s).put("ok", sent));
            while (a.length() > 100) a.remove(0);
            p.edit().putString("text_log", a.toString()).commit();
        } catch (Exception ignored) { }
        return true;
    }

    static synchronized JSONArray take(Context c) {
        SharedPreferences p = WakeService.prefs(c);
        JSONArray a;
        try { a = new JSONArray(p.getString("text_log", "[]")); } catch (Exception e) { a = new JSONArray(); }
        p.edit().remove("text_log").commit();
        return a;
    }

    /* ----- the notification ----- */

    private static Notification up(NotificationManager nm, String tag) {
        if (Build.VERSION.SDK_INT < 23) return null;
        try { for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == NOTE && (TAG + tag).equals(s.getTag())) return s.getNotification(); }
        catch (Exception ignored) { }
        return null;
    }

    static void clear(Context c, String tag) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(TAG + tag, NOTE);
    }

    /** A wake-up with a text. */
    static void came(Context c, String tag, String name, String id, String sealed, long at) {
        JSONObject o = open(c, tag, sealed);
        String s = o == null ? null : o.optString("s", "").trim();
        if (s != null && !s.isEmpty() && id != null) {
            if (!log(c, false, tag, id, o.optLong("at", at), s, true)) return;
            PushPlugin.textsWaiting();
        }
        note(c, tag, name, name, id, at, s, false);
    }

    /** who: the writer; mine: written here with Reply. words null: only that something came. */
    static synchronized void note(Context c, String tag, String name, String who, String id, long at, String words, boolean mine) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || tag == null) return;
        WakeService.channels(c, nm);
        Notification old = up(nm, tag);
        Person me = new Person.Builder().setName("You").build();
        NotificationCompat.MessagingStyle st = old == null ? null : NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(old);
        if (st == null) st = new NotificationCompat.MessagingStyle(me);
        ArrayList<String> ids = old == null ? null : old.extras.getStringArrayList("gg_ids");
        if (ids == null) ids = new ArrayList<>();
        if (id != null && ids.contains(id)) return;
        if (id != null) ids.add(id);
        while (ids.size() > 30) ids.remove(0);
        boolean friend = friend(c, tag);
        if (!friend) { st.setConversationTitle(name); st.setGroupConversation(true); }
        st.addMessage(words == null || words.isEmpty() ? "Sent you a message" : words, at, mine ? null : friend ? Faces.of(c, tag, who) : Faces.person(who, null));
        Bundle x = new Bundle();
        x.putStringArrayList("gg_ids", ids);
        int code = NOTE + (tag.hashCode() & 0xffff);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Notification blank = new NotificationCompat.Builder(c, WakeService.msgChannel(c))
            .setSmallIcon(R.drawable.ic_stat_call).setContentTitle("GirGir").setContentText("Message from " + name).build();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, WakeService.msgChannel(c))
            .setSmallIcon(R.drawable.ic_stat_call)
            .setColor(Faces.colour("#4fd6c0"))
            .setStyle(st)
            .setContentIntent(PendingIntent.getActivity(c, code, intent(c, "msg", tag), flags))
            .setAutoCancel(true)
            .setShowWhen(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setShortcutId("call_" + tag)
            /* On a locked phone that hides such things: who, not what. */
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setPublicVersion(blank)
            .addExtras(x)
            .setSilent(mine)
            .setPriority(WakeService.msgSound(c) ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_LOW);
        if (friend && Build.VERSION.SDK_INT >= 24) {
            Intent r = new Intent(c, NoteActions.class).setAction("app.girgir.note.reply." + tag).putExtra("a", "reply").putExtra("t", tag);
            /* Android writes the words into it, so this one may change. */
            int rf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            b.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_note_text, "Reply", PendingIntent.getBroadcast(c, code, r, rf))
                .addRemoteInput(new RemoteInput.Builder(NoteActions.REPLY).setLabel("Text " + name).build())
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setShowsUserInterface(false)
                .setAllowGeneratedReplies(false).build());
        }
        b.addAction(R.drawable.ic_note_call, "Call", PendingIntent.getActivity(c, code + 0x20000, intent(c, "dial", tag), flags));
        try { nm.notify(TAG + tag, NOTE, b.build()); } catch (SecurityException e) { /* not allowed */ }
    }

    /** Opens GirGir on this friend: dial or msg. */
    static Intent intent(Context c, String k, String tag) {
        return new Intent(c, MainActivity.class).setAction("app.girgir.open." + k + "." + tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra("push", true).putExtra("push_k", k).putExtra("push_t", tag);
    }

    /** Reply on the notification. Not on the main thread. */
    static void reply(Context c, String tag, String text) throws Exception {
        byte[] k = key(c, tag);
        String name = WakeService.nameFor(c, tag);
        if (k == null || name == null) return;
        String s = text.length() > 500 ? text.substring(0, text.offsetByCodePoints(0, text.codePointCount(0, 500))) : text;
        byte[] r = new byte[8];
        new SecureRandom().nextBytes(r);
        String id = Base64.encodeToString(r, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
        long at = System.currentTimeMillis();
        note(c, tag, name, name, id, at, s, true);
        String b = seal(k, new JSONObject().put("t", "dm1").put("id", id).put("at", at).put("s", s));
        int n = Wake.send(c, tag, "msg", id, b.length() > 2000 ? null : b);
        /* Not taken: the page sends it when GirGir is next open. */
        log(c, true, tag, id, at, s, n > 0);
        PushPlugin.textsWaiting();
    }
}
