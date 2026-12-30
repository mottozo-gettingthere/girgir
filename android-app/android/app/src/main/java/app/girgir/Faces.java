package app.girgir;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import androidx.core.app.Person;
import androidx.core.graphics.drawable.IconCompat;

/** Who a notification is about: their initial on their own colour. */
final class Faces {
    private Faces() { }

    static int colour(String c) {
        try { if (c != null && c.matches("#[0-9a-fA-F]{6}")) return Color.parseColor(c); } catch (Exception ignored) { }
        return Color.parseColor("#f2a93b");
    }

    /** fill: how much of the picture the circle takes (a shortcut keeps a margin). */
    static Bitmap circle(String name, String colour, float fill) {
        int size = 216;
        Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        if (fill < 1f) c.drawColor(Color.parseColor("#0a1012"));
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(colour(colour));
        c.drawCircle(size / 2f, size / 2f, size * fill / 2f, p);
        p.setColor(Color.parseColor("#1a1204"));
        p.setTextSize(size * fill * 0.5f);
        p.setFakeBoldText(true);
        p.setTextAlign(Paint.Align.CENTER);
        String n = name == null || name.trim().isEmpty() ? "?" : name.trim();
        String ch = n.substring(0, n.offsetByCodePoints(0, 1)).toUpperCase();
        Paint.FontMetrics fm = p.getFontMetrics();
        c.drawText(ch, size / 2f, size / 2f - (fm.ascent + fm.descent) / 2f, p);
        return b;
    }

    static Person person(String name, String colour) {
        return new Person.Builder().setName(name == null || name.isEmpty() ? "GirGir" : name).setImportant(true)
            .setIcon(IconCompat.createWithBitmap(circle(name, colour, 1f))).build();
    }

    /** A friend or group by its wake-up tag. */
    static Person of(Context c, String tag, String name) {
        return person(name, WakeService.prefs(c).getString("c_" + tag, null));
    }
}
