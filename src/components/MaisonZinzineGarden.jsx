import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, Settings, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import {
  CONSTRUCTIONS_CATALOG,
  DEMO_ZINZINE_STATE,
  GARDEN_BASE_MEDIA,
  GARDEN_BASE_VIDEO,
  GARDEN_PLOT_SLOTS,
  getMinAffordableCost,
  HOUSE_SKINS_CATALOG,
  normalizeKidsGarden,
  NOUE_STAGES,
  PLANT_SPECIES,
} from '../data/gardenCatalog';
import { playGardenSound } from '../engine/gardenAudio';
import {
  ButterflySvg,
  DinoGarageOverlaySvg,
  EmptyPlotMoundSvg,
  FestiveGarlandSvg,
  NoueStage1BootsSvg,
  PortholeWindowsOverlaySvg,
  SeedMoundSvg,
  ShySproutSvg,
  SlidingPlushieSvg,
  TobogganStage1RopeSvg,
  TobogganStage2YellowSvg,
  WatchtowerStage1StiltsSvg,
  WatchtowerStage2CabinSvg,
  WaffleRoofOverlaySvg,
  WatercolorCloudSvg,
  WaterRipplesSvg,
} from './GardenSvgArt';

const WORKSHOP_TABS = [
  { id: 'noue', icon: '🌊', label: 'Noue' },
  { id: 'plantes', icon: '🌱', label: 'Plantes' },
  { id: 'constructions', icon: '🏗️', label: 'Chantier' },
  { id: 'maison', icon: '🏠', label: 'Maison' },
];

function DropIcons({ count }) {
  if (!count || count <= 0) return <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>Gratuit</span>;
  const maxVisual = Math.min(count, 5);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }} aria-label={`${count} gouttes`}>
      {Array.from({ length: maxVisual }).map((_, i) => (
        <span key={i} style={{ fontSize: '0.95rem', lineHeight: 1 }}>💧</span>
      ))}
      {count > 5 && <span style={{ fontWeight: 800, fontSize: '0.82rem', marginLeft: 2 }}>×{count}</span>}
    </span>
  );
}

function StageStars({ current, total }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2, fontSize: '0.88rem' }} aria-label={`Niveau ${current} sur ${total}`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} style={{ opacity: i < current ? 1 : 0.28 }}>⭐</span>
      ))}
    </span>
  );
}

