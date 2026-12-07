import { useCallback, useEffect, useRef, useState } from 'react';
import { Shuffle, X } from 'lucide-react';
import { MASCOT_CATEGORIES, MASCOT_GAGS } from '../data/mascotGags';
import { getMascotSprite } from '../data/mascotSprites';
import '../styles/mascot.css';

// ============================================================================
// Fréquences d'apparition automatique (en millisecondes)
// ============================================================================

const FREQUENCY_RANGES = {
  discret: [55000, 80000],
  rigolo: [28000, 45000],
  clown: [14000, 22000],
};

const CELEBRATE_GAG_IDS = [
  'duo-danse-victoire',
  'duo-super-parents',
  'duo-acrobates-salon',
  'danse-victoire',
  'maman-danse-victoire',
  'super-maman-cape',
  'saut-trampoline',
];

const WHEEL_GAG_IDS = [
  'duo-crepe-sauvee',
  'duo-chef-vs-chef',
  'duo-marche-mains',
  'crepe-plafond',
  'maman-crepe-pro',
  'papa-marche-mains',
  'maman-marche-mains',
];

function randomBetween(min, max) {
  return Math.floor(min + Math.random() * (max - min));
}

function getNextDelayMs(frequency) {
  const [min, max] = FREQUENCY_RANGES[frequency] || FREQUENCY_RANGES.rigolo;
  return randomBetween(min, max);
}

// ============================================================================
// Mini synthétiseur Web Audio (zéro fichier audio externe, doux & rigolo)
// ============================================================================

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playMascotSound(soundType) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (soundType === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.28);
      osc.frequency.exponentialRampToValueAtTime(430, now + 0.42);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
      return;
    }

    if (soundType === 'pop') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.085);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.13, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    if (soundType === 'fanfare') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.1, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === 3 ? 0.36 : 0.16));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.4);
      });
      return;
    }

    if (soundType === 'splat') {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.16);
      oscGain.gain.setValueAtTime(0.001, now);
      oscGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);

      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.09, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.15);
      return;
    }

    // 'whoosh' (défaut)
    const bufferSize = Math.floor(ctx.sampleRate * 0.34);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, now);
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1350, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.34);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.36);
  } catch {
    // Silencieux si le navigateur bloque l'audio avant interaction
  }
}

// ============================================================================
// Sous-composant : Sprite animé avec transition pose 1 → pose 2 en direct
// ============================================================================

