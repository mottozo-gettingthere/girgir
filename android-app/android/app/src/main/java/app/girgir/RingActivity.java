package app.girgir;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.lang.ref.WeakReference;

/**
 * The ring screen: full screen over the lock screen while a friend calls.
 * The friend's name, "GirGir call", Decline (red) and Accept (teal).
 * Accept opens GirGir, which links up in hands-free; Decline tells the caller.
 */
public class RingActivity extends Activity {
    private static WeakReference<RingActivity> current = new WeakReference<>(null);
    private String tag, id, at;

    /**
     * Answered with a headset, car or watch button while this screen is up:
     * GirGir opens over the lock screen for the call (nobody can unlock a
     * phone in a pocket). False when the ring screen is not up.
     */
    static boolean acceptNow() {
        RingActivity a = current.get();
        if (a == null || a.isFinishing()) return false;
        a.runOnUiThread(() -> {
            Ringer.stop(a);
            a.startActivity(Ringer.openIntent(a, a.tag, a.id, a.at, true).putExtra("over_lock", true));
            a.finish();
        });
        return true;
    }

    static void closeAll() {
        RingActivity a = current.get();
        if (a != null) a.runOnUiThread(a::finish);
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        current = new WeakReference<>(this);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        tag = getIntent().getStringExtra("t");
        id = getIntent().getStringExtra("id");
        at = getIntent().getStringExtra("at");
        String name = getIntent().getStringExtra("name");
        if (id == null || !Ringer.isRinging(this, id)) { finish(); return; }
        setContentView(build(name == null ? "A friend" : name));
    }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private View build(String name) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(Color.rgb(9, 12, 16));
        root.setPadding(dp(24), dp(96), dp(24), dp(72));

        TextView face = new TextView(this);
        face.setText(name.trim().isEmpty() ? "?" : name.trim().substring(0, 1).toUpperCase());
        face.setTextColor(Color.rgb(9, 12, 16));
        face.setTextSize(44);
        face.setTypeface(Typeface.DEFAULT_BOLD);
        face.setGravity(Gravity.CENTER);
        GradientDrawable ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setColor(Color.rgb(94, 196, 170));
        ring.setStroke(dp(4), Color.rgb(242, 169, 59));
        face.setBackground(ring);
        root.addView(face, new LinearLayout.LayoutParams(dp(120), dp(120)));

        TextView who = new TextView(this);
        who.setText(name);
        who.setTextColor(Color.WHITE);
        who.setTextSize(30);
        who.setTypeface(Typeface.DEFAULT_BOLD);
        who.setGravity(Gravity.CENTER);
        who.setPadding(0, dp(24), 0, dp(6));
        root.addView(who);

        TextView what = new TextView(this);
        what.setText("GIRGIR CALL");
        what.setTextColor(Color.rgb(242, 169, 59));
        what.setTextSize(13);
        what.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        what.setLetterSpacing(0.18f);
        what.setGravity(Gravity.CENTER);
        root.addView(what);

        View gap = new View(this);
        root.addView(gap, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout keys = new LinearLayout(this);
        keys.setOrientation(LinearLayout.HORIZONTAL);
        keys.setGravity(Gravity.CENTER);
        keys.addView(key("Decline", Color.rgb(214, 64, 64), v -> { Ringer.decline(this, tag, id); finish(); }));
        View mid = new View(this);
        keys.addView(mid, new LinearLayout.LayoutParams(dp(72), 1));
        keys.addView(key("Accept", Color.rgb(94, 196, 170), v -> accept()));
        root.addView(keys);
        return root;
    }

    private View key(String label, int color, View.OnClickListener on) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(16);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(color);
        b.setBackground(g);
        b.setOnClickListener(on);
        b.setLayoutParams(new LinearLayout.LayoutParams(dp(96), dp(96)));
        return b;
    }

    private void accept() {
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km != null && km.isKeyguardLocked() && Build.VERSION.SDK_INT >= 26) {
            km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
                @Override public void onDismissSucceeded() { Ringer.answer(RingActivity.this, tag, id, at); finish(); }
                @Override public void onDismissCancelled() { /* still ringing: they can try again */ }
                @Override public void onDismissError() { Ringer.answer(RingActivity.this, tag, id, at); finish(); }
            });
            return;
        }
        Ringer.answer(this, tag, id, at);
        finish();
    }

    @Override
    public void onBackPressed() { /* Back does not end a ring: Decline does */ }

    @Override
    protected void onDestroy() {
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }
}
