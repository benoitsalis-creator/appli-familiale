import { useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Printer,
  RefreshCw,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  formatFamilyNames,
  formatKidsNames,
  getFamilyMembers,
  getKidsMembers,
  PLANNING_DAYS,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import { formatWeekRange, getWeekRelativeLabel, shiftWeekKey } from '../engine/mealEngine';

export function SundayWizardModal({
  state,
  activeWeek,
  selectedWeekKey,
  currentWeekKey,
  onSelectWeekKey,
  onChangePlanningDay,
  onDrawWeek,
  onOpenWheel,
  onRotateMissions,
  onGenerateShopping,
  onOpenPrintA4,
  onSyncCalendar,
  onClose,
}) {
  const [step, setStep] = useState(1);
  const [includeDiscovery, setIncludeDiscovery] = useState(true);

  const members = getFamilyMembers(state.familyMembers);
  const kids = getKidsMembers(members);
  const kidIds = new Set(kids.map((k) => k.id));
  const rotationLabel =
    kids.length >= 2 ? `${kids[0].name} ↔ ${kids[1].name}` : 'Rotation enfants';

  const weekObj = activeWeek || state.week;
  const nextWeekKey = shiftWeekKey(currentWeekKey, 1);
  const planningDay = state.settings?.planningDay ?? 3;
  const planningDayLabel = PLANNING_DAYS.find((d) => d.id === planningDay)?.label || 'Mercredi';

  const byId = new Map(state.recipes.map((r) => [r.id, r]));
  const memberById = new Map(members.map((m) => [m.id, m]));

  // Détecte les plats préparables à l'avance (Batch Cooking !)
  const batchMeals = (weekObj?.slots || [])
    .map((s) => {
      const tpl = WEEK_SLOTS_TEMPLATE.find((t) => t.key === s.key);
      const rec = s.specialType === 'decouverte' ? s.discoveryRecipe : byId.get(s.recipeId);
      if (!rec || !(rec.pace || []).includes('batch')) return null;
      return { slotLabel: tpl?.label || s.key, recipe: rec };
    })
    .filter(Boolean);

  const kidTasks = (state.responsibilities?.tasks || []).filter((t) => kidIds.has(t.assignee));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.22rem', color: 'var(--primary)' }}>
              ✨ Rituel Planning — {planningDayLabel} (5 min)
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Étape {step}/4 · {getWeekRelativeLabel(selectedWeekKey, currentWeekKey)} · {formatWeekRange(selectedWeekKey)}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Choix rapide de la semaine à préparer (anticipation courses dès le mercredi !) + jour habituel */}
        <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`chip ${selectedWeekKey === currentWeekKey ? 'active' : ''}`}
              onClick={() => onSelectWeekKey?.(currentWeekKey)}
            >
              📅 Semaine en cours
            </button>
            <button
              type="button"
              className={`chip ${selectedWeekKey === nextWeekKey ? 'active' : ''}`}
              onClick={() => onSelectWeekKey?.(nextWeekKey)}
            >
              🚀 Semaine prochaine (anticipation courses)
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--muted)' }}>
            <span>Jour habituel du rituel :</span>
            <select
              className="select"
              style={{ width: 'auto', padding: '4px 8px', fontSize: '0.78rem' }}
              value={planningDay}
              onChange={(e) => onChangePlanningDay?.(Number(e.target.value))}
            >
              {PLANNING_DAYS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Barre de progression 4 étapes */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {[1, 2, 3, 4].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setStep(n)}
              style={{
                height: 7,
                borderRadius: 999,
                background: n <= step ? 'var(--primary)' : 'var(--surface-deep)',
              }}
              aria-label={`Étape ${n}`}
            />
          ))}
        </div>

        {/* ÉTAPE 1 : Tirage des 10 repas */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
              1. Préparer les 10 repas ({formatWeekRange(selectedWeekKey)})
            </div>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
              Le tirage équilibre automatiquement les familles (pâtes, soupes…) et les plats préférés de {formatFamilyNames(members)}.
            </p>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={includeDiscovery}
                onChange={(e) => setIncludeDiscovery(e.target.checked)}
              />
              <span>Inclure 1 case <strong>✨ Surprise Découverte</strong> cette semaine</span>
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onDrawWeek({ includeDiscovery })}
              >
                <Dices size={16} /> Tirer cette semaine
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => {
                  onClose();
                  onOpenWheel('mer_midi');
                }}
              >
                🎡 Lancer la Roue (Mercredi midi)
              </button>
            </div>
            <div className="card-warm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, fontSize: '0.78rem' }}>
              {WEEK_SLOTS_TEMPLATE.map((tpl) => {
                const slot = (weekObj?.slots || []).find((s) => s.key === tpl.key) || {};
                const rec = slot.specialType === 'decouverte' ? slot.discoveryRecipe : byId.get(slot.recipeId);
                return (
                  <div key={tpl.key} style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                    <strong style={{ color: 'var(--primary)', minWidth: 52 }}>{tpl.shortDay}</strong>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {rec ? `${rec.icon} ${rec.title}` : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ÉTAPE 2 : Rotation des missions enfants */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
              2. Missions de la semaine ({formatKidsNames(members, { withAge: true })})
            </div>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
              Faites tourner les missions en 1 clic pour la nouvelle semaine :
            </p>
            <button type="button" className="btn btn-soft" style={{ alignSelf: 'flex-start' }} onClick={onRotateMissions}>
              <RefreshCw size={15} /> Rotation {rotationLabel}
            </button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {kidTasks.map((t) => {
                const m = memberById.get(t.assignee);
                return (
                  <div key={t.id} className="shopping-row">
                    <span>{t.icon}</span>
                    <span style={{ flex: 1, fontSize: '0.88rem' }}>{t.title}</span>
                    <span className="pill pill-primary" style={{ fontSize: '0.74rem' }}>
                      {m?.emoji} {m?.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ÉTAPE 3 : Anticipation Batch Cooking + Liste de courses */}
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
              3. Anticipation &amp; Liste de courses ({formatWeekRange(selectedWeekKey)})
            </div>
            {batchMeals.length > 0 && (
              <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                  🧊 Plats préparables en avance ({batchMeals.length} plat{batchMeals.length > 1 ? 's' : ''}) :
                </div>
                {batchMeals.map((b, i) => (
                  <div key={i} style={{ fontSize: '0.82rem' }}>
                    • <strong>{b.recipe.icon} {b.recipe.title}</strong> ({b.slotLabel}) — idéal à anticiper pour souffler en semaine !
                  </div>
                ))}
              </div>
            )}
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
              Générez dès maintenant les courses des 10 repas de cette semaine (puis cochez ce que vous avez déjà dans le placard).
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onGenerateShopping();
                onClose();
              }}
            >
              <ShoppingCart size={16} /> Générer les courses de cette semaine
            </button>
          </div>
        )}

        {/* ÉTAPE 4 : Frigo A4 + Google Agenda */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
              4. Frigo A4 &amp; Google Agenda — Semaine bouclée !
            </div>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
              Imprimez la feuille A4 illustrée ({formatWeekRange(selectedWeekKey)}) et envoyez les 10 repas dans Google Agenda :
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onClose();
                  onOpenPrintA4();
                }}
              >
                <Printer size={16} /> Imprimer A4 Frigo
              </button>
              <button type="button" className="btn btn-accent" onClick={onSyncCalendar}>
                <CalendarDays size={16} /> Sync Google Agenda
              </button>
            </div>
          </div>
        )}

        {/* Navigation pied de modale */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            <ChevronLeft size={15} /> Précédent
          </button>
          {step < 4 ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep((s) => s + 1)}>
              Suivant <ChevronRight size={15} />
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              <Check size={15} /> Terminé !
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
