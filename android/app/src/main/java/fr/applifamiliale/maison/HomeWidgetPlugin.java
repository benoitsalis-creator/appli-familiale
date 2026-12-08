package fr.applifamiliale.maison;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HomeWidget")
public class HomeWidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidget(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.resolve();
            return;
        }
        String slotLabel = call.getString("slotLabel", "Aujourd’hui");
        String mealTitle = call.getString("mealTitle", "🍽️ Repas à choisir");
        String remindersText = call.getString("remindersText", "✨ Rien d’urgent aujourd’hui !");
        String updatedAt = call.getString("updatedAt", "");

        SharedPreferences prefs = context.getSharedPreferences(
            FamilyTodayWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        prefs.edit()
            .putString("slotLabel", slotLabel)
            .putString("mealTitle", mealTitle)
            .putString("remindersText", remindersText)
            .putString("updatedAt", updatedAt)
            .apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, FamilyTodayWidget.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        for (int id : ids) {
            FamilyTodayWidget.updateAppWidget(context, mgr, id);
        }
        call.resolve();
    }

    @PluginMethod
    public void drainPendingCaptures(PluginCall call) {
        Context context = getContext();
        JSObject ret = new JSObject();
        if (context == null) {
            ret.put("itemsJson", "[]");
            call.resolve(ret);
            return;
        }
        SharedPreferences prefs = context.getSharedPreferences(
            FamilyTodayWidget.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        String json = prefs.getString(FamilyTodayWidget.KEY_PENDING_CAPTURES, "[]");
        prefs.edit().remove(FamilyTodayWidget.KEY_PENDING_CAPTURES).apply();
        ret.put("itemsJson", json);
        call.resolve(ret);
    }
}
