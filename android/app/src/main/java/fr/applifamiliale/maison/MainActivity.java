package fr.applifamiliale.maison;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int REQ_MIC_CAMERA = 4201;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HomeWidgetPlugin.class);
        registerPlugin(NativeOAuthPlugin.class);
        super.onCreate(savedInstanceState);
        ensureMicPermission();
        handleIncomingIntent(getIntent());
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
