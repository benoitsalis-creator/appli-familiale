import { useMemo, useRef, useState } from 'react';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  formatMemberLabel,
  getKidsMembers,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import {
  getCandidatesForSlot,
  pickGuidedOptions,
  playWheelWinChime,
  speakMealFrench,
} from '../engine/mealEngine';

const WHEEL_VARS = [
  'var(--wheel-0)',
  'var(--wheel-1)',
  'var(--wheel-2)',
  'var(--wheel-3)',
  'var(--wheel-4)',
  'var(--wheel-5)',
];

export function WheelRitualModal({
  slotKey,
  weekSlots,
  recipes,
  families,
  familyMembers = FAMILY_MEMBERS,
  settings,
  onClose,
  onSelectMeal,
}) {
  const kids = getKidsMembers(familyMembers);
  const kidsOrLabel =
    kids.length >= 2
      ? `${kids[0].name} ou ${kids[1].name}`
      : kids[0]?.name || 'Votre enfant';
  const slotMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === slotKey) || { label: 'Repas' };
  const [mode, setMode] = useState('wheel'); // 'wheel' | 'guided'
  const [seed, setSeed] = useState(0);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [petitChef, setPetitChef] = useState(null);
  const svgRef = useRef(null);

  const wheelItems = useMemo(() => {
    const cands = getCandidatesForSlot(slotKey, weekSlots, recipes, families, { familyMembers });
    return cands.slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, seed]);

  const guidedItems = useMemo(() => {
    return pickGuidedOptions(slotKey, weekSlots, recipes, families, 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey, seed]);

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
      setSelectedRecipe(winner);
      if (settings.wheelSound) playWheelWinChime();
      if (settings.wheelVoice) {
        speakMealFrench(`Youpi ! Pour ${slotMeta.label}, la roue a choisi : ${winner.title} !`);
      }
    }, 3350);
  };

  const handleGuidedPick = (rec) => {
    setSelectedRecipe(rec);
    if (settings.wheelSound) playWheelWinChime();
    if (settings.wheelVoice) {
      speakMealFrench(`Super choix ! On mangera ${rec.title} !`);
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

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              Rituel enfants · {slotMeta.label}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Uniquement des plats dans votre cadre (équilibrés par familles &amp; goûts de chacun)
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Bascule Grande Roue / Choix Guidé */}
        <div className="grid-2" style={{ background: 'var(--surface-warm)', padding: 4, borderRadius: 14 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: mode === 'wheel' ? 'var(--surface)' : 'transparent',
              color: mode === 'wheel' ? 'var(--primary)' : 'var(--muted)',
              boxShadow: mode === 'wheel' ? 'var(--shadow-sm)' : 'none',
            }}
            onClick={() => { setMode('wheel'); setSelectedRecipe(null); }}
          >
            🎡 La Grande Roue
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: mode === 'guided' ? 'var(--surface)' : 'transparent',
              color: mode === 'guided' ? 'var(--primary)' : 'var(--muted)',
              boxShadow: mode === 'guided' ? 'var(--shadow-sm)' : 'none',
            }}
            onClick={() => { setMode('guided'); setSelectedRecipe(null); }}
          >
            🃏 Le Choix Guidé (3 cartes)
          </button>
        </div>

        {mode === 'wheel' ? (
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
                onClick={() => { setSeed((s) => s + 1); setSelectedRecipe(null); }}
                title="Changer les 6 plats de la roue"
              >
                <RefreshCw size={15} />
                <span>Autres plats</span>
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="serif" style={{ fontSize: '1.12rem', color: 'var(--primary)' }}>
                « C’est toi qui décides lequel on mange ! »
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                {kidsOrLabel} touche sa carte préférée parmi ces 3 plats validés :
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
                    onClick={() => handleGuidedPick(item)}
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
                onClick={() => { setSeed((s) => s + 1); setSelectedRecipe(null); }}
              >
                <RefreshCw size={13} />
                <span>Proposer 3 autres cartes</span>
              </button>
            </div>
          </div>
        )}

        {/* Résultat + Proposition Petit Chef */}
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
              <span style={{ fontSize: '2.1rem' }}>{selectedRecipe.icon}</span>
              <div>
                <div style={{ fontSize: '0.76rem', color: 'var(--primary)', fontWeight: 600 }}>
                  PLAT SÉLECTIONNÉ POUR {slotMeta.label.toUpperCase()}
                </div>
                <div className="serif" style={{ fontSize: '1.2rem' }}>{selectedRecipe.title}</div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                👨‍🍳 Qui veut être le <strong>Petit Chef</strong> pour aider à préparer ce plat ?
              </span>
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
