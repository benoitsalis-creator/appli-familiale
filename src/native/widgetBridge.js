import { WEEK_SLOTS_TEMPLATE } from '../data/initialState';
import { getTodaySlotKey } from '../engine/mealEngine';

/**
 * Pont léger vers le widget natif Android (Capacitor) « À penser aujourd'hui ».
 * En mode PWA navigateur, c'est un simple no-op silencieux.
 * Dans l'APK Android, il écrit un résumé léger dans le plugin natif `HomeWidget`
 * afin que le widget d'écran d'accueil se mette à jour en temps réel !
 */
export function buildWidgetSnapshot(state, activeWeek) {
  try {
    const todayDayNum = new Date().getDay();
    const todayIso = new Date().toISOString().slice(0, 10);
    const reminders = [];

    // 1. Sac d'école du jour (lundi..vendredi)
    if (todayDayNum >= 1 && todayDayNum <= 5) {
      const bag = state.dailyBags?.[todayDayNum];
      if (bag && String(bag).trim()) {
        reminders.push(`🎒 ${String(bag).trim()}`);
      }
    }

    // 2. Médicaments actifs non encore pris aujourd'hui
    const activeMeds = (state.wishlist?.medications || []).filter((m) => m.active !== false);
    for (const m of activeMeds.slice(0, 2)) {
      const takenToday = m.takenByDate?.[todayIso] || {};
      const remaining = (m.times || []).filter((t) => !takenToday[t]);
      if (remaining.length > 0) {
        reminders.push(`💊 ${m.name} (${m.person}) : ${remaining.join(', ')}`);
      }
    }

    // 3. RDV à venir
    const openRdv = (state.wishlist?.appointments || []).filter((a) => !a.done);
    for (const r of openRdv.slice(0, 2)) {
      reminders.push(`📅 ${r.title}${r.dateText ? ` (${r.dateText})` : ''}`);
    }

    // 4. Factures en attente
    const billFolder = (state.wishlist?.customFolders || []).find((f) =>
      /facture/i.test(f.name || '')
    );
    const openBills = (billFolder?.items || []).filter((it) => !it.done).length;
    if (openBills > 0) {
      reminders.push(`💶 ${openBills} facture${openBills > 1 ? 's' : ''} à payer`);
    }

    // Repas du soir
    const todayKey = getTodaySlotKey();
    const slotMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === todayKey);
    const slot = (activeWeek?.slots || state.week?.slots || []).find((s) => s.key === todayKey);
    const byId = new Map((state.recipes || []).map((r) => [r.id, r]));
    const rec =
      slot?.specialType === 'decouverte'
        ? slot.discoveryRecipe
        : slot?.recipeId
          ? byId.get(slot.recipeId)
          : null;
    const side = slot?.sideId ? byId.get(slot.sideId) : null;

    const mealTitle = rec
      ? `${rec.icon || '🍽️'} ${rec.title}${side ? ` + ${side.title}` : ''}`
      : slot?.specialType === 'restes'
        ? '♻️ Restes & Anti-gaspi'
        : slot?.specialType === 'exterieur'
          ? '🥂 Repas dehors / Invités'
          : '🍽️ Repas à choisir';

    return {
      slotLabel: slotMeta?.label || "Aujourd'hui",
      mealTitle,
      reminders: reminders.slice(0, 4),
      updatedAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };
  } catch {
    return null;
  }
}

export function syncNativeHomeWidget(state, activeWeek) {
  try {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    const plugin = cap?.Plugins?.HomeWidget;
    if (!plugin || typeof plugin.updateWidget !== 'function') return;
    const snap = buildWidgetSnapshot(state, activeWeek);
    if (!snap) return;
    plugin.updateWidget({
      slotLabel: snap.slotLabel,
      mealTitle: snap.mealTitle,
      remindersText:
        snap.reminders.length > 0
          ? snap.reminders.join('\n')
          : '✨ Rien d’urgent à penser aujourd’hui !',
      updatedAt: snap.updatedAt,
    });
  } catch {
    // Ignore hors APK natif
  }
}

export function isNativeAndroid() {
  try {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    if (!cap) return false;
    if (typeof cap.isNativePlatform === 'function') return cap.isNativePlatform();
    return Boolean(cap.Plugins?.HomeWidget || cap.Plugins?.NativeOAuth);
  } catch {
    return false;
  }
}

/**
 * Récupère et vide la file des dictées rapides enregistrées depuis le widget micro natif
 * (sans avoir ouvert l'appli), afin de les injecter dans l'état et les synchroniser sur Drive.
 */
export async function drainPendingNativeCaptures() {
  try {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    const plugin = cap?.Plugins?.HomeWidget;
    if (!plugin || typeof plugin.drainPendingCaptures !== 'function') return [];
    const res = await plugin.drainPendingCaptures();
    if (!res?.itemsJson) return [];
    const parsed = JSON.parse(res.itemsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

