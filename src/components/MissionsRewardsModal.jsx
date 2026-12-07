import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Dices,
  Gift,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  ageTagForMember,
  DEFAULT_EVENING_STEPS,
  DEFAULT_REWARDS_CATALOG,
  FAMILY_MEMBERS,
  getFamilyMembers,
  getKidsMembers,
  SUGGESTED_EVENING_STEPS,
  SUGGESTED_MISSIONS,
} from '../data/initialState';

const REWARD_ICONS = ['🥞', '🎲', '🎬', '🏰', '🍦', '🍕', '🎨', '🔦', '📖', '🚴', '🏊', '🎁'];
const MISSION_ICONS = ['🥖', '🍽️', '🧹', '🧸', '🌱', '🛏️', '👟', '🧺', '👩‍🍳', '✨', '🎒', '⭐'];
const EVENING_ICONS = ['👕', '🪥', '📖', '🌙', '🚽', '🧸', '💧', '✨', '💡', '🛁', '🎵', '❤️'];
const GOAL_PRESETS = [8, 10, 12, 15, 20];
const TIMER_PRESETS = [
  { sec: 60, label: '1 min' },
  { sec: 90, label: '1 min 30' },
  { sec: 120, label: '2 min' },
  { sec: 180, label: '3 min' },
];

