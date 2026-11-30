package app.girgir;

import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CallServicePlugin.class);
        registerPlugin(UpdaterPlugin.class);
        registerPlugin(PttPlugin.class);
        super.onCreate(savedInstanceState);
    }

    /** The talk button the person picked, while Girgir is on screen. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (PttPlugin.handleKey(event)) return true;
        return super.dispatchKeyEvent(event);
    }

    /**
     * While a call is up, the WebView holding it must keep running when
     * Girgir goes to the background: undo any pause the framework applied.
     * With no call, it pauses as usual and saves battery.
     */
    @Override
    public void onPause() {
        super.onPause();
        if (CallService.running && bridge != null) {
            WebView wv = bridge.getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }

    /** The floating talk button: gone while Girgir is on screen... */
    @Override
    public void onStart() {
        super.onStart();
        PttPlugin.appVisible(this, true);
    }

    /** ...and there as soon as Girgir leaves it (Home, another app). */
    @Override
    public void onStop() {
        super.onStop();
        PttPlugin.appVisible(this, false);
        if (CallService.running && bridge != null) {
            WebView wv = bridge.getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }
}
