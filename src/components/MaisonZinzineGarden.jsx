import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Settings,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
import { speakFrench } from '../engine/ttsEngine';
import { getTrackBlobUrl, listLocalTracks } from '../storage/musicStore';
import { DiscoMusicModal } from './DiscoMusicModal';
import { WatchtowerMissionsModal } from './WatchtowerMissionsModal';
import papaSneakImg from '../assets/mascot/papa_sneak.webp';
import papaSuperheroImg from '../assets/mascot/papa_superhero.webp';
import papaHandstandImg from '../assets/mascot/papa_handstand.webp';
import papaDanceImg from '../assets/mascot/papa_dance.webp';
import mamanFacepalmImg from '../assets/mascot/maman_facepalm.webp';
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

const BALLOON_COLORS = ['#F07167', '#F4C95D', '#4EA8DE', '#80ED99', '#C77DFF', '#FF9F1C'];
const PAINT_SPLAT_COLORS = ['#FF595E', '#FFCA3A', '#8AC926', '#1982C4', '#9B5DE5', '#FF6B9D'];
const WATCHTOWER_BALLOON_ANCHORS = [
  { dx: 70, dy: 4, dur: '3.2s' },
  { dx: 74, dy: 2, dur: '3.7s' },
  { dx: 79, dy: 3, dur: '3.4s' },
  { dx: 84, dy: 5, dur: '4.0s' },
  { dx: 67, dy: 9, dur: '3.5s' },
  { dx: 87, dy: 10, dur: '3.9s' },
  { dx: 72, dy: 8, dur: '3.1s' },
  { dx: 82, dy: 8, dur: '3.6s' },
  { dx: 65, dy: 14, dur: '4.1s' },
  { dx: 89, dy: 15, dur: '3.3s' },
  { dx: 76, dy: 1, dur: '3.8s' },
  { dx: 86, dy: 2, dur: '3.4s' },
  { dx: 68, dy: 2, dur: '3.7s' },
  { dx: 81, dy: 12, dur: '3.5s' },
];

function HeliumBalloonSvg({ color = '#F07167', stringLen = 28 }) {
  return (
    <svg viewBox="0 0 36 68" style={{ width: '100%', height: 'auto', overflow: 'visible', display: 'block' }}>
      <path
        d={`M18 35 Q14 ${35 + stringLen * 0.4} 20 ${35 + stringLen * 0.72} T18 ${35 + stringLen}`}
        fill="none"
        stroke="rgba(75, 62, 52, 0.55)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <ellipse cx="18" cy="18" rx="13" ry="15.5" fill={color} stroke="rgba(45, 36, 30, 0.25)" strokeWidth="1.2" />
      <ellipse cx="13.5" cy="12" rx="3.4" ry="5.5" transform="rotate(-18 13.5 12)" fill="rgba(255,255,255,0.45)" />
      <polygon points="15.5,33 20.5,33 18,36.5" fill={color} />
    </svg>
  );
}

