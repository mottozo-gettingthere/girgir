package app.girgir;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(CallServicePlugin.class);
        registerPlugin(UpdaterPlugin.class);
        super.onCreate(savedInstanceState);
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

    @Override
    public void onStop() {
        super.onStop();
        if (CallService.running && bridge != null) {
            WebView wv = bridge.getWebView();
            if (wv != null) {
                wv.onResume();
                wv.resumeTimers();
            }
        }
    }
}
