package app.hardwaretracker.mobile;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppUpdaterPlugin.class);
        super.onCreate(savedInstanceState);

        // The phone's back button goes back inside the app, like mouse button 4 on a PC
        // (window.__hwtBack in App.tsx). Only when there is nothing to go back to does it leave the app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge() == null ? null : getBridge().getWebView();
                if (web == null) {
                    leave();
                    return;
                }
                web.evaluateJavascript("(function(){try{return !!(window.__hwtBack&&window.__hwtBack())}catch(e){return false}})()", (handled) -> {
                    if (!"true".equals(handled)) leave();
                });
            }

            private void leave() {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
                setEnabled(true);
            }
        });
    }
}
