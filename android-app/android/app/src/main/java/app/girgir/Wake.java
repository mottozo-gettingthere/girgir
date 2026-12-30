package app.girgir;

import android.content.Context;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/** Wakes a friend's phones from here, with no page (through the Worker). Not on the main thread. */
final class Wake {
    private Wake() { }

    /** Returns how many of their phones took it. */
    static int send(Context c, String tag, String k, String id, String b) {
        String saved = tag == null ? null : WakeService.prefs(c).getString("w_" + tag, null);
        if (saved == null || id == null) return 0;
        int ok = 0;
        try {
            JSONArray tos = new JSONArray(saved);
            for (int n = 0; n < tos.length() && n < 4; n++) {
                HttpURLConnection h = null;
                try {
                    JSONObject body = new JSONObject();
                    body.put("to", tos.getString(n));
                    body.put("k", k);
                    body.put("t", tag);
                    body.put("id", id);
                    if (b != null) body.put("b", b);
                    h = (HttpURLConnection) new URL(Ringer.WAKE_URL).openConnection();
                    h.setRequestMethod("POST");
                    h.setConnectTimeout(4000);
                    h.setReadTimeout(4000);
                    h.setDoOutput(true);
                    h.setRequestProperty("Content-Type", "application/json");
                    h.setRequestProperty("Origin", "https://localhost");
                    try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
                    if (h.getResponseCode() == 200) ok++;
                } catch (java.io.IOException e) { /* offline, or that phone: the next one */
                } finally { if (h != null) h.disconnect(); }
            }
        } catch (Exception ignored) { }
        return ok;
    }
}
