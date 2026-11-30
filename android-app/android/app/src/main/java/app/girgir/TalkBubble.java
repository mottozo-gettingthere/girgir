package app.girgir;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;

/**
 * The floating talk button: a round Girgir button over other apps and the
 * home screen, shown as soon as Girgir leaves the screen (when the person
 * turned it on) and gone when Girgir is back.
 * During a link it is lit: hold it to talk, let go to stop, two quick taps
 * open Girgir. With no link it is dimmed and a tap opens Girgir. Drag it to
 * move it; it remembers where.
 */
final class TalkBubble {

    private static final int SIZE_DP = 64;
    private static final long HOLD_MS = 120;
    private static final long DOUBLE_TAP_MS = 350;
    private static final int TEAL = Color.rgb(79, 182, 163);
    private static final int AMBER = Color.rgb(240, 168, 48);
    private static final int DIM = Color.rgb(75, 95, 104);
    private static volatile boolean linked = false;

    private static WindowManager wm;
    private static ImageView view;
    private static WindowManager.LayoutParams lp;
    private static GradientDrawable ring;
    private static final Handler ui = new Handler(Looper.getMainLooper());

    private TalkBubble() {}

    @SuppressLint("ClickableViewAccessibility")
    static void show(Context ctx) {
        if (view != null) return;
        wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
        final float dp = dm.density;
        int size = Math.round(SIZE_DP * dp);

        ring = new GradientDrawable();
        ring.setShape(GradientDrawable.OVAL);
        ring.setColor(Color.rgb(18, 26, 30));
        ring.setStroke(Math.round(4 * dp), TEAL);

        view = new ImageView(ctx);
        view.setImageResource(R.mipmap.ic_launcher_round);
        view.setBackground(ring);
        int pad = Math.round(6 * dp);
        view.setPadding(pad, pad, pad, pad);
        view.setContentDescription("Girgir: hold to talk");
        if (Build.VERSION.SDK_INT >= 21) view.setElevation(8 * dp);

        int type = Build.VERSION.SDK_INT >= 26
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
        lp = new WindowManager.LayoutParams(size, size, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        SharedPreferences p = PttPlugin.prefs(ctx);
        lp.x = p.getInt("bubbleX", dm.widthPixels - size - Math.round(12 * dp));
        lp.y = p.getInt("bubbleY", dm.heightPixels / 2);

        final Context app = ctx.getApplicationContext();
        view.setOnTouchListener(new View.OnTouchListener() {
            float downX, downY;
            int startX, startY;
            long downAt, lastTapAt;
            boolean dragging, talking;
            final Runnable startTalk = () -> {
                if (dragging || view == null || !linked) return;
                talking = true;
                view.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
                PttPlugin.emit(true, "bubble");
            };

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downX = e.getRawX(); downY = e.getRawY();
                        startX = lp.x; startY = lp.y;
                        downAt = System.currentTimeMillis();
                        dragging = false; talking = false;
                        ui.postDelayed(startTalk, HOLD_MS);
                        return true;
                    case MotionEvent.ACTION_MOVE: {
                        float dx = e.getRawX() - downX, dy = e.getRawY() - downY;
                        if (!talking && !dragging && Math.hypot(dx, dy) > 10 * dp) {
                            dragging = true;
                            ui.removeCallbacks(startTalk);
                        }
                        if (dragging) {
                            lp.x = startX + Math.round(dx);
                            lp.y = startY + Math.round(dy);
                            try { wm.updateViewLayout(view, lp); } catch (Exception ignored) { }
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        ui.removeCallbacks(startTalk);
                        if (talking) {
                            talking = false;
                            PttPlugin.emit(false, "bubble");
                        } else if (dragging) {
                            PttPlugin.prefs(app).edit().putInt("bubbleX", lp.x).putInt("bubbleY", lp.y).apply();
                        } else if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                            long now = System.currentTimeMillis();
                            if (!linked) open(app);
                            else if (now - lastTapAt < DOUBLE_TAP_MS) { lastTapAt = 0; open(app); }
                            else lastTapAt = now;
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });

        try {
            wm.addView(view, lp);
        } catch (Exception e) {
            view = null;
        }
    }

    static void hide() {
        if (view == null || wm == null) return;
        try { wm.removeView(view); } catch (Exception ignored) { }
        view = null;
    }

    /** Lit during a link, dimmed without one. */
    static void setLinked(boolean on) {
        linked = on;
        setTalking(false);
    }

    /** Amber and a little bigger while talking. */
    static void setTalking(boolean on) {
        ui.post(() -> {
            if (view == null || ring == null) return;
            float dp = view.getResources().getDisplayMetrics().density;
            boolean talk = on && linked;
            ring.setStroke(Math.round((talk ? 6 : 4) * dp), talk ? AMBER : linked ? TEAL : DIM);
            view.setAlpha(linked ? 1f : 0.6f);
            view.setScaleX(talk ? 1.12f : 1f);
            view.setScaleY(talk ? 1.12f : 1f);
        });
    }

    private static void open(Context ctx) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        try { ctx.startActivity(i); } catch (Exception ignored) { }
    }
}
