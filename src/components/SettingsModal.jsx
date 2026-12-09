import { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Download,
  FileSpreadsheet,
  HardDrive,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  formatFamilyNames,
  formatKidsNames,
  getFamilyMembers,
  PLANNING_DAYS,
  THEMES_META,
} from '../data/initialState';
import { testGeminiKey } from '../engine/aiAssistant';
import {
  getSavedTtsVoiceName,
  listAvailableFrenchVoices,
  setSavedTtsVoiceName,
  speakFrench,
} from '../engine/ttsEngine';
import { normalizeKidsGarden } from '../data/gardenCatalog';
import { driveAdapter } from '../storage/StorageAdapter';

const MOTIFS_LIST = [
  { id: 'scales', label: 'Écailles sauge' },
  { id: 'tiles', label: 'Carreaux doux' },
  { id: 'terrazzo', label: 'Terrazzo crème' },
];

export function SettingsModal({
  state,
  onUpdateSettings,
  onUpdateFamilyMembers,
  onImportFamilyProfile,
  onSyncDrive,
  onCleanupDriveDuplicates,
  onExportRecipes,
  onExportCsv,
  onImportRecipes,
  onOpenMascotGallery,
  onOpenMissionsModal,
  onEnterKidsMode,
  onUpdateGarden,
  onClose,
  notify,
}) {
  const { settings } = state;
  const members = getFamilyMembers(state.familyMembers);
  const [gardenResetConfirm, setGardenResetConfirm] = useState(false);
  const [membersDraft, setMembersDraft] = useState(() => members.map((m) => ({ ...m })));
  const [busy, setBusy] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [ttsVoices, setTtsVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState(() => getSavedTtsVoiceName());
  const connected = driveAdapter.isConnected();

  useEffect(() => {
    let alive = true;
    listAvailableFrenchVoices()
      .then((list) => {
        if (alive) setTtsVoices(list || []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleSaveProfile = () => {
    const cleaned = membersDraft.map((m, idx) => ({
      ...m,
      name: String(m.name || '').trim() || members[idx]?.name || `Membre ${idx + 1}`,
      age:
        m.role === 'enfant' && m.age !== '' && m.age !== null && !Number.isNaN(Number(m.age))
          ? Math.max(0, Math.min(99, Number(m.age)))
          : null,
    }));
    onUpdateFamilyMembers?.(cleaned);
    notify('👨‍👩‍👧‍👦 Profil familial enregistré localement (et synchronisé sur Drive dans family_profile.json)');
  };

  const handleProfileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      onImportFamilyProfile?.(json);
      if (Array.isArray(json.members) && json.members.length > 0) {
        setMembersDraft(json.members.map((m) => ({ ...m })));
      }
      notify('📥 Profil familial restauré depuis family_profile.json ✓');
    } catch {
      notify('Fichier family_profile.json invalide.');
    }
    e.target.value = '';
  };

  const handleConnectAndSync = async (forceConsent = false) => {
    setBusy(true);
    try {
      if (!driveAdapter.isConnected() || forceConsent) {
        driveAdapter.signOut();
        await driveAdapter.signIn(settings.googleClientId, forceConsent, {
          oauthRedirectUrl: settings.oauthRedirectUrl,
        });
      }
      const stats = await onSyncDrive();
      const extra = stats?.uploadedPhotos
        ? ` · ${stats.uploadedPhotos} photo(s) rangée(s) dans Maison/photos/`
        : '';
      const dupMsg = stats?.duplicatesFound
        ? ` (${stats.duplicatesFound} doublon(s) détecté(s) — cliquez sur « Nettoyer doublons »)`
        : '';
      notify(`Synchronisé (${stats?.recipesCount || state.recipes.length} recettes)${extra}${dupMsg}`);
    } catch (err) {
      notify(err.message || 'Erreur de synchronisation Drive');
    } finally {
      setBusy(false);
    }
  };

  const handleCleanupDuplicates = async () => {
    setBusy(true);
    try {
      if (!driveAdapter.isConnected()) {
        await driveAdapter.signIn(settings.googleClientId, true, {
          oauthRedirectUrl: settings.oauthRedirectUrl,
        });
      }
      const stats = await onCleanupDriveDuplicates();
      notify(
        `🧹 Fusion terminée : ${stats.recipesCount} recettes conservées, ${stats.uploadedPhotos} photo(s) externalisée(s), ${stats.trashedDuplicates} doublon(s) envoyé(s) à la corbeille !`
      );
    } catch (err) {
      notify(err.message || 'Erreur lors du nettoyage des doublons.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      onImportRecipes(json);
      notify('Recettes fusionnées avec succès !');
    } catch {
      notify('Fichier JSON invalide.');
    }
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              ⚙️ Ambiance, IA &amp; Synchronisation
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Personnalisez votre profil familial privé, l’ambiance, l’OCR photo IA et votre dossier partagé Maison/.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Profil familial privé (jamais sur GitHub — stocké uniquement sur Drive / téléphone) */}
        <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 10, borderColor: 'var(--brass)' }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={16} /> Profil de la famille (privé)
            </span>
            <span className="pill pill-primary" style={{ fontSize: '0.72rem' }}>
              🔒 Drive / local uniquement
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--muted)', lineHeight: 1.4 }}>
            Les prénoms et âges ne sont jamais dans le code public GitHub : ils sont chargés automatiquement depuis <code>Maison/family_profile.json</code> lors de la synchro Drive (ou importables ci-dessous).
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
            {membersDraft.map((m, idx) => (
              <div
                key={m.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--surface)',
                  padding: '6px 8px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                }}
              >
                <span style={{ fontSize: '1.1rem' }}>{m.emoji}</span>
                <input
                  className="input"
                  style={{ padding: '5px 8px', fontSize: '0.84rem', flex: 1, minWidth: 80 }}
                  placeholder={m.role === 'parent' ? 'Prénom parent' : 'Prénom enfant'}
                  aria-label={`Prénom ${m.id}`}
                  value={m.name || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMembersDraft((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: val } : item))
                    );
                  }}
                />
                {m.role === 'enfant' && (
                  <input
                    type="number"
                    min="0"
                    max="25"
                    className="input"
                    style={{ padding: '5px 6px', fontSize: '0.8rem', width: 58 }}
                    placeholder="Âge"
                    aria-label={`Âge ${m.id}`}
                    value={m.age ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMembersDraft((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, age: val } : item))
                      );
                    }}
                  />
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-xs" onClick={handleSaveProfile}>
              <Check size={14} />
              <span>Enregistrer prénoms &amp; âges</span>
            </button>
            <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
              <Upload size={13} />
              <span>Importer family_profile.json</span>
              <input type="file" accept="application/json" style={{ display: 'none' }} onChange={handleProfileImport} />
            </label>
          </div>
        </div>

        {/* Ambiance & thèmes */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
            🎨 Ambiance de la maison (3 thèmes commutables)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {Object.values(THEMES_META).map((th) => (
              <button
                key={th.id}
                type="button"
                className={`chip ${settings.theme === th.id ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ theme: th.id })}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: th.accent,
                    display: 'inline-block',
                  }}
                />
                <span>{th.label}</span>
              </button>
            ))}
          </div>

          <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--muted)', marginTop: 4 }}>
            Motif de frise discret
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {MOTIFS_LIST.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`chip ${settings.motif === m.id ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ motif: m.id })}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mascottes Clown Papa & Maman */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
              🤡 Duo Clown Papa &amp; Maman (34 gags animés)
            </span>
            <button
              type="button"
              className="btn btn-soft btn-xs"
              onClick={() => {
                onClose();
                onOpenMascotGallery?.();
              }}
            >
              🎬 Tester les 34 gags
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            {[
              { enabled: false, freq: settings.mascotFrequency, label: '😴 Désactivé' },
              { enabled: true, freq: 'discret', label: '🙂 Discret' },
              { enabled: true, freq: 'rigolo', label: '😄 Rigolo' },
              { enabled: true, freq: 'clown', label: '🤪 Mode Clown !' },
            ].map((opt) => {
              const active =
                opt.enabled === false
                  ? !settings.mascotEnabled
                  : settings.mascotEnabled && settings.mascotFrequency === opt.freq;
              return (
                <button
                  key={opt.label}
                  type="button"
                  className={`chip ${active ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ mascotEnabled: opt.enabled, mascotFrequency: opt.freq })}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Missions, Récompenses & Rituel du soir */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
              ⭐ Missions, Récompenses &amp; Rituel du soir
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)', lineHeight: 1.45 }}>
            Configurez les missions de chacun ({formatFamilyNames(members)}), choisissez la récompense du bocal d’équipe et personnalisez les étapes du coucher + durée du chrono dents.
          </p>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={() => {
                onClose();
                onOpenMissionsModal?.('missions');
              }}
            >
              ⭐ Paramétrer les missions
            </button>
            <button
              type="button"
              className="btn btn-soft btn-xs"
              onClick={() => {
                onClose();
                onOpenMissionsModal?.('rewards');
              }}
            >
              🎁 Récompenses du bocal
            </button>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => {
                onClose();
                onOpenMissionsModal?.('evening');
              }}
            >
              🌙 Rituel du soir
            </button>
          </div>
        </div>

        {/* Mode Tablette Enfants (lecture seule sur les repas) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
              🦕 Mode Tablette Enfants ({formatKidsNames(members)})
            </span>
            <span className="pill pill-primary" style={{ fontSize: '0.72rem' }}>
              🔒 Repas protégés
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)', lineHeight: 1.45 }}>
            Idéal pour la <strong>tablette familiale</strong> : les enfants voient le menu du jour, les <strong>34 animations Papa &amp; Maman</strong>, la <strong>routine du soir géante (chrono dents)</strong> et leurs missions/étoiles, <strong>sans pouvoir modifier aucun plat ni réglage</strong> (sortie protégée par un calcul parental).
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                onClose();
                onEnterKidsMode?.();
              }}
            >
              🦕 Activer le Mode Tablette Enfants
            </button>
            <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
              Astuce : ouvrez <code>?mode=kids</code> sur la tablette !
            </span>
          </div>
        </div>

        {/* IA Gratuite intégrée (OCR Photo + Ingrédients auto) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={16} /> Assistant IA intégré (OCR photo &amp; ingrédients)
            </span>
            <span className={`pill ${settings.geminiApiKey ? 'pill-primary' : ''}`}>
              {settings.geminiApiKey ? 'Actif ✓' : 'Optionnel (gratuit)'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
            Avec une clé gratuite <strong>Google AI Studio</strong> (<code>aistudio.google.com/apikey</code>), l’appli lit automatiquement vos <strong>photos de livres de recettes (OCR + photo conservée)</strong> et <strong>pré-remplit les ingrédients de toutes vos recettes en 1 clic</strong>, directement dans <code>recipes.json</code> sans doublon.
          </p>
          <div>
            <label className="field-label" htmlFor="set-gemini">Clé API Gemini gratuite (stockée uniquement sur votre téléphone)</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input
                id="set-gemini"
                type="password"
                className="input"
                style={{ flex: 1, minWidth: 180 }}
                placeholder="AIzaSy..."
                value={settings.geminiApiKey || ''}
                onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-soft btn-sm"
                disabled={testingKey || !settings.geminiApiKey?.trim()}
                onClick={async () => {
                  setTestingKey(true);
                  try {
                    const model = await testGeminiKey(settings.geminiApiKey);
                    notify(`✅ Clé IA valide ! Modèle actif : ${model}`);
                  } catch (err) {
                    notify(err.message || 'Impossible de valider cette clé Gemini.');
                  } finally {
                    setTestingKey(false);
                  }
                }}
              >
                <Sparkles size={14} />
                <span>{testingKey ? 'Test…' : 'Tester la clé'}</span>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`chip ${settings.autoOcrPhotos !== false ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ autoOcrPhotos: settings.autoOcrPhotos === false })}
            >
              📷 OCR auto sur photos : {settings.autoOcrPhotos !== false ? 'Oui' : 'Manuel'}
            </button>
            <button
              type="button"
              className={`chip ${settings.autoPrefillIngredients !== false ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ autoPrefillIngredients: settings.autoPrefillIngredients === false })}
            >
              ✨ Ingrédients auto à l’ajout : {settings.autoPrefillIngredients !== false ? 'Oui' : 'Manuel'}
            </button>
          </div>
        </div>

        {/* Options roue & Drive */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
            🎡 Grande Roue &amp; Courses Drive
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`chip ${settings.wheelSound ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ wheelSound: !settings.wheelSound })}
            >
              🔔 Tintement doux : {settings.wheelSound ? 'Oui' : 'Non'}
            </button>
            <button
              type="button"
              className={`chip ${settings.wheelVoice ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ wheelVoice: !settings.wheelVoice })}
            >
              🗣️ Annonce vocale (enfants) : {settings.wheelVoice ? 'Oui' : 'Non'}
            </button>
          </div>

          {/* Sélecteur de voix française naturelle (Android natif + navigateur) */}
          <div
            style={{
              background: 'var(--surface-warm)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <label className="field-label" htmlFor="set-tts-voice" style={{ margin: 0 }}>
              🗣️ Voix française (lecture du menu, tirages &amp; Tour de Contrôle)
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                id="set-tts-voice"
                className="select"
                style={{ flex: 1, minWidth: 180 }}
                value={selectedVoice}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedVoice(val);
                  setSavedTtsVoiceName(val);
                  onUpdateSettings({ ttsVoiceName: val });
                }}
              >
                <option value="">✨ Automatique (meilleure voix HD disponible)</option>
                {ttsVoices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.label || v.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => {
                  speakFrench(
                    'Bonjour les petits chefs ! Ici la Tour de Contrôle, la voix française est prête !',
                    { voiceName: selectedVoice, rate: 0.96, pitch: 1.04 }
                  );
                }}
              >
                <Volume2 size={14} />
                <span>Tester</span>
              </button>
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
              {ttsVoices.length > 0
                ? `${ttsVoices.length} voix française${ttsVoices.length > 1 ? 's' : ''} détectée${ttsVoices.length > 1 ? 's' : ''} sur cet appareil.`
                : 'Sur Android, les voix haute qualité Google « Services vocaux » sont sélectionnées automatiquement.'}
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label className="field-label" htmlFor="set-retailer">Enseigne Drive par défaut</label>
              <select
                id="set-retailer"
                className="select"
                value={settings.retailer}
                onChange={(e) => onUpdateSettings({ retailer: e.target.value })}
              >
                <option value="u">Courses U</option>
                <option value="carrefour">Carrefour Drive</option>
                <option value="leclerc">E.Leclerc Drive</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="set-planning-day">Jour habituel du Rituel Planning</label>
              <select
                id="set-planning-day"
                className="select"
                value={settings.planningDay ?? 3}
                onChange={(e) => onUpdateSettings({ planningDay: Number(e.target.value) })}
              >
                {PLANNING_DAYS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Paramètres Maison Zinzine & Potager Collectif (accès direct parents) */}
        {onUpdateGarden && (() => {
          const g = normalizeKidsGarden(state.kidsGarden);
          const badgesCount = g.badges?.length || 0;
          const albumCount = g.album?.length || 0;
          return (
            <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <div className="field-label" style={{ margin: 0 }}>🏡 Maison Zinzine, Gouttes &amp; Badges</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                    <strong>💧 {g.waterDrops} goutte{g.waterDrops > 1 ? 's' : ''}</strong> · 🏅 {badgesCount} badge{badgesCount > 1 ? 's' : ''} · 🎈 {g.watchtowerBalloons || 0} mission{(g.watchtowerBalloons || 0) > 1 ? 's' : ''} · 📒 {albumCount} fiche{albumCount > 1 ? 's' : ''} · Noue {g.noueStage}/4
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[-1, 1, 5, 10].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`btn btn-xs ${amt < 0 ? 'btn-outline' : 'btn-primary'}`}
                      onClick={() => {
                        onUpdateGarden((prev) => {
                          const cur = normalizeKidsGarden(prev);
                          return { ...cur, waterDrops: Math.max(0, cur.waterDrops + amt) };
                        });
                        notify(`💧 Gouttes ajustées (${amt > 0 ? `+${amt}` : amt}) !`);
                      }}
                    >
                      {amt > 0 ? `+${amt}` : amt} 💧
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => {
                      onUpdateGarden((prev) => ({ ...normalizeKidsGarden(prev), waterDrops: 0 }));
                      notify('💧 Cagnotte remise à 0 goutte.');
                    }}
                  >
                    0 💧
                  </button>
                </div>
              </div>

              <div
                style={{
                  fontSize: '0.74rem',
                  color: 'var(--muted)',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                  padding: '8px 10px',
                  lineHeight: 1.45,
                }}
              >
                <div>
                  🗼 <strong>Missions Tour de Contrôle</strong> : modifiables sur Drive dans <code>Maison/missions_tour_de_controle.csv</code>
                </div>
                <div>
                  🪩 <strong>Musiques Citrouille-Disco</strong> : déposez vos MP3/M4A sur Drive dans <code>Maison/musiques/</code> (ou import local sur l’appareil)
                </div>
              </div>

              {!gardenResetConfirm ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => setGardenResetConfirm('badges')}
                  >
                    🏅 Remettre les badges à 0
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => setGardenResetConfirm('house')}
                  >
                    🔄 Remettre la Maison à 0
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    style={{ borderColor: 'var(--terracotta)', color: 'var(--terracotta)' }}
                    onClick={() => setGardenResetConfirm('all')}
                  >
                    🧹 Tout remettre à 0 (tests)
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 12,
                    border: '1.5px solid var(--terracotta)',
                    background: 'var(--surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink)' }}>
                    {gardenResetConfirm === 'badges'
                      ? `Effacer les ${badgesCount} badge(s) d’attitude de test ? (La Maison Zinzine et l’Album sont conservés.)`
                      : gardenResetConfirm === 'house'
                        ? 'Remettre la Maison Zinzine sur le terrain nu (0 plantes, 0 constructions, 2 💧 de départ) ? Les badges et l’Album sont conservés.'
                        : 'Tout remettre à zéro pour effacer les tests : Maison terrain nu + 0 badge + 0 fiche Album + 0 💧 ?'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => setGardenResetConfirm(false)}
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent btn-xs"
                      onClick={() => {
                        const now = Date.now();
                        if (gardenResetConfirm === 'badges') {
                          onUpdateGarden((prev) => {
                            const cur = normalizeKidsGarden(prev);
                            return { ...cur, badges: [], badgesResetAt: now };
                          });
                          notify('🏅 Badges d’attitude remis à 0 !');
                        } else if (gardenResetConfirm === 'house') {
                          onUpdateGarden((prev) => {
                            const cur = normalizeKidsGarden(prev);
                            return {
                              ...cur,
                              waterDrops: 2,
                              noueStage: 0,
                              plots: [null, null, null, null, null],
                              constructions: { toboggan: 0, tour: 0, brouette: 0, plongeoir: 0 },
                              watchtowerBalloons: 0,
                              decorBalloons: [],
                              unlockedSkins: { roof: ['slate'], windows: ['classic'], shed: ['normal'] },
                              activeSkins: { roof: 'slate', windows: 'classic', shed: 'normal' },
                            };
                          });
                          notify('🌱 Maison Zinzine remise à 0 !');
                        } else {
                          onUpdateGarden((prev) => {
                            const cur = normalizeKidsGarden(prev);
                            return {
                              ...cur,
                              waterDrops: 0,
                              noueStage: 0,
                              plots: [null, null, null, null, null],
                              constructions: { toboggan: 0, tour: 0, brouette: 0, plongeoir: 0 },
                              watchtowerBalloons: 0,
                              decorBalloons: [],
                              unlockedSkins: { roof: ['slate'], windows: ['classic'], shed: ['normal'] },
                              activeSkins: { roof: 'slate', windows: 'classic', shed: 'normal' },
                              badges: [],
                              album: [],
                              badgesResetAt: now,
                              albumResetAt: now,
                            };
                          });
                          notify('🧹 Maison Zinzine, badges, Album et gouttes remis à 0 !');
                        }
                        setGardenResetConfirm(false);
                      }}
                    >
                      Confirmer la remise à 0
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Stockage Google Drive Maison/ (anti-doublons & photos séparées) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Cloud size={16} /> Stockage Google Drive (Maison/)
            </span>
            <span className={`pill ${connected ? 'pill-primary' : ''}`}>
              {connected ? 'Connecté ✓' : 'Mode hors-ligne local'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
            Les photos sont rangées automatiquement dans <code>Maison/photos/</code> (fini les fichiers tronqués !) et le droit partagé évite les doublons entre les téléphones des deux parents.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className={`chip ${settings.autoSyncDrive !== false ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ autoSyncDrive: settings.autoSyncDrive === false })}
            >
              🔄 Synchro Drive auto silencieuse : {settings.autoSyncDrive !== false ? 'Oui' : 'Manuel'}
            </button>
          </div>
          <div>
            <label className="field-label" htmlFor="set-folder">ID du dossier partagé Maison/</label>
            <input
              id="set-folder"
              className="input"
              placeholder="Collez l’ID de votre dossier Google Drive Maison/"
              value={settings.driveFolderId}
              onChange={(e) => onUpdateSettings({ driveFolderId: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-client">Client ID OAuth Google</label>
            <input
              id="set-client"
              className="input"
              placeholder="xxxxxx.apps.googleusercontent.com"
              value={settings.googleClientId}
              onChange={(e) => onUpdateSettings({ googleClientId: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-oauth-redirect">
              URL de votre PWA (redirection OAuth pour l’APK Android)
            </label>
            <input
              id="set-oauth-redirect"
              className="input"
              placeholder="https://votre-pseudo.github.io/votre-depot/oauth-callback.html"
              value={settings.oauthRedirectUrl || ''}
              onChange={(e) => onUpdateSettings({ oauthRedirectUrl: e.target.value })}
            />
            <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 3 }}>
              Pour l’APK Android : ajoutez exactement cette URL dans Google Cloud Console → Identifiants →{' '}
              <strong>URI de redirection autorisés</strong> (connexion fluide via Chrome Custom Tab).
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => handleConnectAndSync(false)}
            >
              <RefreshCw size={14} />
              <span>{connected ? 'Synchroniser Maison/' : 'Connexion Google Drive'}</span>
            </button>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              disabled={busy}
              onClick={handleCleanupDuplicates}
              title="Fusionne toutes les copies de recipes/weeks/shopping/notes en 1 fichier unique, externalise les photos dans Maison/photos/ et met les anciens doublons à la corbeille"
            >
              <Trash2 size={14} />
              <span>Fusionner &amp; nettoyer doublons</span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              disabled={busy}
              onClick={() => handleConnectAndSync(true)}
            >
              🔄 Reconnecter (droits partagés)
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExportRecipes}>
              <Download size={14} />
              <span>Exporter recipes.json</span>
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onExportCsv}>
              <FileSpreadsheet size={14} />
              <span>Tableau CSV (Sheets)</span>
            </button>
            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} />
              <span>Importer JSON</span>
              <input type="file" accept="application/json" style={{ display: 'none' }} onChange={handleFileImport} />
            </label>
          </div>
          {state.lastSyncedAt && (
            <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
              Dernière synchro Drive : {new Date(state.lastSyncedAt).toLocaleString('fr-FR')}
            </div>
          )}
        </div>

        {/* Astuce Partage Android (Marmiton / Chrome) + Architecture prête Raspberry Pi */}
        <div className="card-warm" style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <strong style={{ color: 'var(--ink)' }}>📲 Partage direct depuis Marmiton / Chrome</strong> : une fois l’appli installée sur l’écran d’accueil de votre smartphone, utilisez <strong>Partager → L’Appli Familiale</strong> depuis n’importe quel site de recettes pour l’importer en 1 clic !
          </div>
          <div style={{ display: 'flex', gap: 10, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            <HardDrive size={18} style={{ flexShrink: 0, color: 'var(--primary)', marginTop: 2 }} />
            <div>
              <strong style={{ color: 'var(--ink)' }}>Prêt pour la migration Raspberry Pi</strong> : toutes vos données passent par la couche <code>StorageAdapter</code> (fichiers JSON propres + dossier <code>photos/</code>).
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' }}>
            <span>Version <strong>v1.2.0</strong> · Tour de Contrôle QG 100 Missions + Ballons, Citrouille-Disco Boîte à Musique, Voix française native Android, Plongeoir Papa, Canon Peinture + Maman, Arbre-Cabane, Plante Ballons &amp; Manivelle Gashapon</span>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={async () => {
                try {
                  if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    await Promise.all(regs.map((r) => r.update()));
                  }
                  if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                  window.location.reload();
                } catch {
                  window.location.reload();
                }
              }}
            >
              <RefreshCw size={13} />
              <span>Actualiser la version</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
