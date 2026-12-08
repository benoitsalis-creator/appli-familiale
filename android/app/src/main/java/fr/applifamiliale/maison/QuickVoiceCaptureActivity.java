package fr.applifamiliale.maison;

import android.Manifest;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Superposition flottante transparente déclenchée par le widget Micro ou le bouton « Dicter ».
 * Enregistre la voix directement sur l'écran d'accueil SANS ouvrir l'application principale,
 * classe la phrase automatiquement et affiche une confirmation claire (où l'info est rangée)
 * avec possibilité de changer de catégorie ou d'annuler avant fermeture automatique.
 */
public class QuickVoiceCaptureActivity extends AppCompatActivity {

    private static final int REQ_RECORD_AUDIO = 5101;
    private static final int REQ_FALLBACK_SPEECH = 5102;
    private static final long AUTO_DISMISS_MS = 4500L;

    private static final String[][] CATEGORY_CYCLE = new String[][]{
        { "shopping", "🛒 Courses" },
        { "appointment", "📅 RDV & Rappels" },
        { "note", "📝 Pense-bête" },
        { "media", "🎬 Films, Séries & Jeux" },
        { "book", "📚 Livres" },
        { "chantier_shopping", "🧱 Achats Chantier" },
        { "chantier_todo", "🔧 Tâches Chantier" },
        { "recipe", "🍽️ Recettes" }
    };

    private TextView tvIcon;
    private TextView tvTitle;
    private TextView tvSubtitle;
    private TextView tvTranscript;
    private LinearLayout boxListening;
    private LinearLayout boxDone;

    private SpeechRecognizer speechRecognizer;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable autoDismissRunnable;

    private String capturedText = "";
    private int currentCatIndex = 2; // note par défaut
    private long savedEntryId = -1L;

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_quick_voice);

        tvIcon = findViewById(R.id.qv_status_icon);
        tvTitle = findViewById(R.id.qv_title);
        tvSubtitle = findViewById(R.id.qv_subtitle);
        tvTranscript = findViewById(R.id.qv_transcript);
        boxListening = findViewById(R.id.qv_actions_listening);
        boxDone = findViewById(R.id.qv_actions_done);

        findViewById(R.id.qv_backdrop).setOnClickListener(v -> finishQuietly());
        findViewById(R.id.qv_card).setOnClickListener(v -> {
            // Consomme le tap sur la carte pour ne pas la fermer par accident
        });
        findViewById(R.id.qv_btn_cancel_listen).setOnClickListener(v -> finishQuietly());
        findViewById(R.id.qv_btn_ok).setOnClickListener(v -> finishQuietly());
        findViewById(R.id.qv_btn_undo).setOnClickListener(v -> {
            removeSavedEntry();
            Toast.makeText(this, "Dictée annulée", Toast.LENGTH_SHORT).show();
            finishQuietly();
        });
        findViewById(R.id.qv_btn_change_cat).setOnClickListener(v -> {
            currentCatIndex = (currentCatIndex + 1) % CATEGORY_CYCLE.length;
            updateSavedEntryCategory(CATEGORY_CYCLE[currentCatIndex][0]);
            showConfirmedUi();
            scheduleAutoDismiss();
        });

        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(
                this,
                new String[]{ Manifest.permission.RECORD_AUDIO },
                REQ_RECORD_AUDIO
            );
        } else {
            startListening();
        }
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        @NonNull String[] permissions,
        @NonNull int[] grantResults
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_RECORD_AUDIO) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                startListening();
            } else {
                Toast.makeText(
                    this,
                    "Autorisez le micro dans Paramètres → L’Appli Familiale → Autorisations.",
                    Toast.LENGTH_LONG
                ).show();
                finishQuietly();
            }
        }
    }

    private void startListening() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            launchFallbackRecognizerIntent();
            return;
        }

        try {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                    tvIcon.setText("🎙️");
                    tvTitle.setText("Je t’écoute…");
                    tvTranscript.setText("Parle maintenant…");
                }

                @Override
                public void onBeginningOfSpeech() {
                    tvTitle.setText("Enregistrement en cours…");
                }

                @Override
                public void onRmsChanged(float rmsdB) {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onEndOfSpeech() {
                    tvTitle.setText("Analyse en cours…");
                }

                @Override
                public void onError(int error) {
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        Toast.makeText(QuickVoiceCaptureActivity.this, "Aucune voix détectée.", Toast.LENGTH_SHORT).show();
                        finishQuietly();
                    } else {
                        // Bascule silencieuse sur la reconnaissance vocale système si le service inline échoue
                        destroyRecognizer();
                        launchFallbackRecognizerIntent();
                    }
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && !matches.get(0).trim().isEmpty()) {
                        handleFinalText(matches.get(0).trim());
                    } else {
                        Toast.makeText(QuickVoiceCaptureActivity.this, "Je n’ai pas bien compris.", Toast.LENGTH_SHORT).show();
                        finishQuietly();
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                    ArrayList<String> matches = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && !matches.get(0).trim().isEmpty()) {
                        tvTranscript.setText("« " + matches.get(0).trim() + " »");
                    }
                }

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR");
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "fr-FR");
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            speechRecognizer.startListening(intent);
        } catch (Exception e) {
            launchFallbackRecognizerIntent();
        }
    }

    @SuppressWarnings("deprecation")
    private void launchFallbackRecognizerIntent() {
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "fr-FR");
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Dicte une course, un rappel, un film, un mémo…");
            startActivityForResult(intent, REQ_FALLBACK_SPEECH);
        } catch (Exception e) {
            Toast.makeText(this, "Reconnaissance vocale indisponible sur cet appareil.", Toast.LENGTH_LONG).show();
            finishQuietly();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FALLBACK_SPEECH) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> matches = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                if (matches != null && !matches.isEmpty() && !matches.get(0).trim().isEmpty()) {
                    handleFinalText(matches.get(0).trim());
                    return;
                }
            }
            finishQuietly();
        }
    }

    private void handleFinalText(String text) {
        capturedText = text;
        currentCatIndex = guessCategoryIndex(text);
        savedEntryId = System.currentTimeMillis();
        saveCaptureToQueue(savedEntryId, capturedText, CATEGORY_CYCLE[currentCatIndex][0]);
        appendHintToTodayWidgetIfRelevant(capturedText, CATEGORY_CYCLE[currentCatIndex][0]);
        showConfirmedUi();
        scheduleAutoDismiss();
    }

    private void showConfirmedUi() {
        String catLabel = CATEGORY_CYCLE[currentCatIndex][1];
        tvIcon.setText("✅");
        tvTitle.setText("Bien noté dans " + catLabel);
        tvSubtitle.setText("Enregistré ! Sera synchronisé avec Drive dès la prochaine ouverture.");
        tvTranscript.setText("« " + capturedText + " »");
        boxListening.setVisibility(View.GONE);
        boxDone.setVisibility(View.VISIBLE);
    }

    private void scheduleAutoDismiss() {
        if (autoDismissRunnable != null) {
            handler.removeCallbacks(autoDismissRunnable);
        }
        autoDismissRunnable = this::finishQuietly;
        handler.postDelayed(autoDismissRunnable, AUTO_DISMISS_MS);
    }

    private int guessCategoryIndex(String raw) {
        String s = raw.toLowerCase(Locale.FRANCE);
        if (Pattern.compile("\\b(acheter|achète|course|courses|supermarché|lait|pain|œuf|oeuf|beurre|yaourt|fromage|fruits?|légumes?|pq|papier toilette|couches|lessive|farine|sucre|pâtes)\\b").matcher(s).find()) {
            return 0; // shopping
        }
        if (Pattern.compile("\\b(rdv|rendez-vous|médecin|docteur|dentiste|pédiatre|vaccin|école|crèche|rappeler|rappel|penser à|n'oublie pas|facture|payer|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|demain)\\b").matcher(s).find()) {
            return 1; // appointment
        }
        if (Pattern.compile("\\b(film|série|documentaire|netflix|disney|cinéma|regarder|jeu vidéo|switch|playstation|xbox|jeu de société|jeux de société)\\b").matcher(s).find()) {
            return 3; // media
        }
        if (Pattern.compile("\\b(livre|bouquin|roman|bd|bande dessinée|lire|bibliothèque|médiathèque)\\b").matcher(s).find()) {
            return 4; // book
        }
        if (Pattern.compile("\\b(leroy merlin|castorama|brico|vis|cheville|peinture|enduit|joint|tuyau|plomberie|bois|planche|colle|scotch|silicone)\\b").matcher(s).find()) {
            return 5; // chantier_shopping
        }
        if (Pattern.compile("\\b(chantier|travaux|artisan|devis|percer|poncer|peindre|réparer|fixer|installer)\\b").matcher(s).find()) {
            return 6; // chantier_todo
        }
        if (Pattern.compile("\\b(recette|plat|gratin|tarte|quiche|soupe|velouté|gâteau|cuisine|cuisiner)\\b").matcher(s).find()) {
            return 7; // recipe
        }
        return 2; // note
    }

    private void saveCaptureToQueue(long id, String text, String targetOverride) {
        SharedPreferences prefs = getSharedPreferences(FamilyTodayWidget.PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(FamilyTodayWidget.KEY_PENDING_CAPTURES, "[]"));
            JSONObject obj = new JSONObject();
            obj.put("id", id);
            obj.put("text", text);
            obj.put("targetOverride", targetOverride);
            obj.put("createdAt", id);
            arr.put(obj);
            prefs.edit().putString(FamilyTodayWidget.KEY_PENDING_CAPTURES, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    private void updateSavedEntryCategory(String newTarget) {
        if (savedEntryId < 0) return;
        SharedPreferences prefs = getSharedPreferences(FamilyTodayWidget.PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(FamilyTodayWidget.KEY_PENDING_CAPTURES, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                if (obj.optLong("id", -2L) == savedEntryId) {
                    obj.put("targetOverride", newTarget);
                    break;
                }
            }
            prefs.edit().putString(FamilyTodayWidget.KEY_PENDING_CAPTURES, arr.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    private void removeSavedEntry() {
        if (savedEntryId < 0) return;
        SharedPreferences prefs = getSharedPreferences(FamilyTodayWidget.PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(FamilyTodayWidget.KEY_PENDING_CAPTURES, "[]"));
            JSONArray next = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                if (obj.optLong("id", -2L) != savedEntryId) {
                    next.put(obj);
                }
            }
            prefs.edit().putString(FamilyTodayWidget.KEY_PENDING_CAPTURES, next.toString()).apply();
        } catch (Exception ignored) {
        }
    }

    private void appendHintToTodayWidgetIfRelevant(String text, String target) {
        if (!"appointment".equals(target) && !"note".equals(target) && !"shopping".equals(target)) return;
        SharedPreferences prefs = getSharedPreferences(FamilyTodayWidget.PREFS_NAME, Context.MODE_PRIVATE);
        String prefix = "shopping".equals(target) ? "🛒 " : ("appointment".equals(target) ? "📅 " : "📝 ");
        String current = prefs.getString("remindersText", "");
        String updated = current.contains("Rien d’urgent") || current.contains("Ouvrez L’Appli")
            ? (prefix + text)
            : (prefix + text + "\n" + current);
        prefs.edit().putString("remindersText", updated).apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(this);
        ComponentName cn = new ComponentName(this, FamilyTodayWidget.class);
        for (int id : mgr.getAppWidgetIds(cn)) {
            FamilyTodayWidget.updateAppWidget(this, mgr, id);
        }
    }

    private void destroyRecognizer() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    private void finishQuietly() {
        if (autoDismissRunnable != null) {
            handler.removeCallbacks(autoDismissRunnable);
        }
        destroyRecognizer();
        finish();
        overridePendingTransition(0, 0);
    }

    @Override
    protected void onDestroy() {
        if (autoDismissRunnable != null) {
            handler.removeCallbacks(autoDismissRunnable);
        }
        destroyRecognizer();
        super.onDestroy();
    }
}
