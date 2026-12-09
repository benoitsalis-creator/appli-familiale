package fr.applifamiliale.maison;

import android.content.Context;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Synthèse vocale française native Android (TextToSpeech, 100 % hors-ligne & gratuite).
 * Répare la lecture vocale muette dans la WebView Android et privilégie automatiquement
 * les voix françaises Google haute qualité les plus naturelles (avec sélecteur dans Réglages).
 */
@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin {

    private TextToSpeech tts;
    private boolean ready = false;
    private String pendingText = null;
    private String pendingVoice = null;
    private String pendingGender = null;
    private float pendingRate = 0.96f;
    private float pendingPitch = 1.03f;

    @Override
    public void load() {
        super.load();
        initTts();
    }

    private void initTts() {
        Context ctx = getContext();
        if (ctx == null) return;
        tts = new TextToSpeech(ctx.getApplicationContext(), status -> {
            if (status == TextToSpeech.SUCCESS && tts != null) {
                tts.setLanguage(Locale.FRANCE);
                ready = true;
                if (pendingText != null) {
                    String t = pendingText;
                    String v = pendingVoice;
                    String g = pendingGender;
                    float r = pendingRate;
                    float p = pendingPitch;
                    pendingText = null;
                    speakInternal(t, v, g, r, p);
                }
            }
        });
    }

    @PluginMethod
    public void listVoices(PluginCall call) {
        JSObject res = new JSObject();
        JSArray arr = new JSArray();
        if (tts != null && ready) {
            List<Voice> frVoices = getSortedFrenchVoices();
            int idx = 1;
            for (Voice v : frVoices) {
                JSObject item = new JSObject();
                String name = v.getName();
                String gender = guessGender(name);
                boolean highQuality = v.getQuality() >= Voice.QUALITY_HIGH;
                String tag = highQuality ? "Naturelle HD" : "Standard";
                String genderLbl = "female".equals(gender)
                    ? "Voix féminine"
                    : ("male".equals(gender) ? "Voix masculine" : "Voix française");
                item.put("name", name);
                item.put("label", genderLbl + " #" + idx + " (" + tag + ")");
                item.put("gender", gender);
                item.put("quality", v.getQuality());
                item.put("network", v.isNetworkConnectionRequired());
                arr.put(item);
                idx++;
            }
        }
        res.put("voices", arr);
        call.resolve(res);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            call.resolve();
            return;
        }
        String voiceName = call.getString("voiceName", "");
        String preferGender = call.getString("preferGender", "");
        float rate = call.getFloat("rate", 0.96f);
        float pitch = call.getFloat("pitch", 1.03f);

        if (tts == null) {
            pendingText = text;
            pendingVoice = voiceName;
            pendingGender = preferGender;
            pendingRate = rate;
            pendingPitch = pitch;
            initTts();
            call.resolve();
            return;
        }
        if (!ready) {
            pendingText = text;
            pendingVoice = voiceName;
            pendingGender = preferGender;
            pendingRate = rate;
            pendingPitch = pitch;
            call.resolve();
            return;
        }

        speakInternal(text, voiceName, preferGender, rate, pitch);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    private void speakInternal(String text, String voiceName, String preferGender, float rate, float pitch) {
        if (tts == null) return;
        try {
            Voice chosen = pickVoice(voiceName, preferGender);
            if (chosen != null) {
                tts.setVoice(chosen);
            } else {
                tts.setLanguage(Locale.FRANCE);
            }
            tts.setSpeechRate(Math.max(0.75f, Math.min(1.25f, rate)));
            tts.setPitch(Math.max(0.8f, Math.min(1.3f, pitch)));
            Bundle params = new Bundle();
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "appli_tts_" + System.currentTimeMillis());
        } catch (Exception ignored) {
        }
    }

    private List<Voice> getSortedFrenchVoices() {
        List<Voice> list = new ArrayList<>();
        if (tts == null) return list;
        try {
            Set<Voice> all = tts.getVoices();
            if (all == null) return list;
            for (Voice v : all) {
                if (v == null || v.getLocale() == null) continue;
                String lang = v.getLocale().getLanguage();
                if (!"fr".equalsIgnoreCase(lang)) continue;
                list.add(v);
            }
            Collections.sort(list, new Comparator<Voice>() {
                @Override
                public int compare(Voice a, Voice b) {
                    // Priorité : fr-FR avant fr-CA, hors-ligne fiable ou HD, qualité la plus haute
                    boolean aFr = "FR".equalsIgnoreCase(a.getLocale().getCountry());
                    boolean bFr = "FR".equalsIgnoreCase(b.getLocale().getCountry());
                    if (aFr != bFr) return aFr ? -1 : 1;
                    int q = Integer.compare(b.getQuality(), a.getQuality());
                    if (q != 0) return q;
                    // Préférer les voix locales disponibles même hors-ligne à qualité égale
                    if (a.isNetworkConnectionRequired() != b.isNetworkConnectionRequired()) {
                        return a.isNetworkConnectionRequired() ? 1 : -1;
                    }
                    return a.getName().compareTo(b.getName());
                }
            });
        } catch (Exception ignored) {
        }
        return list;
    }

    private Voice pickVoice(String requestedName, String preferGender) {
        List<Voice> voices = getSortedFrenchVoices();
        if (voices.isEmpty()) return null;

        // 1. Si l'utilisateur a choisi une voix précise dans Réglages (et pas de demande de genre contraire pour personnage)
        if (requestedName != null && !requestedName.trim().isEmpty()
                && (preferGender == null || preferGender.isEmpty())) {
            for (Voice v : voices) {
                if (requestedName.equals(v.getName())) return v;
            }
        }

        // 2. Si un personnage de la Tour de Contrôle demande féminine ou masculine
        if (preferGender != null && !preferGender.isEmpty()) {
            for (Voice v : voices) {
                if (preferGender.equals(guessGender(v.getName()))) return v;
            }
        }

        // 3. Sinon, si une voix utilisateur existe, la prendre ; sinon meilleure voix fr-FR HD
        if (requestedName != null && !requestedName.trim().isEmpty()) {
            for (Voice v : voices) {
                if (requestedName.equals(v.getName())) return v;
            }
        }
        return voices.get(0);
    }

    private String guessGender(String voiceName) {
        if (voiceName == null) return "neutral";
        String n = voiceName.toLowerCase(Locale.ROOT);
        // Codes standards Google TTS français : fra, frc, vlf = féminines ; frb, frd = masculines
        if (n.contains("-fra-") || n.contains("-frc-") || n.contains("-vlf-")
                || n.contains("female") || n.contains("amelie") || n.contains("audrey")
                || n.contains("celine") || n.contains("denise") || n.contains("julie")) {
            return "female";
        }
        if (n.contains("-frb-") || n.contains("-frd-")
                || n.contains("male") || n.contains("thomas") || n.contains("henri")
                || n.contains("mathieu") || n.contains("paul")) {
            return "male";
        }
        return "neutral";
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        super.handleOnDestroy();
    }
}
