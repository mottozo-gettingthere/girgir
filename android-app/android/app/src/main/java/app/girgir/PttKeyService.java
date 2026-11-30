package app.girgir;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Lets the phone button the person picked work as Girgir's talk button while
 * Girgir is in the background. Android only passes keys to an app that is
 * not on screen through an accessibility service, which the person turns on
 * themselves (Settings, Accessibility, Girgir talk button).
 *
 * It reads nothing on the screen. It looks only at key presses, takes only
 * the one button picked in Girgir and only during a Girgir call, and lets
 * every other key through untouched.
 */
public class PttKeyService extends AccessibilityService {

    static volatile boolean connected = false;

    @Override
    protected void onServiceConnected() {
        connected = true;
        AccessibilityServiceInfo info = getServiceInfo();
        if (info != null) {
            info.flags |= AccessibilityServiceInfo.FLAG_REQUEST_FILTER_KEY_EVENTS;
            setServiceInfo(info);
        }
    }

    @Override
    protected boolean onKeyEvent(KeyEvent event) {
        try {
            return PttPlugin.handleKey(event);
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) { }

    @Override
    public void onInterrupt() { }

    @Override
    public void onDestroy() {
        connected = false;
        super.onDestroy();
    }
}
