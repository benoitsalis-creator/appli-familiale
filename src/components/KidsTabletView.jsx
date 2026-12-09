import { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Play, RotateCcw, Sparkles, Volume2, X } from 'lucide-react';
import {
  ATTITUDE_BADGES,
  DEFAULT_EVENING_STEPS,
  formatKidsNames,
  getFamilyMembers,
  getKidsMembers,
  SENSATION_STICKERS,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import {
  getSlotSelectedVariants,
  getTodaySlotKey,
  getTomorrowSlotKey,
  speakMealFrench,
} from '../engine/mealEngine';
import { MaisonZinzineGarden } from './MaisonZinzineGarden';

const PARENT_CHALLENGES = [
  { q: '7 × 4', a: '28' },
  { q: '8 × 3', a: '24' },
  { q: '6 × 7', a: '42' },
  { q: '9 × 4', a: '36' },
  { q: '8 × 6', a: '48' },
  { q: '7 × 5', a: '35' },
];

const RATING_CHOICES = [
  { val: 3, emoji: '😍', label: 'J’adore !' },
  { val: 2, emoji: '🙂', label: 'Bien' },
  { val: 1, emoji: '🌱', label: 'Plus grand !' },
];

export function KidsTabletView({
  state,
  todayWeek,
  motifBg,
  onToggleMission,
  onRateRecipe,
  onAddCriticSticker,
  onUpdateGarden,
  onTriggerMascot,
  onOpenMascotGallery,
  onExitKidsMode,
}) {
  const members = useMemo(() => getFamilyMembers(state.familyMembers), [state.familyMembers]);
  const kidsMembers = useMemo(() => getKidsMembers(members), [members]);
  const kidIds = useMemo(() => new Set(kidsMembers.map((k) => k.id)), [kidsMembers]);
  const kidsLabel = formatKidsNames(members);

  const eveningSteps =
    state.responsibilities?.eveningSteps && state.responsibilities.eveningSteps.length > 0
      ? state.responsibilities.eveningSteps
      : DEFAULT_EVENING_STEPS;
  const eveningTimerSec = state.responsibilities?.eveningTimerSec ?? 120;

  const [eveningDone, setEveningDone] = useState({});
  const [brushSec, setBrushSec] = useState(null);
  const [brushRunning, setBrushRunning] = useState(false);
  const displayBrushSec = brushSec ?? eveningTimerSec;

  // Verrou parental (petite multiplication pour sortir du mode enfants)
  const [unlockModal, setUnlockModal] = useState(null);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState(false);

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
          speakMealFrench('Bravo les champions ! Les dents sont toutes propres !');
          return 0;
        }
        return cur - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brushRunning, eveningTimerSec]);

  const [todayKey] = useState(() => getTodaySlotKey());
  const [tomorrowKey] = useState(() => getTomorrowSlotKey());

  const byId = useMemo(
    () => new Map((state.recipes || []).map((r) => [r.id, r])),
    [state.recipes]
  );
  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const slots = todayWeek?.slots || state.week?.slots || [];
  const todayMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === todayKey) || { label: 'Aujourd’hui' };
  const todaySlot = slots.find((s) => s.key === todayKey) || {};
  const isDiscovery = todaySlot.specialType === 'decouverte' && Boolean(todaySlot.discoveryRecipe);
  const todayRecipe = isDiscovery
    ? todaySlot.discoveryRecipe
    : !todaySlot.specialType && todaySlot.recipeId
      ? byId.get(todaySlot.recipeId)
      : null;
  const todaySide = todaySlot.sideId ? byId.get(todaySlot.sideId) : null;
  const todayDessert = todaySlot.dessertId ? byId.get(todaySlot.dessertId) : null;
  const todayVariants = todayRecipe ? getSlotSelectedVariants(todayRecipe, todaySlot) : null;
  const kidsVariantLabel =
    todayVariants?.mode === 'split'
      ? todayVariants.kids?.label || todayVariants.parents?.label || ''
      : todayVariants?.family?.label || '';
  const todayChef = todaySlot.petitChef ? memberById.get(todaySlot.petitChef) : null;

  const tomorrowMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === tomorrowKey) || { label: 'Demain' };
  const tomorrowSlot = slots.find((s) => s.key === tomorrowKey) || {};
  const tomorrowRecipe =
    tomorrowSlot.specialType === 'decouverte'
      ? tomorrowSlot.discoveryRecipe
      : !tomorrowSlot.specialType && tomorrowSlot.recipeId
        ? byId.get(tomorrowSlot.recipeId)
        : null;

  const kidsTasks = (state.responsibilities?.tasks || []).filter((t) => kidIds.has(t.assignee));
  const jarStars = state.responsibilities?.jarStars ?? 0;
  const jarGoal = Math.max(1, state.responsibilities?.jarGoal ?? 12);
  const jarReward = state.responsibilities?.jarReward || 'Moment spécial en famille';
  const jarPercent = Math.min(100, Math.round((jarStars / jarGoal) * 100));

  const eveningDoneCount = eveningSteps.filter((s) => eveningDone[s.id]).length;
  const eveningAllDone = eveningDoneCount === eveningSteps.length;
  const brushPercent = Math.round(((eveningTimerSec - displayBrushSec) / Math.max(1, eveningTimerSec)) * 100);

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const todayTitle = todayRecipe
    ? todayRecipe.title
    : todaySlot.specialType === 'restes'
      ? 'Restes & Anti-gaspi'
      : todaySlot.specialType === 'exterieur'
        ? 'Repas dehors ou invités !'
        : 'Surprise de Papa & Maman';

  const todayIcon = todayRecipe
    ? todayRecipe.icon || '🍽️'
    : todaySlot.specialType === 'restes'
      ? '♻️'
      : todaySlot.specialType === 'exterieur'
        ? '🥂'
        : '🍽️';

  const handleOpenUnlock = () => {
    const pick = PARENT_CHALLENGES[Math.floor(Math.random() * PARENT_CHALLENGES.length)];
    setUnlockModal(pick);
    setUnlockInput('');
    setUnlockError(false);
  };

  const handleSubmitUnlock = (e) => {
    e.preventDefault();
    if (!unlockModal) return;
    if (unlockInput.trim() === unlockModal.a) {
      setUnlockModal(null);
      onExitKidsMode?.();
    } else {
      setUnlockError(true);
    }
  };

  const handleToggleEvening = (stepId) => {
    setEveningDone((prev) => {
      const next = { ...prev, [stepId]: !prev[stepId] };
      const allNow = eveningSteps.every((s) => next[s.id]);
      if (allNow && !eveningAllDone) {
        onTriggerMascot?.('celebrate');
        speakMealFrench(`Bravo ${kidsLabel.replace('&', 'et')} ! Tout est prêt pour un gros dodo !`);
      }
      return next;
    });
  };

  const handleKidVote = (memberId, val) => {
    if (!todayRecipe?.id || isDiscovery) return;
    onRateRecipe?.(todayRecipe.id, memberId, val);
    if (val === 3) {
      onTriggerMascot?.('celebrate');
    }
  };

  return (
    <div className="app-shell" style={{ paddingBottom: 28 }}>
      {/* En-tête Enfants avec verrou parental discret */}
      <header className="app-header">
        <div className="motif-strip" style={{ backgroundImage: motifBg }} />
        <div className="header-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">🦕</div>
            <div>
              <h1 className="brand-title serif">Coin de {kidsLabel}</h1>
              <span className="brand-sub">Tablette Enfants · Repas, Coucher &amp; Rigolades</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={handleOpenUnlock}
            title="Accès réservé aux parents"
          >
            <Lock size={14} />
            <span>Parents</span>
          </button>
        </div>
      </header>

      <main className="app-main" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* 1. Théâtre Papa & Maman (gros boutons rigolos en haut) */}
        <section
          className="card"
          style={{
            background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface-warm) 100%)',
            borderColor: 'var(--brass)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', color: 'var(--primary)' }}>
                🤡 Papa &amp; Maman font les clowns !
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.88rem', color: 'var(--muted)' }}>
                34 animations rigolotes en solo ou en duo
              </p>
            </div>
            <span className="pill pill-brass" style={{ fontSize: '0.82rem' }}>
              🎭 Spectacle
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <button
              type="button"
              className="btn btn-accent"
              style={{ padding: '16px 18px', fontSize: '1.05rem', borderRadius: 16 }}
              onClick={() => onTriggerMascot?.('random')}
            >
              <Sparkles size={20} />
              <span>Lancer un gag surprise !</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '16px 18px', fontSize: '1.05rem', borderRadius: 16 }}
              onClick={onOpenMascotGallery}
            >
              <span>🎬 Choisir parmi les 34 gags</span>
            </button>
          </div>
        </section>

        {/* 2. Au menu aujourd'hui (LECTURE SEULE — impossible de modifier les plats !) */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span className="pill pill-primary" style={{ fontSize: '0.84rem' }}>
              🍽️ Au menu · {todayMeta.label}
            </span>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() =>
                speakMealFrench(
                  `Au menu ${todayMeta.label} : ${todayTitle}${
                    kidsVariantLabel ? `, version ${kidsVariantLabel}` : ''
                  }${
                    todaySide ? `, avec ${todaySide.title}` : ''
                  }${
                    todayDessert ? `, et en dessert : ${todayDessert.title}` : ''
                  }${todayChef ? `. Le Petit Chef est ${todayChef.name} !` : ''}`
                )
              }
            >
              <Volume2 size={16} />
              <span>Écouter le menu</span>
            </button>
          </div>

          <div
            className="card-warm"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              padding: '16px 18px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '3.4rem', lineHeight: 1 }}>{todayIcon}</span>
            <div style={{ flex: 1, minWidth: 180 }}>
              <div className="serif" style={{ fontSize: '1.55rem', fontWeight: 600, color: 'var(--ink)', lineHeight: 1.2 }}>
                {todayTitle}
              </div>
              {kidsVariantLabel && (
                <div style={{ marginTop: 6 }}>
                  <span className="pill pill-brass" style={{ fontSize: '0.86rem', padding: '4px 10px' }}>
                    🦕🦊 Pour vous : <strong>{kidsVariantLabel}</strong>
                  </span>
                </div>
              )}
              {todaySide && (
                <div style={{ fontSize: '0.95rem', color: 'var(--muted)', marginTop: 4 }}>
                  + {todaySide.icon || '🍚'} {todaySide.title}
                </div>
              )}
              {todayDessert && (
                <div style={{ fontSize: '0.92rem', color: 'var(--primary)', marginTop: 3, fontWeight: 600 }}>
                  🍰 Dessert : {todayDessert.title}
                </div>
              )}
              {todayChef && (
                <div style={{ marginTop: 8 }}>
                  <span className="pill pill-accent" style={{ fontSize: '0.88rem', padding: '5px 12px' }}>
                    👨‍🍳 Petit Chef : <strong>{todayChef.emoji} {todayChef.name}</strong> !
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Vote rigolo réservé aux enfants (sans pouvoir changer le repas) */}
          {todayRecipe && !isDiscovery && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {kidsMembers.map((kid) => {
                const currentVal = todayRecipe.ratings?.[kid.id] || null;
                return (
                  <div
                    key={kid.id}
                    className="card-warm"
                    style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--primary)' }}>
                      {kid.emoji} L’avis de {kid.name} :
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      {RATING_CHOICES.map((ch) => {
                        const active = currentVal === ch.val;
                        return (
                          <button
                            key={ch.val}
                            type="button"
                            onClick={() => handleKidVote(kid.id, ch.val)}
                            style={{
                              padding: '10px 4px',
                              borderRadius: 12,
                              background: active ? 'var(--primary)' : 'var(--surface)',
                              color: active ? '#FAF7F2' : 'var(--ink)',
                              border: `1.5px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 2,
                              fontSize: '0.74rem',
                              fontWeight: 600,
                            }}
                          >
                            <span style={{ fontSize: '1.5rem', lineHeight: 1.1 }}>{ch.emoji}</span>
                            <span>{ch.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    {onAddCriticSticker && (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', paddingTop: 2 }}>
                        {SENSATION_STICKERS.slice(0, 5).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className="chip"
                            style={{ fontSize: '0.72rem', padding: '3px 7px' }}
                            onClick={() => {
                              onAddCriticSticker(todayRecipe, kid.id, st.id);
                              onTriggerMascot?.('celebrate');
                            }}
                          >
                            {st.emoji} {st.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tomorrowRecipe && (
            <div style={{ fontSize: '0.88rem', color: 'var(--muted)', padding: '2px 4px' }}>
              👀 <strong>{tomorrowMeta.label} :</strong> {tomorrowRecipe.icon || '🍽️'} {tomorrowRecipe.title}
            </div>
          )}
        </section>

        {/* 3. Aide au coucher — Routine du soir géante + Minuteur Brossage 2 min */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', color: 'var(--primary)' }}>
                🌙 Routine du soir
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.88rem', color: 'var(--muted)' }}>
                Touchez chaque grande carte quand c’est fait !
              </p>
            </div>
            <span className={`pill ${eveningAllDone ? 'pill-primary' : 'pill-accent'}`} style={{ fontSize: '0.9rem' }}>
              {eveningDoneCount} / {eveningSteps.length} ⭐
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {eveningSteps.map((st) => {
              const done = Boolean(eveningDone[st.id]);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleToggleEvening(st.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '16px 16px',
                    borderRadius: 18,
                    textAlign: 'left',
                    background: done ? 'var(--primary)' : 'var(--surface-warm)',
                    color: done ? '#FAF7F2' : 'var(--ink)',
                    border: `2px solid ${done ? 'var(--primary)' : 'var(--border)'}`,
                    boxShadow: done ? 'var(--shadow-sm)' : 'none',
                    transition: 'transform 120ms ease, background 180ms ease',
                  }}
                >
                  <span style={{ fontSize: '2.3rem', lineHeight: 1 }}>{st.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{st.label}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>{st.sub}</div>
                  </div>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: done ? 'rgba(255,255,255,0.22)' : 'var(--surface)',
                      border: `2px solid ${done ? '#FAF7F2' : 'var(--border-strong)'}`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {done && <Check size={20} />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Minuteur géant Brossage de dents */}
          <div
            className="card-warm"
            style={{
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '2rem' }}>🪥</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--primary)' }}>
                    Chrono Brossage de dents
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    En haut, en bas, devant, derrière… jusqu’à 0:00 !
                  </div>
                </div>
              </div>

              <div
                className="serif"
                style={{
                  fontSize: '2.1rem',
                  fontWeight: 700,
                  color: displayBrushSec === 0 ? 'var(--primary)' : 'var(--terracotta)',
                  minWidth: 88,
                  textAlign: 'center',
                }}
              >
                {formatTimer(displayBrushSec)}
              </div>
            </div>

            <div style={{ height: 14, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${brushPercent}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: 'var(--primary)',
                  transition: 'width 400ms linear',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn ${brushRunning ? 'btn-accent' : 'btn-primary'}`}
                style={{ flex: 1, padding: '12px 16px', fontSize: '1rem' }}
                onClick={() => {
                  if (displayBrushSec === 0) setBrushSec(eveningTimerSec);
                  setBrushRunning((v) => !v);
                }}
              >
                <Play size={18} />
                <span>
                  {brushRunning
                    ? 'Pause'
                    : displayBrushSec === 0
                      ? `Rejouer (${formatTimer(eveningTimerSec)})`
                      : `C’est parti ! (${formatTimer(eveningTimerSec)})`}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '12px 14px' }}
                onClick={() => {
                  setBrushRunning(false);
                  setBrushSec(null);
                }}
              >
                <RotateCcw size={18} />
                <span>{formatTimer(eveningTimerSec)}</span>
              </button>
            </div>
          </div>

          {eveningAllDone && (
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 16,
                background: 'var(--primary)',
                color: '#FAF7F2',
                textAlign: 'center',
                fontSize: '1.1rem',
                fontWeight: 700,
              }}
            >
              🌟 Bravo {kidsLabel} ! Tout est fait — très belle nuit ! 🌙
            </div>
          )}
        </section>

        {/* 4. Missions des enfants + Bocal d'équipe */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.3rem', color: 'var(--primary)' }}>
                ⭐ Nos missions &amp; Le Bocal d’équipe
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: 'var(--muted)' }}>
                Récompense : <strong>{jarReward}</strong>
              </p>
            </div>
            <span className="pill pill-brass" style={{ fontSize: '0.95rem', padding: '5px 12px' }}>
              ★ {jarStars} / {jarGoal}
            </span>
          </div>

          <div style={{ height: 16, borderRadius: 999, background: 'var(--surface-warm)', border: '1px solid var(--border)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${jarPercent}%`,
                height: '100%',
                borderRadius: 999,
                background: 'linear-gradient(90deg, var(--brass), var(--terracotta))',
                transition: 'width 300ms ease',
              }}
            />
          </div>

          {kidsTasks.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>
              Aucune mission enfant prévue aujourd’hui !
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {kidsTasks.map((task) => {
                const who = memberById.get(task.assignee);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onToggleMission?.(task.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '14px 15px',
                      borderRadius: 16,
                      textAlign: 'left',
                      background: task.doneToday ? 'var(--primary)' : 'var(--bg)',
                      color: task.doneToday ? '#FAF7F2' : 'var(--ink)',
                      border: `2px solid ${task.doneToday ? 'var(--primary)' : 'var(--border)'}`,
                    }}
                  >
                    <span style={{ fontSize: '1.9rem', lineHeight: 1 }}>{task.icon || '⭐'}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.98rem', fontWeight: 700 }}>{task.title}</div>
                      {who && (
                        <div style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                          {who.emoji} {who.name}
                        </div>
                      )}
                    </div>
                    <span
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: '50%',
                        background: task.doneToday ? 'rgba(255,255,255,0.22)' : 'var(--surface)',
                        border: `2px solid ${task.doneToday ? '#FAF7F2' : 'var(--border-strong)'}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {task.doneToday && <Check size={17} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 5. Potager Collectif & Maison Zinzine (100 % coopératif) + Badges d'Attitude + Album du Petit Critique */}
        {(() => {
          const garden = state.kidsGarden || { waterDrops: 2, album: [], badges: [] };
          return (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <h2 className="serif" style={{ margin: 0, fontSize: '1.35rem', color: 'var(--primary)' }}>
                  🏡 Le Potager Collectif &amp; la Maison Zinzine
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--muted)' }}>
                  Touchez le jardin pour rigoler, ou ouvrez l’Atelier Magique avec vos Gouttes Magiques !
                </p>
              </div>

              <MaisonZinzineGarden
                gardenState={garden}
                onUpdateGarden={onUpdateGarden}
                driveFolderId={state.settings?.driveFolderId || ''}
              />

              {/* 4 Badges d'Attitude (lecture seule côté enfants — attribués uniquement par les parents !) */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--primary)' }}>
                    🏅 Nos Badges d’Attitude
                  </span>
                  <span className="pill" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                    🔒 Attribués par Papa ou Maman (+1 💧)
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
                  {ATTITUDE_BADGES.map((b) => {
                    const count = (garden.badges || []).filter((x) => x.badgeId === b.id).length;
                    return (
                      <div
                        key={b.id}
                        className="card-warm"
                        style={{
                          padding: '11px 12px',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          border: `1.5px solid ${count > 0 ? 'var(--brass)' : 'var(--border)'}`,
                          opacity: count > 0 ? 1 : 0.78,
                        }}
                      >
                        <span style={{ fontSize: '1.8rem', lineHeight: 1 }}>{b.emoji}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink)' }}>
                            {b.title}{' '}
                            {count > 0 ? (
                              <span className="pill pill-primary" style={{ fontSize: '0.72rem', padding: '1px 7px', marginLeft: 4 }}>
                                ×{count}
                              </span>
                            ) : (
                              <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 500 }}>· À gagner</span>
                            )}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', lineHeight: 1.3 }}>{b.desc}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Album du Petit Critique */}
              {(garden.album || []).length > 0 && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--primary)', marginBottom: 8 }}>
                    📒 Album du « Petit Critique » ({garden.album.length} fiche{garden.album.length > 1 ? 's' : ''})
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8 }}>
                    {garden.album.slice(0, 8).map((entry) => {
                      const kid = memberById.get(entry.childId);
                      const stickerMeta = SENSATION_STICKERS.find((s) => s.id === entry.stickerId);
                      return (
                        <div
                          key={entry.id}
                          className="card-warm"
                          style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4 }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.88rem' }}>
                            <span>{entry.icon || '🍽️'}</span>
                            <span>{entry.title}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: '0.76rem' }}>
                            {kid && (
                              <span className="pill" style={{ padding: '2px 7px', fontSize: '0.72rem' }}>
                                {kid.emoji} {kid.name}
                              </span>
                            )}
                            {stickerMeta && (
                              <span className="pill pill-accent" style={{ padding: '2px 7px', fontSize: '0.72rem' }}>
                                {stickerMeta.emoji} {stickerMeta.label}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          );
        })()}
      </main>

      {/* Modale de déverrouillage parental */}
      {unlockModal && (
        <div className="modal-backdrop" onClick={() => setUnlockModal(null)}>
          <div className="modal-sheet" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 className="serif" style={{ margin: 0, fontSize: '1.15rem', color: 'var(--primary)' }}>
                  🔒 Accès Parents
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
                  Résolvez ce petit calcul pour quitter le Mode Tablette Enfants.
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setUnlockModal(null)} aria-label="Fermer">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitUnlock} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div
                className="card-warm"
                style={{ textAlign: 'center', fontSize: '1.5rem', fontWeight: 700, color: 'var(--primary)' }}
              >
                {unlockModal.q} = ?
              </div>
              <input
                type="number"
                inputMode="numeric"
                className="input"
                placeholder="Votre réponse…"
                value={unlockInput}
                onChange={(e) => {
                  setUnlockInput(e.target.value);
                  setUnlockError(false);
                }}
                autoFocus
              />
              {unlockError && (
                <div style={{ fontSize: '0.82rem', color: 'var(--terracotta)', fontWeight: 600 }}>
                  Oups, essayez encore !
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => setUnlockModal(null)}>
                  Rester en mode enfants
                </button>
                <button type="submit" className="btn btn-primary">
                  Déverrouiller
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
