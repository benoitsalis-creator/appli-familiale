import { useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronUp, Clock, GitMerge, Link as LinkIcon, Mic, Plus, Search, Sparkles } from 'lucide-react';
import { DISCOVERY_CATALOG } from '../data/discoveryCatalog';
import { RECIPE_ROLES } from '../data/initialState';
import {
  VEGGIE_LEVELS,
  estimateVeggieScore,
  findPotentialDuplicates,
  matchByIngredients,
  normalizeRecipeRole,
} from '../engine/mealEngine';
import { MiniRatingsSummary, RatingStrip } from '../components/RatingStrip';

const EMPTY_LIST = [];

export function IdeasView({
  state,
  onOpenRecipe,
  onCreateRecipe,
  onOpenVoice,
  onBatchBookPhotos,
  onAdoptCatalogRecipe,
  onQuickRate,
  onImportUrlRecipe,
  onPrefillMissingIngredients,
  onOpenDuplicates,
  aiBatchProgress,
}) {
  const [fridgeOpen, setFridgeOpen] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [fridgeQuery, setFridgeQuery] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [quickRateId, setQuickRateId] = useState(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const recipes = state.recipes || EMPTY_LIST;
  const families = state.families || EMPTY_LIST;
  const familyById = useMemo(() => new Map(families.map((f) => [f.id, f])), [families]);

  const duplicateCount = useMemo(
    () => findPotentialDuplicates(recipes, state.ignoredDuplicatePairs).length,
    [recipes, state.ignoredDuplicatePairs]
  );

  const existingTitles = useMemo(
    () => new Set(recipes.map((r) => r.title.trim().toLowerCase())),
    [recipes]
  );

  const availableDiscoveries = useMemo(
    () => DISCOVERY_CATALOG.filter((d) => !existingTitles.has(d.title.trim().toLowerCase())),
    [existingTitles]
  );

  const fridgeMatches = useMemo(
    () => matchByIngredients(fridgeQuery, recipes),
    [fridgeQuery, recipes]
  );

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipes.filter((r) => {
      const normRole = normalizeRecipeRole(r);
      if (activeFilter === 'role_plat' && normRole !== 'plat') return false;
      if (activeFilter === 'role_accompagnement' && normRole !== 'accompagnement') return false;
      if (activeFilter === 'role_entree' && normRole !== 'entree') return false;
      if (activeFilter === 'role_dessert' && normRole !== 'dessert') return false;
      if (activeFilter === 'habituelle' && r.originType === 'a_tester') return false;
      if (activeFilter === 'a_tester' && r.originType !== 'a_tester') return false;
      if (activeFilter === 'a_completer' && r.status !== 'a_completer') return false;
      if (activeFilter === 'petit_chef' && !r.petit_chef) return false;
      if (activeFilter === 'rapide' && !(r.pace || []).includes('rapide')) return false;
      if (
        !activeFilter.startsWith('role_') &&
        activeFilter !== 'all' &&
        activeFilter !== 'habituelle' &&
        activeFilter !== 'a_tester' &&
        activeFilter !== 'a_completer' &&
        activeFilter !== 'petit_chef' &&
        activeFilter !== 'rapide' &&
        r.family !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        r.title,
        r.notes || '',
        ...(r.ingredients || []).map((i) => i.name),
        ...(r.variants || []).map((v) => v.label),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [recipes, activeFilter, search]);

  const toTestCount = useMemo(
    () => recipes.filter((r) => r.originType === 'a_tester').length,
    [recipes]
  );

  const toCompleteCount = useMemo(
    () => recipes.filter((r) => r.status === 'a_completer').length,
    [recipes]
  );

  const missingIngredientsCount = useMemo(
    () => recipes.filter((r) => !r.readyMade && (!r.ingredients || r.ingredients.length === 0)).length,
    [recipes]
  );

  const handleBookPhotosChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onBatchBookPhotos(files);
    }
    e.target.value = '';
  };

  const handleSubmitUrl = async (e) => {
    e.preventDefault();
    if (!urlInput.trim() || !onImportUrlRecipe) return;
    setUrlLoading(true);
    try {
      const ok = await onImportUrlRecipe(urlInput.trim());
      if (ok) {
        setUrlInput('');
        setUrlOpen(false);
      }
    } finally {
      setUrlLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Barre d'actions supérieure */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ fontSize: '1.25rem' }}>
              Nos idées de repas
            </h2>
            <p className="section-sub">
              {recipes.length} recettes maison · {missingIngredientsCount} sans ingrédients
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenVoice}>
            <Mic size={15} /> 🎙️ Dictée en rafale
          </button>
          <button type="button" className="btn btn-soft btn-sm" onClick={onCreateRecipe}>
            <Plus size={15} /> Ajouter
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => cameraInputRef.current?.click()}
          >
            <Camera size={15} /> 📸 Photo directe
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: 'none' }}
            onChange={handleBookPhotosChange}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            🖼️ Galerie livre
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={handleBookPhotosChange}
          />
          <button
            type="button"
            className={`btn btn-sm ${urlOpen ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setUrlOpen((prev) => !prev)}
          >
            <LinkIcon size={15} /> 🔗 Importer lien (Marmiton…)
          </button>
          {missingIngredientsCount > 0 && onPrefillMissingIngredients && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={Boolean(aiBatchProgress)}
              onClick={onPrefillMissingIngredients}
              title="Pré-remplit automatiquement les ingrédients manquants (pour 4) via Gemini gratuit"
            >
              <Sparkles size={15} />
              <span>
                {aiBatchProgress || `✨ Pré-remplir ingrédients (${missingIngredientsCount})`}
              </span>
            </button>
          )}
          {onOpenDuplicates && (
            <button
              type="button"
              className={`btn btn-sm ${duplicateCount > 0 ? 'btn-accent' : 'btn-outline'}`}
              onClick={onOpenDuplicates}
              title="Vérifier les doublons ou regrouper des variantes côte à côte"
            >
              <GitMerge size={15} />
              <span>
                {duplicateCount > 0 ? `🔍 Doublons (${duplicateCount})` : '🔍 Doublons / Variantes'}
              </span>
            </button>
          )}
          <button
            type="button"
            className={`btn btn-sm ${fridgeOpen ? 'btn-accent' : 'btn-outline'}`}
            style={{ borderColor: fridgeOpen ? 'transparent' : 'var(--brass)' }}
            onClick={() => setFridgeOpen((prev) => !prev)}
          >
            🥕 Frigo / ✨ Découverte
            {fridgeOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>

        {/* Tiroir Import URL (Marmiton, 750g, blogs...) */}
        {urlOpen && (
          <form
            onSubmit={handleSubmitUrl}
            className="card-warm"
            style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}
          >
            <label className="field-label" htmlFor="ideas-url-import" style={{ marginBottom: 0 }}>
              Collez un lien Marmiton, 750g, CuisineAZ ou blog recette :
            </label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="ideas-url-import"
                className="input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="https://www.marmiton.org/recettes/recette_..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!urlInput.trim() || urlLoading}
              >
                <Sparkles size={14} />
                <span>{urlLoading ? 'Extraction…' : 'Importer la recette'}</span>
              </button>
            </div>
            <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
              Récupère automatiquement le titre, les ingrédients triés par rayon et les étapes (sans doublon).
            </span>
          </form>
        )}
      </section>

      {/* Tiroir dépliable Frigo & Découverte */}
      {fridgeOpen && (
        <section
          className="card"
          style={{
            borderColor: 'var(--brass)',
            background: 'linear-gradient(180deg, var(--surface) 0%, var(--accent-soft) 100%)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div>
            <h3 className="section-title" style={{ fontSize: '1.08rem', marginBottom: 4 }}>
              🥕 Mode « J’ai ça dans mon frigo »
            </h3>
            <p className="section-sub" style={{ marginBottom: 9 }}>
              Tapez 1 à 3 ingrédients à finir : on cherche dans vos recettes ET dans nos idées Découverte
            </p>
            <input
              type="text"
              className="input"
              placeholder="Ex : poireaux, œufs, fromage..."
              value={fridgeQuery}
              onChange={(e) => setFridgeQuery(e.target.value)}
            />
          </div>

          {fridgeQuery.trim().length >= 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Résultats dans les recettes familiales */}
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)', marginBottom: 6 }}>
                  Dans nos idées maison ({fridgeMatches.family.length})
                </div>
                {fridgeMatches.family.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Aucune recette familiale ne mentionne encore ces ingrédients (pensez à compléter vos fiches !).
                  </div>
                ) : (
                  <div className="grid-cards">
                    {fridgeMatches.family.slice(0, 6).map(({ recipe, matched }) => (
                      <button
                        key={recipe.id}
                        type="button"
                        className="card"
                        style={{
                          padding: '10px 12px',
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                        onClick={() => onOpenRecipe(recipe)}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: '1.35rem' }}>{recipe.icon || '🍽️'}</span>
                          <span className="serif" style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                            {recipe.title}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {matched.map((tok) => (
                            <span key={tok} className="pill pill-primary" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                              ✓ {tok}
                            </span>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Résultats dans le catalogue Découverte */}
              {fridgeMatches.discovery.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--highlight)', marginBottom: 6 }}>
                    ✨ Idées Découverte correspondantes ({fridgeMatches.discovery.length})
                  </div>
                  <div className="grid-cards">
                    {fridgeMatches.discovery.slice(0, 6).map(({ recipe: disc, matched }) => (
                      <div
                        key={disc.id}
                        className="card"
                        style={{
                          padding: '10px 12px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          borderColor: 'var(--brass)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                            <span style={{ fontSize: '1.35rem' }}>{disc.icon}</span>
                            <span className="serif" style={{ fontWeight: 600, fontSize: '0.94rem' }}>
                              {disc.title}
                            </span>
                          </div>
                          {disc.prepMinutes && (
                            <span className="pill" style={{ fontSize: '0.7rem' }}>
                              <Clock size={11} /> {disc.prepMinutes} min
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {matched.map((tok) => (
                            <span key={tok} className="pill pill-accent" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                              ✓ {tok}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => onAdoptCatalogRecipe(disc)}
                        >
                          <Sparkles size={12} /> + Adopter dans nos idées
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bandeau parcourable d'idées Découverte (hors habitudes) */}
          <div style={{ borderTop: '1px solid var(--brass-soft)', paddingTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <h4 className="serif" style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
                ✨ Idées Découverte (hors habitudes · {availableDiscoveries.length})
              </h4>
            </div>
            {availableDiscoveries.length === 0 ? (
              <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                Bravo, vous avez déjà adopté toutes les idées Découverte !
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  overflowX: 'auto',
                  paddingBottom: 6,
                }}
              >
                {availableDiscoveries.map((disc) => (
                  <div
                    key={disc.id}
                    className="card"
                    style={{
                      minWidth: 235,
                      maxWidth: 255,
                      flexShrink: 0,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 8,
                      borderColor: 'var(--brass)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontSize: '1.5rem' }}>{disc.icon}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {disc.prepMinutes && (
                            <span className="pill" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                              ⏱ {disc.prepMinutes} min
                            </span>
                          )}
                          {disc.petit_chef && (
                            <span className="pill pill-accent" style={{ fontSize: '0.7rem', padding: '2px 7px' }}>
                              👨‍🍳
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="serif" style={{ fontSize: '0.96rem', fontWeight: 600, lineHeight: 1.25 }}>
                        {disc.title}
                      </div>
                      {disc.notes && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)', lineHeight: 1.35 }}>
                          {disc.notes}
                        </div>
                      )}
                      {disc.ingredients && disc.ingredients.length > 0 && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--primary)' }}>
                          {disc.ingredients.slice(0, 4).map((i) => i.name).join(' · ')}
                          {disc.ingredients.length > 4 ? '…' : ''}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-soft btn-xs"
                      onClick={() => onAdoptCatalogRecipe(disc)}
                    >
                      <Plus size={13} /> Adopter
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Recherche + filtres familles */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 13,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            className="input"
            style={{ paddingLeft: 38 }}
            placeholder="Rechercher un plat ou un ingrédient…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="chip-bar">
          <button
            type="button"
            className={`chip ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            Toutes ({recipes.length})
          </button>
          {RECIPE_ROLES.map((roleOpt) => {
            const cnt = recipes.filter((r) => normalizeRecipeRole(r) === roleOpt.id).length;
            return (
              <button
                key={roleOpt.id}
                type="button"
                className={`chip ${activeFilter === `role_${roleOpt.id}` ? 'active' : ''}`}
                onClick={() => setActiveFilter(`role_${roleOpt.id}`)}
              >
                {roleOpt.icon} {roleOpt.short}s ({cnt})
              </button>
            );
          })}
          <button
            type="button"
            className={`chip ${activeFilter === 'habituelle' ? 'active' : ''}`}
            onClick={() => setActiveFilter('habituelle')}
          >
            🏠 Habituelles ({recipes.length - toTestCount})
          </button>
          <button
            type="button"
            className={`chip ${activeFilter === 'a_tester' ? 'active' : ''}`}
            onClick={() => setActiveFilter('a_tester')}
          >
            🧪 À tester ({toTestCount})
          </button>
          <button
            type="button"
            className={`chip ${activeFilter === 'a_completer' ? 'active' : ''}`}
            onClick={() => setActiveFilter('a_completer')}
          >
            📝 À compléter ({toCompleteCount})
          </button>
          <button
            type="button"
            className={`chip ${activeFilter === 'petit_chef' ? 'active' : ''}`}
            onClick={() => setActiveFilter('petit_chef')}
          >
            👨‍🍳 Petit Chef
          </button>
          <button
            type="button"
            className={`chip ${activeFilter === 'rapide' ? 'active' : ''}`}
            onClick={() => setActiveFilter('rapide')}
          >
            ⚡ Rapide
          </button>
          {families.map((fam) => (
            <button
              key={fam.id}
              type="button"
              className={`chip ${activeFilter === fam.id ? 'active' : ''}`}
              onClick={() => setActiveFilter(fam.id)}
            >
              {fam.icon} {fam.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grille des recettes familiales */}
      {filteredRecipes.length === 0 ? (
        <section className="card" style={{ textAlign: 'center', padding: '28px 16px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 6 }}>🍲</div>
          <div className="serif" style={{ fontSize: '1.08rem', color: 'var(--primary)' }}>
            Aucune recette trouvée pour ce filtre
          </div>
          <p className="section-sub">
            Essayez un autre mot-clé ou ajoutez une nouvelle idée à la voix !
          </p>
        </section>
      ) : (
        <section className="grid-cards" aria-label="Catalogue de recettes">
          {filteredRecipes.map((r) => {
            const fam = familyById.get(r.family);
            const normRole = normalizeRecipeRole(r);
            const roleMeta = RECIPE_ROLES.find((x) => x.id === normRole) || RECIPE_ROLES[0];
            const photoCount = r.photos?.length || 0;
            const ingCount = r.ingredients?.length || 0;
            const isQuickRating = quickRateId === r.id;
            const vMeta = VEGGIE_LEVELS[estimateVeggieScore(r)];

            return (
              <article
                key={r.id}
                className="card"
                style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <span style={{ fontSize: '1.8rem', lineHeight: 1.05 }}>{r.icon || '🍽️'}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3
                        className="serif"
                        style={{ margin: 0, fontSize: '1.08rem', color: 'var(--ink)', lineHeight: 1.25 }}
                      >
                        {r.title}
                      </h3>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                        {normRole !== 'plat' ? (
                          <span className="pill pill-accent" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            {roleMeta.icon} {roleMeta.short}
                          </span>
                        ) : fam ? (
                          <span className="pill pill-primary" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            {fam.icon} {fam.label}
                          </span>
                        ) : null}
                        {normRole !== 'dessert' && (
                          <span
                            className="pill"
                            style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                            title={`Note légumes : ${vMeta.label}`}
                          >
                            {vMeta.icon} {vMeta.short}
                          </span>
                        )}
                        <span className="pill" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                          👥 {Number(r.servings) || 4} p.
                        </span>
                        {r.variants?.length > 0 && (
                          <span className="pill pill-brass" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            ✨ {r.variants.length} var.
                          </span>
                        )}
                        {r.preferredSideIds?.length > 0 && (
                          <span className="pill" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            ⭐ {r.preferredSideIds.length} accomp.
                          </span>
                        )}
                        {r.originType === 'a_tester' && (
                          <span className="pill pill-highlight" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            🧪 À tester
                          </span>
                        )}
                        {r.readyMade ? (
                          <span className="pill pill-brass" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            🍱 Plat tout fait
                          </span>
                        ) : ingCount > 0 ? (
                          <span
                            className={`pill ${r.ingredientsSource === 'ia_suggere' ? 'pill-accent' : ''}`}
                            style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                            title={
                              r.ingredientsSource === 'ia_suggere'
                                ? 'Ingrédients suggérés automatiquement par l’IA (modifiables dans la fiche)'
                                : 'Recette maison vérifiée'
                            }
                          >
                            {r.ingredientsSource === 'ia_suggere' ? '✨ Ingrédients IA' : '🏠 Recette maison'} ({ingCount})
                          </span>
                        ) : (
                          <span className="pill pill-accent" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            📝 Sans ingrédients
                          </span>
                        )}
                        {photoCount > 0 && (
                          <span className="pill pill-brass" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            📷 {photoCount}
                          </span>
                        )}
                        {r.petit_chef && (
                          <span className="pill" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                            👨‍🍳 Petit Chef
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <MiniRatingsSummary ratings={r.ratings} members={state.familyMembers} />

                  {isQuickRating && onQuickRate && (
                    <div style={{ paddingTop: 4 }}>
                      <RatingStrip
                        compact
                        ratings={r.ratings}
                        members={state.familyMembers}
                        onRate={(memberId, val) => onQuickRate(r.id, memberId, val)}
                      />
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-soft btn-xs"
                    style={{ flex: 1 }}
                    onClick={() => onOpenRecipe(r)}
                  >
                    📖 Voir la recette
                  </button>
                  {onQuickRate && (
                    <button
                      type="button"
                      className={`btn btn-xs ${isQuickRating ? 'btn-accent' : 'btn-outline'}`}
                      onClick={() => setQuickRateId(isQuickRating ? null : r.id)}
                    >
                      😍 Avis
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
