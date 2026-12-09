import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, RefreshCw, Sparkles, Wand2, X } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  formatMemberLabel,
  getKidsMembers,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import {
  getCandidatesForSlot,
  matchByIngredients,
  pickGuidedOptions,
  playWheelWinChime,
  speakMealFrench,
} from '../engine/mealEngine';
import { resolvePhotoDataUrl } from '../storage/StorageAdapter';

const WHEEL_VARS = [
  'var(--wheel-0)',
  'var(--wheel-1)',
  'var(--wheel-2)',
  'var(--wheel-3)',
  'var(--wheel-4)',
  'var(--wheel-5)',
];

const MACHINES = [
  { id: 'wheel', label: '🎡 Roue' },
  { id: 'gashapon', label: '🥚 Gashapon' },
  { id: 'cloches', label: '🛎️ Cloches' },
  { id: 'plinko', label: '🍅 Plinko' },
  { id: 'marmite', label: '🍲 Marmite' },
  { id: 'guided', label: '🃏 3 Cartes' },
];

export function WheelRitualModal({
  slotKey,
  weekSlots,
  recipes,
  families,
  familyMembers = FAMILY_MEMBERS,
  jokers = {},
  settings,
  onSpendJoker,
  onClose,
  onSelectMeal,
}) {
  const kids = useMemo(() => getKidsMembers(familyMembers), [familyMembers]);
  const slotMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === slotKey) || { label: 'Repas' };

  const [mode, setMode] = useState('wheel');
  const [seed, setSeed] = useState(0);
  const [binomeMode, setBinomeMode] = useState(kids.length >= 2);
  const [binomeFlipped, setBinomeFlipped] = useState(false);

  // Résultat & photo réelle (compréhension des plus jeunes)
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [winnerPhotoUrl, setWinnerPhotoUrl] = useState(null);
  const [petitChef, setPetitChef] = useState(null);

  // 1. Roue
  const [wheelAngle, setWheelAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const svgRef = useRef(null);

  // 2. Gashapon (manivelle rotative tactile 540° -> capsule -> 3 taps pour ouvrir)
  const [gashaPhase, setGashaPhase] = useState('idle'); // idle | capsule | opened
  const [gashaTaps, setGashaTaps] = useState(0);
  const [gashaPending, setGashaPending] = useState(null);
  const [crankAngle, setCrankAngle] = useState(0); // angle visuel cumulé (deg)
  const [crankProgress, setCrankProgress] = useState(0); // 0..540 deg
  const crankBoxRef = useRef(null);
  const crankDragRef = useRef({ active: false, lastRad: 0, moved: false, lastTickStep: 0 });

  // 3. Cloches de restaurant (3 cloches, on soulève celle qu'on veut)
  const [openedClocheIdx, setOpenedClocheIdx] = useState(null);

  // 4. Plinko des assiettes (tomate cerise qui rebondit sur 4 rangées)
  const [plinkoRunning, setPlinkoRunning] = useState(false);
  const [plinkoPos, setPlinkoPos] = useState({ x: 130, y: 18 });
  const [plinkoWinnerIdx, setPlinkoWinnerIdx] = useState(null);

  // 5. Marmite Magique (secouer ou tapoter le couvercle 4 fois)
  const [potHeat, setPotHeat] = useState(0); // 0..4
  const [potPopped, setPotPopped] = useState(false);

  // Mode Joker « Transformer avec le Frigo »
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const [fridgeKidId, setFridgeKidId] = useState(null);
  const [fridgeQuery, setFridgeQuery] = useState('');

  const leaderKid = kids.length >= 2 ? (binomeFlipped ? kids[1] : kids[0]) : kids[0];
  const openerKid = kids.length >= 2 ? (binomeFlipped ? kids[0] : kids[1]) : kids[0];

  const wheelItems = useMemo(() => {
    const cands = getCandidatesForSlot(slotKey, weekSlots, recipes, families, { familyMembers });
    return cands.slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, seed]);

  const guidedItems = useMemo(() => {
    return pickGuidedOptions(slotKey, weekSlots, recipes, families, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, seed]);

  const plinkoItems = useMemo(() => wheelItems.slice(0, 4), [wheelItems]);

  const fridgeMatches = useMemo(() => {
    if (!fridgeQuery.trim()) return [];
    const res = matchByIngredients(fridgeQuery, recipes);
    return res.family.slice(0, 6);
  }, [fridgeQuery, recipes]);

  // Charge la vraie photo du plat sélectionné (idéal pour les tout-petits !)
  useEffect(() => {
    let cancelled = false;
    async function loadPhoto() {
      const ph = selectedRecipe?.photos?.[0];
      if (!ph) {
        setWinnerPhotoUrl(null);
        return;
      }
      const url = await resolvePhotoDataUrl(ph);
      if (!cancelled) setWinnerPhotoUrl(url || null);
    }
    loadPhoto();
    return () => { cancelled = true; };
  }, [selectedRecipe]);

  const announceWinner = (rec, prefix = 'Youpi !') => {
    setSelectedRecipe(rec);
    if (settings.wheelSound) playWheelWinChime();
    if (settings.wheelVoice) {
      speakMealFrench(`${prefix} ${slotMeta.label} : ${rec.title} !`);
    }
  };

  const resetMachineStates = () => {
    setSelectedRecipe(null);
    setSpinning(false);
    setGashaPhase('idle');
    setGashaTaps(0);
    setGashaPending(null);
    setCrankAngle(0);
    setCrankProgress(0);
    crankDragRef.current = { active: false, lastRad: 0, moved: false, lastTickStep: 0 };
    setOpenedClocheIdx(null);
    setPlinkoRunning(false);
    setPlinkoPos({ x: 130, y: 18 });
    setPlinkoWinnerIdx(null);
    setPotHeat(0);
    setPotPopped(false);
    setFridgeOpen(false);
  };

  const switchMachine = (nextMode) => {
    setMode(nextMode);
    resetMachineStates();
  };

  // --- 1. Grande Roue ---
  const handleSpin = () => {
    if (spinning || wheelItems.length === 0) return;
    setSpinning(true);
    setSelectedRecipe(null);

    const n = wheelItems.length;
    const targetIdx = Math.floor(Math.random() * n);
    const slice = 360 / n;
    const sliceCenterFromTop = targetIdx * slice + slice / 2;
    const desiredMod = (360 - sliceCenterFromTop + 360) % 360;
    const currentMod = ((wheelAngle % 360) + 360) % 360;
    const delta = ((desiredMod - currentMod) + 360) % 360;
    const newAngle = wheelAngle + 360 * 4 + delta;

    if (svgRef.current) {
      svgRef.current.style.transition = 'none';
      svgRef.current.style.transform = `rotate(${wheelAngle}deg)`;
      void svgRef.current.getBoundingClientRect();
      svgRef.current.style.transition = '';
      svgRef.current.style.transform = `rotate(${newAngle}deg)`;
    }
    setWheelAngle(newAngle);

    setTimeout(() => {
      const winner = wheelItems[targetIdx];
      setSpinning(false);
      announceWinner(winner, 'La roue a choisi !');
    }, 3350);
  };

  // --- 2. Gashapon (manivelle rotative tactile + secours 1 tap pour les tout-petits) ---
  const playCrankClick = () => {
    try {
      navigator.vibrate?.(16);
    } catch {
      // Ignore
    }
    if (!settings.wheelSound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.045);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.055);
      setTimeout(() => ctx.close?.(), 90);
    } catch {
      // Ignore audio block
    }
  };

  const handleGashaCrank = () => {
    if (wheelItems.length === 0) return;
    const winner = wheelItems[Math.floor(Math.random() * wheelItems.length)];
    setGashaPending(winner);
    setGashaTaps(0);
    setGashaPhase('capsule');
    setSelectedRecipe(null);
    if (settings.wheelSound) playWheelWinChime();
    try {
      navigator.vibrate?.([30, 40, 60]);
    } catch {
      // Ignore
    }
  };

  const advanceGashaCrank = (deltaDeg, visualDeltaDeg) => {
    setCrankAngle((a) => a + visualDeltaDeg);
    setCrankProgress((prev) => {
      const next = Math.min(540, prev + Math.abs(deltaDeg));
      const step = Math.floor(next / 90);
      if (step > crankDragRef.current.lastTickStep) {
        crankDragRef.current.lastTickStep = step;
        playCrankClick();
      }
      if (next >= 540 && prev < 540) {
        crankDragRef.current.active = false;
        setTimeout(() => handleGashaCrank(), 140);
      }
      return next;
    });
  };

  const handleCrankPointerDown = (e) => {
    const box = crankBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(e.clientY - cy, e.clientX - cx);
    crankDragRef.current.active = true;
    crankDragRef.current.lastRad = rad;
    crankDragRef.current.moved = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleCrankPointerMove = (e) => {
    if (!crankDragRef.current.active) return;
    const box = crankBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rad = Math.atan2(e.clientY - cy, e.clientX - cx);
    let diff = rad - crankDragRef.current.lastRad;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    const deg = (diff * 180) / Math.PI;
    if (Math.abs(deg) > 1.5 && Math.abs(deg) < 95) {
      crankDragRef.current.lastRad = rad;
      crankDragRef.current.moved = true;
      advanceGashaCrank(Math.abs(deg), deg);
    }
  };

  const handleCrankPointerUp = () => {
    if (crankDragRef.current.active && !crankDragRef.current.moved) {
      // Secours ultra-facile pour les tout-petits : un tap avance d'un tiers de tour !
      advanceGashaCrank(135, 135);
    }
    crankDragRef.current.active = false;
  };

  const handleGashaTapCapsule = () => {
    if (gashaPhase !== 'capsule' || !gashaPending) return;
    const next = gashaTaps + 1;
    setGashaTaps(next);
    if (next >= 3) {
      setGashaPhase('opened');
      announceWinner(gashaPending, 'Surprise !');
    }
  };

  // --- 3. Cloches de Restaurant ---
  const handleOpenCloche = (idx) => {
    const rec = guidedItems[idx];
    if (!rec) return;
    setOpenedClocheIdx(idx);
    announceWinner(rec, 'Sous la cloche !');
  };

  // --- 4. Plinko des Assiettes ---
  const handleDropPlinko = () => {
    if (plinkoRunning || plinkoItems.length === 0) return;
    setPlinkoRunning(true);
    setPlinkoWinnerIdx(null);
    setSelectedRecipe(null);

    const n = plinkoItems.length;
    const targetIdx = Math.floor(Math.random() * n);
    const slotWidth = 260 / n;
    const targetX = slotWidth * targetIdx + slotWidth / 2;

    const steps = [
      { x: 130, y: 22 },
      { x: 130 + (Math.random() > 0.5 ? 24 : -24), y: 58 },
      { x: 130 + (targetX - 130) * 0.45 + (Math.random() > 0.5 ? 16 : -16), y: 98 },
      { x: 130 + (targetX - 130) * 0.78 + (Math.random() > 0.5 ? -12 : 12), y: 138 },
      { x: targetX, y: 174 },
    ];

    steps.forEach((pt, idx) => {
      setTimeout(() => {
        setPlinkoPos(pt);
        if (idx === steps.length - 1) {
          setPlinkoRunning(false);
          setPlinkoWinnerIdx(targetIdx);
          announceWinner(plinkoItems[targetIdx], 'La tomate a choisi !');
        }
      }, idx * 320);
    });
  };

  // --- 5. Marmite Magique (secouer téléphone OU tapoter 4 fois) ---
  const triggerPotStir = () => {
    if (potPopped || wheelItems.length === 0) return;
    setPotHeat((prev) => {
      const next = prev + 1;
      if (next >= 4) {
        setPotPopped(true);
        const winner = wheelItems[Math.floor(Math.random() * wheelItems.length)];
        setTimeout(() => announceWinner(winner, 'Abracadabra !'), 120);
      }
      return Math.min(4, next);
    });
  };

  useEffect(() => {
    if (mode !== 'marmite' || potPopped) return undefined;
    let lastShake = 0;
    const onMotion = (e) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const force = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
      const now = Date.now();
      if (force > 26 && now - lastShake > 420) {
        lastShake = now;
        triggerPotStir();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, potPopped, wheelItems]);

  // --- Jetons Pouvoir Repas (Joker Relance ou Transformation Frigo) ---
  const handleUseJokerReroll = (kidId) => {
    onSpendJoker?.(kidId);
    setSeed((s) => s + 1);
    resetMachineStates();
  };

  const handleOpenJokerFridge = (kidId) => {
    setFridgeKidId(kidId);
    setFridgeOpen(true);
    setFridgeQuery('');
  };

  const handlePickFromFridge = (rec) => {
    if (fridgeKidId) onSpendJoker?.(fridgeKidId);
    setFridgeOpen(false);
    setFridgeKidId(null);
    announceWinner(rec, 'Transformé avec le frigo !');
  };

  const handleRandomPetitChef = () => {
    if (kids.length === 0) return;
    const picked = kids[Math.floor(Math.random() * kids.length)];
    setPetitChef(picked.id);
    if (settings.wheelVoice) {
      speakMealFrench(`Le Petit Chef du jour est ${picked.name} !`);
    }
  };

  const renderWheelSlices = () => {
    const n = Math.max(1, wheelItems.length);
    const slice = 360 / n;
    const cx = 134;
    const cy = 134;
    const r = 126;

    return wheelItems.map((item, i) => {
      const startDeg = i * slice - 90;
      const endDeg = startDeg + slice;
      const midDeg = startDeg + slice / 2;
      const sr = (startDeg * Math.PI) / 180;
      const er = (endDeg * Math.PI) / 180;
      const mr = (midDeg * Math.PI) / 180;
      const x1 = cx + r * Math.cos(sr);
      const y1 = cy + r * Math.sin(sr);
      const x2 = cx + r * Math.cos(er);
      const y2 = cy + r * Math.sin(er);
      const ix = cx + 76 * Math.cos(mr);
      const iy = cy + 76 * Math.sin(mr);
      const largeArc = slice > 180 ? 1 : 0;

      return (
        <g key={item.id}>
          <path
            d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
            fill={WHEEL_VARS[i % WHEEL_VARS.length]}
            stroke="var(--brass)"
            strokeWidth="2"
          />
          <text x={ix.toFixed(1)} y={(iy + 9).toFixed(1)} textAnchor="middle" fontSize="28">
            {item.icon || '🍽️'}
          </text>
        </g>
      );
    });
  };

  const kidsWithJokers = kids.filter((k) => (jokers?.[k.id] ?? 1) > 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              Rituel enfants · {slotMeta.label}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.79rem', color: 'var(--muted)' }}>
              Pré-filtrage parental invisible actif (équilibre familles, goûts &amp; légumes)
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Sélecteur des 6 machines ludiques */}
        <div className="chip-bar">
          {MACHINES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`chip ${mode === m.id ? 'active' : ''}`}
              style={{ padding: '5px 10px', fontSize: '0.8rem' }}
              onClick={() => switchMachine(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Bandeau 🤝 Mode Binôme (anti-dispute fratrie : un déclenche, l'autre révèle) */}
        {kids.length >= 2 && (
          <div
            className="card-warm"
            style={{
              padding: '8px 11px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
              fontSize: '0.78rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`chip ${binomeMode ? 'active' : ''}`}
                style={{ padding: '2px 8px', fontSize: '0.74rem' }}
                onClick={() => setBinomeMode((v) => !v)}
              >
                🤝 Mode Binôme {binomeMode ? 'ON' : 'OFF'}
              </button>
              {binomeMode && leaderKid && openerKid && (
                <span style={{ color: 'var(--ink)' }}>
                  1. <strong>{leaderKid.emoji} {leaderKid.name}</strong> lance · 2.{' '}
                  <strong>{openerKid.emoji} {openerKid.name}</strong> révèle !
                </span>
              )}
            </div>
            {binomeMode && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => setBinomeFlipped((v) => !v)}
              >
                🔄 Inverser
              </button>
            )}
          </div>
        )}

        {/* ==================== 1. LA GRANDE ROUE ==================== */}
        {mode === 'wheel' && (
          <div className="wheel-container">
            <div style={{ color: 'var(--highlight)', fontSize: '1.35rem', lineHeight: 1, marginBottom: -10, zIndex: 2 }}>
              ▼
            </div>
            <div className="wheel-ring">
              <svg
                ref={svgRef}
                viewBox="0 0 268 268"
                className="wheel-svg"
                style={{ transform: `rotate(${wheelAngle}deg)` }}
              >
                {renderWheelSlices()}
                <circle cx="134" cy="134" r="24" fill="var(--bg)" stroke="var(--brass)" strokeWidth="3" />
                <text x="134" y="140" textAnchor="middle" fontSize="16" fill="var(--primary)">
                  ★
                </text>
              </svg>
            </div>
            <div style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '12px 22px', fontSize: '0.96rem' }}
                disabled={spinning}
                onClick={handleSpin}
              >
                <Sparkles size={17} />
                <span>{spinning ? 'La roue tourne…' : 'Faire tourner la roue !'}</span>
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={spinning}
                onClick={() => { setSeed((s) => s + 1); resetMachineStates(); }}
              >
                <RefreshCw size={15} />
                <span>Autres plats</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== 2. DISTRIBUTEUR GASHAPON (Œuf Surprise) ==================== */}
        {mode === 'gashapon' && (
          <div className="card-warm" style={{ textAlign: 'center', padding: '18px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            {gashaPhase === 'idle' && (() => {
              const pct = Math.min(100, Math.round((crankProgress / 540) * 100));
              const shakeX = Math.sin((crankAngle * Math.PI) / 45) * 3;
              return (
                <>
                  {/* Mini dôme vitré rempli de capsules qui sautillent quand on tourne */}
                  <div
                    style={{
                      width: 146,
                      height: 62,
                      borderRadius: '74px 74px 16px 16px',
                      border: '2.5px solid var(--brass)',
                      background: 'linear-gradient(180deg, rgba(255,255,255,0.85), rgba(246,238,224,0.95))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      boxShadow: 'inset 0 4px 10px rgba(255,255,255,0.8)',
                      transform: `translateX(${shakeX.toFixed(1)}px)`,
                    }}
                  >
                    {['🔴', '🟡', '🔵', '🟢', '🟣'].map((ball, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: '1.35rem',
                          transform: `translateY(${Math.sin(((crankAngle + i * 70) * Math.PI) / 90) * 5}px)`,
                          display: 'inline-block',
                        }}
                      >
                        {ball}
                      </span>
                    ))}
                  </div>

                  <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
                    Distributeur d’Œufs Surprises
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--muted)' }}>
                    {binomeMode && leaderKid
                      ? `${leaderKid.emoji} ${leaderKid.name} fait des cercles avec son doigt sur la manivelle !`
                      : 'Fais des cercles avec ton doigt sur la manivelle (clac-clac !) ou tapote-la !'}
                  </p>

                  {/* Manivelle rotative tactile 360° (touch-action: none) */}
                  <div
                    ref={crankBoxRef}
                    onPointerDown={handleCrankPointerDown}
                    onPointerMove={handleCrankPointerMove}
                    onPointerUp={handleCrankPointerUp}
                    onPointerCancel={handleCrankPointerUp}
                    role="slider"
                    aria-label="Manivelle rotative Gashapon"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    tabIndex={0}
                    style={{
                      width: 164,
                      height: 164,
                      borderRadius: '50%',
                      touchAction: 'none',
                      userSelect: 'none',
                      cursor: 'grab',
                      position: 'relative',
                      background: `conic-gradient(var(--primary) ${pct * 3.6}deg, rgba(198,162,92,0.22) 0deg)`,
                      padding: 10,
                      boxShadow: 'var(--shadow-md)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '100%',
                        borderRadius: '50%',
                        background: 'var(--surface)',
                        border: '3px solid var(--brass)',
                        position: 'relative',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {/* Flèches circulaires discrètes */}
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          color: 'var(--muted)',
                          pointerEvents: 'none',
                        }}
                      >
                        ↻ {pct}%
                      </span>

                      {/* Bras de la manivelle qui tourne en temps réel */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          transform: `rotate(${crankAngle}deg)`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          pointerEvents: 'none',
                        }}
                      >
                        {/* Barre dorée centrale */}
                        <div
                          style={{
                            width: 112,
                            height: 22,
                            borderRadius: 999,
                            background: 'linear-gradient(180deg, #E5B95C, #B98732)',
                            border: '2px solid #7C581D',
                            boxShadow: '0 3px 8px rgba(0,0,0,0.22)',
                            position: 'relative',
                          }}
                        >
                          {/* Gros pommeau rouge à agripper */}
                          <div
                            style={{
                              position: 'absolute',
                              right: -8,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: 'radial-gradient(circle at 32% 32%, #FF8A7A, #D6453A)',
                              border: '2.5px solid #FAF7F2',
                              boxShadow: '0 3px 8px rgba(0,0,0,0.28)',
                            }}
                          />
                        </div>
                        {/* Axe central */}
                        <div
                          style={{
                            position: 'absolute',
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: 'var(--primary)',
                            border: '2px solid #FAF7F2',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bouton secours 1 tap pour les plus jeunes */}
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => advanceGashaCrank(180, 180)}
                  >
                    🌀 Petit coup de pouce (+1/3 de tour)
                  </button>
                </>
              );
            })()}

            {gashaPhase === 'capsule' && (
              <>
                <button
                  type="button"
                  onClick={handleGashaTapCapsule}
                  style={{
                    width: 132,
                    height: 132,
                    borderRadius: '50%',
                    border: '3px solid var(--brass)',
                    background: 'linear-gradient(180deg, var(--accent) 50%, var(--surface) 50%)',
                    boxShadow: 'var(--shadow-md)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${1 + gashaTaps * 0.06}) rotate(${gashaTaps % 2 ? -6 : 6}deg)`,
                    transition: 'transform 160ms ease',
                  }}
                >
                  <span style={{ fontSize: '3rem', lineHeight: 1 }}>🥚</span>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
                    Toc ! ({gashaTaps}/3)
                  </span>
                </button>
                <div className="serif" style={{ fontSize: '1.05rem', color: 'var(--primary)' }}>
                  {binomeMode && openerKid
                    ? `${openerKid.emoji} ${openerKid.name}, tape encore ${3 - gashaTaps} fois sur l’œuf !`
                    : `Tape encore ${3 - gashaTaps} fois pour ouvrir !`}
                </div>
              </>
            )}

            {gashaPhase === 'opened' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '2.4rem' }}>🎉</span>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={resetMachineStates}
                >
                  <RefreshCw size={13} /> Nouvelle capsule
                </button>
              </div>
            )}
          </div>
        )}

        {/* ==================== 3. LES CLOCHES DE RESTAURANT (Illusion de choix) ==================== */}
        {mode === 'cloches' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="serif" style={{ fontSize: '1.1rem', color: 'var(--primary)' }}>
                « Quelle cloche de chef veux-tu soulever ? »
              </div>
              <div style={{ fontSize: '0.79rem', color: 'var(--muted)' }}>
                3 plats déjà équilibrés sont cachés dessous — touche ta cloche préférée !
              </div>
            </div>
            <div className="guided-grid">
              {guidedItems.map((item, idx) => {
                const isOpen = openedClocheIdx === idx;
                const anotherOpen = openedClocheIdx !== null && !isOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`guided-arch ${isOpen ? 'picked' : ''}`}
                    style={{ opacity: anotherOpen ? 0.55 : 1 }}
                    onClick={() => handleOpenCloche(idx)}
                  >
                    {isOpen ? (
                      <>
                        <span style={{ fontSize: '2.2rem', lineHeight: 1 }}>{item.icon || '🍽️'}</span>
                        <span className="serif" style={{ fontSize: '0.9rem', color: 'var(--ink)' }}>
                          {item.title}
                        </span>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: '2.5rem', lineHeight: 1 }}>🛎️</span>
                        <span className="serif" style={{ fontSize: '0.9rem', color: 'var(--primary)' }}>
                          Cloche n°{idx + 1}
                        </span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>Toucher !</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== 4. LE PLINKO DES ASSIETTES ==================== */}
        {mode === 'plinko' && (
          <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '14px 10px' }}>
            <svg viewBox="0 0 260 212" style={{ width: '100%', maxWidth: 320, background: 'var(--surface)', borderRadius: 14, border: '1.5px solid var(--brass)' }}>
              {/* Picots */}
              {[48, 86, 124].map((py, rowIdx) =>
                Array.from({ length: rowIdx % 2 === 0 ? 5 : 4 }).map((_, colIdx) => {
                  const count = rowIdx % 2 === 0 ? 5 : 4;
                  const px = (260 / (count + 1)) * (colIdx + 1);
                  return (
                    <circle key={`${rowIdx}-${colIdx}`} cx={px} cy={py} r="4.5" fill="var(--brass)" />
                  );
                })
              )}
              {/* Assiettes en bas */}
              {plinkoItems.map((it, idx) => {
                const w = 260 / Math.max(1, plinkoItems.length);
                const x = idx * w;
                const won = plinkoWinnerIdx === idx;
                return (
                  <g key={it.id}>
                    <rect
                      x={x + 4}
                      y="162"
                      width={w - 8}
                      height="44"
                      rx="10"
                      fill={won ? 'var(--primary)' : 'var(--bg)'}
                      stroke="var(--brass)"
                      strokeWidth={won ? '2.5' : '1.2'}
                    />
                    <text x={x + w / 2} y="191" textAnchor="middle" fontSize="22">
                      {it.icon || '🍽️'}
                    </text>
                  </g>
                );
              })}
              {/* Tomate cerise rebondissante */}
              <g
                style={{
                  transform: `translate(${plinkoPos.x}px, ${plinkoPos.y}px)`,
                  transition: 'transform 290ms cubic-bezier(0.3, 0.85, 0.4, 1)',
                }}
              >
                <text x="0" y="6" textAnchor="middle" fontSize="20">🍅</text>
              </g>
            </svg>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={plinkoRunning}
                onClick={handleDropPlinko}
              >
                🍅 {plinkoRunning ? 'Boing, boing…' : 'Lâcher la tomate cerise !'}
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={plinkoRunning}
                onClick={() => { setSeed((s) => s + 1); resetMachineStates(); }}
              >
                <RefreshCw size={14} /> Autres plats
              </button>
            </div>
          </div>
        )}

        {/* ==================== 5. LA MARMITE MAGIQUE ==================== */}
        {mode === 'marmite' && (
          <div className="card-warm" style={{ textAlign: 'center', padding: '18px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={triggerPotStir}
              style={{
                width: 144,
                height: 144,
                borderRadius: '50%',
                background: potPopped ? 'var(--primary)' : 'var(--surface)',
                border: '3px solid var(--brass)',
                boxShadow: 'var(--shadow-md)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                transform: `scale(${1 + potHeat * 0.04})`,
                transition: 'transform 140ms ease',
              }}
            >
              <span style={{ fontSize: '3.4rem', lineHeight: 1 }}>
                {potPopped ? '💨' : '🍲'}
              </span>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: potPopped ? '#FAF7F2' : 'var(--primary)' }}>
                {potPopped ? 'POUF !' : `Glouglou (${potHeat}/4)`}
              </span>
            </button>
            <div className="serif" style={{ fontSize: '1.05rem', color: 'var(--primary)' }}>
              {potPopped
                ? 'Le couvercle a sauté dans un nuage de vapeur !'
                : 'Secoue le téléphone ou tapote la marmite pour la faire bouillonner !'}
            </div>
            {potPopped && (
              <button type="button" className="btn btn-outline btn-xs" onClick={resetMachineStates}>
                <RefreshCw size={13} /> Refaire bouillir
              </button>
            )}
          </div>
        )}

        {/* ==================== 6. LE CHOIX GUIDÉ (3 cartes) ==================== */}
        {mode === 'guided' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="serif" style={{ fontSize: '1.12rem', color: 'var(--primary)' }}>
                « C’est toi qui décides lequel on mange ! »
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                Touchez votre carte préférée parmi ces 3 plats validés :
              </div>
            </div>
            <div className="guided-grid">
              {guidedItems.map((item) => {
                const picked = selectedRecipe?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`guided-arch ${picked ? 'picked' : ''}`}
                    onClick={() => announceWinner(item, 'Super choix !')}
                  >
                    <span style={{ fontSize: '2.1rem', lineHeight: 1 }}>{item.icon}</span>
                    <span className="serif" style={{ fontSize: '0.92rem', color: 'var(--ink)', lineHeight: 1.25 }}>
                      {item.title}
                    </span>
                    {picked && (
                      <span className="pill pill-primary" style={{ fontSize: '0.72rem' }}>
                        ✓ Choisi !
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => { setSeed((s) => s + 1); resetMachineStates(); }}
              >
                <RefreshCw size={13} />
                <span>Proposer 3 autres cartes</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== RÉSULTAT + PHOTO + JOKERS + PETIT CHEF ==================== */}
        {selectedRecipe && (
          <div
            className="card"
            style={{
              borderColor: 'var(--brass)',
              borderWidth: 2,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {winnerPhotoUrl ? (
                <img
                  src={winnerPhotoUrl}
                  alt={selectedRecipe.title}
                  style={{
                    width: 68,
                    height: 68,
                    objectFit: 'cover',
                    borderRadius: 14,
                    border: '2px solid var(--brass)',
                    flexShrink: 0,
                  }}
                />
              ) : (
                <span style={{ fontSize: '2.3rem', lineHeight: 1 }}>{selectedRecipe.icon || '🍽️'}</span>
              )}
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--primary)', fontWeight: 700 }}>
                  PLAT SÉLECTIONNÉ POUR {slotMeta.label.toUpperCase()}
                </div>
                <div className="serif" style={{ fontSize: '1.22rem', color: 'var(--ink)' }}>
                  {selectedRecipe.title}
                </div>
              </div>
            </div>

            {/* 🃏 Jetons Pouvoir Repas (sans jamais perdre d'étoile du bocal !) */}
            {onSpendJoker && kidsWithJokers.length > 0 && !fridgeOpen && (
              <div
                className="card-warm"
                style={{ padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)' }}>
                  🃏 Jetons « Pouvoir Repas » de la semaine (sans perdre d’étoile du bocal)
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {kidsWithJokers.map((k) => {
                    const left = jokers?.[k.id] ?? 1;
                    return (
                      <div key={k.id} style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => handleUseJokerReroll(k.id)}
                          title={`Utiliser le jeton de ${k.name} pour relancer`}
                        >
                          <RefreshCw size={12} />
                          <span>Joker {k.emoji} {k.name} ({left}) : Relancer</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-soft btn-xs"
                          onClick={() => handleOpenJokerFridge(k.id)}
                          title="Transformer ce repas selon ce qu'on a dans le frigo"
                        >
                          <Wand2 size={12} />
                          <span>Transformer (Frigo)</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mini panneau Transformation Frigo */}
            {fridgeOpen && (
              <div className="card-warm" style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: '0.82rem', color: 'var(--primary)' }}>
                    🪄 Transformer avec les ingrédients du frigo
                  </strong>
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => setFridgeOpen(false)}>
                    Annuler
                  </button>
                </div>
                <input
                  className="input"
                  placeholder="Ex : courgettes, œufs, jambon, riz…"
                  value={fridgeQuery}
                  onChange={(e) => setFridgeQuery(e.target.value)}
                />
                {fridgeMatches.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {fridgeMatches.map((m) => (
                      <button
                        key={m.recipe.id}
                        type="button"
                        className="chip"
                        onClick={() => handlePickFromFridge(m.recipe)}
                      >
                        {m.recipe.icon || '🍽️'} {m.recipe.title}
                      </button>
                    ))}
                  </div>
                ) : fridgeQuery.trim() ? (
                  <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                    Aucune recette trouvée avec ces ingrédients — essayez un seul mot (ex. « poireaux »).
                  </div>
                ) : null}
              </div>
            )}

            {/* Choix Petit Chef + mini-tirage équitable */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                  👨‍🍳 Qui est le <strong>Petit Chef</strong> ?
                </span>
                {kids.length >= 2 && (
                  <button type="button" className="btn btn-outline btn-xs" onClick={handleRandomPetitChef}>
                    🎲 Tirer au sort le Petit Chef
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  ...kids.map((k) => ({ id: k.id, label: `${k.emoji} ${formatMemberLabel(k)}` })),
                  { id: null, label: 'Personne cette fois' },
                ].map((opt) => (
                  <button
                    key={String(opt.id)}
                    type="button"
                    className={`chip ${petitChef === opt.id ? 'active' : ''}`}
                    onClick={() => setPetitChef(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onSelectMeal(slotKey, selectedRecipe.id, petitChef);
                onClose();
              }}
            >
              <Check size={16} />
              <span>Valider ce repas au planning !</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