function PosedMascotSprite({ character, pose, pose2, poseSwapMs, animClass, flipX, props = [], gagId }) {
  const [swapped, setSwapped] = useState(false);

  useEffect(() => {
    if (!pose2 || !poseSwapMs) return undefined;
    const timer = setTimeout(() => {
      setSwapped(true);
    }, poseSwapMs);
    return () => clearTimeout(timer);
  }, [pose2, poseSwapMs]);

  const currentPose = swapped && pose2 ? pose2 : pose;
  const imgSrc = getMascotSprite(character, currentPose);
  const label = character === 'maman' ? 'Maman' : 'Papa';

  return (
    <span className={`mascot-figure ${animClass || ''}`}>
      <img
        src={imgSrc}
        alt={label}
        className={`mascot-img ${flipX ? 'is-flipped' : ''} ${swapped ? 'pose-swapped' : ''}`}
        draggable="false"
      />
      {props.length > 0 && (
        <span className="mascot-props-layer" aria-hidden="true">
          {props.map((prop, idx) => (
            <span
              key={`${gagId}-p-${idx}`}
              className={`mascot-prop ${prop.className}`}
              style={prop.style}
            >
              {prop.emoji}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

function DuoSpeechContent({ actors }) {
  const [showSecond, setShowSecond] = useState(false);
  const secondActor = actors[1];

  useEffect(() => {
    const delay = secondActor?.speechDelayMs ?? 1200;
    const timer = setTimeout(() => setShowSecond(true), delay);
    return () => clearTimeout(timer);
  }, [secondActor?.speechDelayMs]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {actors[0] && (
        <div className="mascot-duo-line">
          <span className={`mascot-duo-speaker ${actors[0].character}`}>
            {actors[0].name || (actors[0].character === 'maman' ? 'Maman' : 'Papa')}
          </span>
          <span>{actors[0].speech}</span>
        </div>
      )}
      {showSecond && secondActor && (
        <div className="mascot-duo-line">
          <span className={`mascot-duo-speaker ${secondActor.character}`}>
            {secondActor.name || (secondActor.character === 'maman' ? 'Maman' : 'Papa')}
          </span>
          <span>{secondActor.speech}</span>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Composant principal : MascotClown (scène flottante transparente Papa & Maman)
// ============================================================================

export function MascotClown({
  enabled,
  frequency = 'rigolo',
  soundEnabled = true,
  triggerEvent,
  onDisable,
}) {
  const [activeGag, setActiveGag] = useState(null);
  const [exiting, setExiting] = useState(false);
  const [runKey, setRunKey] = useState(0);

  const autoTimerRef = useRef(null);
  const exitTimerRef = useRef(null);
  const hideTimerRef = useRef(null);
  const recentIdsRef = useRef([]);
  const lastTriggerIdRef = useRef(null);

  const clearAllTimers = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (exitTimerRef.current) {
      clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const pickNonRecent = useCallback((pool) => {
    const list = pool.length > 0 ? pool : MASCOT_GAGS;
    const fresh = list.filter((g) => !recentIdsRef.current.includes(g.id));
    const candidates = fresh.length > 0 ? fresh : list;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    recentIdsRef.current = [...recentIdsRef.current.slice(-9), chosen.id];
    return chosen;
  }, []);

  const pickGagForTrigger = useCallback(
    (evt) => {
      if (evt?.type === 'specific' && evt.gagId) {
        const found = MASCOT_GAGS.find((g) => g.id === evt.gagId);
        if (found) {
          recentIdsRef.current = [...recentIdsRef.current.slice(-9), found.id];
          return found;
        }
      }
      if (evt?.type === 'celebrate') {
        const pool = MASCOT_GAGS.filter((g) => CELEBRATE_GAG_IDS.includes(g.id));
        return pickNonRecent(pool);
      }
      if (evt?.type === 'wheel') {
        const pool = MASCOT_GAGS.filter((g) => WHEEL_GAG_IDS.includes(g.id));
        return pickNonRecent(pool);
      }
      return pickNonRecent(MASCOT_GAGS);
    },
    [pickNonRecent],
  );

  const scheduleNextAutoRef = useRef(null);

  const playGag = useCallback(
    (gag) => {
      if (!gag) return;
      clearAllTimers();
      setActiveGag(gag);
      setExiting(false);
      setRunKey((k) => k + 1);

      if (soundEnabled) {
        playMascotSound(gag.soundType);
      }

      const duration = gag.durationMs || 5800;
      const exitDelay = Math.max(900, duration - 360);

      exitTimerRef.current = setTimeout(() => {
        setExiting(true);
      }, exitDelay);

      hideTimerRef.current = setTimeout(() => {
        setActiveGag(null);
        setExiting(false);
        scheduleNextAutoRef.current?.();
      }, duration);
    },
    [clearAllTimers, soundEnabled],
  );

  const scheduleNextAuto = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (!enabled) return;
    const delay = getNextDelayMs(frequency);
    autoTimerRef.current = setTimeout(() => {
      const nextGag = pickNonRecent(MASCOT_GAGS);
      playGag(nextGag);
    }, delay);
  }, [enabled, frequency, pickNonRecent, playGag]);

  useEffect(() => {
    scheduleNextAutoRef.current = scheduleNextAuto;
  }, [scheduleNextAuto]);

  const [prevEnabled, setPrevEnabled] = useState(enabled);
  if (prevEnabled !== enabled) {
    setPrevEnabled(enabled);
    if (!enabled) {
      setActiveGag(null);
      setExiting(false);
    }
  }

  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      return undefined;
    }
    scheduleNextAuto();
    return () => {
      clearAllTimers();
    };
  }, [enabled, frequency, clearAllTimers, scheduleNextAuto]);

  useEffect(() => {
    if (!triggerEvent || triggerEvent.id === lastTriggerIdRef.current) return undefined;
    lastTriggerIdRef.current = triggerEvent.id;
    if (!enabled) return undefined;
    const gag = pickGagForTrigger(triggerEvent);
    const fireTimer = setTimeout(() => {
      playGag(gag);
    }, 0);
    return () => clearTimeout(fireTimer);
  }, [triggerEvent, enabled, pickGagForTrigger, playGag]);

  const handleEncore = () => {
    if (!enabled) return;
    const nextGag = pickNonRecent(MASCOT_GAGS);
    playGag(nextGag);
  };

  const handleChut = () => {
    clearAllTimers();
    setActiveGag(null);
    setExiting(false);
    onDisable?.();
  };

  if (!enabled || !activeGag) return null;

  const isDuo = Array.isArray(activeGag.actors) && activeGag.actors.length > 1;

  return (
    <div className="mascot-stage" aria-live="polite">
      <div
        key={`${activeGag.id}-${runKey}`}
        className={`mascot-actor anchor-${activeGag.anchor} ${exiting ? 'is-exiting' : ''}`}
      >
        {isDuo ? (
          <button
            type="button"
            className="mascot-figure-btn"
            onClick={handleEncore}
            title="Touche Papa & Maman pour un autre gag !"
            aria-label={`Duo Papa & Maman : ${activeGag.title}. Toucher pour un autre gag.`}
          >
            <div className="mascot-duo-row">
              {activeGag.actors.map((actor, idx) => (
                <PosedMascotSprite
                  key={`${activeGag.id}-${runKey}-a-${idx}`}
                  character={actor.character}
                  pose={actor.pose}
                  pose2={actor.pose2}
                  poseSwapMs={actor.poseSwapMs}
                  animClass={actor.animClass}
                  flipX={actor.flipX}
                  gagId={activeGag.id}
                />
              ))}
              {activeGag.props?.length > 0 && (
                <span className="mascot-props-layer" aria-hidden="true">
                  {activeGag.props.map((prop, idx) => (
                    <span
                      key={`${activeGag.id}-dp-${idx}`}
                      className={`mascot-prop ${prop.className}`}
                      style={prop.style}
                    >
                      {prop.emoji}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </button>
        ) : (
          <button
            type="button"
            className="mascot-figure-btn"
            onClick={handleEncore}
            title="Touche le personnage pour une autre bêtise !"
            aria-label={`${activeGag.character === 'maman' ? 'Maman' : 'Papa'} : ${activeGag.title}.`}
          >
            <PosedMascotSprite
              key={`${activeGag.id}-${runKey}-solo`}
              character={activeGag.character || 'papa'}
              pose={activeGag.pose || 'stand'}
              pose2={activeGag.pose2}
              poseSwapMs={activeGag.poseSwapMs}
              animClass={activeGag.animClass}
              flipX={activeGag.flipX}
              props={activeGag.props || []}
              gagId={activeGag.id}
            />
          </button>
        )}

        <div className={`mascot-bubble ${isDuo ? 'mascot-duo-bubble' : ''}`} role="status">
          <div className="mascot-bubble-title">
            {isDuo ? '💑 ' : activeGag.character === 'maman' ? '👩 ' : '🧔 '}
            {activeGag.title}
          </div>
          {isDuo ? (
            <DuoSpeechContent key={`${activeGag.id}-${runKey}-sp`} actors={activeGag.actors} />
          ) : (
            <p className="mascot-bubble-speech">{activeGag.speech}</p>
          )}
          <div className="mascot-bubble-actions">
            <button
              type="button"
              className="mascot-mini-btn encore"
              onClick={handleEncore}
            >
              🎲 Encore !
            </button>
            <button
              type="button"
              className="mascot-mini-btn chut"
              onClick={handleChut}
              title="Désactiver les personnages clowns en 1 clic"
            >
              😴 Chut
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Modale : « Théâtre des 34 gags — Papa & Maman » (MascotGalleryModal)
// ============================================================================

const MODE_OPTIONS = [
  { id: 'off', enabled: false, freq: null, label: '😴 Désactivé', hint: 'Silence total' },
  { id: 'discret', enabled: true, freq: 'discret', label: '🙂 Discret', hint: 'Toutes les ~65 s' },
  { id: 'rigolo', enabled: true, freq: 'rigolo', label: '😄 Rigolo', hint: 'Toutes les ~35 s' },
  { id: 'clown', enabled: true, freq: 'clown', label: '🤪 Mode Clown !', hint: 'Toutes les ~18 s' },
];

export function MascotGalleryModal({
  onClose,
  onPlayGag,
  enabled,
  frequency = 'rigolo',
  onChangeMode,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedCast, setSelectedCast] = useState('all');

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleLaunchGag = (gagId) => {
    if (!enabled) {
      onChangeMode?.(true, frequency || 'rigolo');
    }
    onPlayGag?.(gagId);
    onClose?.();
  };

  const handleSurprise = () => {
    const pool =
      selectedCast === 'all'
        ? MASCOT_GAGS
        : MASCOT_GAGS.filter((g) => g.cast === selectedCast);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || MASCOT_GAGS[0];
    handleLaunchGag(chosen.id);
  };

  const visibleCategories =
    selectedCategory === 'all'
      ? MASCOT_CATEGORIES
      : MASCOT_CATEGORIES.filter((c) => c.id === selectedCategory);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Théâtre des 34 gags de Papa et Maman"
      onClick={onClose}
    >
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            <div className="mascot-gallery-duo-avatars" aria-hidden="true">
              <div className="mascot-gallery-avatar">
                <img src={getMascotSprite('papa', 'stand')} alt="" />
              </div>
              <div className="mascot-gallery-avatar">
                <img src={getMascotSprite('maman', 'stand')} alt="" />
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 className="serif" style={{ margin: 0, fontSize: '1.2rem', color: 'var(--primary)' }}>
                🎭 Théâtre Papa &amp; Maman ({MASCOT_GAGS.length} gags)
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--muted)' }}>
                Vraies poses animées façon BD + 10 interactions Duo !
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Contrôles ON/OFF & Fréquence */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-head">
            <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--primary)' }}>
              🤡 Rythme des apparitions surprises
            </span>
            <button
              type="button"
              className="btn btn-accent btn-xs"
              onClick={handleSurprise}
            >
              <Shuffle size={13} />
              <span>Surprise au hasard !</span>
            </button>
          </div>
          <div className="mascot-mode-grid">
            {MODE_OPTIONS.map((opt) => {
              const isActive = opt.enabled === false
                ? !enabled
                : Boolean(enabled) && frequency === opt.freq;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`mascot-mode-btn ${isActive ? 'active' : ''}`}
                  onClick={() => onChangeMode?.(opt.enabled, opt.freq || frequency || 'rigolo')}
                >
                  <span>{opt.label}</span>
                  <span className="mascot-mode-hint">{opt.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filtre par personnage : Tous / Duo / Papa / Maman */}
        <div className="chip-bar" role="tablist" aria-label="Filtrer par personnage">
          {[
            { id: 'all', label: `🎭 Tous (${MASCOT_GAGS.length})` },
            { id: 'duo', label: `💑 Duo (${MASCOT_GAGS.filter((g) => g.cast === 'duo').length})` },
            { id: 'papa', label: `🧔 Papa (${MASCOT_GAGS.filter((g) => g.cast === 'papa').length})` },
            { id: 'maman', label: `👩 Maman (${MASCOT_GAGS.filter((g) => g.cast === 'maman').length})` },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip ${selectedCast === c.id ? 'active' : ''}`}
              onClick={() => setSelectedCast(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Filtre rapide par catégorie */}
        <div className="chip-bar" role="tablist" aria-label="Catégories de bêtises">
          <button
            type="button"
            className={`chip ${selectedCategory === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedCategory('all')}
          >
            Toutes catégories
          </button>
          {MASCOT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`chip ${selectedCategory === cat.id ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>

        {/* Liste des gags avec miniature de la vraie pose */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {visibleCategories.map((cat) => {
            const gags = MASCOT_GAGS.filter(
              (g) => g.category === cat.id && (selectedCast === 'all' || g.cast === selectedCast)
            );
            if (gags.length === 0) return null;
            return (
              <section key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-head">
                  <div>
                    <h3 className="serif" style={{ margin: 0, fontSize: '1.02rem', color: 'var(--primary)' }}>
                      {cat.emoji} {cat.label}
                    </h3>
                    <p style={{ margin: '1px 0 0', fontSize: '0.76rem', color: 'var(--muted)' }}>
                      {cat.subtitle}
                    </p>
                  </div>
                  <span className="pill">{gags.length} gags</span>
                </div>

                <div className="mascot-gag-grid">
                  {gags.map((gag) => {
                    const thumbChar = gag.actors?.[0]?.character || gag.character || 'papa';
                    const thumbPose = gag.actors?.[0]?.pose || gag.pose || 'stand';
                    return (
                      <button
                        key={gag.id}
                        type="button"
                        className="mascot-gag-card"
                        onClick={() => handleLaunchGag(gag.id)}
                      >
                        <span className="mascot-gag-thumb" aria-hidden="true">
                          <img src={getMascotSprite(thumbChar, thumbPose)} alt="" />
                        </span>
                        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                          <span style={{ fontWeight: 600, fontSize: '0.84rem', lineHeight: 1.2 }}>
                            {gag.cast === 'duo' ? '💑 ' : gag.cast === 'maman' ? '👩 ' : '🧔 '}
                            {gag.title}
                          </span>
                          <span
                            style={{
                              fontSize: '0.73rem',
                              color: 'var(--muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {gag.speech}
                          </span>
                        </span>
                        <span className="mascot-gag-play">▶ Voir</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
