import { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Calendar,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  HeartHandshake,
  Mic,
  Moon,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTITUDE_BADGES,
  DEFAULT_EVENING_STEPS,
  formatKidsNames,
  getFamilyMembers,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import { getSlotSelectedVariants, getTodaySlotKey, getTomorrowSlotKey, isMainDish } from '../engine/mealEngine';
import { RatingStrip } from '../components/RatingStrip';
import { MaisonZinzineGarden } from '../components/MaisonZinzineGarden';

const PACE_LABELS = {
  rapide: '⚡ Rapide',
  batch: '🧊 Préparable à l’avance',
  weekend: '🍲 Week-end',
};

const WEEKDAY_NAMES = {
  1: 'Lundi',
  2: 'Mardi',
  3: 'Mercredi',
  4: 'Jeudi',
  5: 'Vendredi',
};

export function TodayView({
  state,
  onOpenRecipe,
  onRateRecipe,
  onToggleMission,
  onOpenVoice,
  onOpenWheel,
  onGoToTab,
  onGoToWishlistSub,
  onUpdateDailyBag,
  onToggleMedicationDose,
  onOpenBabysitter,
  onOpenMissionsModal,
  onAwardAttitudeBadge,
  onUpdateGarden,
  onTriggerMascot,
}) {
  const members = useMemo(() => getFamilyMembers(state.familyMembers), [state.familyMembers]);
  const kidsLabel = formatKidsNames(members);

  const [sosOpen, setSosOpen] = useState(false);
  const [sosOffset, setSosOffset] = useState(0);
  const [gardenModalOpen, setGardenModalOpen] = useState(false);

  // Rappel sac d'école du jour (lundi=1 .. vendredi=5) + date locale ISO
  const [todayDayNum] = useState(() => new Date().getDay());
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const isWeekday = todayDayNum >= 1 && todayDayNum <= 5;
  const currentBagText = isWeekday ? (state.dailyBags?.[todayDayNum] ?? '') : '';
  const [editingBag, setEditingBag] = useState(false);
  const [bagDraft, setBagDraft] = useState('');

  // Routine du soir enfants configurable + minuteur brossage
  const eveningSteps =
    state.responsibilities?.eveningSteps && state.responsibilities.eveningSteps.length > 0
      ? state.responsibilities.eveningSteps
      : DEFAULT_EVENING_STEPS;
  const eveningTimerSec = state.responsibilities?.eveningTimerSec ?? 120;

  const [routineOpen, setRoutineOpen] = useState(false);
  const [eveningDone, setEveningDone] = useState({});
  const [brushSec, setBrushSec] = useState(null);
  const [brushRunning, setBrushRunning] = useState(false);
  const displayBrushSec = brushSec ?? eveningTimerSec;

  useEffect(() => {
    if (!brushRunning) return undefined;
    const timer = setInterval(() => {
      setBrushSec((prev) => {
        const cur = prev ?? eveningTimerSec;
        if (cur <= 1) {
          setBrushRunning(false);
          const dentsStep = eveningSteps.find((s) => s.id === 'dents' || /dent/i.test(s.label));
          if (dentsStep) {
            setEveningDone((d) => ({ ...d, [dentsStep.id]: true }));
          }
          onTriggerMascot?.('celebrate');
          return 0;
        }
        return cur - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brushRunning, eveningTimerSec]);

  const todayKey = useMemo(() => getTodaySlotKey(), []);
  const tomorrowKey = useMemo(() => getTomorrowSlotKey(), []);

  const byId = useMemo(
    () => new Map((state.recipes || []).map((r) => [r.id, r])),
    [state.recipes]
  );
  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const slots = state.week?.slots || [];
  const todayMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === todayKey) || { label: 'Ce soir', moment: 'soir' };
  const todaySlot = slots.find((s) => s.key === todayKey) || {};

  const isDiscovery = todaySlot.specialType === 'decouverte' && Boolean(todaySlot.discoveryRecipe);
  const isFamilyRecipe = !todaySlot.specialType && Boolean(todaySlot.recipeId && byId.get(todaySlot.recipeId));
  const todayRecipe = isDiscovery
    ? todaySlot.discoveryRecipe
    : isFamilyRecipe
      ? byId.get(todaySlot.recipeId)
      : null;

  const todaySide = todaySlot.sideId ? byId.get(todaySlot.sideId) : null;
  const todayStarter = todaySlot.starterId ? byId.get(todaySlot.starterId) : null;
  const todayDessert = todaySlot.dessertId ? byId.get(todaySlot.dessertId) : null;
  const todayVariants = todayRecipe ? getSlotSelectedVariants(todayRecipe, todaySlot) : null;
  const todayChef = todaySlot.petitChef ? memberById.get(todaySlot.petitChef) : null;

  // Repas de demain pour rappel doux
  const tomorrowMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === tomorrowKey) || { label: 'Demain' };
  const tomorrowSlot = slots.find((s) => s.key === tomorrowKey) || {};
  const tomorrowRecipe =
    tomorrowSlot.specialType === 'decouverte'
      ? tomorrowSlot.discoveryRecipe
      : !tomorrowSlot.specialType && tomorrowSlot.recipeId
        ? byId.get(tomorrowSlot.recipeId)
        : null;

  const tomorrowHasBatch = Boolean(tomorrowRecipe?.pace?.includes('batch'));
  const tomorrowNote = (tomorrowSlot.note || tomorrowRecipe?.notes || '').trim();
  const showTomorrowReminder = Boolean(tomorrowRecipe && (tomorrowHasBatch || tomorrowNote));

  // SOS Soir pressé : plats rapides (<15-20 min)
  const expressMeals = useMemo(() => {
    const mains = (state.recipes || []).filter((r) => isMainDish(r));
    const fast = mains.filter((r) => (r.pace || []).includes('rapide'));
    const pool = fast.length >= 3 ? fast : mains;
    if (pool.length === 0) return [];
    const start = sosOffset % pool.length;
    const picked = [];
    for (let i = 0; i < Math.min(3, pool.length); i += 1) {
      picked.push(pool[(start + i) % pool.length]);
    }
    return picked;
  }, [state.recipes, sosOffset]);

  // Missions & Bocal d'équipe
  const tasks = state.responsibilities?.tasks || [];
  const jarStars = state.responsibilities?.jarStars ?? 0;
  const jarGoal = Math.max(1, state.responsibilities?.jarGoal ?? 12);
  const jarReward = state.responsibilities?.jarReward || 'Moment spécial en famille';
  const jarPercent = Math.min(100, Math.round((jarStars / jarGoal) * 100));
  const doneCount = tasks.filter((t) => t.doneToday).length;

  // Bandeau contextuel calme (affiché uniquement si pertinent)
  const upcomingAppointments = useMemo(
    () => (state.wishlist?.appointments || []).filter((a) => !a.done).slice(0, 2),
    [state.wishlist?.appointments]
  );
  const activeMedications = useMemo(
    () => (state.wishlist?.medications || []).filter((m) => m.active !== false),
    [state.wishlist?.medications]
  );
  const unpaidBills = useMemo(() => {
    const folders = state.wishlist?.customFolders || [];
    const billFolder = folders.find((f) => /facture/i.test(f.name || '')) || folders[0];
    if (!billFolder) return { count: 0, total: 0, folderName: 'Factures' };
    const pending = (billFolder.items || []).filter((it) => !it.done);
    const total = pending.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
    return { count: pending.length, total, folderName: billFolder.name };
  }, [state.wishlist?.customFolders]);

  const hasContextualInfo =
    upcomingAppointments.length > 0 ||
    activeMedications.length > 0 ||
    unpaidBills.count > 0 ||
    (isWeekday && Boolean(currentBagText));

  const eveningDoneCount = eveningSteps.filter((s) => eveningDone[s.id]).length;
  const eveningAllDone = eveningDoneCount === eveningSteps.length;

  const handleToggleEveningStep = (stepId) => {
    setEveningDone((prev) => {
      const next = { ...prev, [stepId]: !prev[stepId] };
      const allNow = eveningSteps.every((s) => next[s.id]);
      if (allNow && !eveningAllDone) {
        onTriggerMascot?.('celebrate');
      }
      return next;
    });
  };

  const handleToggleTask = (task) => {
    const willBeDone = !task.doneToday;
    onToggleMission(task.id);
    if (willBeDone) {
      onTriggerMascot?.('celebrate');
    }
  };

  const renderSpecialTitle = () => {
    if (todaySlot.specialType === 'restes') return 'Restes & Anti-gaspi';
    if (todaySlot.specialType === 'exterieur') return 'Extérieur / Invités';
    return 'À choisir ensemble';
  };

  const renderSpecialIcon = () => {
    if (todaySlot.specialType === 'restes') return '♻️';
    if (todaySlot.specialType === 'exterieur') return '🥂';
    return '🎡';
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const MOMENT_LABELS = { matin: '☀️ Matin', midi: '🍽️ Midi', soir: '🌙 Soir' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Bandeau contextuel calme (sac du jour, médicaments actifs, RDV, factures en attente) */}
      {hasContextualInfo && (
        <section
          className="card-warm"
          aria-label="Rappels du jour"
          style={{ padding: '11px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          {isWeekday && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              {editingBag ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateDailyBag?.(todayDayNum, bagDraft.trim());
                    setEditingBag(false);
                  }}
                  style={{ display: 'flex', gap: 6, flex: 1, minWidth: 200 }}
                >
                  <input
                    className="input"
                    style={{ padding: '5px 9px', fontSize: '0.82rem' }}
                    value={bagDraft}
                    onChange={(e) => setBagDraft(e.target.value)}
                    placeholder={`Sac du ${WEEKDAY_NAMES[todayDayNum]}…`}
                  />
                  <button type="submit" className="btn btn-primary btn-xs">
                    <Check size={13} /> OK
                  </button>
                </form>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.83rem', color: 'var(--ink)' }}>
                    <Backpack size={15} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                    <span>
                      <strong>Sac du {WEEKDAY_NAMES[todayDayNum]} :</strong> {currentBagText}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      setBagDraft(currentBagText);
                      setEditingBag(true);
                    }}
                    title="Modifier le rappel sac de ce jour"
                  >
                    <Edit3 size={12} /> Modifier
                  </button>
                </>
              )}
            </div>
          )}

          {activeMedications.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: isWeekday ? 4 : 0 }}>
              {activeMedications.map((med) => {
                const todayMap = med.takenByDate?.[todayIso] || {};
                return (
                  <div
                    key={med.id}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
                  >
                    <button
                      type="button"
                      onClick={() => onGoToWishlistSub?.('meds')}
                      style={{ textAlign: 'left', fontSize: '0.82rem', color: 'var(--ink)' }}
                    >
                      <strong>💊 {med.person} — {med.name}</strong>
                      {med.dosage ? <span style={{ color: 'var(--muted)' }}> ({med.dosage})</span> : null}
                    </button>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {(med.times || ['matin']).map((momentId) => {
                        const taken = Boolean(todayMap[momentId]);
                        return (
                          <button
                            key={momentId}
                            type="button"
                            className={`btn btn-xs ${taken ? 'btn-primary' : 'btn-outline'}`}
                            onClick={() => onToggleMedicationDose?.(med.id, todayIso, momentId)}
                          >
                            {taken ? '✓ ' : ''}
                            {MOMENT_LABELS[momentId] || momentId}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {(upcomingAppointments.length > 0 || unpaidBills.count > 0) && (
            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
              {upcomingAppointments.map((appt) => (
                <button
                  key={appt.id}
                  type="button"
                  className="pill pill-primary"
                  style={{ cursor: 'pointer', fontSize: '0.76rem' }}
                  onClick={() => onGoToWishlistSub?.('appointments')}
                >
                  📅 {appt.title}{appt.dateText ? ` (${appt.dateText})` : ''}
                </button>
              ))}
              {unpaidBills.count > 0 && (
                <button
                  type="button"
                  className="pill pill-accent"
                  style={{ cursor: 'pointer', fontSize: '0.76rem' }}
                  onClick={() => onGoToWishlistSub?.('folders')}
                >
                  💶 {unpaidBills.count} {unpaidBills.folderName.toLowerCase()}
                  {unpaidBills.total > 0 ? ` (${unpaidBills.total.toFixed(0)} €)` : ''}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Arche principale du repas du jour */}
      <section className="arch-hero" aria-label="Repas du jour">
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <span className="pill pill-brass">
            {todayMeta.moment === 'midi' ? '☀️' : '🌙'} {todayMeta.label}
          </span>
          {isDiscovery && (
            <span className="pill pill-accent">
              <Sparkles size={13} /> Découverte
            </span>
          )}
        </div>

        <div style={{ fontSize: '3.1rem', lineHeight: 1.05, margin: '4px 0 8px' }}>
          {todayRecipe ? todayRecipe.icon || '🍽️' : renderSpecialIcon()}
        </div>

        <h2
          className="serif"
          style={{
            margin: '0 0 10px',
            fontSize: '1.6rem',
            lineHeight: 1.2,
            color: 'var(--primary)',
          }}
        >
          {todayRecipe
            ? todaySide
              ? `${todayRecipe.title} + ${todaySide.title}`
              : todayRecipe.title
            : renderSpecialTitle()}
        </h2>

        {/* Badges variantes (famille ou Parents/Enfants), accompagnement, entrée, dessert, convives, Petit Chef */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          {todayVariants?.mode === 'split' ? (
            <>
              {todayVariants.parents && (
                <span className="pill pill-primary">
                  🌿🦚 Parents : {todayVariants.parents.label}
                </span>
              )}
              {todayVariants.kids && (
                <span className="pill pill-accent">
                  🦕🦊 Enfants : {todayVariants.kids.label}
                </span>
              )}
            </>
          ) : todayVariants?.family ? (
            <span className="pill pill-brass">
              ✨ {todayVariants.family.label}
            </span>
          ) : null}
          {todayStarter && (
            <span className="pill">
              🥗 Entrée : {todayStarter.title}
            </span>
          )}
          {todaySide && (
            <span className="pill pill-primary">
              🍚 Avec : {todaySide.title}
            </span>
          )}
          {todayDessert && (
            <span className="pill">
              🍰 Dessert : {todayDessert.title}
            </span>
          )}
          {todaySlot.servingsOverride && (
            <span className="pill pill-brass">
              👥 {todaySlot.servingsOverride} convives
            </span>
          )}
          {(todayRecipe?.pace || []).map((p) => (
            <span key={p} className="pill">
              {PACE_LABELS[p] || p}
            </span>
          ))}
          {todayChef && (
            <span className="pill pill-accent">
              👨‍🍳 Petit Chef : {todayChef.emoji} {todayChef.name}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          {todayRecipe && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onOpenRecipe(todayRecipe, todaySlot)}
            >
              <UtensilsCrossed size={16} />
              {todaySide || todayStarter || todayDessert || todayVariants?.activeList?.length
                ? 'Ouvrir recette fusionnée du soir'
                : 'Voir fiche & Mode Cuisine'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => onOpenWheel(todayKey)}
          >
            🎡 Changer à la roue
          </button>
        </div>
      </section>

      {/* Notation rapide des 4 membres pour le repas familial de ce soir */}
      {isFamilyRecipe && todayRecipe && (
        <section className="card" aria-label="Avis de la famille">
          <div className="section-head" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '1.04rem' }}>
                Comment la famille a aimé ?
              </h3>
              <p className="section-sub">
                Chacun donne son avis pour équilibrer les prochains tirages
              </p>
            </div>
          </div>
          <RatingStrip
            ratings={todayRecipe.ratings}
            members={members}
            onRate={(memberId, val) => onRateRecipe(todayRecipe.id, memberId, val)}
          />
        </section>
      )}

      {/* Rappel doux pour demain si batch ou note de préparation */}
      {showTomorrowReminder && (
        <section
          className="card-warm"
          style={{
            borderColor: 'var(--brass)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flex: 1, minWidth: 200 }}>
            <span style={{ fontSize: '1.25rem', lineHeight: 1.2 }} aria-hidden="true">
              ⏰
            </span>
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
                Pour demain ({tomorrowMeta.label}) : {tomorrowRecipe.icon || '🍽️'} {tomorrowRecipe.title}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 2 }}>
                {tomorrowNote || 'Ce plat se prépare facilement à l’avance : un peu d’avance ce soir ou demain matin ?'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => onOpenRecipe(tomorrowRecipe)}
          >
            <Clock size={13} /> Voir la fiche
          </button>
        </section>
      )}

      {/* Actions rapides */}
      <section style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} aria-label="Actions rapides">
        <button
          type="button"
          className="btn btn-soft"
          style={{ flex: '1 1 140px' }}
          onClick={onOpenVoice}
        >
          <Mic size={16} />
          🎙️ Capture Express
        </button>
        <button
          type="button"
          className={`btn ${sosOpen ? 'btn-accent' : 'btn-highlight'}`}
          style={{ flex: '1 1 155px' }}
          onClick={() => setSosOpen((prev) => !prev)}
        >
          <Zap size={16} />
          ⚡ SOS Soir pressé
        </button>
        <button
          type="button"
          className="btn btn-outline"
          style={{ flex: '1 1 120px' }}
          onClick={() => onGoToTab('planning')}
        >
          <Calendar size={16} />
          🎡 Planning
        </button>
        {onOpenBabysitter && (
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: '1 1 135px' }}
            onClick={onOpenBabysitter}
          >
            <HeartHandshake size={16} />
            👵 Babysitter
          </button>
        )}
      </section>

      {/* Carte dépliable SOS Soir pressé (<15 min) */}
      {sosOpen && (
        <section
          className="card"
          style={{
            borderColor: 'var(--terracotta)',
            background: 'linear-gradient(180deg, var(--surface) 0%, var(--terracotta-soft) 100%)',
          }}
        >
          <div className="section-head" style={{ marginBottom: 10 }}>
            <div>
              <h3 className="section-title" style={{ fontSize: '1.05rem', color: 'var(--highlight)' }}>
                ⚡ 3 idées express (prêtes en 15 min)
              </h3>
              <p className="section-sub">Un clic pour ouvrir la fiche et cuisiner tout de suite</p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => setSosOffset((n) => n + 3)}
            >
              <RefreshCw size={13} /> Autres idées
            </button>
          </div>
          <div className="grid-cards">
            {expressMeals.map((meal) => (
              <button
                key={meal.id}
                type="button"
                className="card"
                style={{
                  textAlign: 'left',
                  padding: '11px 13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
                onClick={() => onOpenRecipe(meal)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontSize: '1.5rem' }}>{meal.icon || '🍽️'}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="serif" style={{ fontWeight: 600, fontSize: '0.96rem', color: 'var(--ink)' }}>
                      {meal.title}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                      {meal.petit_chef ? '👨‍🍳 Petit Chef possible' : '⚡ Express du soir'}
                    </div>
                  </div>
                </div>
                <span className="pill pill-primary">Ouvrir</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Missions du jour & Bocal d'équipe */}
      <section className="card" aria-label="Missions du jour">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="section-title">Missions du jour</h3>
            <p className="section-sub">
              {doneCount} / {tasks.length} faites aujourd’hui · Toute la famille participe !
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="pill pill-accent">
              ⭐ {jarStars} / {jarGoal}
            </span>
            {onOpenMissionsModal && (
              <button
                type="button"
                className="btn btn-soft btn-xs"
                onClick={() => onOpenMissionsModal('missions')}
                title="Ajouter, modifier ou assigner les missions"
              >
                ✏️ Missions
              </button>
            )}
          </div>
        </div>

        {/* Bocal d'équipe */}
        <div
          className="card-warm"
          style={{ marginBottom: 12, padding: '10px 13px', display: 'flex', flexDirection: 'column', gap: 6 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)' }}>
              🫙 Bocal d’équipe : {jarReward}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                {jarStars >= jarGoal ? '🎉 Objectif atteint !' : `Plus que ${jarGoal - jarStars} ★`}
              </span>
              {onOpenMissionsModal && (
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => onOpenMissionsModal('rewards')}
                >
                  🎁 Récompenses
                </button>
              )}
            </div>
          </div>
          <div className="jar-bar" role="progressbar" aria-valuenow={jarStars} aria-valuemin={0} aria-valuemax={jarGoal}>
            <div className="jar-fill" style={{ width: `${jarPercent}%` }} />
          </div>
        </div>

        {/* Liste des missions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {tasks.map((task) => {
            const member = memberById.get(task.assignee);
            return (
              <button
                key={task.id}
                type="button"
                className={`mission-item ${task.doneToday ? 'done' : ''}`}
                onClick={() => handleToggleTask(task)}
              >
                <span className="mission-check" aria-hidden="true">
                  {task.doneToday ? <Check size={16} /> : task.icon || '✨'}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      textDecoration: task.doneToday ? 'line-through' : 'none',
                      color: task.doneToday ? 'var(--primary)' : 'var(--ink)',
                    }}
                  >
                    {task.title}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                    {member && (
                      <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                        {member.emoji} {member.name}
                      </span>
                    )}
                    {task.ageTag && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          padding: '1px 7px',
                          borderRadius: 999,
                          background: 'var(--surface-warm)',
                          color: 'var(--muted)',
                        }}
                      >
                        {task.ageTag}
                      </span>
                    )}
                  </div>
                </div>
                {task.doneToday ? (
                  <span className="pill pill-primary">Bravo !</span>
                ) : (
                  <ChefHat size={16} style={{ color: 'var(--brass)', flexShrink: 0 }} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Routine du soir enfants (repliable) avec chrono brossage 2 min */}
      <section className="card" aria-label="Routine du soir enfants">
        <button
          type="button"
          onClick={() => setRoutineOpen((prev) => !prev)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Moon size={18} style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <div>
              <h3 className="section-title" style={{ fontSize: '1.04rem', margin: 0 }}>
                🌙 Routine du soir ({kidsLabel})
              </h3>
              <p className="section-sub" style={{ margin: '1px 0 0' }}>
                {eveningAllDone
                  ? '🎉 Tous prêts pour un beau dodo !'
                  : `${eveningDoneCount} / ${eveningSteps.length} étapes · Chrono dents ${formatTimer(eveningTimerSec)} inclus`}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`pill ${eveningAllDone ? 'pill-primary' : 'pill-brass'}`}>
              {eveningDoneCount}/{eveningSteps.length}
            </span>
            {routineOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </button>

        {routineOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            {/* Chrono ludique brossage de dents + accès paramétrage du rituel */}
            <div
              className="card-warm"
              style={{
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--primary)' }}>
                  🪥 Chrono brossage de dents :{' '}
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: '1.02rem' }}>
                    {formatTimer(displayBrushSec)}
                  </span>
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                  {displayBrushSec === 0
                    ? '✨ Bravo les champions, dents toutes propres !'
                    : `${formatTimer(eveningTimerSec)} pour des dents qui brillent`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-xs ${brushRunning ? 'btn-accent' : 'btn-primary'}`}
                  onClick={() => {
                    if (displayBrushSec === 0) setBrushSec(eveningTimerSec);
                    setBrushRunning((r) => !r);
                  }}
                >
                  <Play size={13} />
                  <span>
                    {brushRunning
                      ? 'Pause'
                      : displayBrushSec < eveningTimerSec && displayBrushSec > 0
                        ? 'Reprendre'
                        : `Lancer ${formatTimer(eveningTimerSec)}`}
                  </span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => {
                    setBrushRunning(false);
                    setBrushSec(null);
                  }}
                  aria-label="Réinitialiser le chrono"
                >
                  <RotateCcw size={13} />
                </button>
                {onOpenMissionsModal && (
                  <button
                    type="button"
                    className="btn btn-soft btn-xs"
                    onClick={() => onOpenMissionsModal('evening')}
                  >
                    ✏️ Paramétrer
                  </button>
                )}
              </div>
            </div>

            {/* Étapes visuelles à cocher */}
            <div className="grid-2">
              {eveningSteps.map((st) => {
                const isDone = eveningDone[st.id];
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`mission-item ${isDone ? 'done' : ''}`}
                    style={{ padding: '10px 12px' }}
                    onClick={() => handleToggleEveningStep(st.id)}
                  >
                    <span className="mission-check" aria-hidden="true">
                      {isDone ? <Check size={16} /> : st.icon}
                    </span>
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: '0.88rem',
                        textDecoration: isDone ? 'line-through' : 'none',
                        color: isDone ? 'var(--primary)' : 'var(--ink)',
                      }}
                    >
                      {st.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {eveningAllDone && (
              <div
                className="card-warm"
                style={{
                  textAlign: 'center',
                  fontSize: '0.86rem',
                  fontWeight: 600,
                  color: 'var(--primary)',
                  borderColor: 'var(--brass)',
                }}
              >
                🌟 Routine du soir réussie ! Bonne nuit {kidsLabel} !
              </div>
            )}
          </div>
        )}
      </section>

      {/* Potager Collectif & Maison Zinzine + Badges d'Attitude */}
      {onAwardAttitudeBadge && (() => {
        const garden = state.kidsGarden || { waterDrops: 2, album: [], badges: [] };
        const drops = garden.waterDrops ?? 2;
        return (
          <section className="card" aria-label="Potager collectif et Maison Zinzine" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="section-head">
              <div>
                <h3 className="section-title" style={{ fontSize: '1.05rem', margin: 0 }}>
                  🏡 Maison Zinzine &amp; Badges d’attitude
                </h3>
                <p className="section-sub" style={{ margin: '2px 0 0' }}>
                  💧 {drops} goutte{drops > 1 ? 's' : ''} magique{drops > 1 ? 's' : ''} (coopération {kidsLabel})
                </p>
              </div>
              <span className="pill pill-primary" style={{ fontSize: '0.75rem' }}>
                📒 {garden.album?.length || 0} fiches
              </span>
            </div>

            <MaisonZinzineGarden
              gardenState={garden}
              onUpdateGarden={onUpdateGarden}
              driveFolderId={state.settings?.driveFolderId || ''}
              compact
              onOpenFullModal={() => setGardenModalOpen(true)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--muted)' }}>
                🏅 Attribuer un Badge d’Attitude (réservé aux parents · +1 💧) :
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ATTITUDE_BADGES.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="chip"
                    style={{ fontSize: '0.76rem', padding: '5px 10px' }}
                    title={b.desc}
                    onClick={() => {
                      onAwardAttitudeBadge(b.id);
                      onTriggerMascot?.('celebrate');
                    }}
                  >
                    <span>{b.emoji} {b.title}</span>
                    <span style={{ opacity: 0.7 }}>+1💧</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Modale plein écran interactive de la Maison Zinzine depuis Aujourd'hui */}
      {gardenModalOpen && (
        <div className="modal-backdrop" onClick={() => setGardenModalOpen(false)}>
          <div
            className="modal-sheet"
            style={{ maxWidth: 820, maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h2 className="serif" style={{ margin: 0, fontSize: '1.2rem', color: 'var(--primary)' }}>
                  🏡 Le Potager Collectif &amp; la Maison Zinzine
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Touchez la scène pour déclencher les gags ou ouvrez l’Atelier Magique !
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setGardenModalOpen(false)}
                aria-label="Fermer"
              >
                <X size={20} />
              </button>
            </div>
            <MaisonZinzineGarden
              gardenState={state.kidsGarden}
              onUpdateGarden={onUpdateGarden}
              driveFolderId={state.settings?.driveFolderId || ''}
              isParentContext
            />
          </div>
        </div>
      )}
    </div>
  );
}
