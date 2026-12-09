import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, PhoneCall, RefreshCw, Shuffle, Volume2, X } from 'lucide-react';
import {
  getCharacterMeta,
  loadWatchtowerMissions,
  parseMissionsCsv,
  saveWatchtowerMissions,
} from '../data/watchtowerMissions';
import { playGardenSound } from '../engine/gardenAudio';
import { speakFrench, stopFrenchSpeech } from '../engine/ttsEngine';
import { driveAdapter } from '../storage/StorageAdapter';

/**
 * QG des Missions de la Tour de Contrôle (façon Pat' Patrouille).
 * - Filtres rapides parents (Lieu / Durée / Énergie)
 * - Appel entrant qui sonne & pulse pour que l'enfant « décroche »
 * - Briefing + consigne de sécurité lus à voix haute par la vraie voix française Android
 * - Validation -> Fanfare + félicitations vocales + +1 🎈 ballon hélium sur la Tour + +1 💧
 * - Synchronisable directement avec `Maison/missions_tour_de_controle.csv` sur Drive !
 */
export function WatchtowerMissionsModal({
  driveFolderId,
  balloonCount = 0,
  muted = false,
  onCompleteMission,
  onClose,
}) {
  const [missions, setMissions] = useState(() => loadWatchtowerMissions());
  const [syncMsg, setSyncMsg] = useState('');
  const [syncing, setSyncing] = useState(false);

  // Filtres rapides discrets pour le parent avant l'appel
  const [lieu, setLieu] = useState('tous');       // 'tous' | 'interieur' | 'exterieur'
  const [duree, setDuree] = useState('tous');     // 'tous' | 'express' | 'moyenne' | 'grande'
  const [energie, setEnergie] = useState('tous'); // 'tous' | 'calme' | 'moyenne' | 'active'

  // Phase du rituel : 'ringing' -> 'briefing' -> 'victory'
  const [phase, setPhase] = useState('ringing');
  const [activeMission, setActiveMission] = useState(null);
  const [recentIds, setRecentIds] = useState([]);

  const filteredMissions = useMemo(() => {
    const activeOnly = missions.filter((m) => m.actif !== false);
    const matching = activeOnly.filter((m) => {
      if (lieu !== 'tous' && m.lieu !== 'partout' && m.lieu !== lieu) return false;
      if (duree === 'express' && m.duree_min > 5) return false;
      if (duree === 'moyenne' && (m.duree_min < 6 || m.duree_min > 12)) return false;
      if (duree === 'grande' && m.duree_min < 13) return false;
      if (energie !== 'tous' && m.energie !== energie) return false;
      return true;
    });
    return matching.length > 0 ? matching : activeOnly;
  }, [missions, lieu, duree, energie]);

  const pickNextMission = useCallback(
    (avoidId = null) => {
      const pool = filteredMissions.filter((m) => m.id !== avoidId && !recentIds.includes(m.id));
      const candidates = pool.length > 0 ? pool : filteredMissions;
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    },
    [filteredMissions, recentIds]
  );

  const readMissionAloud = useCallback((m) => {
    if (!m) return;
    const charMeta = getCharacterMeta(m.personnage);
    const fullSpeech = [m.message_briefing, m.consigne_securite].filter(Boolean).join(' ');
    speakFrench(fullSpeech, { preferGender: charMeta.gender, rate: 0.96, pitch: 1.04 });
  }, []);

  // Sonnerie joyeuse d'alerte à l'ouverture
  useEffect(() => {
    if (phase !== 'ringing') return undefined;
    playGardenSound('alert', muted);
    try {
      navigator.vibrate?.([110, 70, 110]);
    } catch {
      // Ignore sur desktop
    }
    const timer = setInterval(() => {
      playGardenSound('alert', muted);
    }, 3200);
    return () => clearInterval(timer);
  }, [phase, muted]);

  useEffect(() => () => stopFrenchSpeech(), []);

  const handleAnswerCall = () => {
    const next = pickNextMission();
    if (!next) return;
    setActiveMission(next);
    setRecentIds((prev) => [next.id, ...prev].slice(0, 12));
    setPhase('briefing');
    playGardenSound('fanfare', muted);
    setTimeout(() => readMissionAloud(next), 320);
  };

  const handleShuffleMission = () => {
    const next = pickNextMission(activeMission?.id);
    if (!next) return;
    setActiveMission(next);
    setRecentIds((prev) => [next.id, ...prev].slice(0, 12));
    playGardenSound('pouet', muted);
    setTimeout(() => readMissionAloud(next), 220);
  };

  const handleValidateMission = () => {
    if (!activeMission) return;
    const charMeta = getCharacterMeta(activeMission.personnage);
    setPhase('victory');
    playGardenSound('fanfare', muted);
    try {
      navigator.vibrate?.([80, 50, 140]);
    } catch {
      // Ignore
    }
    onCompleteMission?.(activeMission);
    setTimeout(() => {
      speakFrench(
        activeMission.message_victoire || 'Bravo les champions ! On peut toujours compter sur vous !',
        { preferGender: charMeta.gender, rate: 0.98, pitch: 1.07 }
      );
    }, 380);
  };

  const handleSyncFromDrive = async () => {
    if (!driveAdapter.isConnected() || !driveFolderId) {
      setSyncMsg('Connecte Drive dans ⚙️ Réglages pour charger Maison/missions_tour_de_controle.csv.');
      return;
    }
    setSyncing(true);
    setSyncMsg('');
    try {
      const csvText = await driveAdapter.readMissionsCsvFromFolder(driveFolderId);
      if (!csvText) {
        setSyncMsg('Fichier Maison/missions_tour_de_controle.csv introuvable (catalogue intégré actif).');
      } else {
        const parsed = parseMissionsCsv(csvText);
        if (parsed.length > 0) {
          saveWatchtowerMissions(parsed);
          setMissions(parsed);
          setSyncMsg(`✅ ${parsed.length} missions chargées depuis Drive Maison/missions_tour_de_controle.csv !`);
        } else {
          setSyncMsg('Le CSV Drive est vide : catalogue intégré conservé.');
        }
      }
    } catch (err) {
      setSyncMsg(err.message || 'Impossible de lire le CSV sur Drive.');
    } finally {
      setSyncing(false);
    }
  };

  const charMeta = activeMission ? getCharacterMeta(activeMission.personnage) : null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 1360 }} onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 560, maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              🗼 QG de la Tour de Contrôle
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--muted)' }}>
              🎈 {balloonCount} ballon{balloonCount > 1 ? 's' : ''} accroché{balloonCount > 1 ? 's' : ''} · {filteredMissions.length} mission{filteredMissions.length > 1 ? 's' : ''} prête{filteredMissions.length > 1 ? 's' : ''}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        {/* PHASE 1 : APPEL ENTRANT (avec filtres discrets parents au-dessus) */}
        {phase === 'ringing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Filtres rapides parents */}
            <div className="card-warm" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--muted)' }}>
                Filtres parents (optionnels avant de décrocher) :
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  ['tous', '🌍 Partout'],
                  ['interieur', '🏠 Intérieur'],
                  ['exterieur', '🌳 Extérieur'],
                ].map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${lieu === v ? 'active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '4px 9px' }}
                    onClick={() => setLieu(v)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  ['tous', '⏱️ Toutes durées'],
                  ['express', '⚡ 3–5 min'],
                  ['moyenne', '⏱️ 10 min'],
                  ['grande', '🗺️ 15+ min'],
                ].map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${duree === v ? 'active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '4px 9px' }}
                    onClick={() => setDuree(v)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  ['tous', '✨ Toute énergie'],
                  ['calme', '🧘 Calme'],
                  ['moyenne', '🚶 Moyenne'],
                  ['active', '🏃 Bougeote'],
                ].map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${energie === v ? 'active' : ''}`}
                    style={{ fontSize: '0.74rem', padding: '4px 9px' }}
                    onClick={() => setEnergie(v)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Gros bouton lumineux APPEL ENTRANT */}
            <div
              className="card"
              style={{
                textAlign: 'center',
                padding: '26px 18px',
                background: 'linear-gradient(145deg, #FFFDF8 0%, #F8EFE0 100%)',
                borderColor: 'var(--terracotta)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div style={{ fontSize: '3.2rem', lineHeight: 1 }}>🚨🗼🚨</div>
              <div className="serif" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--terracotta)' }}>
                Alerte ! Quelqu’un appelle la Tour de Contrôle !
              </div>
              <button
                type="button"
                className="btn btn-accent garden-magic-btn-pulse"
                style={{
                  padding: '18px 28px',
                  fontSize: '1.22rem',
                  borderRadius: 999,
                  background: '#D94B38',
                  color: '#FAF7F2',
                  border: '3px solid #F4C542',
                }}
                onClick={handleAnswerCall}
              >
                <PhoneCall size={24} />
                <span>📞 DÉCROCHER LA MISSION !</span>
              </button>
            </div>

            {/* Synchro Drive discrète */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--muted)' }}>
              <span>
                📁 Modifiable sur Drive : <code>Maison/missions_tour_de_controle.csv</code>
              </span>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                disabled={syncing}
                onClick={handleSyncFromDrive}
              >
                <RefreshCw size={13} />
                <span>{syncing ? 'Synchro…' : 'Recharger CSV Drive'}</span>
              </button>
            </div>
            {syncMsg && <div style={{ fontSize: '0.76rem', color: 'var(--primary)', fontWeight: 600 }}>{syncMsg}</div>}
          </div>
        )}

        {/* PHASE 2 : BRIEFING DE LA MISSION */}
        {phase === 'briefing' && activeMission && charMeta && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Carte personnage demandeur */}
            <div
              className="card-warm"
              style={{
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                border: `2px solid ${charMeta.color}`,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 18,
                  background: charMeta.color,
                  color: '#FAF7F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '2.2rem',
                  flexShrink: 0,
                }}
              >
                {charMeta.emoji}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: charMeta.color, textTransform: 'uppercase' }}>
                  {charMeta.badge} {activeMission.personnage}
                </div>
                <div className="serif" style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--ink)' }}>
                  {activeMission.titre}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  <span className="pill" style={{ fontSize: '0.72rem' }}>⏱️ {activeMission.duree_min} min</span>
                  <span className="pill" style={{ fontSize: '0.72rem' }}>
                    {activeMission.lieu === 'exterieur' ? '🌳 Extérieur' : activeMission.lieu === 'interieur' ? '🏠 Intérieur' : '🌍 Partout'}
                  </span>
                  {activeMission.materiel && activeMission.materiel.toLowerCase() !== 'aucun' && (
                    <span className="pill pill-brass" style={{ fontSize: '0.72rem' }}>🎒 {activeMission.materiel}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Bulle de briefing */}
            <div
              className="card"
              style={{
                padding: 16,
                fontSize: '1.02rem',
                lineHeight: 1.5,
                color: 'var(--ink)',
                background: 'var(--surface)',
              }}
            >
              « {activeMission.message_briefing} »
            </div>

            {/* Micro-consigne bienveillante */}
            {activeMission.consigne_securite && (
              <div
                className="card-warm"
                style={{
                  padding: '10px 14px',
                  fontSize: '0.88rem',
                  color: 'var(--primary)',
                  fontWeight: 700,
                  borderColor: 'var(--brass)',
                }}
              >
                🛡️ Rappel du QG : {activeMission.consigne_securite}
              </div>
            )}

            {/* Boutons Réécouter / Autre mission / Mission accomplie */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => readMissionAloud(activeMission)}
              >
                <Volume2 size={17} />
                <span>Réécouter</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleShuffleMission}
              >
                <Shuffle size={17} />
                <span>Autre mission</span>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: '16px 20px', fontSize: '1.14rem', borderRadius: 16 }}
              onClick={handleValidateMission}
            >
              <CheckCircle2 size={22} />
              <span>✅ Mission accomplie ! (+1 🎈 sur la Tour)</span>
            </button>
          </div>
        )}

        {/* PHASE 3 : VICTOIRE & BALLON HÉLIUM */}
        {phase === 'victory' && activeMission && charMeta && (
          <div
            className="card-warm"
            style={{
              padding: '24px 18px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 14,
              borderColor: 'var(--brass)',
            }}
          >
            <div style={{ fontSize: '3.4rem', lineHeight: 1 }}>🎉🎈🏆</div>
            <div className="serif" style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--primary)' }}>
              Bravo les champions !
            </div>
            <div style={{ fontSize: '1.02rem', color: 'var(--ink)', lineHeight: 1.45 }}>
              « {activeMission.message_victoire} »
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <span className="pill pill-accent" style={{ fontSize: '0.92rem', padding: '6px 12px' }}>
                🎈 +1 Ballon sur la Tour !
              </span>
              <span className="pill pill-primary" style={{ fontSize: '0.92rem', padding: '6px 12px' }}>
                💧 +1 Goutte Magique !
              </span>
            </div>
            <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setActiveMission(null);
                  setPhase('ringing');
                }}
              >
                📞 Nouvelle mission
              </button>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                🏡 Voir notre ballon sur la Tour !
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