function PaintSplatSvg({ color = '#FF595E' }) {
  return (
    <svg viewBox="0 0 80 80" style={{ width: '100%', height: '100%', display: 'block' }}>
      <path
        d="M39 14 C46 11 53 18 55 24 C62 21 70 28 65 36 C73 41 71 53 61 53 C63 62 53 69 45 63 C40 71 29 69 28 60 C19 63 12 54 18 46 C10 41 13 28 23 29 C21 20 31 12 39 14 Z"
        fill={color}
      />
      <circle cx="14" cy="19" r="4.5" fill={color} />
      <circle cx="68" cy="17" r="3.5" fill={color} />
      <circle cx="67" cy="64" r="4" fill={color} />
      <circle cx="24" cy="69" r="3" fill={color} />
      <ellipse cx="33" cy="30" rx="5.5" ry="3.2" transform="rotate(-24 33 30)" fill="rgba(255,255,255,0.34)" />
    </svg>
  );
}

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
  driveFolderId = '',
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

  // v1.2 — Tour de Contrôle QG Missions, Plongeon Papa, Canon Peinture + Maman, Déco Ballons & Boîte à Musique Disco
  const [watchtowerOpen, setWatchtowerOpen] = useState(false);
  const [discoModalOpen, setDiscoModalOpen] = useState(false);
  const [balloonDecorMode, setBalloonDecorMode] = useState(false);
  const [paintSplats, setPaintSplats] = useState([]);
  const [mamanCameo, setMamanCameo] = useState(null);
  const [papaDive, setPapaDive] = useState(null); // { key, phase: 'walk' | 'jump' | 'flip' | 'emerge' }
  const [splashPlumeKey, setSplashPlumeKey] = useState(0);
  const diveTimersRef = useRef([]);
  const mamanLastSpokeRef = useRef(0);
  const mamanHideTimerRef = useRef(null);

  // Lecteur audio persistant pour la Citrouille-Discothèque
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);
  const [musicTracks, setMusicTracks] = useState([]);
  const [currentTrackId, setCurrentTrackId] = useState(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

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

  const hasBalloonPlantFull = useMemo(
    () => garden.plots.some((p) => p && p.plantId === 'balloon_plant' && p.stage >= 3),
    [garden.plots]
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

  // --- v1.2 : Boîte à Musique Citrouille-Discothèque (audio local hors-ligne + Drive) ---
  useEffect(() => {
    if (compact) return undefined;
    let alive = true;
    listLocalTracks()
      .then((list) => {
        if (alive) setMusicTracks(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [compact]);

  const stopMusicAndRevoke = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setIsMusicPlaying(false);
  }, []);

  const handlePlayTrack = useCallback(async (track) => {
    if (!track?.id) return;
    try {
      const url = await getTrackBlobUrl(track.id);
      if (!url) return;
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      audioUrlRef.current = url;
      setCurrentTrackId(track.id);
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play();
        setIsMusicPlaying(true);
      }
    } catch {
      setIsMusicPlaying(false);
    }
  }, []);

  const handleToggleMusicPlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    if (isMusicPlaying) {
      el.pause();
      setIsMusicPlaying(false);
    } else if (currentTrackId && el.src) {
      try {
        await el.play();
        setIsMusicPlaying(true);
      } catch {
        setIsMusicPlaying(false);
      }
    } else if (musicTracks.length > 0) {
      handlePlayTrack(musicTracks[0]);
    }
  }, [currentTrackId, handlePlayTrack, isMusicPlaying, musicTracks]);

  const handleStepMusicTrack = useCallback(
    (delta) => {
      if (musicTracks.length === 0) return;
      const idx = musicTracks.findIndex((t) => t.id === currentTrackId);
      const nextIdx = idx < 0 ? 0 : (idx + delta + musicTracks.length) % musicTracks.length;
      handlePlayTrack(musicTracks[nextIdx]);
    },
    [currentTrackId, handlePlayTrack, musicTracks]
  );

  // --- v1.2 : Chorégraphie Plongeon de Papa dans la Noue ---
  const clearDiveTimers = useCallback(() => {
    diveTimersRef.current.forEach((id) => clearTimeout(id));
    diveTimersRef.current = [];
  }, []);

  const triggerPapaDive = useCallback(() => {
    clearDiveTimers();
    const key = Date.now();
    playGardenSound('wheee', garden.muted);
    setPapaDive({ key, phase: 'walk' });
    showToast('🏊‍♂️ Attention, Papa prépare son grand plongeon !');

    const t1 = setTimeout(() => setPapaDive({ key, phase: 'jump' }), 380);
    const t2 = setTimeout(() => setPapaDive({ key, phase: 'flip' }), 780);
    const t3 = setTimeout(() => {
      playGardenSound('splash', garden.muted);
      setSplashPlumeKey((k) => k + 1);
      spawnParticles(65, 78, ['💦', '💧', '🫧', '✨'], 9);
      showToast('💦 PLOUF ! Super plongeon de Papa !');
    }, 1220);
    const t4 = setTimeout(() => {
      setPapaDive({ key, phase: 'emerge' });
      playGardenSound('pouet', garden.muted);
    }, 1520);
    const t5 = setTimeout(() => {
      setPapaDive(null);
    }, 2550);
    diveTimersRef.current = [t1, t2, t3, t4, t5];
  }, [clearDiveTimers, garden.muted, showToast, spawnParticles]);

  // --- v1.2 : Canon à Peinture + Réaction rigolote de Maman ---
  const triggerPaintballShot = useCallback(
    (slot, gagKey) => {
      const targetZones = [
        { x: 24 + Math.random() * 24, y: 20 + Math.random() * 28 }, // maison / toit
        { x: 56 + Math.random() * 22, y: 24 + Math.random() * 24 }, // droite / tour
        { x: 18 + Math.random() * 58, y: 54 + Math.random() * 14 }, // jardin
      ];
      const zone = targetZones[Math.floor(Math.random() * targetZones.length)];
      const color = PAINT_SPLAT_COLORS[Math.floor(Math.random() * PAINT_SPLAT_COLORS.length)];
      const splat = {
        id: Date.now() + Math.random(),
        x: Math.round(zone.x * 10) / 10,
        y: Math.round(zone.y * 10) / 10,
        color,
        size: 7 + Math.round(Math.random() * 4),
        rot: Math.round((Math.random() - 0.5) * 60),
      };

      setPaintSplats((prev) => [...prev.slice(-11), splat]);
      triggerGag({
        key: gagKey,
        anim: 'paintball',
        sound: 'pouet',
        xPct: slot.left + slot.width / 2,
        yPct: slot.top + 3,
        symbols: ['🎨', '💥', '✨', '🌈'],
        toast: 'SPLAT ! Peinture partout ! 🎨',
      });

      const cameoId = Date.now();
      setMamanCameo({ id: cameoId, text: 'Oh oh, ce n’est pas correct ça !' });
      if (mamanHideTimerRef.current) clearTimeout(mamanHideTimerRef.current);
      mamanHideTimerRef.current = setTimeout(() => {
        setMamanCameo(null);
      }, 6500);

      const now = Date.now();
      if (!garden.muted && now - mamanLastSpokeRef.current > 2400) {
        mamanLastSpokeRef.current = now;
        speakFrench('Oh oh, ce n’est pas correct ça !', {
          preferGender: 'female',
          rate: 0.96,
          pitch: 1.08,
        });
      }
    },
    [garden.muted, triggerGag]
  );

  const handleMamanWipeSplats = useCallback(() => {
    if (mamanHideTimerRef.current) clearTimeout(mamanHideTimerRef.current);
    setPaintSplats([]);
    setMamanCameo(null);
    playGardenSound('umbrella', garden.muted);
    spawnParticles(45, 42, ['🧼', '✨', '🫧', '💛'], 10);
    showToast('🧼 Tout propre ! Merci Maman ! ✨');
  }, [garden.muted, showToast, spawnParticles]);

  // --- v1.2 : Petits ballons hélium déco partout sur la scène ---
  const handleStageAddBalloon = useCallback(
    (e) => {
      if (!balloonDecorMode) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10));
      const y = Math.max(5, Math.min(82, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10));
      const color = BALLOON_COLORS[Math.floor(Math.random() * BALLOON_COLORS.length)];
      const newBalloon = { id: `bal-${Date.now()}-${Math.round(Math.random() * 999)}`, x, y, color };
      commitGarden((g) => ({
        ...g,
        decorBalloons: [...(g.decorBalloons || []).slice(-17), newBalloon],
      }));
      playGardenSound('pouet', garden.muted);
      spawnParticles(x, y, ['🎈', '✨'], 4);
    },
    [balloonDecorMode, commitGarden, garden.muted, spawnParticles]
  );

  const handleTapDecorBalloon = useCallback(
    (bal, e) => {
      e.stopPropagation();
      if (balloonDecorMode) {
        commitGarden((g) => ({
          ...g,
          decorBalloons: (g.decorBalloons || []).filter((b) => b.id !== bal.id),
        }));
        playGardenSound('couic', garden.muted);
        spawnParticles(bal.x, bal.y, ['💥', '✨', '🎈'], 5);
      } else {
        playGardenSound('boing', garden.muted);
        spawnParticles(bal.x, bal.y, ['🎈', '✨'], 4);
        showToast('🎈 Boing ! Petit ballon hélium !');
      }
    },
    [balloonDecorMode, commitGarden, garden.muted, showToast, spawnParticles]
  );

  // --- v1.2 : Mission Tour de Contrôle réussie -> +1 🎈 sur la Tour + +1 💧 ---
  const handleCompleteWatchtowerMission = useCallback(() => {
    if (!demoMode) {
      onUpdateGarden?.((prev) => {
        const g = normalizeKidsGarden(prev);
        return {
          ...g,
          waterDrops: g.waterDrops + 1,
          watchtowerBalloons: (g.watchtowerBalloons || 0) + 1,
        };
      });
    }
    spawnParticles(76, 16, ['🎈', '🎉', '⭐', '💧'], 10);
    showToast('🎈 +1 ballon sur la Tour & +1 💧 !');
  }, [demoMode, onUpdateGarden, showToast, spawnParticles]);

  useEffect(
    () => () => {
      cancelHold();
      clearDiveTimers();
      if (mamanHideTimerRef.current) clearTimeout(mamanHideTimerRef.current);
      stopMusicAndRevoke();
    },
    [cancelHold, clearDiveTimers, stopMusicAndRevoke]
  );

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
            {garden.constructions.plongeoir >= 1 && (
              <img
                src="./assets/garden/plongeoir_noue.webp"
                alt=""
                style={{ position: 'absolute', left: '42.5%', top: '70.5%', width: '14.5%', zIndex: 35, pointerEvents: 'none' }}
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

          {/* Tour de Contrôle des Petits Chefs (3 étapes -> Étape 3 ouvre le QG Missions !) */}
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
                if (garden.constructions.tour >= 3) {
                  setWatchtowerOpen(true);
                  triggerGag({
                    key: 'tour',
                    anim: 'watchtower',
                    sound: 'alert',
                    xPct: 76,
                    yPct: 24,
                    symbols: ['🔔', '🎈', '⭐', '🚩'],
                    toast: '🗼 Appel entrant au QG des Missions !',
                  });
                } else {
                  triggerGag({
                    key: 'tour',
                    anim: 'watchtower',
                    sound: 'alert',
                    xPct: 76,
                    yPct: 24,
                    symbols: ['🔔', '🎉', '⭐', '🚩'],
                    toast: 'Alerte chantier ! Termine la Tour pour le QG Missions ! 🔔',
                  });
                }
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

          {/* Ballons hélium accrochés à la Tour de Contrôle (+1 par mission réussie !) */}
          {garden.constructions.tour >= 3 && (garden.watchtowerBalloons || 0) > 0 && (
            <>
              {Array.from({ length: Math.min(garden.watchtowerBalloons, WATCHTOWER_BALLOON_ANCHORS.length) }).map(
                (_, i) => {
                  const anchor = WATCHTOWER_BALLOON_ANCHORS[i];
                  const color = BALLOON_COLORS[i % BALLOON_COLORS.length];
                  return (
                    <button
                      key={`wt-bal-${i}`}
                      type="button"
                      className="garden-layer-btn garden-balloon-bob"
                      style={{
                        left: `${anchor.dx}%`,
                        top: `${anchor.dy}%`,
                        width: '3.4%',
                        zIndex: 34,
                        '--bal-dur': anchor.dur,
                      }}
                      aria-label="Ballon de mission réussie"
                      onClick={() => {
                        playGardenSound('boing', garden.muted);
                        spawnParticles(anchor.dx + 1.5, anchor.dy + 2, ['🎈', '⭐'], 4);
                        showToast(
                          `🎈 ${garden.watchtowerBalloons} mission${garden.watchtowerBalloons > 1 ? 's' : ''} réussie${garden.watchtowerBalloons > 1 ? 's' : ''} !`
                        );
                      }}
                    >
                      <HeliumBalloonSvg color={color} stringLen={30} />
                    </button>
                  );
                }
              )}
            </>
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

          {/* Plongeoir de la Noue (v1.2 : plongeon chorégraphié de Papa !) */}
          {garden.constructions.plongeoir >= 1 && (
            <button
              type="button"
              className={`garden-layer-btn ${activeGag.plongeoir ? 'garden-gag-bounce' : ''} ${justUnlockedKey === 'const_plongeoir' ? 'garden-unlock-pop' : ''}`}
              style={{
                left: `${CONSTRUCTIONS_CATALOG[3].slot.left}%`,
                top: `${CONSTRUCTIONS_CATALOG[3].slot.top}%`,
                width: `${CONSTRUCTIONS_CATALOG[3].slot.width}%`,
                zIndex: CONSTRUCTIONS_CATALOG[3].slot.zIndex,
              }}
              aria-label="Plongeoir de la Noue"
              onClick={triggerPapaDive}
            >
              <img src="./assets/garden/plongeoir_noue.webp" alt="Plongeoir de la Noue" />
            </button>
          )}

          {/* Animation multi-étapes du plongeon de Papa dans la noue */}
          {papaDive && papaDive.phase !== 'emerge' && (
            <div key={papaDive.key} className="garden-papa-dive">
              <img
                src={
                  papaDive.phase === 'walk'
                    ? papaSneakImg
                    : papaDive.phase === 'jump'
                      ? papaSuperheroImg
                      : papaHandstandImg
                }
                alt="Papa plonge dans la noue"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
          )}
          {papaDive && papaDive.phase === 'emerge' && (
            <div
              style={{
                position: 'absolute',
                left: '61%',
                top: '70%',
                width: '10.5%',
                zIndex: 50,
                pointerEvents: 'none',
                animation: 'gardenUnlockSpring 0.5s ease',
              }}
            >
              <img src={papaDanceImg} alt="Papa rigole dans l’eau" style={{ width: '100%', height: 'auto', display: 'block' }} />
            </div>
          )}
          {splashPlumeKey > 0 && (
            <div key={splashPlumeKey} className="garden-splash-plume" style={{ fontSize: '2.5rem' }}>
              💦
            </div>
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
            const isBalloonPlant = sp.id === 'balloon_plant' && isFull;
            const isDiscoPlayingHere = sp.id === 'disco_pumpkin' && isFull && isMusicPlaying;
            const particleMap = {
              carrot_rocket: ['💨', '🚀', '⭐', '🔥'],
              trumpet_mushroom: ['🎵', '🎶', '🎼', '✨'],
              broccoli_umbrella: ['⭐', '💚', '✨', '🌟'],
              spring_fern: ['🌀', '✨', '🌿'],
              spaghetti_tree: ['🍝', '🍅', '🌿', '💃'],
              disco_pumpkin: ['🪩', '✨', '🌈', '🎵', '⭐'],
              balloon_plant: ['🎈', '☁️', '✨', '🌈'],
              treehouse_tree: ['🌳', '🏠', '🐦', '✨'],
              paintball_cannon: ['🎨', '💥', '✨', '🌈'],
            };

            return (
              <button
                key={slot.id}
                type="button"
                className={`garden-layer-btn ${
                  isFull
                    ? isBalloonPlant
                      ? 'garden-idle-helium'
                      : 'garden-idle-sway'
                    : ''
                } ${isDiscoPlayingHere ? 'garden-disco-playing' : ''} ${
                  gagAnim ? `garden-gag-${gagAnim}` : ''
                } ${justUnlockedKey === gagKey ? 'garden-unlock-pop' : ''}`}
                style={{
                  left: `${slot.left}%`,
                  top: `${isFull ? (isBalloonPlant ? slot.top - 5 : slot.top) : slot.top + 8}%`,
                  width: `${isFull ? slot.width : slot.width * 0.78}%`,
                  zIndex: slot.zIndex,
                  '--idle-dur': sp.idleDuration,
                }}
                aria-label={sp.name}
                onClick={() => {
                  if (isFull && sp.id === 'disco_pumpkin') {
                    triggerGag({
                      key: gagKey,
                      anim: 'rainbow',
                      sound: 'disco',
                      xPct: slot.left + slot.width / 2,
                      yPct: slot.top + 4,
                      symbols: particleMap.disco_pumpkin,
                      toast: '🪩 Ouverture de la Boîte à Musique !',
                    });
                    setDiscoModalOpen(true);
                    return;
                  }
                  if (isFull && sp.id === 'paintball_cannon') {
                    triggerPaintballShot(slot, gagKey);
                    return;
                  }
                  triggerGag({
                    key: gagKey,
                    anim: isFull ? sp.tapAnimation : 'wiggle',
                    sound: isFull ? sp.tapSound : 'boing',
                    xPct: slot.left + slot.width / 2,
                    yPct: slot.top + 4,
                    symbols: isFull ? (particleMap[sp.id] || ['✨', '⭐']) : ['🌱', '✨'],
                    toast: isFull ? sp.gagBubble : `${sp.icon} ${sp.stages[plot.stage - 1].label} !`,
                  });
                }}
              >
                {plot.stage === 1 && <SeedMoundSvg tint={sp.tint} />}
                {plot.stage === 2 && <ShySproutSvg tint={sp.tint} />}
                {plot.stage >= 3 && <img src={sp.asset} alt={sp.name} />}
                {isDiscoPlayingHere && (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-10%',
                      right: '-6%',
                      fontSize: '1.1rem',
                      pointerEvents: 'none',
                    }}
                  >
                    🎵
                  </span>
                )}
              </button>
            );
          })}

          {/* Taches de peinture laissées par le Canon à Peinture */}
          {paintSplats.map((splat) => (
            <div
              key={splat.id}
              className="garden-paint-splat"
              style={{
                left: `${splat.x}%`,
                top: `${splat.y}%`,
                width: `${splat.size}%`,
                aspectRatio: '1',
                '--splat-rot': `${splat.rot}deg`,
              }}
            >
              <PaintSplatSvg color={splat.color} />
            </div>
          ))}

          {/* Petits ballons hélium décoratifs placés librement par les enfants */}
          {(garden.decorBalloons || []).map((bal, idx) => (
            <button
              key={bal.id}
              type="button"
              className="garden-layer-btn garden-balloon-bob"
              style={{
                left: `${bal.x - 1.9}%`,
                top: `${bal.y - 3}%`,
                width: '3.8%',
                zIndex: 47,
                '--bal-dur': `${3.2 + (idx % 4) * 0.3}s`,
              }}
              aria-label="Petit ballon hélium"
              onClick={(e) => handleTapDecorBalloon(bal, e)}
            >
              <HeliumBalloonSvg color={bal.color} stringLen={24} />
            </button>
          ))}

          {/* Mode pose de ballons : intercepte les clics sur toute la scène */}
          {balloonDecorMode && (
            <div
              onClick={handleStageAddBalloon}
              role="button"
              tabIndex={0}
              aria-label="Toucher pour poser un ballon"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 52,
                cursor: 'crosshair',
                background: 'rgba(255, 245, 224, 0.08)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  bottom: 10,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: 'rgba(250, 247, 242, 0.96)',
                  border: '2px solid var(--accent)',
                  color: 'var(--primary)',
                  padding: '6px 14px',
                  borderRadius: 999,
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  whiteSpace: 'nowrap',
                  boxShadow: 'var(--shadow-md)',
                  pointerEvents: 'none',
                }}
              >
                🎈 Touche partout pour coller des petits ballons !
              </div>
            </div>
          )}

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

          {/* Réaction rigolote de Maman suite aux taches de peinture (tap -> nettoie tout !) */}
          {mamanCameo && (
            <button
              key={mamanCameo.id}
              type="button"
              className="garden-maman-cameo"
              style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
              onClick={handleMamanWipeSplats}
              aria-label="Maman nettoie la peinture"
            >
              <div
                style={{
                  background: 'rgba(250, 247, 242, 0.98)',
                  border: '2px solid var(--terracotta)',
                  borderRadius: 14,
                  padding: '6px 10px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  color: 'var(--ink)',
                  boxShadow: 'var(--shadow-md)',
                  lineHeight: 1.25,
                }}
              >
                « {mamanCameo.text} »
                <div style={{ fontSize: '0.66rem', color: 'var(--primary)', marginTop: 2 }}>
                  🧼 Touche Maman pour nettoyer !
                </div>
              </div>
              <img
                src={mamanFacepalmImg}
                alt="Maman étonnée"
                style={{ width: '58%', height: 'auto', display: 'block' }}
              />
            </button>
          )}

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

      {/* Lecteur audio HTML5 caché pour la Citrouille-Discothèque */}
      <audio
        ref={audioRef}
        onEnded={() => handleStepMusicTrack(1)}
        onPause={() => setIsMusicPlaying(false)}
        onPlay={() => setIsMusicPlaying(true)}
        style={{ display: 'none' }}
      />

      {/* Mini barre lecteur flottante quand la Boîte à Musique Disco joue */}
      {currentTrackId && (() => {
        const playingTrack = musicTracks.find((t) => t.id === currentTrackId);
        if (!playingTrack) return null;
        return (
          <div
            className="card-warm"
            style={{
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              borderColor: 'var(--brass)',
            }}
          >
            <button
              type="button"
              onClick={() => setDiscoModalOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flex: 1,
                minWidth: 0,
                textAlign: 'left',
                cursor: 'pointer',
              }}
            >
              <span style={{ fontSize: '1.35rem' }}>{playingTrack.emoji || '🪩'}</span>
              <span
                style={{
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  color: 'var(--primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {playingTrack.title}
              </span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <button type="button" className="icon-btn" onClick={handleToggleMusicPlay} aria-label={isMusicPlaying ? 'Pause' : 'Lire'}>
                {isMusicPlaying ? <Pause size={16} /> : <Play size={16} />}
              </button>
              <button type="button" className="icon-btn" onClick={() => handleStepMusicTrack(1)} aria-label="Piste suivante">
                <SkipForward size={16} />
              </button>
              <button type="button" className="icon-btn" onClick={() => setDiscoModalOpen(true)} aria-label="Ouvrir la Boîte à Musique">
                <Music size={16} />
              </button>
            </div>
          </div>
        );
      })()}

      {/* Bouton principal XXL « Atelier Magique » + raccourcis contextuels (Déco Ballons / Nettoyer peinture) */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn btn-accent ${canAffordSomething ? 'garden-magic-btn-pulse' : ''}`}
          style={{ flex: 1, padding: '14px 18px', fontSize: '1.08rem', borderRadius: 16, minWidth: 200 }}
          onClick={() => {
            setBalloonDecorMode(false);
            setSelectedPlotIdx(null);
            setWorkshopOpen(true);
          }}
        >
          <Sparkles size={20} />
          <span>🪄 Atelier Magique {canAffordSomething ? '· Prêt !' : ''}</span>
        </button>

        {hasBalloonPlantFull && (
          <button
            type="button"
            className={`btn ${balloonDecorMode ? 'btn-primary' : 'btn-outline'}`}
            style={{ padding: '13px 14px', borderRadius: 16, fontSize: '0.92rem' }}
            onClick={() => setBalloonDecorMode((v) => !v)}
          >
            🎈 {balloonDecorMode ? 'Terminer Ballons ✓' : 'Poser des ballons'}
          </button>
        )}

        {paintSplats.length > 0 && !mamanCameo && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ borderRadius: 14 }}
            onClick={handleMamanWipeSplats}
          >
            🧼 Nettoyer peinture
          </button>
        )}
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
                              constructions: { toboggan: 0, tour: 0, brouette: 0, plongeoir: 0 },
                              watchtowerBalloons: 0,
                              decorBalloons: [],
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
                        }
                        setPaintSplats([]);
                        setMamanCameo(null);
                        setBalloonDecorMode(false);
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

      {/* MODALE TOUR DE CONTRÔLE : QG DES 100 MISSIONS (PAT' PATROUILLE) */}
      {watchtowerOpen && (
        <WatchtowerMissionsModal
          driveFolderId={driveFolderId}
          balloonCount={garden.watchtowerBalloons || 0}
          muted={garden.muted}
          onCompleteMission={handleCompleteWatchtowerMission}
          onClose={() => setWatchtowerOpen(false)}
        />
      )}

      {/* MODALE CITROUILLE-DISCOTHÈQUE : BOÎTE À MUSIQUE ENFANTS (SANS PUB, HORS-LIGNE + DRIVE) */}
      {discoModalOpen && (
        <DiscoMusicModal
          driveFolderId={driveFolderId}
          isParentContext={isParentContext}
          currentTrackId={currentTrackId}
          isPlaying={isMusicPlaying}
          onPlayTrack={handlePlayTrack}
          onTogglePlay={handleToggleMusicPlay}
          onPrevTrack={() => handleStepMusicTrack(-1)}
          onNextTrack={() => handleStepMusicTrack(1)}
          onTracksChanged={(list) => setMusicTracks(list)}
          onClose={() => setDiscoModalOpen(false)}
        />
      )}
    </div>
  );
}
