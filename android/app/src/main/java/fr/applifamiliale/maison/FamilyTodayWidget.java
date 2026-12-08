package fr.applifamiliale.maison;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class FamilyTodayWidget extends AppWidgetProvider {

    public static final String PREFS_NAME = "appli_familiale_widget";
    public static final String EXTRA_ACTION = "appli_widget_action";
    public static final String KEY_PENDING_CAPTURES = "pending_captures";

    public static void updateAppWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String slotLabel = prefs.getString("slotLabel", "Aujourd’hui");
        String mealTitle = prefs.getString("mealTitle", "🍽️ Touchez pour voir le repas");
        String remindersText = prefs.getString(
            "remindersText",
            "📌 Ouvrez L’Appli Familiale pour afficher vos rappels du jour."
        );
        String updatedAt = prefs.getString("updatedAt", "");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_family_today);
        views.setTextViewText(R.id.widget_header, "🏡 À penser · " + slotLabel);
        views.setTextViewText(R.id.widget_meal_title, mealTitle);
        views.setTextViewText(R.id.widget_reminders, remindersText);
        views.setTextViewText(
            R.id.widget_updated,
            updatedAt.isEmpty() ? "L’Appli Familiale" : "Mis à jour à " + updatedAt
        );

        // Tap principal -> ouvre l'écran Aujourd'hui
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPending = PendingIntent.getActivity(
            context,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, openPending);

        // Bouton 🎙️ Dicter -> enregistre directement en superposition SANS ouvrir l'appli !
        Intent micIntent = new Intent(context, QuickVoiceCaptureActivity.class);
        micIntent.setFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
        );
        PendingIntent micPending = PendingIntent.getActivity(
            context,
            101,
            micIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_mic_btn, micPending);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateAppWidget(context, appWidgetManager, appWidgetId);
        }
    }
}
