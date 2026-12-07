import { useMemo, useState } from 'react';
import { Check, GitMerge, Layers, Sparkles, X } from 'lucide-react';
import { RECIPE_ROLES } from '../data/initialState';
import {
  findPotentialDuplicates,
  makeDuplicatePairKey,
  normalizeRecipeRole,
} from '../engine/mealEngine';
import { MiniRatingsSummary } from './RatingStrip';

const AUDIENCE_OPTS = [
  { id: 'tous', label: '👨‍👩‍👦‍👦 Toute la famille' },
  { id: 'parents', label: '🌿🦚 Plutôt Parents' },
  { id: 'enfants', label: '🦕🦊 Plutôt Enfants' },
];

export function DuplicateResolverModal({
  recipes,
  familyMembers,
  ignoredPairs = [],
  onMergeDuplicate,
  onConvertToVariant,
  onIgnorePair,
  onClose,
}) {
  const [variantAudience, setVariantAudience] = useState('tous');
  const [manualIdA, setManualIdA] = useState('');
  const [manualIdB, setManualIdB] = useState('');

  const autoPairs = useMemo(
    () => findPotentialDuplicates(recipes, ignoredPairs),
    [recipes, ignoredPairs]
  );

  const sortedRecipes = useMemo(
    () => [...(recipes || [])].sort((x, y) => x.title.localeCompare(y.title, 'fr')),
    [recipes]
  );

  const manualA = recipes.find((r) => r.id === manualIdA) || null;
  const manualB = recipes.find((r) => r.id === manualIdB) || null;
  const manualPair =
    manualA && manualB && manualA.id !== manualB.id
      ? {
          id: makeDuplicatePairKey(manualA.id, manualB.id),
          a: manualA,
          b: manualB,
          reason: 'Comparaison manuelle',
        }
      : null;

  const currentPair = manualPair || autoPairs[0] || null;

  const renderCard = (rec, tag) => {
    const roleMeta =
      RECIPE_ROLES.find((r) => r.id === normalizeRecipeRole(rec)) || RECIPE_ROLES[0];
    return (
      <div
        className="card"
        style={{
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          background: 'var(--bg)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <span className="pill pill-primary" style={{ fontSize: '0.7rem' }}>
            Recette {tag}
          </span>
          <span className="pill" style={{ fontSize: '0.7rem' }}>
            {roleMeta.icon} {roleMeta.short}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '1.5rem' }}>{rec.icon || '🍽️'}</span>
          <div className="serif" style={{ fontWeight: 600, fontSize: '1.02rem', color: 'var(--ink)', lineHeight: 1.2 }}>
            {rec.title}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', fontSize: '0.74rem', color: 'var(--muted)' }}>
          <span>🥕 {rec.ingredients?.length || 0} ingr.</span>
          <span>·</span>
          <span>📷 {rec.photos?.length || 0} photo(s)</span>
          {rec.variants?.length > 0 && (
            <>
              <span>·</span>
              <span>✨ {rec.variants.length} var.</span>
            </>
          )}
        </div>

        {rec.ingredients?.length > 0 && (
          <div style={{ fontSize: '0.76rem', color: 'var(--ink)', lineHeight: 1.4 }}>
            {rec.ingredients.slice(0, 6).map((i) => i.name).join(', ')}
            {rec.ingredients.length > 6 ? '…' : ''}
          </div>
        )}

        {rec.notes && (
          <div style={{ fontSize: '0.74rem', color: 'var(--muted)', lineHeight: 1.35 }}>
            📝 {rec.notes.slice(0, 100)}
            {rec.notes.length > 100 ? '…' : ''}
          </div>
        )}

        <MiniRatingsSummary ratings={rec.ratings} members={familyMembers} />
      </div>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.22rem', color: 'var(--primary)' }}>
              🔍 Doublons &amp; Variantes de recettes
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Vérifiez côte à côte avant de fusionner, rattacher en variante ou garder séparées.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {currentPair ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span className="pill pill-accent">
                {manualPair
                  ? 'Comparaison manuelle'
                  : `Paire 1 / ${autoPairs.length} · ${currentPair.reason}`}
              </span>
              {manualPair && (
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => {
                    setManualIdA('');
                    setManualIdB('');
                  }}
                >
                  Revenir aux suggestions
                </button>
              )}
            </div>

            {/* Comparaison côte à côte */}
            <div className="grid-2" style={{ gap: 10 }}>
              {renderCard(currentPair.a, 'A')}
              {renderCard(currentPair.b, 'B')}
            </div>

            {/* Décision 1 : Vrai doublon → Fusionner */}
            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <GitMerge size={15} />
                <span>1. C’est un vrai doublon → Fusionner sans rien perdre</span>
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-xs"
                  onClick={() => {
                    onMergeDuplicate?.(currentPair.a.id, currentPair.b.id);
                    setManualIdA('');
                    setManualIdB('');
                  }}
                >
                  Garder « {currentPair.a.title} »
                </button>
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => {
                    onMergeDuplicate?.(currentPair.b.id, currentPair.a.id);
                    setManualIdA('');
                    setManualIdB('');
                  }}
                >
                  Garder « {currentPair.b.title} »
                </button>
              </div>
            </section>

            {/* Décision 2 : Variante d'une même recette */}
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Layers size={15} />
                <span>2. C’est une variante / garniture → Rattacher à la base</span>
              </div>
              <div className="chip-bar">
                {AUDIENCE_OPTS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`chip ${variantAudience === opt.id ? 'active' : ''}`}
                    style={{ padding: '3px 9px', fontSize: '0.74rem' }}
                    onClick={() => setVariantAudience(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-soft btn-xs"
                  onClick={() => {
                    onConvertToVariant?.(currentPair.a.id, currentPair.b.id, variantAudience);
                    setManualIdA('');
                    setManualIdB('');
                  }}
                >
                  <Sparkles size={13} />
                  <span>« {currentPair.b.title} » → variante de A</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => {
                    onConvertToVariant?.(currentPair.b.id, currentPair.a.id, variantAudience);
                    setManualIdA('');
                    setManualIdB('');
                  }}
                >
                  <Sparkles size={13} />
                  <span>« {currentPair.a.title} » → variante de B</span>
                </button>
              </div>
            </section>

            {/* Décision 3 : 2 recettes différentes */}
            {!manualPair && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => onIgnorePair?.(currentPair.id)}
              >
                <Check size={14} />
                <span>3. Ce sont 2 recettes différentes → Ne plus proposer</span>
              </button>
            )}
          </div>
        ) : (
          <section className="card-warm" style={{ textAlign: 'center', padding: '20px 14px' }}>
            <div style={{ fontSize: '1.8rem', marginBottom: 4 }}>✨</div>
            <div className="serif" style={{ fontSize: '1.05rem', fontWeight: 600, color: 'var(--primary)' }}>
              Aucun doublon suspect détecté !
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Vous pouvez quand même choisir deux recettes ci-dessous pour les fusionner ou rattacher une variante.
            </p>
          </section>
        )}

        {/* Comparateur manuel libre (pour regrouper par ex. Pizza maison + Pizza reine) */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary)' }}>
            🎯 Comparer manuellement 2 recettes (fusion ou variante)
          </span>
          <div className="grid-2" style={{ gap: 8 }}>
            <select
              aria-label="Choisir recette A"
              className="select"
              style={{ fontSize: '0.8rem' }}
              value={manualIdA}
              onChange={(e) => setManualIdA(e.target.value)}
            >
              <option value="">— Recette A (base) —</option>
              {sortedRecipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.icon || '🍽️'} {r.title}
                </option>
              ))}
            </select>
            <select
              aria-label="Choisir recette B"
              className="select"
              style={{ fontSize: '0.8rem' }}
              value={manualIdB}
              onChange={(e) => setManualIdB(e.target.value)}
            >
              <option value="">— Recette B (doublon/variante) —</option>
              {sortedRecipes
                .filter((r) => r.id !== manualIdA)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.icon || '🍽️'} {r.title}
                  </option>
                ))}
            </select>
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
