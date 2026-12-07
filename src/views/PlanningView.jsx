import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Unlock,
} from 'lucide-react';
import {
  ageTagForMember,
  formatMemberLabel,
  getFamilyMembers,
  getKidsMembers,
  PLANNING_DAYS,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import {
  VEGGIE_LEVELS,
  computeTasteEquity,
  computeWeekVeggieStats,
  estimateVeggieScore,
  formatWeekRange,
  getWeekRelativeLabel,
  isMainDish,
  normalizeRecipeRole,
  shiftWeekKey,
} from '../engine/mealEngine';

const EMPTY_LIST = [];

export function PlanningView({
  state,
  activeWeek,
  selectedWeekKey,
  currentWeekKey,
  programmedWeekKeys = EMPTY_LIST,
  onSelectWeekKey,
  onDrawWeek,
  onUpdateSlot,
  onSwapSlots,
  onOpenWheel,
  onOpenRecipe,
  onAdoptDiscovery,
  onGenerateShopping,
  onOpenPrintA4,
  onSyncCalendar,
  onRotateMissions,
  onAddTask,
  onOpenSundayWizard,
  onOpenMissionsModal,
  onTriggerMascot,
}) {
  const members = useMemo(() => getFamilyMembers(state.familyMembers), [state.familyMembers]);
  const kids = useMemo(() => getKidsMembers(members), [members]);
  const rotationLabel =
    kids.length >= 2 ? `${kids[0].name} ↔ ${kids[1].name}` : 'Rotation enfants';

  const [includeDiscovery, setIncludeDiscovery] = useState(true);
  const [swapSourceKey, setSwapSourceKey] = useState(null);
  const [openExtrasBySlot, setOpenExtrasBySlot] = useState({});
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState(() => kids[0]?.id || 'enfant1');

  const recipes = state.recipes || EMPTY_LIST;
  const weekObj = activeWeek || state.week;
  const slots = weekObj?.slots || EMPTY_LIST;

  const planningDayLabel =
    PLANNING_DAYS.find((d) => d.id === (state.settings?.planningDay ?? 3))?.label || 'Mercredi';
  const nextWeekKey = shiftWeekKey(currentWeekKey, 1);
  const relativeLabel = getWeekRelativeLabel(selectedWeekKey, currentWeekKey);
  const isCurrentWeek = selectedWeekKey === currentWeekKey;
  const plannedCount = slots.filter((s) => s.recipeId || s.specialType).length;

  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const mainRecipes = useMemo(
    () =>
      recipes
        .filter((r) => isMainDish(r))
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [recipes]
  );

  const sideRecipes = useMemo(
    () =>
      recipes
        .filter((r) => {
          const nr = normalizeRecipeRole(r);
          return nr === 'accompagnement' || nr === 'entree';
        })
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [recipes]
  );

  const starterRecipes = useMemo(
    () =>
      recipes
        .filter((r) => normalizeRecipeRole(r) === 'entree')
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [recipes]
  );

  const dessertRecipes = useMemo(
    () =>
      recipes
        .filter((r) => normalizeRecipeRole(r) === 'dessert')
        .slice()
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [recipes]
  );

  const equity = useMemo(() => computeTasteEquity(slots, recipes, members), [slots, recipes, members]);
  const veggieStats = useMemo(() => computeWeekVeggieStats(slots, recipes), [slots, recipes]);

  const handleDrawClick = () => {
    setSwapSourceKey(null);
    onDrawWeek({ includeDiscovery });
    onTriggerMascot?.('celebrate');
  };

  const handleSwapClick = (slotKey) => {
    if (!swapSourceKey) {
      setSwapSourceKey(slotKey);
      return;
    }
    if (swapSourceKey === slotKey) {
      setSwapSourceKey(null);
      return;
    }
    onSwapSlots(swapSourceKey, slotKey);
    setSwapSourceKey(null);
  };

  const handleManualSelect = (slotKey, value) => {
    if (value === '__restes__') {
      onUpdateSlot(slotKey, {
        recipeId: null,
        specialType: 'restes',
        discoveryRecipe: null,
        variantFamily: null,
        variantParents: null,
        variantKids: null,
      });
    } else if (value === '__exterieur__') {
      onUpdateSlot(slotKey, {
        recipeId: null,
        specialType: 'exterieur',
        discoveryRecipe: null,
        variantFamily: null,
        variantParents: null,
        variantKids: null,
      });
    } else if (!value) {
      onUpdateSlot(slotKey, {
        recipeId: null,
        specialType: null,
        discoveryRecipe: null,
        variantFamily: null,
        variantParents: null,
        variantKids: null,
      });
    } else {
      const chosen = byId.get(value);
      const firstPrefSide =
        chosen?.preferredSideIds?.find((sid) => byId.has(sid)) || null;
      onUpdateSlot(slotKey, {
        recipeId: value,
        specialType: null,
        discoveryRecipe: null,
        sideId: firstPrefSide,
        variantMode: 'tous',
        variantFamily: null,
        variantParents: null,
        variantKids: null,
      });
    }
  };

  const handleAddTaskSubmit = (e) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const assigneeMeta = memberById.get(newTaskAssignee);
    onAddTask({
      title: trimmed,
      assignee: newTaskAssignee,
      icon: assigneeMeta?.emoji || '✨',
      ageTag: ageTagForMember(newTaskAssignee, members),
    });
    setNewTaskTitle('');
  };

  const tasks = state.responsibilities?.tasks || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Navigation Multi-Semaines (passées, en cours & anticipation semaine suivante) */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => onSelectWeekKey?.(shiftWeekKey(selectedWeekKey, -1))}
          >
            <ChevronLeft size={15} /> Sem. préc.
          </button>

          <div style={{ textAlign: 'center', flex: 1, minWidth: 190 }}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
              <span className={`pill ${isCurrentWeek ? 'pill-primary' : 'pill-accent'}`} style={{ fontSize: '0.72rem' }}>
                {relativeLabel}
              </span>
              <span className="pill" style={{ fontSize: '0.72rem' }}>
                {plannedCount}/10 repas prévus
              </span>
            </div>
            <h2 className="section-title" style={{ fontSize: '1.22rem', margin: 0 }}>
              {weekObj?.mondayIso ? formatWeekRange(weekObj.mondayIso) : formatWeekRange(selectedWeekKey)}
            </h2>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => onSelectWeekKey?.(shiftWeekKey(selectedWeekKey, 1))}
          >
            Sem. suiv. <ChevronRight size={15} />
          </button>
        </div>

        {/* Accès direct : Cette semaine, Semaine prochaine (anticipation courses) + semaines programmées */}
        <div className="chip-bar">
          <button
            type="button"
            className={`chip ${selectedWeekKey === currentWeekKey ? 'active' : ''}`}
            onClick={() => onSelectWeekKey?.(currentWeekKey)}
          >
            📅 Cette semaine
          </button>
          <button
            type="button"
            className={`chip ${selectedWeekKey === nextWeekKey ? 'active' : ''}`}
            onClick={() => onSelectWeekKey?.(nextWeekKey)}
          >
            🚀 Semaine prochaine (+1)
            {programmedWeekKeys.includes(nextWeekKey) ? ' ✓' : ''}
          </button>
          {programmedWeekKeys
            .filter((k) => k !== currentWeekKey && k !== nextWeekKey)
            .map((k) => (
              <button
                key={k}
                type="button"
                className={`chip ${selectedWeekKey === k ? 'active' : ''}`}
                onClick={() => onSelectWeekKey?.(k)}
              >
                ✓ {formatWeekRange(k).replace('Semaine ', '')}
              </button>
            ))}
        </div>

        <div className="section-head" style={{ marginBottom: 2 }}>
          <p className="section-sub" style={{ margin: 0 }}>
            Anticipez la semaine suivante dès le {planningDayLabel.toLowerCase()} pour vos courses !
          </p>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              fontSize: '0.82rem',
              padding: '5px 10px',
              borderRadius: 999,
              background: includeDiscovery ? 'var(--accent-soft)' : 'var(--surface-warm)',
              border: '1px solid var(--border)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={includeDiscovery}
              onChange={(e) => setIncludeDiscovery(e.target.checked)}
              style={{ accentColor: 'var(--primary)' }}
            />
            <span>1 case ✨ Découverte</span>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {onOpenSundayWizard && (
            <button type="button" className="btn btn-primary" onClick={onOpenSundayWizard}>
              ✨ Rituel Planning ({planningDayLabel})
            </button>
          )}
          <button type="button" className="btn btn-soft" onClick={handleDrawClick}>
            🎲 Tirer la semaine
          </button>
          <button type="button" className="btn btn-accent" onClick={onGenerateShopping}>
            <ShoppingCart size={16} />
            🛒 Générer courses
          </button>
          <button type="button" className="btn btn-outline" onClick={onOpenPrintA4}>
            <Printer size={16} />
            🖨️ A4 Frigo
          </button>
          <button type="button" className="btn btn-outline" onClick={onSyncCalendar}>
            <Calendar size={16} />
            📅 Google Agenda
          </button>
        </div>
      </section>

      {/* Équilibre des envies de la famille */}
      <section className="card" aria-label="Équilibre des envies de la famille">
        <div className="section-head" style={{ marginBottom: 10 }}>
          <div>
            <h3 className="section-title" style={{ fontSize: '1.06rem' }}>
              Équilibre des envies de la famille
            </h3>
            <p className="section-sub">
              Pour que chacun ait ses plats favoris cette semaine, pas seulement la moyenne
            </p>
          </div>
        </div>
        <div className="rating-grid cols-4">
          {members.map((member) => {
            const st = equity[member.id] || { loves: 0, likes: 0, mehs: 0, rated: 0 };
            return (
              <div key={member.id} className="member-rating-box">
                <div className="member-rating-head">
                  <span>
                    {member.emoji} {member.name}
                  </span>
                  {member.age && (
                    <span style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 400 }}>
                      {member.age} ans
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: '0.82rem' }}>
                  <span className="pill pill-accent" style={{ padding: '2px 8px' }}>
                    😍 <strong>{st.loves}</strong>
                  </span>
                  <span className="pill" style={{ padding: '2px 8px' }}>
                    🙂 <strong>{st.likes}</strong>
                  </span>
                  {st.mehs > 0 && (
                    <span style={{ fontSize: '0.74rem', color: 'var(--muted)', alignSelf: 'center' }}>
                      😐 {st.mehs}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {/* Équilibre nutritionnel légumes de la semaine */}
        <div
          className="card-warm"
          style={{
            marginTop: 12,
            padding: '10px 13px',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
              🥦 Équilibre légumes de la semaine
            </span>
            <span
              className={`pill ${
                veggieStats.level === 'top'
                  ? 'pill-primary'
                  : veggieStats.level === 'low'
                    ? 'pill-highlight'
                    : 'pill-accent'
              }`}
              style={{ fontSize: '0.73rem', padding: '2px 8px' }}
            >
              {veggieStats.plannedCount > 0
                ? `${veggieStats.average.toFixed(1)}/3 · ${veggieStats.richCount}/${veggieStats.plannedCount} repas riches`
                : 'En attente de repas'}
            </span>
          </div>
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: 'var(--border)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${veggieStats.percent}%`,
                height: '100%',
                borderRadius: 999,
                background:
                  veggieStats.level === 'low'
                    ? 'var(--terracotta)'
                    : 'var(--primary)',
                transition: 'width 260ms ease',
              }}
            />
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
            {veggieStats.tip}
          </div>
        </div>
      </section>

      {/* Bandeau d'aide lors d'un échange en cours */}
      {swapSourceKey && (
        <div
          className="card-warm"
          style={{
            borderColor: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.86rem', fontWeight: 600 }}>
            🔀 Choisissez maintenant le 2e créneau à échanger avec{' '}
            <strong>{WEEK_SLOTS_TEMPLATE.find((t) => t.key === swapSourceKey)?.label}</strong>
          </span>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={() => setSwapSourceKey(null)}
          >
            Annuler
          </button>
        </div>
      )}

      {/* Les 10 créneaux de la semaine */}
      <section className="grid-cards" aria-label="Repas de la semaine">
        {WEEK_SLOTS_TEMPLATE.map((tpl) => {
          const slot = slots.find((s) => s.key === tpl.key) || { key: tpl.key };
          const isDiscovery = slot.specialType === 'decouverte' && Boolean(slot.discoveryRecipe);
          const recipe = isDiscovery
            ? slot.discoveryRecipe
            : !slot.specialType && slot.recipeId
              ? byId.get(slot.recipeId)
              : null;
          const slotVeggie = recipe ? VEGGIE_LEVELS[estimateVeggieScore(recipe)] : null;
          const isSwapSource = swapSourceKey === tpl.key;
          const selectValue =
            slot.specialType === 'restes'
              ? '__restes__'
              : slot.specialType === 'exterieur'
                ? '__exterieur__'
                : !slot.specialType && slot.recipeId
                  ? slot.recipeId
                  : '';

          return (
            <article
              key={tpl.key}
              className={`slot-card ${isDiscovery ? 'discovery' : ''} ${isSwapSource ? 'swap-source' : ''}`}
            >
              {/* Haut de carte : jour + verrou + badges */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary)' }}>
                    {tpl.label}
                  </span>
                  {slotVeggie && (
                    <span
                      className="pill"
                      style={{ padding: '1px 6px', fontSize: '0.68rem' }}
                      title={`Légumes : ${slotVeggie.label}`}
                    >
                      {slotVeggie.icon} {slotVeggie.short}
                    </span>
                  )}
                  {recipe?.readyMade && (
                    <span
                      className="pill pill-brass"
                      style={{ padding: '1px 6px', fontSize: '0.68rem' }}
                      title="Plat tout fait / surgelé"
                    >
                      🍱
                    </span>
                  )}
                  {isDiscovery && (
                    <span className="pill pill-accent" style={{ padding: '2px 8px', fontSize: '0.72rem' }}>
                      <Sparkles size={11} /> Découverte
                    </span>
                  )}
                  {slot.locked && (
                    <span className="pill pill-brass" style={{ padding: '2px 7px', fontSize: '0.7rem' }}>
                      🔒 Figé
                    </span>
                  )}
                </div>

                {/* Actions compactes : Lock, Roue, Échanger */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className={`btn btn-xs ${slot.locked ? 'btn-soft' : 'btn-outline'}`}
                    title={slot.locked ? 'Déverrouiller ce créneau' : 'Verrouiller ce créneau'}
                    onClick={() => onUpdateSlot(tpl.key, { locked: !slot.locked })}
                  >
                    {slot.locked ? <Lock size={13} /> : <Unlock size={13} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs btn-outline"
                    title="Lancer la roue ou choisir parmi 3 cartes"
                    onClick={() => onOpenWheel(tpl.key)}
                  >
                    🎡
                  </button>
                  <button
                    type="button"
                    className={`btn btn-xs ${isSwapSource ? 'btn-accent' : swapSourceKey ? 'btn-soft' : 'btn-outline'}`}
                    title={swapSourceKey ? 'Échanger avec ce créneau' : 'Échanger avec un autre jour'}
                    onClick={() => handleSwapClick(tpl.key)}
                  >
                    <ArrowLeftRight size={13} />
                    {swapSourceKey && !isSwapSource ? 'Ici' : ''}
                  </button>
                </div>
              </div>

              {/* Titre du repas cliquable */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span style={{ fontSize: '1.6rem', lineHeight: 1 }}>
                  {recipe
                    ? recipe.icon || '🍽️'
                    : slot.specialType === 'restes'
                      ? '♻️'
                      : slot.specialType === 'exterieur'
                        ? '🥂'
                        : '🍽️'}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {recipe ? (
                    <button
                      type="button"
                      onClick={() => onOpenRecipe(recipe, slot)}
                      style={{
                        textAlign: 'left',
                        padding: 0,
                        fontFamily: 'var(--font-serif)',
                        fontSize: '1.05rem',
                        fontWeight: 500,
                        color: 'var(--ink)',
                        lineHeight: 1.25,
                      }}
                    >
                      {recipe.title}
                      {slot.sideId && byId.get(slot.sideId) ? ` + ${byId.get(slot.sideId).title}` : ''}
                    </button>
                  ) : (
                    <div className="serif" style={{ fontSize: '1.02rem', color: 'var(--muted)' }}>
                      {slot.specialType === 'restes'
                        ? 'Restes & Anti-gaspi'
                        : slot.specialType === 'exterieur'
                          ? 'Extérieur / Invités'
                          : 'Libre — à choisir'}
                    </div>
                  )}
                </div>
              </div>

              {/* Bouton adopter si case Découverte */}
              {isDiscovery && (
                <button
                  type="button"
                  className="btn btn-accent btn-xs"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => onAdoptDiscovery(tpl.key)}
                >
                  <Sparkles size={13} /> Adopter dans nos idées
                </button>
              )}

              {/* Sélecteur manuel de plat / Restes / Extérieur */}
              <select
                aria-label={`Choisir un plat pour ${tpl.label}`}
                className="select"
                style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                value={isDiscovery ? '' : selectValue}
                onChange={(e) => handleManualSelect(tpl.key, e.target.value)}
              >
                <option value="">
                  {isDiscovery ? '✨ Découverte en cours (ou choisir autre…)' : '— Choisir un plat —'}
                </option>
                <option value="__restes__">♻️ Restes / Anti-gaspi</option>
                <option value="__exterieur__">🥂 Extérieur / Invités</option>
                {mainRecipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.icon || '🍽️'} {r.title}
                  </option>
                ))}
              </select>

              {/* Sélecteur de Variantes / Garnitures (Famille ou Parents / Enfants) si le plat en possède */}
              {recipe?.variants?.length > 0 && (
                <div
                  className="card-warm"
                  style={{ padding: '7px 9px', display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)' }}>
                      ✨ Garniture / Variante :
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={`chip ${slot.variantMode !== 'split' ? 'active' : ''}`}
                        style={{ padding: '2px 7px', fontSize: '0.68rem' }}
                        onClick={() => onUpdateSlot(tpl.key, { variantMode: 'tous' })}
                      >
                        👨‍👩‍👦‍👦 Tous
                      </button>
                      <button
                        type="button"
                        className={`chip ${slot.variantMode === 'split' ? 'active' : ''}`}
                        style={{ padding: '2px 7px', fontSize: '0.68rem' }}
                        onClick={() => onUpdateSlot(tpl.key, { variantMode: 'split' })}
                      >
                        🌿🦚 / 🦕🦊 Différencié
                      </button>
                    </div>
                  </div>

                  {slot.variantMode === 'split' ? (
                    <div className="grid-2" style={{ gap: 6 }}>
                      <select
                        aria-label={`Version Parents pour ${tpl.label}`}
                        className="select"
                        style={{ padding: '5px 7px', fontSize: '0.74rem' }}
                        value={slot.variantParents || ''}
                        onChange={(e) => onUpdateSlot(tpl.key, { variantParents: e.target.value || null })}
                      >
                        <option value="">🌿🦚 Parents…</option>
                        {recipe.variants.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                      <select
                        aria-label={`Version Enfants pour ${tpl.label}`}
                        className="select"
                        style={{ padding: '5px 7px', fontSize: '0.74rem' }}
                        value={slot.variantKids || ''}
                        onChange={(e) => onUpdateSlot(tpl.key, { variantKids: e.target.value || null })}
                      >
                        <option value="">🦕🦊 Enfants…</option>
                        {recipe.variants.map((v) => (
                          <option key={v.id} value={v.id}>{v.label}</option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <select
                      aria-label={`Garniture famille pour ${tpl.label}`}
                      className="select"
                      style={{ padding: '5px 7px', fontSize: '0.74rem' }}
                      value={slot.variantFamily || ''}
                      onChange={(e) => onUpdateSlot(tpl.key, { variantFamily: e.target.value || null })}
                    >
                      <option value="">— Choisir une garniture / variante —</option>
                      {recipe.variants.map((v) => (
                        <option key={v.id} value={v.id}>{v.label}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Accompagnement (privilégiés en tête !) + Petit Chef */}
              <div className="grid-2" style={{ gap: 6 }}>
                <select
                  aria-label={`Accompagnement pour ${tpl.label}`}
                  className="select"
                  style={{ padding: '6px 8px', fontSize: '0.76rem' }}
                  value={slot.sideId || ''}
                  onChange={(e) => onUpdateSlot(tpl.key, { sideId: e.target.value || null })}
                >
                  <option value="">🍚 Accompagnement…</option>
                  {recipe?.preferredSideIds?.length > 0 && (
                    <optgroup label="⭐ Privilégiés pour ce plat">
                      {recipe.preferredSideIds.map((sid) => {
                        const s = byId.get(sid);
                        if (!s) return null;
                        return (
                          <option key={`pref-${s.id}`} value={s.id}>
                            ⭐ {s.icon || '🍚'} {s.title}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  <optgroup label="Tous les accompagnements">
                    {sideRecipes
                      .filter((s) => !(recipe?.preferredSideIds || []).includes(s.id))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.icon || '🍚'} {s.title}
                        </option>
                      ))}
                  </optgroup>
                </select>

                <select
                  aria-label={`Petit Chef pour ${tpl.label}`}
                  className="select"
                  style={{ padding: '6px 8px', fontSize: '0.76rem' }}
                  value={slot.petitChef || ''}
                  onChange={(e) => onUpdateSlot(tpl.key, { petitChef: e.target.value || null })}
                >
                  <option value="">👨‍🍳 Aucun Petit Chef</option>
                  {kids.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.emoji} {formatMemberLabel(k)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Extras discrets : Entrée, Dessert / Goûter & Convives du soir */}
              {(() => {
                const hasExtras = Boolean(slot.starterId || slot.dessertId || slot.servingsOverride);
                const extrasOpen = Boolean(openExtrasBySlot[tpl.key]) || hasExtras;
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {!extrasOpen ? (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenExtrasBySlot((prev) => ({ ...prev, [tpl.key]: true }))
                        }
                        style={{
                          alignSelf: 'flex-start',
                          fontSize: '0.72rem',
                          color: 'var(--muted)',
                          padding: '2px 0',
                        }}
                      >
                        + Entrée, dessert ou convives…
                      </button>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.72fr', gap: 5 }}>
                        <select
                          aria-label={`Entrée pour ${tpl.label}`}
                          className="select"
                          style={{ padding: '5px 6px', fontSize: '0.72rem' }}
                          value={slot.starterId || ''}
                          onChange={(e) => onUpdateSlot(tpl.key, { starterId: e.target.value || null })}
                        >
                          <option value="">🥗 Entrée…</option>
                          {starterRecipes.map((st) => (
                            <option key={st.id} value={st.id}>{st.title}</option>
                          ))}
                        </select>
                        <select
                          aria-label={`Dessert pour ${tpl.label}`}
                          className="select"
                          style={{ padding: '5px 6px', fontSize: '0.72rem' }}
                          value={slot.dessertId || ''}
                          onChange={(e) => onUpdateSlot(tpl.key, { dessertId: e.target.value || null })}
                        >
                          <option value="">🍰 Dessert…</option>
                          {dessertRecipes.map((d) => (
                            <option key={d.id} value={d.id}>{d.title}</option>
                          ))}
                        </select>
                        <select
                          aria-label={`Convives pour ${tpl.label}`}
                          className="select"
                          style={{ padding: '5px 6px', fontSize: '0.72rem' }}
                          value={slot.servingsOverride || ''}
                          onChange={(e) =>
                            onUpdateSlot(tpl.key, {
                              servingsOverride: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                        >
                          <option value="">👥 {recipe?.servings || 4} p.</option>
                          {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                            <option key={n} value={n}>👥 {n} p.</option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })()}
            </article>
          );
        })}
      </section>

      {/* Responsabilités de la semaine */}
      <section className="card" aria-label="Responsabilités de la semaine">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div>
            <h3 className="section-title">Responsabilités &amp; Récompenses</h3>
            <p className="section-sub">
              Petites missions adaptées à l’âge de chacun, affichées sur la feuille frigo &amp; la tablette enfants
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {onOpenMissionsModal && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenMissionsModal('missions')}
              >
                ⚙️ Gérer missions &amp; récompenses
              </button>
            )}
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                onRotateMissions();
                onTriggerMascot?.('celebrate');
              }}
            >
              <RefreshCw size={14} />
              🔄 Rotation {rotationLabel}
            </button>
          </div>
        </div>

        {/* Bandeau Bocal & Récompense active */}
        <div
          className="card-warm"
          style={{
            marginBottom: 12,
            padding: '10px 13px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--primary)' }}>
            🫙 Bocal d’équipe ({state.responsibilities?.jarStars ?? 0}/{state.responsibilities?.jarGoal ?? 12} ★) :{' '}
            <strong>{state.responsibilities?.jarReward || 'Soirée crêpes ou gaufres maison'}</strong>
          </span>
          {onOpenMissionsModal && (
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => onOpenMissionsModal('rewards')}
            >
              🎁 Choisir une récompense
            </button>
          )}
        </div>

        <div className="grid-cards" style={{ marginBottom: 14 }}>
          {members.map((member) => {
            const memberTasks = tasks.filter((t) => t.assignee === member.id);
            return (
              <div key={member.id} className="card-warm" style={{ padding: '11px 13px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)', marginBottom: 6 }}>
                  {member.emoji} {member.name}
                  {member.age ? ` (${member.age} ans)` : ''}
                </div>
                {memberTasks.length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Aucune mission assignée</div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {memberTasks.map((t) => (
                      <li key={t.id} style={{ fontSize: '0.82rem' }}>
                        {t.icon} {t.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Ajout rapide d'une mission personnalisée */}
        <form
          onSubmit={handleAddTaskSubmit}
          style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <input
            type="text"
            className="input"
            style={{ flex: '1 1 200px' }}
            placeholder="Ajouter une mission (ex. Arroser les plantes…)"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
          />
          <select
            aria-label="Attribuer à"
            className="select"
            style={{ width: 'auto', minWidth: 145 }}
            value={newTaskAssignee}
            onChange={(e) => setNewTaskAssignee(e.target.value)}
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.emoji} {m.name}
              </option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={15} /> Ajouter
          </button>
        </form>
      </section>
    </div>
  );
}
