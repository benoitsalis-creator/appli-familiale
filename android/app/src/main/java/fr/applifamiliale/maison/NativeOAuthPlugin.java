package fr.applifamiliale.maison;

import android.graphics.Color;
import android.net.Uri;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/**
 * Authentification Google OAuth2 via Chrome Custom Tab natif Android.
 * Évite les popups WebView cassées et l'erreur disallowed_useragent :
 * Chrome s'ouvre proprement 2 secondes et renvoie le jeton via fr.applifamiliale.maison://oauth-callback.
 */
@CapacitorPlugin(name = "NativeOAuth")
public class NativeOAuthPlugin extends Plugin {

    private static NativeOAuthPlugin activeInstance;
    private PluginCall pendingCall;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @PluginMethod
    public void startAuth(PluginCall call) {
        String authUrl = call.getString("authUrl", "");
        if (authUrl == null || authUrl.trim().isEmpty()) {
            call.reject("URL OAuth manquante.");
            return;
        }
        if (getActivity() == null) {
            call.reject("Activité Android indisponible.");
            return;
        }

        if (pendingCall != null) {
            JSObject canceled = new JSObject();
            canceled.put("error", "Nouvelle tentative de connexion lancée.");
            pendingCall.resolve(canceled);
            pendingCall = null;
        }

        pendingCall = call;

        try {
            CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder()
                .setToolbarColor(Color.parseColor("#3F6255"))
                .build();
            CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                .setDefaultColorSchemeParams(colors)
                .setShowTitle(true)
                .build();
            customTabsIntent.launchUrl(getActivity(), Uri.parse(authUrl));
        } catch (Exception e) {
            pendingCall = null;
            call.reject("Impossible d’ouvrir Chrome Custom Tab : " + e.getMessage());
        }
    }

    public static boolean handleCallbackUri(Uri uri) {
        if (uri == null) return false;
        if (!"fr.applifamiliale.maison".equalsIgnoreCase(uri.getScheme())) return false;
        if (activeInstance == null || activeInstance.pendingCall == null) return false;

        PluginCall call = activeInstance.pendingCall;
        activeInstance.pendingCall = null;

        String rawParams = uri.getFragment();
        if (rawParams == null || rawParams.isEmpty()) {
            rawParams = uri.getEncodedQuery();
        }

        String accessToken = null;
        String expiresIn = "3600";
        String error = null;

        if (rawParams != null) {
            for (String pair : rawParams.split("&")) {
                int eq = pair.indexOf('=');
                if (eq <= 0) continue;
                String k = decode(pair.substring(0, eq));
                String v = decode(pair.substring(eq + 1));
                if ("access_token".equals(k)) accessToken = v;
                else if ("expires_in".equals(k)) expiresIn = v;
                else if ("error_description".equals(k) || ("error".equals(k) && error == null)) error = v;
            }
        }

        JSObject ret = new JSObject();
        if (error != null && !error.isEmpty()) {
            ret.put("error", error);
        } else if (accessToken != null && !accessToken.isEmpty()) {
            ret.put("accessToken", accessToken);
            ret.put("expiresIn", expiresIn);
        } else {
            ret.put("error", "Aucun jeton Google reçu dans la redirection.");
        }
        call.resolve(ret);
        return true;
    }

    private static String decode(String s) {
        try {
            return URLDecoder.decode(s, StandardCharsets.UTF_8.name());
        } catch (Exception e) {
            return s;
        }
    }
}
