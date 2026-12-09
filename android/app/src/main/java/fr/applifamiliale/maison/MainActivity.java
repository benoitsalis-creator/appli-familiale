package fr.applifamiliale.maison;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int REQ_MIC_CAMERA = 4201;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HomeWidgetPlugin.class);
        registerPlugin(NativeOAuthPlugin.class);
        registerPlugin(NativeTtsPlugin.class);
        super.onCreate(savedInstanceState);
        applySafeAreaInsets();
        ensureMicPermission();
        handleIncomingIntent(getIntent());
    }

    /**
     * Correctif Android 15+ (Edge-to-Edge forcé avec targetSdk 35) :
     * décale proprement la WebView sous la barre d'état / encoche caméra et au-dessus de la barre
     * de navigation système afin que les boutons d'en-tête (⚙️, 😊, 🎙️) soient toujours 100 % cliquables.
     */
    private void applySafeAreaInsets() {
        try {
            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(true);
                controller.setAppearanceLightNavigationBars(true);
            }
            View content = findViewById(android.R.id.content);
            if (content != null) {
                content.setBackgroundColor(Color.parseColor("#FAF7F2"));
                ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                    Insets insets = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars()
                            | WindowInsetsCompat.Type.displayCutout()
                            | WindowInsetsCompat.Type.ime()
                    );
                    v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(content);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void ensureMicPermission() {
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                this,
                new String[]{ Manifest.permission.RECORD_AUDIO },
                REQ_MIC_CAMERA
            );
        }
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;

        // 1. Retour OAuth Google Drive depuis Chrome Custom Tab
        Uri data = intent.getData();
        if (data != null && NativeOAuthPlugin.handleCallbackUri(data)) {
            return;
        }

        // 2. Action Capture Express (si jamais invoquée en lien direct)
        String action = intent.getStringExtra(FamilyTodayWidget.EXTRA_ACTION);
        if ("capture".equals(action) && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().postDelayed(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().loadUrl("https://localhost/?action=quick-capture");
                }
            }, 300);
        }
    }
}