export function MaisonZinzineGarden({
  gardenState,
  onUpdateGarden,
  backgroundMedia = GARDEN_BASE_VIDEO,
  compact = false,
  isParentContext = false,
  onOpenFullModal,
}) {
  const realGarden = useMemo(() => normalizeKidsGarden(gardenState), [gardenState]);
  const [demoMode, setDemoMode] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const garden = useMemo(
    () => (demoMode ? { ...realGarden, ...DEMO_ZINZINE_STATE, waterDrops: Math.max(realGarden.waterDrops, 20) } : realGarden),
    [demoMode, realGarden]
  );

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [workshopTab, setWorkshopTab] = useState('noue');
  const [selectedPlotIdx, setSelectedPlotIdx] = useState(null);

  // Animations de gag au tap & déblocage
  const [activeGag, setActiveGag] = useState({}); // { [key]: animType }
  const [gagToast, setGagToast] = useState(null);
  const [particles, setParticles] = useState([]);
  const [slidingPlushieKey, setSlidingPlushieKey] = useState(0);
  const [fishSwimKey, setFishSwimKey] = useState(0);
  const [soundRingKey, setSoundRingKey] = useState(0);
  const [dustCloud, setDustCloud] = useState(null);
  const [justUnlockedKey, setJustUnlockedKey] = useState(null);

  // Panneau parent (appui long 1,5s côté enfants, 1 tap côté parents)
  const [parentPanelOpen, setParentPanelOpen] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);
  const holdIntervalRef = useRef(null);
  const holdStartRef = useRef(0);
  const parentOpenedAtRef = useRef(0);
  const particleIdRef = useRef(1);

  const isVideoBg = useMemo(
    () => !videoFailed && typeof backgroundMedia === 'string' && /\.(mp4|webm|ogg)(\?.*)?$/i.test(backgroundMedia),
    [backgroundMedia, videoFailed]
  );

  const hasAnyUnlock = useMemo(() => {
    if (garden.noueStage > 0) return true;
    if (garden.plots.some(Boolean)) return true;
    if (Object.values(garden.constructions).some((v) => v > 0)) return true;
    return false;
  }, [garden]);

  const unlockCount = useMemo(() => {
    let n = garden.noueStage;
    garden.plots.forEach((p) => {
      if (p) n += p.stage;
    });
    Object.values(garden.constructions).forEach((v) => {
      n += v;
    });
    n += Math.max(0, (garden.unlockedSkins.roof?.length || 1) - 1);
    n += Math.max(0, (garden.unlockedSkins.windows?.length || 1) - 1);
    n += Math.max(0, (garden.unlockedSkins.shed?.length || 1) - 1);
    return n;
  }, [garden]);

  const minCost = useMemo(() => getMinAffordableCost(realGarden), [realGarden]);
  const canAffordSomething = !demoMode && realGarden.waterDrops >= minCost;

  const spawnParticles = useCallback((xPct, yPct, symbols, count = 6) => {
    const batch = Array.from({ length: count }).map((_, i) => {
      const id = (particleIdRef.current += 1);
      const angle = ((i / count) * Math.PI * 1.4) - Math.PI * 0.7;
      const spreadX = Math.round(Math.sin(angle) * (28 + Math.random() * 28));
      const riseY = -Math.round(42 + Math.random() * 44);
      const rot = Math.round((Math.random() - 0.5) * 44);
      return {
        id,
        left: `${xPct + (Math.random() - 0.5) * 6}%`,
        top: `${yPct + (Math.random() - 0.5) * 4}%`,
        symbol: symbols[i % symbols.length],
        px1: `${Math.round(spreadX * 0.35)}px`,
        px2: `${spreadX}px`,
        py2: `${riseY}px`,
        prot: `${rot}deg`,
      };
    });
    setParticles((prev) => [...prev.slice(-18), ...batch]);
    setTimeout(() => {
      const ids = new Set(batch.map((b) => b.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1150);
  }, []);

  const showToast = useCallback((text) => {
    setGagToast({ id: Date.now(), text });
  }, []);

  const triggerGag = useCallback(
    ({ key, anim = 'wiggle', sound = 'pouet', xPct = 50, yPct = 50, symbols = ['✨', '⭐'], toast = '' }) => {
      playGardenSound(sound, garden.muted);
      setActiveGag((prev) => ({ ...prev, [key]: '' }));
      requestAnimationFrame(() => {
        setActiveGag((prev) => ({ ...prev, [key]: anim }));
      });
      if (symbols && symbols.length > 0) {
        spawnParticles(xPct, yPct, symbols, anim === 'rainbow' ? 8 : 5);
      }
      if (toast) showToast(toast);
      setTimeout(() => {
        setActiveGag((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }, anim === 'rainbow' ? 1550 : 1100);
    },
    [garden.muted, spawnParticles, showToast]
  );

  const celebrateUnlock = useCallback(
    (xPct, yPct, unlockKey, isPlant = false, label = '') => {
      playGardenSound(isPlant ? 'water' : 'build', garden.muted);
      setDustCloud({ id: Date.now(), left: `${xPct}%`, top: `${yPct}%`, emoji: isPlant ? '🚿' : '💨' });
      setJustUnlockedKey(unlockKey);
      setTimeout(() => {
        playGardenSound('fanfare', garden.muted);
        spawnParticles(xPct, yPct, ['🎉', '✨', '⭐', '🌈', '💛'], 9);
        if (label) showToast(`🎉 ${label} !`);
      }, 320);
      setTimeout(() => {
        setDustCloud(null);
        setJustUnlockedKey(null);
      }, 1050);
    },
    [garden.muted, spawnParticles, showToast]
  );

  const commitGarden = useCallback(
    (updater) => {
      if (demoMode) {
        showToast('👀 Mode Démo actif (désactive-le dans ⚙️ pour jouer)');
        return;
      }
      onUpdateGarden?.((prev) => updater(normalizeKidsGarden(prev)));
    },
    [demoMode, onUpdateGarden, showToast]
  );

  // Actions d'achat / amélioration
  const handleUpgradeNoue = () => {
    if (realGarden.noueStage >= 4) return;
    const nextMeta = NOUE_STAGES[realGarden.noueStage];
    if (realGarden.waterDrops < nextMeta.cost) return;
    commitGarden((g) => ({
      ...g,
      waterDrops: Math.max(0, g.waterDrops - nextMeta.cost),
      noueStage: g.noueStage + 1,
    }));
    setWorkshopOpen(false);
    celebrateUnlock(64, 78, `noue_${nextMeta.stage}`, false, nextMeta.label);
  };

  const handlePlantOrGrow = (plotIndex, plantId) => {
    const existing = realGarden.plots[plotIndex];
    const targetPlantId = existing ? existing.plantId : plantId;
    const species = PLANT_SPECIES.find((p) => p.id === targetPlantId);
    if (!species) return;
    const nextStage = existing ? existing.stage + 1 : 1;
    if (nextStage > 3) return;
    const stageMeta = species.stages[nextStage - 1];
    if (realGarden.waterDrops < stageMeta.cost) return;

    commitGarden((g) => {
      const nextPlots = [...g.plots];
      nextPlots[plotIndex] = { plantId: targetPlantId, stage: nextStage };
      return {
        ...g,
        waterDrops: Math.max(0, g.waterDrops - stageMeta.cost),
        plots: nextPlots,
      };
    });
    const slot = GARDEN_PLOT_SLOTS[plotIndex];
    setWorkshopOpen(false);
    setSelectedPlotIdx(null);
    celebrateUnlock(slot.left + slot.width / 2, slot.top + 8, `plot_${plotIndex}`, true, stageMeta.label);
  };

  const handleUpgradeConstruction = (constId) => {
    const item = CONSTRUCTIONS_CATALOG.find((c) => c.id === constId);
    if (!item) return;
    const cur = realGarden.constructions[constId] || 0;
    if (cur >= item.stages.length) return;
    const nextStage = item.stages[cur];
    if (realGarden.waterDrops < nextStage.cost) return;

    commitGarden((g) => ({
      ...g,
      waterDrops: Math.max(0, g.waterDrops - nextStage.cost),
      constructions: { ...g.constructions, [constId]: cur + 1 },
    }));
    setWorkshopOpen(false);
    celebrateUnlock(
      item.slot.left + item.slot.width / 2,
      item.slot.top + 14,
      `const_${constId}`,
      false,
      nextStage.label
    );
  };

  const handleSelectOrUnlockSkin = (groupKey, skinId) => {
    const group = HOUSE_SKINS_CATALOG[groupKey];
    const opt = group?.options.find((o) => o.id === skinId);
    if (!opt) return;
    const isUnlocked = (realGarden.unlockedSkins[groupKey] || []).includes(skinId);

    if (isUnlocked) {
      commitGarden((g) => ({
        ...g,
        activeSkins: { ...g.activeSkins, [groupKey]: skinId },
      }));
      playGardenSound(opt.tapSound || 'pouet', garden.muted);
      showToast(`${opt.icon} ${opt.name}`);
      return;
    }

    if (realGarden.waterDrops < opt.cost) return;
    commitGarden((g) => ({
      ...g,
      waterDrops: Math.max(0, g.waterDrops - opt.cost),
      unlockedSkins: {
        ...g.unlockedSkins,
        [groupKey]: Array.from(new Set([...(g.unlockedSkins[groupKey] || []), skinId])),
      },
      activeSkins: { ...g.activeSkins, [groupKey]: skinId },
    }));
    setWorkshopOpen(false);
    celebrateUnlock(36, groupKey === 'roof' ? 24 : 44, `skin_${groupKey}`, false, opt.name);
  };

  // Appui long 3s sur l'engrenage parent
  const cancelHold = useCallback(() => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  const openParentPanel = useCallback(() => {
    parentOpenedAtRef.current = Date.now();
    setParentPanelOpen(true);
    setConfirmReset(false);
  }, []);

  const startHold = () => {
    if (isParentContext) return;
    cancelHold();
    holdStartRef.current = Date.now();
    holdIntervalRef.current = setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / 1500) * 100));
      setHoldProgress(pct);
      if (elapsed >= 1500) {
        cancelHold();
        openParentPanel();
      }
    }, 50);
  };

  useEffect(() => () => cancelHold(), [cancelHold]);

  // Mode aperçu compact pour TodayView
  if (compact) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          className="garden-stage-frame"
          style={{ borderRadius: 16, cursor: onOpenFullModal ? 'pointer' : 'default' }}
          onClick={onOpenFullModal}
          role={onOpenFullModal ? 'button' : undefined}
          tabIndex={onOpenFullModal ? 0 : undefined}
          onKeyDown={(e) => {
            if (onOpenFullModal && (e.key === 'Enter' || e.key === ' ')) onOpenFullModal();
          }}
        >
          <div className="garden-stage-inner">
            <img src={GARDEN_BASE_MEDIA} alt="La Maison Zinzine" className="garden-bg-media" />
            {garden.noueStage >= 2 && (
              <img src="./assets/garden/noue_eau.webp" alt="" className="garden-bg-media" style={{ zIndex: 5 }} />
            )}
            {garden.noueStage >= 3 && (
              <img src="./assets/garden/noue_pont.webp" alt="" className="garden-bg-media" style={{ zIndex: 10 }} />
            )}
            {garden.activeSkins.roof === 'candy' && (
              <img
                src="./assets/garden/maison_bonbon.webp"
                alt=""
                className="garden-bg-media"
                style={{ zIndex: 20, clipPath: HOUSE_SKINS_CATALOG.roof.options[1].clipPath }}
              />
            )}
            {garden.activeSkins.windows === 'gingerbread' && (
              <img
                src="./assets/garden/maison_bonbon.webp"
                alt=""
                className="garden-bg-media"
                style={{ zIndex: 21, clipPath: HOUSE_SKINS_CATALOG.windows.options[1].clipPath }}
              />
            )}
            {garden.constructions.tour === 3 && (
              <img
                src="./assets/garden/tour_controle.webp"
                alt=""
                style={{ position: 'absolute', left: '65%', top: '11.5%', width: '24.5%', zIndex: 31, pointerEvents: 'none' }}
              />
            )}
            {garden.constructions.toboggan === 3 && (
              <img
                src="./assets/garden/toboggan_tube.webp"
                alt=""
                style={{ position: 'absolute', left: '44.2%', top: '34.5%', width: '15.8%', zIndex: 32, pointerEvents: 'none' }}
              />
            )}
            {garden.constructions.brouette >= 1 && (
              <img
                src="./assets/garden/brouette_bottes.webp"
                alt=""
                style={{ position: 'absolute', left: '25.5%', top: '54.5%', width: '13.5%', zIndex: 33, pointerEvents: 'none' }}
              />
            )}
            {garden.plots.map((plot, idx) => {
              if (!plot || plot.stage < 3) return null;
              const sp = PLANT_SPECIES.find((p) => p.id === plot.plantId);
              const slot = GARDEN_PLOT_SLOTS[idx];
              if (!sp) return null;
              return (
                <img
                  key={slot.id}
                  src={sp.asset}
                  alt=""
                  style={{ position: 'absolute', left: `${slot.left}%`, top: `${slot.top}%`, width: `${slot.width}%`, zIndex: slot.zIndex, pointerEvents: 'none' }}
                />
              );
            })}
            <div
              style={{
                position: 'absolute',
                right: 10,
                bottom: 10,
                zIndex: 55,
                padding: '6px 12px',
                borderRadius: 999,
                background: 'rgba(63, 98, 85, 0.92)',
                color: '#FAF7F2',
                fontWeight: 700,
                fontSize: '0.8rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                boxShadow: 'var(--shadow-md)',
              }}
            >
              <span>🪄 Jouer dans la Maison Zinzine</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const firstEmptyPlotIdx = garden.plots.findIndex((p) => !p);
  const activePlotIdx = selectedPlotIdx !== null ? selectedPlotIdx : (firstEmptyPlotIdx >= 0 ? firstEmptyPlotIdx : 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Barre supérieure ultra-visuelle (zéro lecture obligatoire) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            className="pill pill-primary"
            style={{ fontSize: '1.05rem', padding: '6px 14px', fontWeight: 800 }}
            title="Cagnotte commune de Gouttes Magiques"
          >
            💧 {garden.waterDrops}
          </span>
          {demoMode && (
            <span className="pill pill-accent" style={{ fontSize: '0.78rem' }}>
              👀 Mode Démo
            </span>
          )}
          {unlockCount > 0 && !demoMode && (
            <span className="pill pill-brass" style={{ fontSize: '0.8rem' }}>
              ✨ {unlockCount} surprise{unlockCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Bouton Muet discret */}
          <button
            type="button"
            className="icon-btn"
            aria-label={garden.muted ? 'Activer les sons' : 'Couper les sons'}
            title={garden.muted ? 'Sons coupés' : 'Sons activés'}
            onClick={() => onUpdateGarden?.((prev) => ({ ...normalizeKidsGarden(prev), muted: !normalizeKidsGarden(prev).muted }))}
          >
            {garden.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {/* Plein écran */}
          <button
            type="button"
            className="icon-btn"
            aria-label={isFullscreen ? 'Quitter le plein écran' : 'Plein écran'}
            title="Plein écran"
            onClick={() => setIsFullscreen((v) => !v)}
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          {/* Engrenage parent : 1 clic côté parent, appui 1,5 s côté Tablette Enfants */}
          <button
            type="button"
            className="icon-btn"
            aria-label={isParentContext ? 'Paramètres Maison Zinzine' : 'Panneau parent (appui long 1,5 seconde)'}
            title={isParentContext ? 'Paramètres & remise à zéro Maison Zinzine' : 'Parents : maintenir appuyé 1,5 seconde'}
            onClick={isParentContext ? openParentPanel : undefined}
            onPointerDown={!isParentContext ? startHold : undefined}
            onPointerUp={!isParentContext ? cancelHold : undefined}
            onPointerLeave={!isParentContext ? cancelHold : undefined}
            onPointerCancel={!isParentContext ? cancelHold : undefined}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              position: 'relative',
              touchAction: 'none',
              opacity: isParentContext || holdProgress > 0 ? 1 : 0.72,
              background:
                holdProgress > 0
                  ? `conic-gradient(var(--accent) ${holdProgress * 3.6}deg, var(--surface) 0deg)`
                  : undefined,
            }}
          >
            <Settings size={17} />
          </button>
        </div>
      </div>

      {/* SCÈNE INTERACTIVE EMPILÉE EN CALQUES (aspect 1024/669 ≈ 3/2) */}
      <div className={`garden-stage-frame ${isFullscreen ? 'is-fullscreen' : ''}`}>
        {isFullscreen && (
          <div
            style={{
              position: 'fixed',
              top: 12,
              right: 12,
              zIndex: 1250,
              display: 'flex',
              gap: 8,
            }}
          >
            <span className="pill pill-primary" style={{ fontSize: '1rem', padding: '6px 14px' }}>
              💧 {garden.waterDrops}
            </span>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => setWorkshopOpen(true)}
            >
              🪄 Atelier
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ background: 'rgba(250,247,242,0.94)' }}
              onClick={() => setIsFullscreen(false)}
              aria-label="Quitter le plein écran"
            >
              <X size={20} />
            </button>
          </div>
        )}

        <div className="garden-stage-inner">
          {/* z-0 : Fond vivant (boucle vidéo maison_base_loop.mp4 sans contrôles, ou fallback image maison_base.webp) */}
          {isVideoBg ? (
            <video
              src={backgroundMedia}
              poster={GARDEN_BASE_MEDIA}
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onError={() => setVideoFailed(true)}
              className="garden-bg-media"
              style={{ zIndex: 0 }}
            />
          ) : (
            <img src={GARDEN_BASE_MEDIA} alt="La Maison Zinzine" decoding="async" className="garden-bg-media" style={{ zIndex: 0 }} />
          )}

          {/* z-5 : Calque Noue Eau masqué sur le sol uniquement (le ciel et les arbres restent animés !) */}
          {garden.noueStage >= 2 && (
            <img
              src="./assets/garden/noue_eau.webp"
              alt=""
              decoding="async"
              className="garden-bg-media garden-crossfade garden-ground-mask"
              style={{ zIndex: 5 }}
            />
          )}

          {/* z-10 : Calque Noue Pont masqué sur le sol uniquement */}
          {garden.noueStage >= 3 && (
            <img
              src="./assets/garden/noue_pont.webp"
              alt=""
              decoding="async"
              className="garden-bg-media garden-crossfade garden-ground-mask"
              style={{ zIndex: 10 }}
            />
          )}

          {/* Reflets scintillants sur l'eau dès l'étape 2 */}
          {garden.noueStage >= 2 && (
            <div className="garden-bg-media" style={{ zIndex: 12, pointerEvents: 'none' }}>
              <WaterRipplesSvg />
            </div>
          )}

          {/* Étape 1 Noue : Touffes & Bottes dans la boue (visible tant que la rivière n'est pas remplie, ou cliquable en bord de noue) */}
          {garden.noueStage === 1 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.noue1 ? `garden-gag-${activeGag.noue1}` : ''} ${justUnlockedKey === 'noue_1' ? 'garden-unlock-pop' : ''}`}
              style={{ left: '54%', top: '76%', width: '19%', zIndex: 14 }}
              aria-label="Bottes dans la boue"
              onClick={() =>
                triggerGag({
                  key: 'noue1',
                  anim: 'splash',
                  sound: 'splatch',
                  xPct: 62,
                  yPct: 80,
                  symbols: ['💦', '💧', '🌿'],
                  toast: NOUE_STAGES[0].gagBubble,
                })
              }
            >
              <NoueStage1BootsSvg />
            </button>
          )}

          {/* Zone cliquable du Pont en bois (étape 3+) */}
          {garden.noueStage >= 3 && (
            <button
              type="button"
              className="garden-layer-btn"
              style={{ left: '62%', top: '76%', width: '27%', height: '14%', zIndex: 15 }}
              aria-label="Pont des Explorateurs"
              onClick={() =>
                triggerGag({
                  key: 'noue3',
                  anim: 'bounce',
                  sound: 'footsteps',
                  xPct: 75,
                  yPct: 81,
                  symbols: ['👣', '✨', '🌸'],
                  toast: NOUE_STAGES[2].gagBubble,
                })
              }
            />
          )}

          {/* z-20 : Relooking indépendant de la Maison (Toit, Fenêtres, Abri) */}
          {/* Toit Bonbons (clip-path précis sur le toit uniquement) */}
          {garden.activeSkins.roof === 'candy' && (
            <>
              <img
                src="./assets/garden/maison_bonbon.webp"
                alt=""
                className={`garden-bg-media garden-crossfade ${justUnlockedKey === 'skin_roof' ? 'garden-unlock-pop' : ''}`}
                style={{ zIndex: 20, clipPath: HOUSE_SKINS_CATALOG.roof.options[1].clipPath }}
              />
              <button
                type="button"
                className="garden-layer-btn"
                style={{ left: '19%', top: '17%', width: '34%', height: '15%', zIndex: 24 }}
                aria-label="Toit en bonbons"
                onClick={() =>
                  triggerGag({
                    key: 'roof_candy',
                    anim: 'bounce',
                    sound: 'umbrella',
                    xPct: 36,
                    yPct: 24,
                    symbols: ['🍬', '🍭', '🌈', '✨'],
                    toast: 'Pluie de bonbons ! 🍬',
                  })
                }
              />
            </>
          )}

          {/* Toit en Gaufres géantes (SVG calé sur le toit) */}
          {garden.activeSkins.roof === 'waffle' && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.roof_waffle ? 'garden-gag-bounce' : ''} ${justUnlockedKey === 'skin_roof' ? 'garden-unlock-pop' : ''}`}
              style={{ left: '18.2%', top: '16.8%', width: '35.5%', height: '16.5%', zIndex: 24 }}
              aria-label="Toit en gaufres"
              onClick={() =>
                triggerGag({
                  key: 'roof_waffle',
                  anim: 'bounce',
                  sound: 'pouet',
                  xPct: 36,
                  yPct: 24,
                  symbols: ['🧇', '🍯', '✨'],
                  toast: 'Miam les gaufres ! 🧇',
                })
              }
            >
              <WaffleRoofOverlaySvg />
            </button>
          )}

          {/* Fenêtres Pain d'épices (clip-path précis sur les fenêtres uniquement) */}
          {garden.activeSkins.windows === 'gingerbread' && (
            <>
              <img
                src="./assets/garden/maison_bonbon.webp"
                alt=""
                decoding="async"
                className={`garden-bg-media garden-crossfade ${justUnlockedKey === 'skin_windows' ? 'garden-unlock-pop' : ''}`}
                style={{ zIndex: 21, clipPath: HOUSE_SKINS_CATALOG.windows.options[1].clipPath }}
              />
              <button
                type="button"
                className="garden-layer-btn"
                style={{ left: '25%', top: '32%', width: '20%', height: '22%', zIndex: 24 }}
                aria-label="Fenêtres en pain d'épices"
                onClick={() =>
                  triggerGag({
                    key: 'win_ginger',
                    anim: 'wiggle',
                    sound: 'xylophone',
                    xPct: 34,
                    yPct: 41,
                    symbols: ['🍪', '❄️', '✨'],
                    toast: 'Miam pain d’épices ! 🍪',
                  })
                }
              />
            </>
          )}

          {/* Hublots de sous-marin avec poisson qui nage au tap */}
          {garden.activeSkins.windows === 'porthole' && (
            <>
              <div className="garden-bg-media" style={{ zIndex: 22, pointerEvents: 'none' }}>
                <PortholeWindowsOverlaySvg key={fishSwimKey} fishSwim={fishSwimKey > 0} />
              </div>
              <button
                type="button"
                className="garden-layer-btn"
                style={{ left: '24%', top: '31%', width: '24%', height: '24%', zIndex: 24 }}
                aria-label="Hublots de sous-marin"
                onClick={() => {
                  setFishSwimKey((k) => k + 1);
                  triggerGag({
                    key: 'win_port',
                    anim: 'splash',
                    sound: 'splash',
                    xPct: 34,
                    yPct: 40,
                    symbols: ['🐠', '🫧', '💧'],
                    toast: 'Bloup-bloup ! 🐠',
                  });
                }}
              />
            </>
          )}

          {/* Abri bois → Garage à Dino & Fusée en carton */}
          {garden.activeSkins.shed === 'dino_garage' && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.shed_dino ? 'garden-gag-bounce' : ''} ${justUnlockedKey === 'skin_shed' ? 'garden-unlock-pop' : ''}`}
              style={{ left: '51.5%', top: '43.5%', width: '10.2%', zIndex: 25 }}
              aria-label="Garage à Dinosaure"
              onClick={() =>
                triggerGag({
                  key: 'shed_dino',
                  anim: 'bounce',
                  sound: 'croa',
                  xPct: 56,
                  yPct: 48,
                  symbols: ['🦕', '🚀', '⭐'],
                  toast: 'Graou rigolo ! 🦕🚀',
                })
              }
            >
              <DinoGarageOverlaySvg />
            </button>
          )}

          {/* z-30 : Constructions géantes */}
          {/* Guirlandes de fête (Brouette étape 2) */}
          {garden.constructions.brouette >= 2 && (
            <button
              type="button"
              className={`garden-layer-btn garden-idle-breeze ${activeGag.garland ? 'garden-gag-wiggle' : ''}`}
              style={{ left: '50.5%', top: '29.5%', width: '24%', zIndex: 30 }}
              aria-label="Guirlandes de fête"
              onClick={() =>
                triggerGag({
                  key: 'garland',
                  anim: 'wiggle',
                  sound: 'xylophone',
                  xPct: 62,
                  yPct: 34,
                  symbols: ['🎏', '🎉', '✨'],
                  toast: 'C’est la fête au jardin ! 🎏',
                })
              }
            >
              <FestiveGarlandSvg />
            </button>
          )}

          {/* Tour de Contrôle des Petits Chefs (3 étapes) */}
          {garden.constructions.tour >= 1 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.tour ? 'garden-gag-watchtower' : ''} ${justUnlockedKey === 'const_tour' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${CONSTRUCTIONS_CATALOG[1].slot.left}%`,
                top: `${CONSTRUCTIONS_CATALOG[1].slot.top}%`,
                width: `${CONSTRUCTIONS_CATALOG[1].slot.width}%`,
                zIndex: CONSTRUCTIONS_CATALOG[1].slot.zIndex,
              }}
              aria-label="Tour de Contrôle des Petits Chefs"
              onClick={() => {
                setSoundRingKey((k) => k + 1);
                triggerGag({
                  key: 'tour',
                  anim: 'watchtower',
                  sound: 'alert',
                  xPct: 76,
                  yPct: 24,
                  symbols: ['🔔', '🎉', '⭐', '🚩'],
                  toast: 'Alerte goûter ! 🔔',
                });
              }}
            >
              {garden.constructions.tour === 1 && <WatchtowerStage1StiltsSvg />}
              {garden.constructions.tour === 2 && <WatchtowerStage2CabinSvg />}
              {garden.constructions.tour >= 3 && (
                <>
                  <img src="./assets/garden/tour_controle.webp" alt="Tour de Contrôle" />
                  <span className="garden-telescope-glint" style={{ left: '26%', top: '21%' }} />
                </>
              )}
            </button>
          )}
          {soundRingKey > 0 && (
            <div key={soundRingKey} className="garden-sound-ring" style={{ left: '77%', top: '25%' }} />
          )}

          {/* Toboggan de la fenêtre droite (3 étapes) */}
          {garden.constructions.toboggan >= 1 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.toboggan ? 'garden-gag-bounce' : ''} ${justUnlockedKey === 'const_toboggan' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${CONSTRUCTIONS_CATALOG[0].slot.left}%`,
                top: `${CONSTRUCTIONS_CATALOG[0].slot.top}%`,
                width: garden.constructions.toboggan === 1 ? '8.5%' : `${CONSTRUCTIONS_CATALOG[0].slot.width}%`,
                zIndex: CONSTRUCTIONS_CATALOG[0].slot.zIndex,
              }}
              aria-label="Toboggan Express de la fenêtre"
              onClick={() => {
                if (garden.constructions.toboggan >= 3) {
                  setSlidingPlushieKey((k) => k + 1);
                }
                triggerGag({
                  key: 'toboggan',
                  anim: 'bounce',
                  sound: 'wheee',
                  xPct: 56,
                  yPct: 54,
                  symbols: ['⭐', '🌈', '✨'],
                  toast: 'Whiiiiii ! 🧸✨',
                });
              }}
            >
              {garden.constructions.toboggan === 1 && <TobogganStage1RopeSvg />}
              {garden.constructions.toboggan === 2 && <TobogganStage2YellowSvg />}
              {garden.constructions.toboggan >= 3 && (
                <img src="./assets/garden/toboggan_tube.webp" alt="Méga Toboggan-Tube arc-en-ciel" />
              )}
            </button>
          )}
          {slidingPlushieKey > 0 && (
            <div key={slidingPlushieKey} className="garden-slide-plushie">
              <SlidingPlushieSvg />
            </div>
          )}

          {/* Brouette-Turbo & Bottes (devant la maison) */}
          {garden.constructions.brouette >= 1 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.brouette ? 'garden-gag-wiggle' : ''} ${justUnlockedKey === 'const_brouette' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${CONSTRUCTIONS_CATALOG[2].slot.left}%`,
                top: `${CONSTRUCTIONS_CATALOG[2].slot.top}%`,
                width: `${CONSTRUCTIONS_CATALOG[2].slot.width}%`,
                zIndex: CONSTRUCTIONS_CATALOG[2].slot.zIndex,
              }}
              aria-label="Brouette-Turbo et bottes jaunes"
              onClick={() =>
                triggerGag({
                  key: 'brouette',
                  anim: 'wiggle',
                  sound: 'pouet',
                  xPct: 32,
                  yPct: 58,
                  symbols: ['🌻', '✨', '💨'],
                  toast: 'Brouette-Turbo ! 🌻',
                })
              }
            >
              <img src="./assets/garden/brouette_bottes.webp" alt="Brouette et bottes" />
            </button>
          )}

          {/* Canard jaune à bulles (Noue étape 2+) */}
          {garden.noueStage >= 2 && (
            <button
              type="button"
              className={`garden-layer-btn garden-idle-bob ${activeGag.duck ? 'garden-gag-wiggle' : ''} ${justUnlockedKey === 'noue_2' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${NOUE_STAGES[1].slot.left}%`,
                top: `${NOUE_STAGES[1].slot.top}%`,
                width: `${NOUE_STAGES[1].slot.width}%`,
                zIndex: NOUE_STAGES[1].slot.zIndex,
              }}
              aria-label="Canard jaune à bulles"
              onClick={() =>
                triggerGag({
                  key: 'duck',
                  anim: 'wiggle',
                  sound: 'couic',
                  xPct: 72,
                  yPct: 76,
                  symbols: ['🫧', '🫧', '💧', '✨'],
                  toast: NOUE_STAGES[1].gagBubble,
                })
              }
            >
              <img src={NOUE_STAGES[1].stickerAsset} alt="Canard à bulles" />
            </button>
          )}

          {/* Grenouille couronnée sur nénuphar (Noue étape 4) */}
          {garden.noueStage >= 4 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.frog ? 'garden-gag-hop' : ''} ${justUnlockedKey === 'noue_4' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${NOUE_STAGES[3].slot.left}%`,
                top: `${NOUE_STAGES[3].slot.top}%`,
                width: `${NOUE_STAGES[3].slot.width}%`,
                zIndex: NOUE_STAGES[3].slot.zIndex,
              }}
              aria-label="Grenouille couronnée sur nénuphar"
              onClick={() =>
                triggerGag({
                  key: 'frog',
                  anim: 'hop',
                  sound: 'croa',
                  xPct: 60,
                  yPct: 83,
                  symbols: ['👑', '💦', '🌸', '✨'],
                  toast: NOUE_STAGES[3].gagBubble,
                })
              }
            >
              <img src={NOUE_STAGES[3].stickerAsset} alt="Grenouille couronnée" />
            </button>
          )}

          {/* z-40 : Les 5 parcelles du Potager des Plantes Zinzins */}
          {GARDEN_PLOT_SLOTS.map((slot, idx) => {
            const plot = garden.plots[idx];
            if (!plot) {
              // Parcelle libre discrète et scintillante si gouttes >= 1
              return (
                <button
                  key={slot.id}
                  type="button"
                  className="garden-layer-btn"
                  style={{
                    left: `${slot.left}%`,
                    top: `${slot.top + 10}%`,
                    width: `${Math.max(10, slot.width - 3)}%`,
                    zIndex: slot.zIndex,
                    opacity: realGarden.waterDrops >= 1 ? 0.95 : 0.65,
                  }}
                  aria-label={`Planter une graine (${slot.label})`}
                  onClick={() => {
                    setSelectedPlotIdx(idx);
                    setWorkshopTab('plantes');
                    setWorkshopOpen(true);
                  }}
                >
                  <EmptyPlotMoundSvg pulse={realGarden.waterDrops >= 1 && !demoMode} />
                </button>
              );
            }

            const sp = PLANT_SPECIES.find((p) => p.id === plot.plantId);
            if (!sp) return null;
            const gagKey = `plot_${idx}`;
            const gagAnim = activeGag[gagKey];
            const isFull = plot.stage >= 3;
            const particleMap = {
              carrot_rocket: ['💨', '🚀', '⭐', '🔥'],
              trumpet_mushroom: ['🎵', '🎶', '🎼', '✨'],
              broccoli_umbrella: ['⭐', '💚', '✨', '🌟'],
              spring_fern: ['🌀', '✨', '🌿'],
              spaghetti_tree: ['🍝', '🍅', '🌿', '💃'],
              disco_pumpkin: ['🪩', '✨', '🌈', '🎵', '⭐'],
            };

            return (
              <button
                key={slot.id}
                type="button"
                className={`garden-layer-btn ${isFull ? 'garden-idle-sway' : ''} ${gagAnim ? `garden-gag-${gagAnim}` : ''} ${justUnlockedKey === gagKey ? 'garden-unlock-pop' : ''}`}
                style={{
                  left: `${slot.left}%`,
                  top: `${isFull ? slot.top : slot.top + 8}%`,
                  width: `${isFull ? slot.width : slot.width * 0.78}%`,
                  zIndex: slot.zIndex,
                  '--idle-dur': sp.idleDuration,
                }}
                aria-label={sp.name}
                onClick={() =>
                  triggerGag({
                    key: gagKey,
                    anim: isFull ? sp.tapAnimation : 'wiggle',
                    sound: isFull ? sp.tapSound : 'boing',
                    xPct: slot.left + slot.width / 2,
                    yPct: slot.top + 4,
                    symbols: isFull ? (particleMap[sp.id] || ['✨', '⭐']) : ['🌱', '✨'],
                    toast: isFull ? sp.gagBubble : `${sp.icon} ${sp.stages[plot.stage - 1].label} !`,
                  })
                }
              >
                {plot.stage === 1 && <SeedMoundSvg tint={sp.tint} />}
                {plot.stage === 2 && <ShySproutSvg tint={sp.tint} />}
                {plot.stage >= 3 && <img src={sp.asset} alt={sp.name} />}
              </button>
            );
          })}

          {/* z-50 : Couche atmosphérique permanente (nuages CSS en mode image fixe + papillons vivants) */}
          <div className="garden-bg-media" style={{ zIndex: 48, pointerEvents: 'none' }}>
            {!isVideoBg && (
              <>
                <div className="garden-cloud-1"><WatercolorCloudSvg opacity={0.72} /></div>
                <div className="garden-cloud-2"><WatercolorCloudSvg opacity={0.58} /></div>
                <div className="garden-cloud-3"><WatercolorCloudSvg opacity={0.62} /></div>
              </>
            )}

            {hasAnyUnlock && (
              <>
                <div className="garden-butterfly garden-butterfly-1">
                  <ButterflySvg colorA="#F48FB1" colorB="#FFD54F" />
                </div>
                {unlockCount >= 3 && (
                  <div className="garden-butterfly garden-butterfly-2">
                    <ButterflySvg colorA="#81D4FA" colorB="#CE93D8" />
                  </div>
                )}
                {unlockCount >= 6 && (
                  <div className="garden-butterfly garden-butterfly-3">
                    <ButterflySvg colorA="#FFB74D" colorB="#AED581" />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Particules & Nuage de déblocage & Bulle de gag */}
          {particles.map((p) => (
            <span
              key={p.id}
              className="garden-particle"
              style={{
                left: p.left,
                top: p.top,
                '--px1': p.px1,
                '--px2': p.px2,
                '--py2': p.py2,
                '--prot': p.prot,
              }}
            >
              {p.symbol}
            </span>
          ))}

          {dustCloud && (
            <div key={dustCloud.id} className="garden-dust-cloud" style={{ left: dustCloud.left, top: dustCloud.top }}>
              {dustCloud.emoji}
            </div>
          )}

          {gagToast && (
            <div key={gagToast.id} className="garden-gag-toast">
              {gagToast.text}
            </div>
          )}
        </div>
      </div>

      {/* Bouton principal XXL « Atelier Magique » (pulse dès que des gouttes peuvent débloquer quelque chose) */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-accent ${canAffordSomething ? 'garden-magic-btn-pulse' : ''}`}
          style={{ flex: 1, padding: '14px 18px', fontSize: '1.08rem', borderRadius: 16, minWidth: 210 }}
          onClick={() => {
            setSelectedPlotIdx(null);
            setWorkshopOpen(true);
          }}
        >
          <Sparkles size={20} />
          <span>🪄 Atelier Magique {canAffordSomething ? '· Prêt !' : ''}</span>
        </button>
      </div>

      {/* TIROIR DE CONSTRUCTION (Bottom Sheet XXL adapté aux petits doigts) */}
      {workshopOpen && (
        <div className="modal-backdrop" style={{ zIndex: 1300 }} onClick={() => setWorkshopOpen(false)}>
          <div
            className="modal-sheet"
            style={{ maxWidth: 640, maxHeight: '84vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
                  🪄 Atelier Magique
                </h2>
                <span className="pill pill-primary" style={{ fontSize: '0.95rem', fontWeight: 800 }}>
                  💧 {garden.waterDrops}
                </span>
              </div>
              <button type="button" className="icon-btn" onClick={() => setWorkshopOpen(false)} aria-label="Fermer">
                <X size={20} />
              </button>
            </div>

            {/* 4 gros onglets icônes */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 14 }}>
              {WORKSHOP_TABS.map((t) => {
                const active = workshopTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkshopTab(t.id)}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 16,
                      border: `2px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                      background: active ? 'var(--primary)' : 'var(--surface-warm)',
                      color: active ? '#FAF7F2' : 'var(--ink)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 3,
                      fontWeight: 700,
                      fontSize: '0.82rem',
                    }}
                  >
                    <span style={{ fontSize: '1.65rem', lineHeight: 1 }}>{t.icon}</span>
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* ONGLET 1 : LA NOUE */}
            {workshopTab === 'noue' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: 'var(--primary)' }}>🌊 La Noue → Le Lagon Farfelu</strong>
                  <StageStars current={garden.noueStage} total={4} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                  {NOUE_STAGES.map((st) => {
                    const done = garden.noueStage >= st.stage;
                    const isNext = garden.noueStage === st.stage - 1;
                    const affordable = isNext && realGarden.waterDrops >= st.cost && !demoMode;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!affordable}
                        onClick={handleUpgradeNoue}
                        className="card-warm"
                        style={{
                          padding: 12,
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          border: `2px solid ${done ? 'var(--primary)' : affordable ? 'var(--accent)' : 'var(--border)'}`,
                          opacity: done || isNext ? 1 : 0.55,
                          cursor: affordable ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ width: 56, height: 56, borderRadius: 14, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                          {st.stickerAsset ? (
                            <img src={st.stickerAsset} alt="" style={{ width: '90%', height: '90%', objectFit: 'contain' }} />
                          ) : (
                            <span style={{ fontSize: '2rem' }}>{st.icon}</span>
                          )}
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.94rem', color: 'var(--ink)' }}>
                            {done ? '✅ ' : ''}{st.label}
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', margin: '2px 0 6px' }}>{st.funDescription}</div>
                          {!done && (
                            <span className={`pill ${affordable ? 'pill-accent' : ''}`} style={{ fontSize: '0.78rem' }}>
                              <DropIcons count={st.cost} />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ONGLET 2 : LES PLANTES ZINZINS (5 parcelles) */}
            {workshopTab === 'plantes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* Sélecteur visuel des 5 parcelles */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {GARDEN_PLOT_SLOTS.map((slot, idx) => {
                    const p = garden.plots[idx];
                    const sp = p ? PLANT_SPECIES.find((s) => s.id === p.plantId) : null;
                    const isSel = activePlotIdx === idx;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelectedPlotIdx(idx)}
                        style={{
                          flex: '1 1 82px',
                          padding: '8px 6px',
                          borderRadius: 14,
                          border: `2px solid ${isSel ? 'var(--primary)' : 'var(--border)'}`,
                          background: isSel ? 'var(--surface-warm)' : 'var(--surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <span style={{ fontSize: '1.35rem' }}>{sp ? sp.icon : '➕'}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--primary)' }}>
                          {sp ? `${'⭐'.repeat(p.stage)}` : `Coin ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Si la parcelle choisie a déjà une plante → bouton XXL pour la faire grandir */}
                {garden.plots[activePlotIdx] ? (() => {
                  const p = garden.plots[activePlotIdx];
                  const sp = PLANT_SPECIES.find((s) => s.id === p.plantId);
                  if (!sp) return null;
                  const nextStage = p.stage < 3 ? sp.stages[p.stage] : null;
                  const affordable = nextStage && realGarden.waterDrops >= nextStage.cost && !demoMode;
                  return (
                    <div className="card-warm" style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 14, border: '2px solid var(--brass)' }}>
                      <img src={sp.asset} alt={sp.name} style={{ width: 76, height: 76, objectFit: 'contain' }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--primary)' }}>{sp.name}</div>
                        <StageStars current={p.stage} total={3} />
                        {nextStage ? (
                          <div style={{ marginTop: 8 }}>
                            <button
                              type="button"
                              className={`btn ${affordable ? 'btn-accent' : 'btn-outline'}`}
                              disabled={!affordable}
                              onClick={() => handlePlantOrGrow(activePlotIdx, sp.id)}
                            >
                              <span>🚿 Faire grandir ({nextStage.label})</span>
                              <DropIcons count={nextStage.cost} />
                            </button>
                          </div>
                        ) : (
                          <div style={{ marginTop: 6, fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                            🎉 Plante Géante au maximum ! Touche-la dans le jardin pour son gag !
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })() : (
                  /* Sinon : choisir quelle graine planter dans cette parcelle libre */
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                    {PLANT_SPECIES.map((sp) => {
                      const cost = sp.stages[0].cost;
                      const affordable = realGarden.waterDrops >= cost && !demoMode;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          disabled={!affordable}
                          onClick={() => handlePlantOrGrow(activePlotIdx, sp.id)}
                          className="card-warm"
                          style={{
                            padding: 10,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 6,
                            border: `2px solid ${affordable ? 'var(--accent)' : 'var(--border)'}`,
                            opacity: affordable ? 1 : 0.55,
                          }}
                        >
                          <img src={sp.asset} alt={sp.name} style={{ width: 68, height: 68, objectFit: 'contain' }} />
                          <div style={{ fontWeight: 800, fontSize: '0.88rem', textAlign: 'center', color: 'var(--ink)' }}>
                            {sp.icon} {sp.name}
                          </div>
                          <span className={`pill ${affordable ? 'pill-accent' : ''}`} style={{ fontSize: '0.76rem' }}>
                            <DropIcons count={cost} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ONGLET 3 : CONSTRUCTIONS DÉJANTÉES */}
            {workshopTab === 'constructions' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {CONSTRUCTIONS_CATALOG.map((item) => {
                  const cur = garden.constructions[item.id] || 0;
                  const next = cur < item.stages.length ? item.stages[cur] : null;
                  const affordable = next && realGarden.waterDrops >= next.cost && !demoMode;
                  const previewAsset = item.stages[item.stages.length - 1].asset;
                  return (
                    <div
                      key={item.id}
                      className="card-warm"
                      style={{
                        padding: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        border: `2px solid ${!next ? 'var(--primary)' : affordable ? 'var(--accent)' : 'var(--border)'}`,
                      }}
                    >
                      <div style={{ width: 68, height: 68, borderRadius: 14, background: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        {previewAsset ? (
                          <img src={previewAsset} alt={item.name} style={{ width: '92%', height: '92%', objectFit: 'contain' }} />
                        ) : (
                          <span style={{ fontSize: '2rem' }}>{item.icon}</span>
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <strong style={{ fontSize: '0.96rem', color: 'var(--ink)' }}>{item.icon} {item.name}</strong>
                          <StageStars current={cur} total={item.stages.length} />
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)', margin: '3px 0 8px' }}>
                          {next ? next.funDescription : '🎉 Chantier terminé ! Touche-le dans le jardin !'}
                        </div>
                        {next && (
                          <button
                            type="button"
                            className={`btn btn-sm ${affordable ? 'btn-accent' : 'btn-outline'}`}
                            disabled={!affordable}
                            onClick={() => handleUpgradeConstruction(item.id)}
                          >
                            <span>🔨 {next.label}</span>
                            <DropIcons count={next.cost} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ONGLET 4 : RELOOKING DE LA MAISON (SKINS INTERCHANGEABLES) */}
            {workshopTab === 'maison' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {Object.entries(HOUSE_SKINS_CATALOG).map(([groupKey, group]) => (
                  <div key={groupKey} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <strong style={{ color: 'var(--primary)', fontSize: '0.94rem' }}>
                      {group.icon} {group.groupLabel}
                    </strong>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                      {group.options.map((opt) => {
                        const unlocked = (garden.unlockedSkins[groupKey] || []).includes(opt.id);
                        const active = garden.activeSkins[groupKey] === opt.id;
                        const affordable = !unlocked && realGarden.waterDrops >= opt.cost && !demoMode;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!unlocked && !affordable}
                            onClick={() => handleSelectOrUnlockSkin(groupKey, opt.id)}
                            className="card-warm"
                            style={{
                              padding: 10,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 5,
                              border: `2px solid ${active ? 'var(--primary)' : affordable ? 'var(--accent)' : 'var(--border)'}`,
                              background: active ? 'rgba(63, 98, 85, 0.1)' : undefined,
                              opacity: unlocked || affordable ? 1 : 0.55,
                            }}
                          >
                            <span style={{ fontSize: '1.85rem' }}>{opt.icon}</span>
                            <span style={{ fontWeight: 800, fontSize: '0.84rem', textAlign: 'center' }}>{opt.name}</span>
                            {active ? (
                              <span className="pill pill-primary" style={{ fontSize: '0.72rem' }}>✅ Actif</span>
                            ) : unlocked ? (
                              <span className="pill" style={{ fontSize: '0.72rem' }}>Mettre</span>
                            ) : (
                              <span className={`pill ${affordable ? 'pill-accent' : ''}`} style={{ fontSize: '0.74rem' }}>
                                <DropIcons count={opt.cost} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANNEAU PARENT DISCRET */}
      {parentPanelOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1350 }}
          onClick={() => {
            if (Date.now() - parentOpenedAtRef.current > 450) {
              setParentPanelOpen(false);
            }
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h2 className="serif" style={{ margin: 0, fontSize: '1.15rem', color: 'var(--primary)' }}>
                  ⚙️ Panneau Parent · Maison Zinzine
                </h2>
                <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Ajuster les Gouttes Magiques ou tester la scène complète
                </p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setParentPanelOpen(false)} aria-label="Fermer">
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="card-warm" style={{ padding: 12 }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
                  💧 Gouttes : {realGarden.waterDrops} · 🏅 Badges : {realGarden.badges?.length || 0}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[-1, 1, 3, 5, 10].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`btn btn-xs ${amt < 0 ? 'btn-outline' : 'btn-primary'}`}
                      onClick={() =>
                        onUpdateGarden?.((prev) => {
                          const g = normalizeKidsGarden(prev);
                          return { ...g, waterDrops: Math.max(0, g.waterDrops + amt) };
                        })
                      }
                    >
                      {amt > 0 ? `+${amt}` : amt} 💧
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() =>
                      onUpdateGarden?.((prev) => ({ ...normalizeKidsGarden(prev), waterDrops: 0 }))
                    }
                  >
                    0 💧
                  </button>
                </div>
              </div>

              <button
                type="button"
                className={`btn ${demoMode ? 'btn-accent' : 'btn-outline'}`}
                onClick={() => {
                  setDemoMode((v) => !v);
                  setParentPanelOpen(false);
                }}
              >
                {demoMode ? '✅ Quitter le Mode Démo' : '👀 Prévisualiser tout débloqué (Mode Démo)'}
              </button>

              {!confirmReset ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset('badges')}>
                    🏅 Remettre les badges à 0
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmReset('house')}>
                    🔄 Réinitialiser la Maison (nouvelle saison)
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: 'var(--terracotta)', color: 'var(--terracotta)' }}
                    onClick={() => setConfirmReset('all')}
                  >
                    🧹 Tout remettre à 0 (Maison + Badges + Album + 0 💧)
                  </button>
                </div>
              ) : (
                <div className="card-warm" style={{ padding: 10, borderColor: 'var(--terracotta)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink)' }}>
                    {confirmReset === 'badges'
                      ? 'Effacer tous les badges d’attitude de test ?'
                      : confirmReset === 'house'
                        ? 'Confirmer la nouvelle saison ? Les badges et l’Album du Petit Critique sont conservés.'
                        : 'Tout remettre à zéro (Maison terrain nu + 0 badge + 0 fiche Album + 0 💧) ?'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => setConfirmReset(false)}>
                      Annuler
                    </button>
                    <button
                      type="button"
                      className="btn btn-accent btn-xs"
                      onClick={() => {
                        const now = Date.now();
                        if (confirmReset === 'badges') {
                          onUpdateGarden?.((prev) => ({
                            ...normalizeKidsGarden(prev),
                            badges: [],
                            badgesResetAt: now,
                          }));
                        } else if (confirmReset === 'house') {
                          onUpdateGarden?.((prev) => {
                            const g = normalizeKidsGarden(prev);
                            return {
                              ...g,
                              waterDrops: 2,
                              noueStage: 0,
                              plots: [null, null, null, null, null],
                              constructions: { toboggan: 0, tour: 0, brouette: 0 },
                              unlockedSkins: { roof: ['slate'], windows: ['classic'], shed: ['normal'] },
                              activeSkins: { roof: 'slate', windows: 'classic', shed: 'normal' },
                              harvests: (g.harvests || 0) + 1,
                            };
                          });
                        } else {
                          onUpdateGarden?.((prev) => {
                            const g = normalizeKidsGarden(prev);
                            return {
                              ...g,
                              waterDrops: 0,
                              noueStage: 0,
                              plots: [null, null, null, null, null],
                              constructions: { toboggan: 0, tour: 0, brouette: 0 },
                              unlockedSkins: { roof: ['slate'], windows: ['classic'], shed: ['normal'] },
                              activeSkins: { roof: 'slate', windows: 'classic', shed: 'normal' },
                              badges: [],
                              album: [],
                              badgesResetAt: now,
                              albumResetAt: now,
                            };
                          });
                        }
                        setDemoMode(false);
                        setConfirmReset(false);
                        setParentPanelOpen(false);
                      }}
                    >
                      Confirmer ✓
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