export function MissionsRewardsModal({
  responsibilities,
  familyMembers = FAMILY_MEMBERS,
  initialTab = 'missions',
  onUpdateResponsibilities,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onRotateMissions,
  onResetDailyMissions,
  onClaimReward,
  onClose,
}) {
  const members = getFamilyMembers(familyMembers);
  const kids = getKidsMembers(members);
  const rotationLabel =
    kids.length >= 2 ? `${kids[0].name} ↔ ${kids[1].name}` : 'Rotation enfants';

  const [activeTab, setActiveTab] = useState(initialTab);

  // Formulaire ajout récompense
  const [newRewardTitle, setNewRewardTitle] = useState('');
  const [newRewardIcon, setNewRewardIcon] = useState('🎁');

  // Formulaire ajout mission
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState(kids[0]?.id || 'enfant1');
  const [newTaskIcon, setNewTaskIcon] = useState('⭐');
  const [filterMember, setFilterMember] = useState('all');

  // Formulaire ajout étape rituel du soir
  const [newEveningLabel, setNewEveningLabel] = useState('');
  const [newEveningSub, setNewEveningSub] = useState('');
  const [newEveningIcon, setNewEveningIcon] = useState('🌙');

  const tasks = responsibilities?.tasks || [];
  const jarStars = responsibilities?.jarStars ?? 0;
  const jarGoal = Math.max(1, responsibilities?.jarGoal ?? 12);
  const jarReward = responsibilities?.jarReward || DEFAULT_REWARDS_CATALOG[0].title;
  const catalog =
    responsibilities?.rewardsCatalog && responsibilities.rewardsCatalog.length > 0
      ? responsibilities.rewardsCatalog
      : DEFAULT_REWARDS_CATALOG;
  const rewardHistory = responsibilities?.rewardHistory || [];
  const eveningSteps =
    responsibilities?.eveningSteps && responsibilities.eveningSteps.length > 0
      ? responsibilities.eveningSteps
      : DEFAULT_EVENING_STEPS;
  const eveningTimerSec = responsibilities?.eveningTimerSec ?? 120;
  const jarPercent = Math.min(100, Math.round((jarStars / jarGoal) * 100));

  const existingTaskTitles = new Set(tasks.map((t) => t.title.trim().toLowerCase()));
  const existingEveningLabels = new Set(eveningSteps.map((s) => s.label.trim().toLowerCase()));

  const handleSelectReward = (title) => {
    onUpdateResponsibilities?.({ jarReward: title });
  };

  const handleRandomReward = () => {
    if (catalog.length === 0) return;
    const others = catalog.filter((r) => r.title !== jarReward);
    const pool = others.length > 0 ? others : catalog;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    onUpdateResponsibilities?.({ jarReward: picked.title });
  };

  const handleAddCustomReward = (e) => {
    e.preventDefault();
    const clean = newRewardTitle.trim();
    if (!clean) return;
    const entry = {
      id: `rew-${Date.now()}`,
      icon: newRewardIcon,
      title: clean,
    };
    onUpdateResponsibilities?.({
      rewardsCatalog: [entry, ...catalog],
      jarReward: clean,
    });
    setNewRewardTitle('');
  };

  const handleDeleteReward = (rewId) => {
    const nextCatalog = catalog.filter((r) => r.id !== rewId);
    onUpdateResponsibilities?.({
      rewardsCatalog: nextCatalog.length > 0 ? nextCatalog : DEFAULT_REWARDS_CATALOG,
    });
  };

  const handleAddTaskSubmit = (e) => {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean) return;
    onAddTask?.({
      title: clean,
      assignee: newTaskAssignee,
      icon: newTaskIcon,
      ageTag: ageTagForMember(newTaskAssignee, members),
    });
    setNewTaskTitle('');
  };

  // Actions Rituel du soir
  const updateEveningSteps = (nextSteps) => {
    onUpdateResponsibilities?.({ eveningSteps: nextSteps });
  };

  const handleEditEveningStep = (stepId, patch) => {
    updateEveningSteps(
      eveningSteps.map((st) => (st.id === stepId ? { ...st, ...patch } : st))
    );
  };

  const handleMoveEveningStep = (idx, delta) => {
    const target = idx + delta;
    if (target < 0 || target >= eveningSteps.length) return;
    const copy = [...eveningSteps];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    updateEveningSteps(copy);
  };

  const handleDeleteEveningStep = (stepId) => {
    if (eveningSteps.length <= 1) return;
    updateEveningSteps(eveningSteps.filter((st) => st.id !== stepId));
  };

  const handleAddEveningStep = (e) => {
    e.preventDefault();
    const clean = newEveningLabel.trim();
    if (!clean) return;
    updateEveningSteps([
      ...eveningSteps,
      {
        id: `ev-${Date.now()}`,
        icon: newEveningIcon,
        label: clean,
        sub: newEveningSub.trim() || 'Rituel du soir',
      },
    ]);
    setNewEveningLabel('');
    setNewEveningSub('');
  };

  const handleAddSuggestedEveningStep = (sug) => {
    updateEveningSteps([
      ...eveningSteps,
      {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        icon: sug.icon,
        label: sug.label,
        sub: sug.sub,
      },
    ]);
  };

  const visibleTasks =
    filterMember === 'all'
      ? tasks
      : tasks.filter((t) => t.assignee === filterMember);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.22rem', color: 'var(--primary)' }}>
              ⭐ Missions, Récompenses &amp; Rituel du soir
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.79rem', color: 'var(--muted)' }}>
              Tout ce qui est paramétré ici se synchronise aussi sur la tablette enfants.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Switch 3 onglets ultra-clairs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 4,
            background: 'var(--surface-warm)',
            padding: 4,
            borderRadius: 14,
          }}
        >
          {[
            { id: 'missions', label: `Missions (${tasks.length})`, Icon: Sparkles },
            { id: 'rewards', label: 'Récompenses', Icon: Gift },
            { id: 'evening', label: `Rituel (${eveningSteps.length})`, Icon: Moon },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className="btn btn-xs"
              style={{
                padding: '8px 6px',
                background: activeTab === id ? 'var(--surface)' : 'transparent',
                color: activeTab === id ? 'var(--primary)' : 'var(--muted)',
                boxShadow: activeTab === id ? 'var(--shadow-sm)' : 'none',
                fontSize: '0.8rem',
              }}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* ==================== ONGLET 1 : RÉCOMPENSES & BOCAL ==================== */}
        {activeTab === 'rewards' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--muted)', fontWeight: 600 }}>
                    🫙 Récompense en cours :
                  </div>
                  <div className="serif" style={{ fontSize: '1.12rem', fontWeight: 600, color: 'var(--primary)' }}>
                    {jarReward}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30 }}
                    title="Retirer 1 étoile"
                    onClick={() =>
                      onUpdateResponsibilities?.({ jarStars: Math.max(0, jarStars - 1) })
                    }
                  >
                    <Minus size={14} />
                  </button>
                  <span className="pill pill-brass" style={{ fontSize: '0.88rem', padding: '4px 10px' }}>
                    ★ {jarStars} / {jarGoal}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30 }}
                    title="Ajouter 1 étoile bonus"
                    onClick={() =>
                      onUpdateResponsibilities?.({ jarStars: jarStars + 1 })
                    }
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <div className="jar-bar" role="progressbar" aria-valuenow={jarStars} aria-valuemin={0} aria-valuemax={jarGoal}>
                <div className="jar-fill" style={{ width: `${jarPercent}%` }} />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--ink)' }}>
                  Objectif du bocal :
                </span>
                <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                  {GOAL_PRESETS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`chip ${jarGoal === g ? 'active' : ''}`}
                      style={{ padding: '3px 9px', fontSize: '0.76rem' }}
                      onClick={() => onUpdateResponsibilities?.({ jarGoal: g })}
                    >
                      {g} ★
                    </button>
                  ))}
                </div>
              </div>

              {jarStars >= jarGoal ? (
                <button
                  type="button"
                  className="btn btn-accent"
                  style={{ width: '100%' }}
                  onClick={() => onClaimReward?.()}
                >
                  <Trophy size={16} />
                  <span>🎉 Récompense gagnée ! Fêter &amp; recommencer un bocal</span>
                </button>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    Plus que {jarGoal - jarStars} étoile{jarGoal - jarStars > 1 ? 's' : ''} pour débloquer la récompense !
                  </span>
                  {jarStars > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => onClaimReward?.()}
                    >
                      🎉 Valider maintenant
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-head">
                <div>
                  <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--primary)' }}>
                    🎁 Catalogue de récompenses ({catalog.length})
                  </span>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                    Touchez une récompense pour la choisir pour le bocal actuel
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={handleRandomReward}
                >
                  <Dices size={14} />
                  <span>Tirer au sort</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {catalog.map((rew) => {
                  const isActive = rew.title === jarReward;
                  return (
                    <div
                      key={rew.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '9px 11px',
                        borderRadius: 13,
                        background: isActive ? 'var(--primary)' : 'var(--bg)',
                        color: isActive ? '#FAF7F2' : 'var(--ink)',
                        border: `1.5px solid ${isActive ? 'var(--primary)' : 'var(--border)'}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectReward(rew.title)}
                        style={{
                          flex: 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                          textAlign: 'left',
                          color: 'inherit',
                        }}
                      >
                        <span style={{ fontSize: '1.25rem' }}>{rew.icon || '🎁'}</span>
                        <span style={{ fontWeight: 600, fontSize: '0.88rem', flex: 1 }}>
                          {rew.title}
                        </span>
                        {isActive && (
                          <span
                            style={{
                              fontSize: '0.72rem',
                              padding: '2px 8px',
                              borderRadius: 999,
                              background: 'rgba(255,255,255,0.2)',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <Check size={12} /> Active
                          </span>
                        )}
                      </button>
                      {!isActive && catalog.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReward(rew.id)}
                          style={{ color: 'var(--muted)', padding: 4 }}
                          title="Retirer cette récompense du catalogue"
                          aria-label="Supprimer récompense"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleAddCustomReward}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingTop: 8,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <span className="field-label" style={{ marginBottom: 0 }}>
                  Ajouter une nouvelle idée de récompense
                </span>
                <div className="chip-bar">
                  {REWARD_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      className={`chip ${newRewardIcon === ic ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: '0.95rem' }}
                      onClick={() => setNewRewardIcon(ic)}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input"
                    placeholder="Ex. Sortie piscine, soirée gaufres, choix du dessert…"
                    value={newRewardTitle}
                    onChange={(e) => setNewRewardTitle(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={15} /> Ajouter
                  </button>
                </div>
              </form>
            </section>

            {rewardHistory.length > 0 && (
              <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)' }}>
                  🏆 Récompenses déjà gagnées ({rewardHistory.length})
                </span>
                {rewardHistory.slice(0, 6).map((h) => (
                  <div
                    key={h.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      color: 'var(--ink)',
                    }}
                  >
                    <span>🎉 {h.title}</span>
                    <span style={{ color: 'var(--muted)' }}>
                      {h.date ? new Date(h.date).toLocaleDateString('fr-FR') : ''}
                    </span>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

        {/* ==================== ONGLET 2 : MISSIONS & ATTRIBUTION ==================== */}
        {activeTab === 'missions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => onRotateMissions?.()}
              >
                <RefreshCw size={14} />
                <span>🔄 Rotation {rotationLabel}</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onResetDailyMissions?.()}
                title="Décoche toutes les missions pour démarrer une nouvelle journée sans perdre les étoiles du bocal"
              >
                <RotateCcw size={14} />
                <span>☀️ Nouveau jour (tout décocher)</span>
              </button>
            </div>

            <div className="chip-bar">
              <button
                type="button"
                className={`chip ${filterMember === 'all' ? 'active' : ''}`}
                onClick={() => setFilterMember('all')}
              >
                Toute la famille ({tasks.length})
              </button>
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`chip ${filterMember === m.id ? 'active' : ''}`}
                  onClick={() => setFilterMember(m.id)}
                >
                  {m.emoji} {m.name} ({tasks.filter((t) => t.assignee === m.id).length})
                </button>
              ))}
            </div>

            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--primary)' }}>
                ⭐ Missions actives (modifiez le texte ou changez de membre directement)
              </div>

              {visibleTasks.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}>
                  Aucune mission assignée ici. Ajoutez-en une ci-dessous !
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {visibleTasks.map((task) => (
                    <div
                      key={task.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        padding: '9px 10px',
                        borderRadius: 12,
                        background: 'var(--bg)',
                        border: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ fontSize: '1.2rem' }}>{task.icon || '⭐'}</span>
                        <input
                          className="input"
                          style={{ padding: '6px 9px', fontSize: '0.86rem', flex: 1 }}
                          value={task.title}
                          onChange={(e) =>
                            onUpdateTask?.(task.id, { title: e.target.value })
                          }
                          aria-label="Intitulé de la mission"
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => onDeleteTask?.(task.id)}
                          title="Supprimer cette mission"
                          aria-label="Supprimer mission"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', paddingLeft: 26 }}>
                        <span style={{ fontSize: '0.73rem', color: 'var(--muted)', marginRight: 2 }}>
                          Assignée à :
                        </span>
                        {members.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            className={`chip ${task.assignee === m.id ? 'active' : ''}`}
                            style={{ padding: '2px 8px', fontSize: '0.74rem' }}
                            onClick={() =>
                              onUpdateTask?.(task.id, {
                                assignee: m.id,
                                ageTag: ageTagForMember(m.id, members),
                              })
                            }
                          >
                            {m.emoji} {m.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                ➕ Créer une nouvelle mission
              </span>
              <div className="chip-bar">
                {MISSION_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`chip ${newTaskIcon === ic ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: '0.95rem' }}
                    onClick={() => setNewTaskIcon(ic)}
                  >
                    {ic}
                  </button>
                ))}
              </div>
              <form
                onSubmit={handleAddTaskSubmit}
                style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}
              >
                <input
                  className="input"
                  style={{ flex: '1 1 180px' }}
                  placeholder="Ex. Ranger ses chaussures, nourrir le chat…"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                />
                <select
                  aria-label="Attribuer la mission à"
                  className="select"
                  style={{ width: 'auto', minWidth: 140 }}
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

            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div>
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                  💡 Idées de missions par âge (1 tap pour ajouter)
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SUGGESTED_MISSIONS.map((sug) => {
                  const alreadyAdded = existingTaskTitles.has(sug.title.trim().toLowerCase());
                  const member = members.find((m) => m.id === sug.assignee);
                  return (
                    <button
                      key={sug.title}
                      type="button"
                      disabled={alreadyAdded}
                      className={`chip ${alreadyAdded ? 'active' : ''}`}
                      style={{
                        opacity: alreadyAdded ? 0.55 : 1,
                        fontSize: '0.76rem',
                        padding: '5px 10px',
                      }}
                      onClick={() => onAddTask?.(sug)}
                    >
                      <span>{alreadyAdded ? '✓' : '+'}</span>
                      <span>{sug.icon} {sug.title}</span>
                      {member && (
                        <span style={{ opacity: 0.75 }}>({member.emoji})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* ==================== ONGLET 3 : RITUEL DU SOIR ==================== */}
        {activeTab === 'evening' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Durée du chrono brossage de dents */}
            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                  🪥 Durée du chrono brossage de dents
                </span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {TIMER_PRESETS.map((tp) => (
                    <button
                      key={tp.sec}
                      type="button"
                      className={`chip ${eveningTimerSec === tp.sec ? 'active' : ''}`}
                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                      onClick={() => onUpdateResponsibilities?.({ eveningTimerSec: tp.sec })}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                Utilisé sur vos téléphones ET sur la tablette enfants.
              </div>
            </section>

            {/* Étapes du rituel du soir (ordre, texte & suppression) */}
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div className="section-head">
                <span style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--primary)' }}>
                  🌙 Étapes du coucher ({eveningSteps.length})
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => updateEveningSteps(DEFAULT_EVENING_STEPS)}
                >
                  Réinitialiser par défaut
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {eveningSteps.map((st, idx) => (
                  <div
                    key={st.id}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      padding: '9px 10px',
                      borderRadius: 12,
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: '1.25rem' }}>{st.icon || '🌙'}</span>
                      <input
                        className="input"
                        style={{ padding: '6px 9px', fontSize: '0.86rem', flex: 1 }}
                        value={st.label}
                        onChange={(e) => handleEditEveningStep(st.id, { label: e.target.value })}
                        aria-label="Nom de l'étape du soir"
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={idx === 0}
                        onClick={() => handleMoveEveningStep(idx, -1)}
                        title="Monter"
                        aria-label="Monter"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={idx === eveningSteps.length - 1}
                        onClick={() => handleMoveEveningStep(idx, 1)}
                        title="Descendre"
                        aria-label="Descendre"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        disabled={eveningSteps.length <= 1}
                        onClick={() => handleDeleteEveningStep(st.id)}
                        title="Supprimer cette étape"
                        aria-label="Supprimer étape"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <input
                      className="input"
                      style={{ padding: '4px 9px', fontSize: '0.76rem', color: 'var(--muted)' }}
                      placeholder="Petit sous-titre encourageant (affiché sur la tablette enfants)…"
                      value={st.sub || ''}
                      onChange={(e) => handleEditEveningStep(st.id, { sub: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Ajouter une étape personnalisée */}
            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                ➕ Ajouter une étape au rituel du soir
              </span>
              <div className="chip-bar">
                {EVENING_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`chip ${newEveningIcon === ic ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: '0.95rem' }}
                    onClick={() => setNewEveningIcon(ic)}
                  >
                    {ic}
                  </button>
                ))}
              </div>
              <form onSubmit={handleAddEveningStep} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: '1 1 170px' }}
                  placeholder="Ex. Passage aux toilettes, câlin doudou…"
                  value={newEveningLabel}
                  onChange={(e) => setNewEveningLabel(e.target.value)}
                />
                <input
                  className="input"
                  style={{ flex: '1 1 140px' }}
                  placeholder="Sous-titre (optionnel)"
                  value={newEveningSub}
                  onChange={(e) => setNewEveningSub(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> Ajouter
                </button>
              </form>
            </section>

            {/* Idées d'étapes du soir en 1 tap */}
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                💡 Idées d’étapes pour le coucher (1 tap pour ajouter)
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SUGGESTED_EVENING_STEPS.map((sug) => {
                  const already = existingEveningLabels.has(sug.label.trim().toLowerCase());
                  return (
                    <button
                      key={sug.label}
                      type="button"
                      disabled={already}
                      className={`chip ${already ? 'active' : ''}`}
                      style={{ opacity: already ? 0.55 : 1, fontSize: '0.76rem', padding: '5px 10px' }}
                      onClick={() => handleAddSuggestedEveningStep(sug)}
                    >
                      <span>{already ? '✓' : '+'}</span>
                      <span>{sug.icon} {sug.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 4 }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Terminé
          </button>
        </div>
      </div>
    </div>
  );
}
