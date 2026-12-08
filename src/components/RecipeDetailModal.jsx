import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  ClipboardPaste,
  ExternalLink,
  Flame,
  Link as LinkIcon,
  Minus,
  Pencil,
  Plus,
  ScanText,
  Scissors,
  Share2,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AISLES, createEmptyRatings, RECIPE_ROLES } from '../data/initialState';
import {
  VEGGIE_LEVELS,
  buildReadyMadeIngredient,
  compressImageFile,
  detectCompositeDishTitle,
  estimateVeggieScore,
  getSlotSelectedVariants,
  guessAisle,
  isReadyMadeMeal,
  normalizeRecipeRole,
  scaleQuantity,
} from '../engine/mealEngine';
import { ocrRecipePhoto, prefillIngredientsBatch } from '../engine/aiAssistant';
import { importRecipeFromUrl, parseIngredientBlock } from '../engine/recipeImporter';
import { putPhotoLocal } from '../storage/photoStore';
import { resolvePhotoDataUrl } from '../storage/StorageAdapter';
import { RatingStrip } from './RatingStrip';

const PACE_OPTIONS = [
  { id: 'rapide', label: '⚡ Rapide (<20 min)' },
  { id: 'batch', label: '🧊 Préparable à l’avance' },
  { id: 'weekend', label: '🍲 Week-end' },
];

const SEASON_OPTIONS = [
  { id: 'hiver', label: '❄️ Hiver' },
  { id: 'printemps', label: '🌸 Printemps' },
  { id: 'ete', label: '☀️ Été' },
  { id: 'automne', label: '🍂 Automne' },
];

const ICONS = [
  '🍽️', '🍝', '🥣', '🥘', '🍲', '🥞', '🍕', '🌮', '🍚',
  '🥗', '🥕', '🥬', '🧀', '🐟', '🍗', '🥧', '🍳', '🥪', '🥟', '🍱', '🍰',
];

const VARIANT_AUDIENCES = [
  { id: 'tous', label: '👨‍👩‍👦‍👦 Tous' },
  { id: 'parents', label: '🌿🦚 Parents' },
  { id: 'enfants', label: '🦕🦊 Enfants' },
];

const PREP_LINE_RE = /^(?:⏱️?\s*|🔪\s*)?(?:temps\s+de\s+)?pr[eé]p(?:aration|\.)?\s*[:\-–]\s*(.+)$/i;
const COOK_LINE_RE = /^(?:⏱️?\s*|🔥\s*)?(?:temps\s+de\s+)?cuisson\s*[:\-–]\s*(.+)$/i;
const REST_LINE_RE = /^(?:⏱️?\s*|⏳\s*)?(?:temps\s+de\s+)?repos\s*[:\-–]\s*(.+)$/i;
const TOTAL_LINE_RE = /^(?:⏱️?\s*)?temps\s+(?:total|estim[eé])\s*[:\-–]\s*(.+)$/i;

/**
 * Sépare proprement les temps (Préparation / Cuisson / Repos) des vraies étapes de réalisation,
 * afin que « Préparation : 15 min » ou « Cuisson : 25 min » ne s'affichent JAMAIS comme des étapes.
 */
function extractRecipeTimingsAndSteps(rawNotes, explicitPrep = '', explicitCook = '') {
  let prepTime = String(explicitPrep || '').trim();
  let cookTime = String(explicitCook || '').trim();
  let restTime = '';
  let totalTime = '';

  const text = String(rawNotes || '').trim();
  if (!text) return { prepTime, cookTime, restTime, totalTime, steps: [] };

  let rawLines = text
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*(?:\d+[).:-]|[-•*]|👉)\s*/u, '').trim())
    .filter(Boolean);

  if (rawLines.length === 1 && rawLines[0].length > 90) {
    const byNumbers = rawLines[0]
      .split(/\s+(?=\d+[).]\s+)/)
      .map((s) => s.replace(/^\d+[).]\s*/, '').trim())
      .filter(Boolean);
    if (byNumbers.length > 1) {
      rawLines = byNumbers;
    } else {
      const bySentences = rawLines[0]
        .split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Ý])/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (bySentences.length > 1) {
        rawLines = bySentences;
      }
    }
  }

  const steps = [];
  for (const line of rawLines) {
    const parts = line.split(/\s*[·|/;]\s*/);
    if (
      parts.length > 1 &&
      parts.every((p) => PREP_LINE_RE.test(p) || COOK_LINE_RE.test(p) || REST_LINE_RE.test(p) || TOTAL_LINE_RE.test(p))
    ) {
      for (const p of parts) {
        const pm = p.match(PREP_LINE_RE);
        const cm = p.match(COOK_LINE_RE);
        const rm = p.match(REST_LINE_RE);
        const tm = p.match(TOTAL_LINE_RE);
        if (pm && !prepTime) prepTime = pm[1].replace(/\.$/, '').trim();
        if (cm && !cookTime) cookTime = cm[1].replace(/\.$/, '').trim();
        if (rm && !restTime) restTime = rm[1].replace(/\.$/, '').trim();
        if (tm && !totalTime) totalTime = tm[1].replace(/\.$/, '').trim();
      }
      continue;
    }

    const pm = line.match(PREP_LINE_RE);
    if (pm) { if (!prepTime) prepTime = pm[1].replace(/\.$/, '').trim(); continue; }
    const cm = line.match(COOK_LINE_RE);
    if (cm) { if (!cookTime) cookTime = cm[1].replace(/\.$/, '').trim(); continue; }
    const rm = line.match(REST_LINE_RE);
    if (rm) { if (!restTime) restTime = rm[1].replace(/\.$/, '').trim(); continue; }
    const tm = line.match(TOTAL_LINE_RE);
    if (tm) { if (!totalTime) totalTime = tm[1].replace(/\.$/, '').trim(); continue; }

    if (/^(?:pr[eé]paration|cuisson|[eé]tapes?)\s*:?$/i.test(line)) {
      continue;
    }

    steps.push(line);
  }

  return { prepTime, cookTime, restTime, totalTime, steps };
}

export function RecipeDetailModal({
  recipe,
  allRecipes = [],
  slotContext = null,
  families,
  familyMembers,
  settings,
  onClose,
  onSave,
  onQuickRate,
  onQuickCreateSide,
  onDelete,
  onAddIngredientsToShopping,
  notify,
}) {
  const startsInEdit = Boolean(!recipe.title || recipe.title.startsWith('Nouvelle idée'));
  const [isEditing, setIsEditing] = useState(startsInEdit);

  const [form, setForm] = useState(() => {
    const detectedReady = Boolean(recipe.readyMade || isReadyMadeMeal(recipe.title));
    const parsedInitial = extractRecipeTimingsAndSteps(
      recipe.notes,
      recipe.prepTime,
      recipe.cookTime
    );
    return {
      ...recipe,
      role: normalizeRecipeRole(recipe),
      originType: recipe.originType || 'habituelle',
      readyMade: detectedReady,
      servings: Number(recipe.servings) || 4,
      prepTime: recipe.prepTime || parsedInitial.prepTime || '',
      cookTime: recipe.cookTime || parsedInitial.cookTime || '',
      preferredSideIds: Array.isArray(recipe.preferredSideIds) ? recipe.preferredSideIds : [],
      variants: Array.isArray(recipe.variants) ? recipe.variants : [],
      veggieScore:
        typeof recipe.veggieScore === 'number' ? recipe.veggieScore : null,
      ingredientsSource:
        recipe.ingredientsSource ||
        (detectedReady
          ? 'plat_tout_fait'
          : recipe.ingredients && recipe.ingredients.length > 0
            ? 'maison'
            : null),
      pace: recipe.pace || ['rapide'],
      seasons: recipe.seasons || ['hiver', 'printemps', 'ete', 'automne'],
      ingredients: recipe.ingredients || [],
      photos: recipe.photos || [],
      ratings: recipe.ratings || createEmptyRatings(familyMembers),
    };
  });

  // Convives live en Mode Lecture/Cuisine (permet de recalculer les quantités à la volée !)
  const [viewServings, setViewServings] = useState(
    () => Number(slotContext?.servingsOverride) || Number(recipe.servings) || 4
  );
  const [previewVariantId, setPreviewVariantId] = useState(null);

  const [resolvedPhotos, setResolvedPhotos] = useState({});
  const [checkedIngs, setCheckedIngs] = useState({});
  const [doneSteps, setDoneSteps] = useState({});
  const [newIngName, setNewIngName] = useState('');
  const [newIngQty, setNewIngQty] = useState('');
  const [newIngUnit, setNewIngUnit] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [kitchenMode, setKitchenMode] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState(null);
  const [aiBusy, setAiBusy] = useState('');
  const [urlBusy, setUrlBusy] = useState(false);

  // Ajout rapide accompagnement privilégié & variante en Mode Édition
  const [newSideName, setNewSideName] = useState('');
  const [newVarLabel, setNewVarLabel] = useState('');
  const [newVarAudience, setNewVarAudience] = useState('tous');
  const [newVarIngredientsText, setNewVarIngredientsText] = useState('');
  const [newVarLinkedId, setNewVarLinkedId] = useState('');
  const wakeLockRef = useRef(null);

  const byId = useMemo(
    () => new Map((allRecipes || []).map((r) => [r.id, r])),
    [allRecipes]
  );

  const accompanimentRecipes = useMemo(
    () =>
      (allRecipes || [])
        .filter((r) => r.id !== form.id && normalizeRecipeRole(r) === 'accompagnement')
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [allRecipes, form.id]
  );

  const linkableRecipes = useMemo(
    () =>
      (allRecipes || [])
        .filter((r) => r.id !== form.id)
        .sort((a, b) => a.title.localeCompare(b.title, 'fr')),
    [allRecipes, form.id]
  );

  const effectiveVeggieScore = estimateVeggieScore(form);
  const veggieMeta = VEGGIE_LEVELS[effectiveVeggieScore] || VEGGIE_LEVELS[1];
  const roleMeta = RECIPE_ROLES.find((r) => r.id === form.role) || RECIPE_ROLES[0];
  const familyMeta = useMemo(
    () => (families || []).find((f) => f.id === form.family) || null,
    [families, form.family]
  );
  const parsedTimings = useMemo(
    () => extractRecipeTimingsAndSteps(form.notes, form.prepTime, form.cookTime),
    [form.notes, form.prepTime, form.cookTime]
  );
  const steps = parsedTimings.steps;

  // Contexte fusionné du soir (Plat + Variante(s) + Accompagnement + Entrée + Dessert)
  const slotSide = slotContext?.sideRecipe || null;
  const slotStarter = slotContext?.starterRecipe || null;
  const slotDessert = slotContext?.dessertRecipe || null;
  const slotVariants = useMemo(
    () => (slotContext?.slot ? getSlotSelectedVariants(form, slotContext.slot) : null),
    [form, slotContext]
  );
  const isMergedMealView = Boolean(
    slotSide ||
      slotStarter ||
      slotDessert ||
      (slotVariants && slotVariants.activeList.length > 0)
  );

  const baseServings = Number(form.servings) || 4;
  const scaleRatio = baseServings > 0 ? viewServings / baseServings : 1;

  const compositeSuggestion = useMemo(
    () => (form.role === 'plat' ? detectCompositeDishTitle(form.title) : null),
    [form.role, form.title]
  );

  // Résout les photos depuis IndexedDB ou Google Drive `Maison/photos/`
  useEffect(() => {
    let cancelled = false;
    async function loadPhotos() {
      for (const ph of form.photos || []) {
        if (!ph?.id || resolvedPhotos[ph.id]) continue;
        const url = await resolvePhotoDataUrl(ph);
        if (!cancelled && url) {
          setResolvedPhotos((prev) => ({ ...prev, [ph.id]: url }));
        }
      }
    }
    loadPhotos();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.photos]);

  useEffect(() => {
    let active = true;
    async function toggleWake() {
      if (kitchenMode && 'wakeLock' in navigator) {
        try {
          const lock = await navigator.wakeLock.request('screen');
          if (active) wakeLockRef.current = lock;
        } catch {
          // Non supporté ou batterie faible
        }
      } else if (wakeLockRef.current) {
        try { await wakeLockRef.current.release(); } catch { /* ignore */ }
        wakeLockRef.current = null;
      }
    }
    toggleWake();
    return () => {
      active = false;
      if (wakeLockRef.current) {
        try { wakeLockRef.current.release(); } catch { /* ignore */ }
      }
    };
  }, [kitchenMode]);

  const toggleArrayValue = (field, val) => {
    setForm((prev) => {
      const cur = prev[field] || [];
      return {
        ...prev,
        [field]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val],
      };
    });
  };

  const handleRate = (memberId, value) => {
    setForm((prev) => {
      const next = {
        ...prev,
        ratings: { ...(prev.ratings || {}), [memberId]: value },
      };
      if (!isEditing) {
        if (onQuickRate) {
          onQuickRate(prev.id, memberId, value);
        } else {
          onSave({ ...next, updatedAt: Date.now() });
        }
      }
      return next;
    });
  };

  const handleToggleReadyMade = (nextReady) => {
    setForm((prev) => {
      if (nextReady) {
        const singleIng = buildReadyMadeIngredient(prev.title || 'Plat tout fait');
        return {
          ...prev,
          readyMade: true,
          ingredients: singleIng,
          ingredientsSource: 'plat_tout_fait',
          status: 'complete',
        };
      }
      return {
        ...prev,
        readyMade: false,
        ingredientsSource: prev.ingredients.length > 0 ? 'maison' : null,
      };
    });
  };

  const mergeNewIngredients = (incomingList, sourceTag = 'maison') => {
    if (!incomingList || incomingList.length === 0) return;
    setForm((prev) => {
      const existing = new Set((prev.ingredients || []).map((i) => i.name.toLowerCase()));
      const additions = incomingList.filter((i) => !existing.has(i.name.toLowerCase()));
      const next = {
        ...prev,
        ingredients: [...(prev.ingredients || []), ...additions],
        ingredientsSource: sourceTag,
        status: 'complete',
      };
      if (!isEditing) {
        onSave({ ...next, updatedAt: Date.now() });
      }
      return next;
    });
  };

  const handleAddIngredient = (e) => {
    e.preventDefault();
    if (!newIngName.trim()) return;
    const ing = {
      name: newIngName.trim(),
      qty: newIngQty.trim(),
      unit: newIngUnit.trim(),
      aisle: guessAisle(newIngName),
    };
    setForm((prev) => ({
      ...prev,
      ingredients: [...prev.ingredients, ing],
      ingredientsSource: prev.readyMade ? 'plat_tout_fait' : 'maison',
      status: 'complete',
    }));
    setNewIngName('');
    setNewIngQty('');
    setNewIngUnit('');
  };

  const handlePasteIngredients = () => {
    const parsed = parseIngredientBlock(pasteText);
    if (parsed.length === 0) return;
    mergeNewIngredients(parsed, 'maison');
    setPasteText('');
    setShowPasteBox(false);
    notify?.(`${parsed.length} ingrédient(s) analysé(s) et ajouté(s) ✓`);
  };

  const handleRemoveIngredient = (idx) => {
    setForm((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((_, i) => i !== idx),
      ingredientsSource: prev.ingredients.length <= 1 ? null : 'maison',
    }));
  };

  const handleDissociateComposite = () => {
    if (!compositeSuggestion) return;
    const sideId = onQuickCreateSide?.(compositeSuggestion.sideTitle);
    setForm((prev) => ({
      ...prev,
      title: compositeSuggestion.baseTitle,
      preferredSideIds: sideId
        ? Array.from(new Set([...(prev.preferredSideIds || []), sideId]))
        : prev.preferredSideIds || [],
    }));
    notify?.(`✂️ Dissocié : « ${compositeSuggestion.baseTitle} » + accompagnement privilégié « ${compositeSuggestion.sideTitle} » !`);
  };

  const handleCreateAndLinkSide = (e) => {
    e.preventDefault();
    const clean = newSideName.trim();
    if (!clean) return;
    const sideId = onQuickCreateSide?.(clean);
    if (sideId) {
      setForm((prev) => ({
        ...prev,
        preferredSideIds: Array.from(new Set([...(prev.preferredSideIds || []), sideId])),
      }));
    }
    setNewSideName('');
  };

  const handleAddVariant = (e) => {
    e.preventDefault();
    const linked = newVarLinkedId ? byId.get(newVarLinkedId) : null;
    const label = newVarLabel.trim() || linked?.title || '';
    if (!label) return;
    const parsedExtra = newVarIngredientsText.trim()
      ? parseIngredientBlock(newVarIngredientsText.replace(/,/g, '\n'))
      : [];
    const newVar = {
      id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label,
      audience: newVarAudience,
      linkedRecipeId: linked?.id || null,
      extraIngredients: parsedExtra,
      note: '',
    };
    setForm((prev) => ({
      ...prev,
      variants: [...(prev.variants || []), newVar],
    }));
    setNewVarLabel('');
    setNewVarIngredientsText('');
    setNewVarLinkedId('');
  };

  const handleRemoveVariant = (varId) => {
    setForm((prev) => ({
      ...prev,
      variants: (prev.variants || []).filter((v) => v.id !== varId),
    }));
  };

  const runOcrOnDataUrl = async (dataUrl) => {
    if (!settings?.geminiApiKey?.trim()) {
      notify?.("Ajoutez votre clé gratuite Gemini dans ⚙️ Réglages pour l'OCR automatique (ou utilisez Coller en bloc avec Google Lens).");
      return;
    }
    setAiBusy('Lecture OCR de la photo en cours…');
    try {
      const res = await ocrRecipePhoto(settings.geminiApiKey, dataUrl);
      setForm((prev) => {
        const shouldReplaceTitle =
          !prev.title ||
          prev.title.startsWith('Nouvelle idée') ||
          prev.title.startsWith('Recette photo');
        const existing = new Set((prev.ingredients || []).map((i) => i.name.toLowerCase()));
        const additions = (res.ingredients || []).filter((i) => !existing.has(i.name.toLowerCase()));
        return {
          ...prev,
          title: shouldReplaceTitle && res.title ? res.title : prev.title,
          family: shouldReplaceTitle && res.family ? res.family : prev.family,
          icon: shouldReplaceTitle && res.icon ? res.icon : prev.icon,
          prepTime: res.prepTime || prev.prepTime || '',
          cookTime: res.cookTime || prev.cookTime || '',
          ingredients: [...(prev.ingredients || []), ...additions],
          ingredientsSource: additions.length > 0 ? 'maison' : prev.ingredientsSource,
          notes: res.notes ? (prev.notes ? `${prev.notes}\n${res.notes}` : res.notes) : prev.notes,
          pace: res.pace || prev.pace,
          petit_chef: res.petit_chef ?? prev.petit_chef,
          status: 'complete',
        };
      });
      notify?.(`✨ OCR réussi : ${res.ingredients?.length || 0} ingrédient(s) extrait(s) (photo conservée) !`);
    } catch (err) {
      notify?.(err.message || 'Erreur OCR photo.');
    } finally {
      setAiBusy('');
    }
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const added = [];
    for (const file of files) {
      try {
        const dataUrl = await compressImageFile(file);
        const photoId = `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        await putPhotoLocal(photoId, dataUrl);
        added.push({
          id: photoId,
          dataUrl,
          driveFileId: null,
          addedAt: new Date().toISOString(),
        });
      } catch {
        // Ignorer fichier non image
      }
    }
    if (added.length > 0) {
      setResolvedPhotos((prev) => {
        const next = { ...prev };
        for (const p of added) next[p.id] = p.dataUrl;
        return next;
      });
      setForm((prev) => ({
        ...prev,
        photos: [...prev.photos, ...added],
        status: 'complete',
      }));
      if (settings?.geminiApiKey?.trim() && settings?.autoOcrPhotos !== false) {
        await runOcrOnDataUrl(added[0].dataUrl);
      } else {
        notify?.('Photo jointe ✓ (ajoutez une clé Gemini gratuite dans ⚙️ pour l’OCR auto)');
      }
    }
    e.target.value = '';
  };

  const handleAiPrefillThisRecipe = async () => {
    if (!form.title.trim()) return;
    if (form.readyMade) {
      notify?.('Ce plat est marqué « tout fait / surgelé » : 1 seul article suffit pour les courses !');
      return;
    }
    setAiBusy('Recherche des recettes les mieux notées (Base + Améliorée)…');
    try {
      const map = await prefillIngredientsBatch(settings?.geminiApiKey, [form]);
      const entry = map[form.id];
      const ings = Array.isArray(entry) ? entry : entry?.ingredients || [];
      const enh = entry?.enhancedVariant || null;
      if (ings.length > 0) {
        setForm((prev) => {
          const existing = new Set((prev.ingredients || []).map((i) => i.name.toLowerCase()));
          const additions = ings.filter((i) => !existing.has(i.name.toLowerCase()));
          const next = {
            ...prev,
            ingredients: [...(prev.ingredients || []), ...additions],
            enhancedVariant: enh || prev.enhancedVariant || null,
            ingredientsSource: 'ia_suggere',
            status: 'complete',
          };
          if (!isEditing) {
            onSave({ ...next, updatedAt: Date.now() });
          }
          return next;
        });
        notify?.(`✨ ${ings.length} ingrédients de base + variante améliorée proposés pour « ${form.title} » !`);
      } else {
        notify?.('Aucun ingrédient proposé pour ce plat.');
      }
    } catch (err) {
      notify?.(err.message || 'Erreur IA.');
    } finally {
      setAiBusy('');
    }
  };

  const handleImportFromUrl = async () => {
    if (!form.source_url?.trim()) return;
    setUrlBusy(true);
    try {
      const imported = await importRecipeFromUrl(form.source_url, settings?.geminiApiKey);
      setForm((prev) => {
        const shouldReplaceTitle = !prev.title || prev.title.startsWith('Nouvelle idée');
        const existing = new Set((prev.ingredients || []).map((i) => i.name.toLowerCase()));
        const additions = (imported.ingredients || []).filter((i) => !existing.has(i.name.toLowerCase()));
        return {
          ...prev,
          title: shouldReplaceTitle && imported.title ? imported.title : prev.title,
          family: shouldReplaceTitle && imported.family ? imported.family : prev.family,
          icon: shouldReplaceTitle && imported.icon ? imported.icon : prev.icon,
          prepTime: imported.prepTime || prev.prepTime || '',
          cookTime: imported.cookTime || prev.cookTime || '',
          pace: imported.pace || prev.pace,
          ingredients: [...(prev.ingredients || []), ...additions],
          notes: imported.notes ? (prev.notes ? `${prev.notes}\n${imported.notes}` : imported.notes) : prev.notes,
          status: 'complete',
        };
      });
      notify?.(`🔗 Recette importée (${imported.ingredients?.length || 0} ingrédients) !`);
    } catch (err) {
      notify?.(err.message || "Impossible d'importer ce lien.");
    } finally {
      setUrlBusy(false);
    }
  };

  const handleSendToShopping = () => {
    if (!onAddIngredientsToShopping) return;
    const scaledMain = (form.ingredients || []).map((ing) => ({
      ...ing,
      qty: scaleQuantity(ing.qty || '', scaleRatio),
    }));
    const extras = [];
    const activeVariants =
      slotVariants && slotVariants.activeList.length > 0
        ? slotVariants.activeList
        : previewVariantId
          ? (form.variants || []).filter((v) => v.id === previewVariantId)
          : [];
    const splitHalf = slotVariants?.mode === 'split' && activeVariants.length === 2 ? 0.5 : 1;
    for (const v of activeVariants) {
      for (const ing of v.extraIngredients || []) {
        extras.push({ ...ing, qty: scaleQuantity(ing.qty || '', scaleRatio * splitHalf) });
      }
      if (v.linkedRecipeId) {
        const linked = byId.get(v.linkedRecipeId);
        for (const ing of linked?.ingredients || []) {
          const lRatio = (viewServings / (Number(linked.servings) || 4)) * splitHalf;
          extras.push({ ...ing, qty: scaleQuantity(ing.qty || '', lRatio) });
        }
      }
    }
    for (const extraRec of [slotSide, slotStarter, slotDessert]) {
      if (!extraRec) continue;
      const eRatio = viewServings / (Number(extraRec.servings) || 4);
      for (const ing of extraRec.ingredients || []) {
        extras.push({ ...ing, qty: scaleQuantity(ing.qty || '', eRatio) });
      }
    }
    onAddIngredientsToShopping({
      ...form,
      title: slotSide ? `${form.title} + ${slotSide.title}` : form.title,
      ingredients: [...scaledMain, ...extras],
    });
  };

  const handleSave = () => {
    if (!form.title.trim()) return;
    const cleanTitle = form.title.trim();
    const detectedReady = Boolean(form.readyMade);
    const finalIngredients =
      detectedReady && form.ingredients.length === 0
        ? buildReadyMadeIngredient(cleanTitle)
        : form.ingredients;
    const computedStatus =
      detectedReady || finalIngredients.length > 0 || form.photos.length > 0 || form.source_url
        ? 'complete'
        : form.status;
    onSave({
      ...form,
      title: cleanTitle,
      servings: Math.max(1, Number(form.servings) || 4),
      prepTime: String(form.prepTime || '').trim(),
      cookTime: String(form.cookTime || '').trim(),
      readyMade: detectedReady,
      ingredients: finalIngredients,
      ingredientsSource: detectedReady ? 'plat_tout_fait' : form.ingredientsSource,
      status: computedStatus,
      updatedAt: Date.now(),
    });
    onClose();
  };

  // Sections d'étapes fusionnées pour le soir (Base + Variantes liées + Accompagnement + Entrée + Dessert)
  const mergedStepSections = useMemo(() => {
    const sections = [];
    if (steps.length > 0) {
      sections.push({
        key: 'main',
        title: isMergedMealView ? `${form.icon || '🍽️'} ${form.title}` : null,
        steps,
      });
    }
    if (slotVariants && slotVariants.activeList.length > 0) {
      for (const v of slotVariants.activeList) {
        const linked = v.linkedRecipeId ? byId.get(v.linkedRecipeId) : null;
        const vNotes = [v.note, linked?.notes].filter(Boolean).join('\n');
        const parsed = extractRecipeTimingsAndSteps(vNotes, linked?.prepTime, linked?.cookTime);
        if (parsed.steps.length > 0) {
          sections.push({
            key: `var-${v.id}`,
            title: `✨ Variante : ${v.label}`,
            steps: parsed.steps,
          });
        }
      }
    }
    for (const extra of [
      slotSide ? { prefix: '🍚 Accompagnement', rec: slotSide } : null,
      slotStarter ? { prefix: '🥗 Entrée', rec: slotStarter } : null,
      slotDessert ? { prefix: '🍰 Dessert', rec: slotDessert } : null,
    ]) {
      if (!extra) continue;
      const parsed = extractRecipeTimingsAndSteps(extra.rec.notes, extra.rec.prepTime, extra.rec.cookTime);
      if (parsed.steps.length > 0) {
        sections.push({
          key: `extra-${extra.rec.id}`,
          title: `${extra.prefix} : ${extra.rec.title}`,
          steps: parsed.steps,
        });
      }
    }
    return sections;
  }, [steps, isMergedMealView, form.icon, form.title, slotVariants, byId, slotSide, slotStarter, slotDessert]);

  const activeVariantsForIngs =
    slotVariants && slotVariants.activeList.length > 0
      ? slotVariants.activeList
      : previewVariantId
        ? (form.variants || []).filter((v) => v.id === previewVariantId)
        : [];

  const renderIngredientButton = (ing, keyId, ratio = 1, badgeText = null) => {
    const isChecked = Boolean(checkedIngs[keyId]);
    const aisleObj = AISLES.find((a) => a.id === ing.aisle) || AISLES[AISLES.length - 1];
    const displayQty = scaleQuantity(ing.qty || '', ratio);
    return (
      <button
        key={keyId}
        type="button"
        onClick={() => setCheckedIngs((prev) => ({ ...prev, [keyId]: !prev[keyId] }))}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 9,
          textAlign: 'left',
          padding: kitchenMode ? '11px 13px' : '8px 11px',
          borderRadius: 12,
          background: isChecked ? 'var(--surface-warm)' : 'var(--bg)',
          border: `1px solid ${isChecked ? 'var(--primary)' : 'var(--border)'}`,
          opacity: isChecked ? 0.65 : 1,
          fontSize: kitchenMode ? '1.02rem' : '0.88rem',
          color: 'var(--ink)',
        }}
      >
        <span
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            border: `1.5px solid ${isChecked ? 'var(--primary)' : 'var(--border-strong)'}`,
            background: isChecked ? 'var(--primary)' : 'transparent',
            color: '#FAF7F2',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {isChecked && <Check size={13} />}
        </span>
        <span style={{ flex: 1, textDecoration: isChecked ? 'line-through' : 'none' }}>
          <strong>{ing.name}</strong>
          {(displayQty || ing.unit) && (
            <span style={{ color: 'var(--muted)' }}> — {displayQty} {ing.unit}</span>
          )}
          {badgeText && (
            <span style={{ display: 'block', fontSize: '0.7rem', color: 'var(--primary)' }}>
              {badgeText}
            </span>
          )}
        </span>
        <span style={{ fontSize: '0.8rem' }}>{aisleObj.icon}</span>
      </button>
    );
  };

  const handleShareRecipe = async () => {
    const titleLine = `${form.icon || '🍽️'} ${form.title || 'Recette'} (${viewServings} pers.)`;
    const timesLine = [
      parsedTimings.prepTime ? `⏱️ Prépa : ${parsedTimings.prepTime}` : '',
      parsedTimings.cookTime ? `🔥 Cuisson : ${parsedTimings.cookTime}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const ratio = baseServings > 0 ? viewServings / baseServings : 1;
    const ingLines = (form.ingredients || []).map((ing) => {
      const q = scaleQuantity(ing.qty || '', ratio);
      const qtyPart = [q, ing.unit].filter(Boolean).join(' ');
      return `• ${ing.name}${qtyPart ? ` : ${qtyPart}` : ''}`;
    });

    const stepLines = (parsedTimings.steps || []).map((st, idx) => `${idx + 1}. ${st}`);

    const text = [
      titleLine,
      timesLine,
      ingLines.length > 0 ? `\n🥕 Ingrédients :\n${ingLines.join('\n')}` : '',
      stepLines.length > 0 ? `\n👩‍🍳 Étapes :\n${stepLines.join('\n')}` : '',
      form.source_url ? `\n🔗 Source : ${form.source_url}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: form.title || 'Recette', text });
        notify?.('📤 Recette partagée !');
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(text);
      notify?.('📋 Recette copiée ! Prête à coller dans un SMS, WhatsApp ou mail.');
    } catch {
      notify?.('Partage indisponible sur cet appareil.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        {/* En-tête commun Lecture / Édition */}
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: '1.75rem', lineHeight: 1 }}>{form.icon}</span>
            <div style={{ minWidth: 0 }}>
              <h2
                className="serif"
                style={{
                  margin: 0,
                  fontSize: kitchenMode ? '1.42rem' : '1.24rem',
                  color: 'var(--primary)',
                  lineHeight: 1.2,
                }}
              >
                {isEditing
                  ? 'Modifier la recette'
                  : slotSide
                    ? `${form.title} + ${slotSide.title}`
                    : form.title}
              </h2>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                {isEditing
                  ? 'Mode édition · pensez à enregistrer'
                  : isMergedMealView
                    ? `🍽️ Vue fusionnée du soir${slotContext?.slotLabel ? ` (${slotContext.slotLabel})` : ''}`
                    : kitchenMode
                      ? '👩‍🍳 Mode Cuisine actif (écran allumé)'
                      : '📖 Mode Lecture · touchez ✏️ pour modifier'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {!isEditing && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={handleShareRecipe}
                title="Partager cette recette par SMS, WhatsApp ou Mail"
              >
                <Share2 size={14} />
                <span>Partager</span>
              </button>
            )}
            <button
              type="button"
              className={`btn btn-xs ${kitchenMode ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setKitchenMode((v) => !v)}
              title="Agrandit le texte et garde l'écran allumé pendant la cuisine"
            >
              <Flame size={14} />
              <span>{kitchenMode ? 'Cuisine ON' : 'Cuisine'}</span>
            </button>
            <button
              type="button"
              className={`btn btn-xs ${isEditing ? 'btn-soft' : 'btn-outline'}`}
              onClick={() => setIsEditing((v) => !v)}
              title={isEditing ? 'Revenir en lecture' : 'Modifier la fiche recette'}
            >
              {isEditing ? <BookOpen size={14} /> : <Pencil size={14} />}
              <span>{isEditing ? 'Lecture' : 'Modifier'}</span>
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
        </div>

        {kitchenMode && (
          <div className="kitchen-banner">
            <span>👩‍🍳 Mode Cuisine : texte agrandi + écran allumé. Cochez chaque ingrédient et étape au fur et à mesure !</span>
            <button
              type="button"
              style={{ color: '#FAF7F2', textDecoration: 'underline', fontSize: '0.78rem', flexShrink: 0 }}
              onClick={() => setKitchenMode(false)}
            >
              Quitter
            </button>
          </div>
        )}

        {aiBusy && (
          <div className="card-warm" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
            ✨ {aiBusy}
          </div>
        )}

        {/* ==================== MODE LECTURE / CUISINE ==================== */}
        {!isEditing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Badges synthétiques */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <span className="pill pill-primary">
                {roleMeta.icon} {roleMeta.short}
              </span>
              {familyMeta && form.role === 'plat' && (
                <span className="pill">
                  {familyMeta.icon} {familyMeta.label}
                </span>
              )}
              {form.role !== 'dessert' && (
                <span
                  className={`pill ${effectiveVeggieScore >= 2 ? 'pill-primary' : effectiveVeggieScore === 0 ? 'pill-highlight' : 'pill-accent'}`}
                >
                  {veggieMeta.icon} Légumes {veggieMeta.short}
                </span>
              )}
              {form.readyMade && (
                <span className="pill pill-brass">🍱 Plat tout fait / Surgelé</span>
              )}
              <span className={`pill ${form.originType === 'a_tester' ? 'pill-highlight' : ''}`}>
                {form.originType === 'a_tester' ? '🧪 À tester' : '🏠 Habituelle'}
              </span>
              {form.petit_chef && <span className="pill">👨‍🍳 Petit Chef</span>}
              {form.source_url && (
                <a
                  href={form.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill pill-accent"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <ExternalLink size={12} /> Site source
                </a>
              )}
            </div>

            {/* Bandeau dédié : Préparation · Cuisson · Convives (avec recalcul live !) */}
            <section
              className="card-warm"
              style={{
                padding: '10px 12px',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
                gap: 10,
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.25rem' }}>🔪</span>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 600 }}>Préparation</div>
                  <div style={{ fontSize: kitchenMode ? '1.02rem' : '0.9rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {parsedTimings.prepTime || (parsedTimings.totalTime ? `~ ${parsedTimings.totalTime}` : '—')}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.25rem' }}>🔥</span>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 600 }}>Cuisson</div>
                  <div style={{ fontSize: kitchenMode ? '1.02rem' : '0.9rem', fontWeight: 700, color: 'var(--terracotta)' }}>
                    {parsedTimings.cookTime || '—'}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.25rem' }}>👥</span>
                <div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 600 }}>
                    Convives {viewServings !== baseServings ? `(base ${baseServings})` : ''}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 1 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      onClick={() => setViewServings((n) => Math.max(1, n - 1))}
                      aria-label="Moins de convives"
                    >
                      <Minus size={12} />
                    </button>
                    <strong style={{ fontSize: kitchenMode ? '1.05rem' : '0.92rem', color: 'var(--primary)', minWidth: 34, textAlign: 'center' }}>
                      {viewServings} p.
                    </strong>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 24, height: 24 }}
                      onClick={() => setViewServings((n) => Math.min(20, n + 1))}
                      aria-label="Plus de convives"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Encart spécial si variantes différenciées Parents / Enfants ce soir */}
            {slotVariants && slotVariants.activeList.length > 0 && (
              <section className="card" style={{ borderColor: 'var(--brass)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                  ✨ Garniture(s) choisie(s) pour ce soir
                </div>
                {slotVariants.mode === 'split' ? (
                  <div className="grid-2" style={{ gap: 8 }}>
                    {slotVariants.parents && (
                      <div className="card-warm" style={{ padding: '8px 10px' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)' }}>
                          🌿🦚 Version Parents
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {slotVariants.parents.label}
                        </div>
                      </div>
                    )}
                    {slotVariants.kids && (
                      <div className="card-warm" style={{ padding: '8px 10px' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--terracotta)' }}>
                          🦕🦊 Version Enfants
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                          {slotVariants.kids.label}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pill pill-accent" style={{ alignSelf: 'flex-start' }}>
                    👨‍👩‍👦‍👦 Toute la famille : <strong>{slotVariants.family?.label}</strong>
                  </div>
                )}
              </section>
            )}

            {/* Variantes & accompagnements privilégiés (hors vue créneau) */}
            {!slotContext && (form.variants?.length > 0 || form.preferredSideIds?.length > 0) && (
              <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {form.preferredSideIds?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)', marginBottom: 5 }}>
                      ⭐ Accompagnements privilégiés :
                    </div>
                    <div className="chip-bar">
                      {form.preferredSideIds.map((sid) => {
                        const sRec = byId.get(sid);
                        if (!sRec) return null;
                        return (
                          <span key={sid} className="pill pill-primary">
                            {sRec.icon || '🍚'} {sRec.title}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                {form.variants?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)', marginBottom: 5 }}>
                      ✨ Variantes / garnitures possibles (touchez pour prévisualiser les ingrédients) :
                    </div>
                    <div className="chip-bar">
                      {form.variants.map((v) => {
                        const active = previewVariantId === v.id;
                        const audIcon = v.audience === 'parents' ? '🌿🦚' : v.audience === 'enfants' ? '🦕🦊' : '✨';
                        return (
                          <button
                            key={v.id}
                            type="button"
                            className={`chip ${active ? 'active' : ''}`}
                            onClick={() => setPreviewVariantId(active ? null : v.id)}
                          >
                            {audIcon} {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Ingrédients (Base + Variantes + Accompagnement / Entrée / Dessert fusionnés !) */}
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <h3 className="serif" style={{ margin: 0, fontSize: kitchenMode ? '1.15rem' : '1.02rem', color: 'var(--primary)' }}>
                    {form.readyMade
                      ? '🍱 Article de courses'
                      : `🥕 Ingrédients (${viewServings} pers.)`}
                  </h3>
                  {!form.readyMade && form.ingredients.length > 0 && (
                    <span
                      className={`pill ${form.ingredientsSource === 'ia_suggere' ? 'pill-accent' : ''}`}
                      style={{ fontSize: '0.7rem', padding: '2px 7px' }}
                    >
                      {form.ingredientsSource === 'ia_suggere' ? '✨ Suggérés IA' : '🏠 Maison'}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!form.readyMade && form.ingredients.length === 0 && (
                    <button
                      type="button"
                      className="btn btn-soft btn-xs"
                      disabled={Boolean(aiBusy)}
                      onClick={handleAiPrefillThisRecipe}
                    >
                      <Sparkles size={13} /> Suggérer IA
                    </button>
                  )}
                  {onAddIngredientsToShopping && (form.ingredients.length > 0 || isMergedMealView) && (
                    <button
                      type="button"
                      className="btn btn-soft btn-xs"
                      onClick={handleSendToShopping}
                    >
                      <ShoppingCart size={13} /> Envoyer aux courses
                    </button>
                  )}
                </div>
              </div>

              {form.readyMade && (
                <div className="card-warm" style={{ padding: '9px 12px', fontSize: '0.84rem', color: 'var(--ink)' }}>
                  🍱 <strong>Plat tout fait / surgelé</strong> : il s’ajoute en <strong>1 seul article</strong> sur la liste de courses.
                </div>
              )}

              {form.ingredients.length === 0 && !isMergedMealView ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)' }}>
                  Aucun ingrédient listé pour le moment. Touchez <strong>✏️ Modifier</strong> ou <strong>✨ Suggérer IA</strong> pour les ajouter.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {form.ingredients.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: kitchenMode ? '1fr' : 'repeat(auto-fill, minmax(210px, 1fr))', gap: 7 }}>
                      {form.ingredients.map((ing, idx) =>
                        renderIngredientButton(ing, `main-${idx}`, scaleRatio)
                      )}
                    </div>
                  )}

                  {/* Ingrédients des variantes choisies / prévisualisées */}
                  {activeVariantsForIngs.map((v) => {
                    const linked = v.linkedRecipeId ? byId.get(v.linkedRecipeId) : null;
                    const splitHalf = slotVariants?.mode === 'split' && activeVariantsForIngs.length === 2 ? 0.5 : 1;
                    const vIngs = [
                      ...(v.extraIngredients || []).map((i) => ({ ing: i, r: scaleRatio * splitHalf })),
                      ...(linked?.ingredients || []).map((i) => ({
                        ing: i,
                        r: (viewServings / (Number(linked.servings) || 4)) * splitHalf,
                      })),
                    ];
                    if (vIngs.length === 0) return null;
                    return (
                      <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
                          ✨ Variante : {v.label}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: kitchenMode ? '1fr' : 'repeat(auto-fill, minmax(210px, 1fr))', gap: 7 }}>
                          {vIngs.map(({ ing, r }, i) =>
                            renderIngredientButton(ing, `var-${v.id}-${i}`, r)
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {/* Ingrédients Accompagnement / Entrée / Dessert en vue fusionnée */}
                  {[
                    slotSide ? { tag: '🍚 Accompagnement', rec: slotSide } : null,
                    slotStarter ? { tag: '🥗 Entrée', rec: slotStarter } : null,
                    slotDessert ? { tag: '🍰 Dessert', rec: slotDessert } : null,
                  ].map((bundle) => {
                    if (!bundle) return null;
                    const bRatio = viewServings / (Number(bundle.rec.servings) || 4);
                    const bIngs =
                      bundle.rec.ingredients?.length > 0
                        ? bundle.rec.ingredients
                        : [{ name: bundle.rec.title, qty: '', unit: '', aisle: guessAisle(bundle.rec.title) }];
                    return (
                      <div key={bundle.rec.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>
                          {bundle.tag} : {bundle.rec.title}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: kitchenMode ? '1fr' : 'repeat(auto-fill, minmax(210px, 1fr))', gap: 7 }}>
                          {bIngs.map((ing, i) =>
                            renderIngredientButton(ing, `bundle-${bundle.rec.id}-${i}`, bRatio)
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Variante améliorée IA */}
              {form.enhancedVariant && (
                <div
                  className="card-warm"
                  style={{ borderColor: 'var(--brass)', display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <div className="section-head">
                    <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                      ✨ Astuce gourmande : {form.enhancedVariant.label}
                    </span>
                    {form.enhancedVariant.extraIngredients?.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-soft btn-xs"
                        onClick={() => {
                          mergeNewIngredients(form.enhancedVariant.extraIngredients, 'maison');
                          notify?.('Ingrédients bonus ajoutés ✓');
                        }}
                      >
                        + Ajouter les bonus
                      </button>
                    )}
                  </div>
                  {form.enhancedVariant.tip && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink)', lineHeight: 1.45 }}>
                      💡 {form.enhancedVariant.tip}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Étapes de préparation ultra-lisibles (fusionnées si accompagnement/variante) */}
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="section-head">
                <h3 className="serif" style={{ margin: 0, fontSize: kitchenMode ? '1.15rem' : '1.02rem', color: 'var(--primary)' }}>
                  👩‍🍳 Étapes de préparation
                </h3>
                {mergedStepSections.length > 0 && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                    Touchez une étape pour la cocher
                  </span>
                )}
              </div>

              {mergedStepSections.length === 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                    {form.readyMade
                      ? 'Suivez simplement les indications de réchauffage sur le paquet.'
                      : 'Aucune étape renseignée pour le moment.'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => setIsEditing(true)}
                  >
                    <Pencil size={13} /> Ajouter des étapes
                  </button>
                </div>
              ) : (
                mergedStepSections.map((sec) => (
                  <div key={sec.key} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sec.title && (
                      <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                        {sec.title}
                      </div>
                    )}
                    <ol
                      style={{
                        listStyle: 'none',
                        margin: 0,
                        padding: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: kitchenMode ? 12 : 9,
                      }}
                    >
                      {sec.steps.map((stepText, idx) => {
                        const stepId = `${sec.key}-${idx}`;
                        const isDone = Boolean(doneSteps[stepId]);
                        return (
                          <li key={stepId}>
                            <button
                              type="button"
                              onClick={() =>
                                setDoneSteps((prev) => ({ ...prev, [stepId]: !prev[stepId] }))
                              }
                              style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 12,
                                textAlign: 'left',
                                padding: kitchenMode ? '14px 15px' : '11px 13px',
                                borderRadius: 14,
                                background: isDone ? 'var(--surface-warm)' : 'var(--bg)',
                                border: `1px solid ${isDone ? 'var(--primary)' : 'var(--border)'}`,
                                opacity: isDone ? 0.62 : 1,
                                color: 'var(--ink)',
                              }}
                            >
                              <span
                                style={{
                                  width: kitchenMode ? 32 : 26,
                                  height: kitchenMode ? 32 : 26,
                                  borderRadius: '50%',
                                  background: isDone ? 'var(--primary)' : 'var(--accent-soft)',
                                  color: isDone ? '#FAF7F2' : 'var(--primary)',
                                  fontWeight: 700,
                                  fontSize: kitchenMode ? '0.95rem' : '0.82rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                  marginTop: 1,
                                }}
                              >
                                {isDone ? <Check size={15} /> : idx + 1}
                              </span>
                              <span
                                style={{
                                  flex: 1,
                                  fontSize: kitchenMode ? '1.08rem' : '0.94rem',
                                  lineHeight: 1.58,
                                  textDecoration: isDone ? 'line-through' : 'none',
                                }}
                              >
                                {stepText}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))
              )}
            </section>

            {/* Photos en lecture */}
            {form.photos.length > 0 && (
              <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h3 className="serif" style={{ margin: 0, fontSize: '1rem', color: 'var(--primary)' }}>
                  📷 Photos de la recette ({form.photos.length})
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
                  {form.photos.map((ph) => {
                    const src = ph.dataUrl || resolvedPhotos[ph.id];
                    return src ? (
                      <img
                        key={ph.id}
                        src={src}
                        alt={form.title}
                        onClick={() => setZoomPhoto(src)}
                        style={{
                          width: '100%',
                          height: 130,
                          objectFit: 'cover',
                          borderRadius: 12,
                          border: '1px solid var(--border)',
                          cursor: 'zoom-in',
                        }}
                      />
                    ) : (
                      <div
                        key={ph.id}
                        style={{
                          height: 130,
                          borderRadius: 12,
                          border: '1px solid var(--border)',
                          background: 'var(--surface-warm)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '0.76rem',
                          color: 'var(--muted)',
                          padding: 8,
                          textAlign: 'center',
                        }}
                      >
                        Photo sur Drive Maison/photos/
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Avis rapides de la famille */}
            <section className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)' }}>
                ❤️ Avis de la famille (enregistrement direct)
              </div>
              <RatingStrip ratings={form.ratings} onRate={handleRate} members={familyMembers} />
            </section>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4 }}>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => setIsEditing(true)}
              >
                <Pencil size={15} />
                <span>Modifier cette recette</span>
              </button>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Fermer
              </button>
            </div>
          </div>
        ) : (
          /* ==================== MODE ÉDITION ==================== */
          <>
            {/* Nom, Icône, Temps & Convives */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label className="field-label" htmlFor="rec-title">Nom du plat</label>
                <input
                  id="rec-title"
                  className="input"
                  value={form.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setForm((prev) => {
                      const autoReady = !prev.readyMade && isReadyMadeMeal(val);
                      return {
                        ...prev,
                        title: val,
                        readyMade: autoReady ? true : prev.readyMade,
                        icon: autoReady ? '🍱' : prev.icon,
                      };
                    });
                  }}
                />
              </div>

              {/* Proposition automatique de dissociation (ex. Fondue de poireaux et riz) */}
              {compositeSuggestion && onQuickCreateSide && (
                <div
                  className="card-warm"
                  style={{
                    padding: '9px 11px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    borderColor: 'var(--brass)',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink)' }}>
                    ✂️ Dissocier <strong>{compositeSuggestion.baseTitle}</strong> + accompagnement privilégié{' '}
                    <strong>{compositeSuggestion.sideTitle}</strong> ?
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={handleDissociateComposite}
                  >
                    <Scissors size={13} /> Dissocier en 1 clic
                  </button>
                </div>
              )}

              <div className="chip-bar">
                {ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`chip ${form.icon === ic ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '1rem' }}
                    onClick={() => setForm({ ...form, icon: ic })}
                  >
                    {ic}
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.85fr', gap: 8 }}>
                <div>
                  <label className="field-label" htmlFor="rec-prep-time">🔪 Préparation</label>
                  <input
                    id="rec-prep-time"
                    className="input"
                    placeholder="15 min"
                    value={form.prepTime || ''}
                    onChange={(e) => setForm({ ...form, prepTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="rec-cook-time">🔥 Cuisson</label>
                  <input
                    id="rec-cook-time"
                    className="input"
                    placeholder="25 min"
                    value={form.cookTime || ''}
                    onChange={(e) => setForm({ ...form, cookTime: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="rec-servings">👥 Convives</label>
                  <input
                    id="rec-servings"
                    type="number"
                    min={1}
                    max={24}
                    className="input"
                    value={form.servings || 4}
                    onChange={(e) => setForm({ ...form, servings: Math.max(1, Number(e.target.value) || 4) })}
                  />
                </div>
              </div>
            </div>

            {/* Rôle (Plat, Accompagnement, Entrée, Dessert) & Famille */}
            <div className="grid-2">
              <div>
                <label className="field-label" htmlFor="rec-role">Type / Rôle</label>
                <select
                  id="rec-role"
                  className="select"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  {RECIPE_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.icon} {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="rec-family">Famille de plats</label>
                <select
                  id="rec-family"
                  className="select"
                  value={form.family}
                  onChange={(e) => setForm({ ...form, family: e.target.value })}
                >
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.icon} {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Statut : Habituelle vs Nouvelle à tester + Plat tout fait / surgelé */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="grid-2" style={{ background: 'var(--surface-warm)', padding: 4, borderRadius: 14 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: form.originType !== 'a_tester' ? 'var(--surface)' : 'transparent',
                    color: form.originType !== 'a_tester' ? 'var(--primary)' : 'var(--muted)',
                    boxShadow: form.originType !== 'a_tester' ? 'var(--shadow-sm)' : 'none',
                  }}
                  onClick={() => setForm({ ...form, originType: 'habituelle' })}
                >
                  🏠 Recette habituelle
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{
                    background: form.originType === 'a_tester' ? 'var(--surface)' : 'transparent',
                    color: form.originType === 'a_tester' ? 'var(--terracotta)' : 'var(--muted)',
                    boxShadow: form.originType === 'a_tester' ? 'var(--shadow-sm)' : 'none',
                  }}
                  onClick={() => setForm({ ...form, originType: 'a_tester' })}
                >
                  🧪 Nouvelle à tester
                </button>
              </div>

              <button
                type="button"
                className={`chip ${form.readyMade ? 'active' : ''}`}
                style={{ justifyContent: 'center', padding: '8px 12px', fontSize: '0.84rem' }}
                onClick={() => handleToggleReadyMade(!form.readyMade)}
              >
                🍱 Plat tout fait / Surgelé (1 seul article sur la liste de courses) :{' '}
                <strong>{form.readyMade ? 'Oui' : 'Non'}</strong>
              </button>
            </div>

            {/* Accompagnements privilégiés (pour les plats principaux) */}
            {form.role === 'plat' && (
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <div>
                  <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                    🍚 Accompagnements privilégiés ({form.preferredSideIds.length})
                  </span>
                  <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                    Proposés en tête au Planning et fusionnés automatiquement dans la recette du soir !
                  </div>
                </div>
                {accompanimentRecipes.length > 0 && (
                  <div className="chip-bar">
                    {accompanimentRecipes.map((s) => {
                      const active = form.preferredSideIds.includes(s.id);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`chip ${active ? 'active' : ''}`}
                          onClick={() => toggleArrayValue('preferredSideIds', s.id)}
                        >
                          {active ? '⭐' : '+'} {s.icon || '🍚'} {s.title}
                        </button>
                      );
                    })}
                  </div>
                )}
                {onQuickCreateSide && (
                  <form onSubmit={handleCreateAndLinkSide} style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                      placeholder="Créer & lier un accompagnement (ex. Riz, Galettes, Purée…)"
                      value={newSideName}
                      onChange={(e) => setNewSideName(e.target.value)}
                    />
                    <button type="submit" className="btn btn-soft btn-xs">
                      <Plus size={14} /> Lier
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Variantes / Garnitures possibles (avec différenciation Enfants / Parents) */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div>
                <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--primary)' }}>
                  ✨ Variantes / Garnitures possibles ({form.variants.length})
                </span>
                <div style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                  Idéal pour Galettes, Pizzas, Pâtes, Quiches… Vous pourrez choisir une version Enfants et une version Parents au Planning !
                </div>
              </div>

              {form.variants.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {form.variants.map((v) => {
                    const linked = v.linkedRecipeId ? byId.get(v.linkedRecipeId) : null;
                    const audMeta = VARIANT_AUDIENCES.find((a) => a.id === v.audience) || VARIANT_AUDIENCES[0];
                    return (
                      <div
                        key={v.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 11,
                          background: 'var(--bg)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <strong>{v.label}</strong>{' '}
                          <span className="pill" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                            {audMeta.label}
                          </span>
                          {linked && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--primary)', marginLeft: 5 }}>
                              🔗 {linked.title}
                            </span>
                          )}
                          {v.extraIngredients?.length > 0 && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 }}>
                              + {v.extraIngredients.map((i) => i.name).join(', ')}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveVariant(v.id)}
                          style={{ color: 'var(--muted)' }}
                          aria-label="Supprimer variante"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <form onSubmit={handleAddVariant} style={{ display: 'flex', flexDirection: 'column', gap: 7, paddingTop: 4 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: '1 1 150px', padding: '6px 10px', fontSize: '0.82rem' }}
                    placeholder="Nom variante (ex. Complète, Chèvre-miel…)"
                    value={newVarLabel}
                    onChange={(e) => setNewVarLabel(e.target.value)}
                  />
                  <select
                    aria-label="Pour qui"
                    className="select"
                    style={{ width: 'auto', padding: '6px 8px', fontSize: '0.78rem' }}
                    value={newVarAudience}
                    onChange={(e) => setNewVarAudience(e.target.value)}
                  >
                    {VARIANT_AUDIENCES.map((a) => (
                      <option key={a.id} value={a.id}>{a.label}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: '1 1 160px', padding: '6px 10px', fontSize: '0.8rem' }}
                    placeholder="Ingrédients en plus (ex. 4 tranches jambon, 150g comté)"
                    value={newVarIngredientsText}
                    onChange={(e) => setNewVarIngredientsText(e.target.value)}
                  />
                  <select
                    aria-label="Ou lier une base existante"
                    className="select"
                    style={{ flex: '1 1 140px', padding: '6px 8px', fontSize: '0.78rem' }}
                    value={newVarLinkedId}
                    onChange={(e) => setNewVarLinkedId(e.target.value)}
                  >
                    <option value="">🔗 Ou lier une recette existante…</option>
                    {linkableRecipes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.icon || '🍽️'} {r.title}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-soft btn-xs">
                    <Plus size={14} /> Ajouter
                  </button>
                </div>
              </form>
            </div>

            {/* Note en légumes (hors desserts) */}
            {form.role !== 'dessert' && (
              <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                    🥦 Note en légumes (équilibre de la semaine)
                  </span>
                  <span style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
                    {typeof form.veggieScore === 'number' ? 'Note choisie' : 'Estimée auto'}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                  {VEGGIE_LEVELS.map((lvl) => {
                    const active = effectiveVeggieScore === lvl.score;
                    return (
                      <button
                        key={lvl.score}
                        type="button"
                        className={`chip ${active ? 'active' : ''}`}
                        style={{ flexDirection: 'column', gap: 2, padding: '7px 4px', fontSize: '0.74rem', textAlign: 'center' }}
                        onClick={() => setForm({ ...form, veggieScore: lvl.score })}
                      >
                        <span style={{ fontSize: '1.1rem' }}>{lvl.icon}</span>
                        <strong>{lvl.short}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Avis individuels des 4 membres */}
            <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)' }}>
                Avis de chacun (sert à équilibrer la semaine pour toute la famille)
              </div>
              <RatingStrip ratings={form.ratings} onRate={handleRate} members={familyMembers} />
            </div>

            {/* Rythme & Petit Chef */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span className="field-label" style={{ marginBottom: 0 }}>Rythme &amp; participation enfants</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {PACE_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip ${form.pace.includes(p.id) ? 'active' : ''}`}
                    onClick={() => toggleArrayValue('pace', p.id)}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip ${form.petit_chef ? 'active' : ''}`}
                  onClick={() => setForm({ ...form, petit_chef: !form.petit_chef })}
                >
                  👨‍🍳 Super plat Petit Chef
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SEASON_OPTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${form.seasons.includes(s.id) ? 'active' : ''}`}
                    onClick={() => toggleArrayValue('seasons', s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Photos + OCR IA */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-head">
                <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                  📷 Photos + OCR ({form.photos.length})
                </span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <label className="btn btn-primary btn-xs" style={{ cursor: 'pointer' }}>
                    <Camera size={14} />
                    <span>📸 Appareil photo</span>
                    <input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={handlePhotoUpload} />
                  </label>
                  <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                    <span>🖼️ Galerie</span>
                    <input type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handlePhotoUpload} />
                  </label>
                </div>
              </div>
              {form.photos.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))', gap: 8 }}>
                  {form.photos.map((ph) => {
                    const src = ph.dataUrl || resolvedPhotos[ph.id];
                    return (
                      <div key={ph.id} style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--surface-warm)' }}>
                        {src ? (
                          <img src={src} alt="Recette" style={{ width: '100%', height: 112, objectFit: 'cover', display: 'block', cursor: 'zoom-in' }} onClick={() => setZoomPhoto(src)} />
                        ) : (
                          <div style={{ height: 112, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.76rem', color: 'var(--muted)', padding: 8, textAlign: 'center' }}>
                            Photo sur Drive Maison/photos/
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, photos: prev.photos.filter((x) => x.id !== ph.id) }))}
                          style={{ position: 'absolute', top: 5, right: 5, background: 'rgba(0,0,0,0.65)', color: '#fff', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          aria-label="Supprimer photo"
                        >
                          <X size={12} />
                        </button>
                        {src && (
                          <button
                            type="button"
                            disabled={Boolean(aiBusy)}
                            onClick={() => runOcrOnDataUrl(src)}
                            style={{ width: '100%', padding: '6px 6px', background: 'var(--primary)', color: '#FAF7F2', fontSize: '0.74rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                          >
                            <ScanText size={13} />
                            <span>Lire OCR IA</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Ingrédients */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                    {form.readyMade ? '🍱 Article courses' : `🥕 Ingrédients (${form.ingredients.length})`}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {!form.readyMade && (
                    <button type="button" className="btn btn-soft btn-xs" disabled={Boolean(aiBusy)} onClick={handleAiPrefillThisRecipe}>
                      <Sparkles size={13} /> <span>Pré-remplir IA</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-outline btn-xs" onClick={() => setShowPasteBox((v) => !v)}>
                    <ClipboardPaste size={13} /> <span>Coller en bloc</span>
                  </button>
                </div>
              </div>

              {showPasteBox && (
                <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <textarea
                    className="textarea"
                    rows={4}
                    placeholder={'Collez une liste (Marmiton, Google Lens…), 1 ingrédient par ligne :\n400 g de pâtes\n2 poireaux'}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => setShowPasteBox(false)}>Annuler</button>
                    <button type="button" className="btn btn-primary btn-xs" onClick={handlePasteIngredients}>Extraire &amp; ajouter</button>
                  </div>
                </div>
              )}

              <form onSubmit={handleAddIngredient} style={{ display: 'grid', gridTemplateColumns: '2fr 0.8fr 0.9fr auto', gap: 6 }}>
                <input className="input" style={{ padding: '7px 10px', fontSize: '0.84rem' }} placeholder="Ingrédient (ex. Poireaux)" value={newIngName} onChange={(e) => setNewIngName(e.target.value)} />
                <input className="input" style={{ padding: '7px 8px', fontSize: '0.84rem' }} placeholder="Qté" value={newIngQty} onChange={(e) => setNewIngQty(e.target.value)} />
                <input className="input" style={{ padding: '7px 8px', fontSize: '0.84rem' }} placeholder="Unité" value={newIngUnit} onChange={(e) => setNewIngUnit(e.target.value)} />
                <button type="submit" className="btn btn-primary btn-sm" aria-label="Ajouter ingrédient"><Plus size={15} /></button>
              </form>

              {form.ingredients.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {form.ingredients.map((ing, idx) => {
                    const aisleObj = AISLES.find((a) => a.id === ing.aisle) || AISLES[AISLES.length - 1];
                    return (
                      <div key={`${ing.name}-${idx}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '6px 10px', borderRadius: 10, background: 'var(--bg)', fontSize: '0.84rem' }}>
                        <span>
                          <strong>{ing.name}</strong>
                          {(ing.qty || ing.unit) && <span style={{ color: 'var(--muted)' }}> — {ing.qty} {ing.unit}</span>}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{aisleObj.icon}</span>
                          <button type="button" onClick={() => handleRemoveIngredient(idx)} style={{ color: 'var(--muted)' }} aria-label="Retirer">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Lien web & Étapes */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label className="field-label" htmlFor="rec-url">
                  <LinkIcon size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Lien recette web (Marmiton, 750g, blog…)
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input id="rec-url" className="input" placeholder="https://www.marmiton.org/recettes/..." value={form.source_url || ''} onChange={(e) => setForm({ ...form, source_url: e.target.value || null })} />
                  <button type="button" className="btn btn-soft btn-sm" disabled={!form.source_url?.trim() || urlBusy} onClick={handleImportFromUrl}>
                    <Sparkles size={14} /> <span>{urlBusy ? 'Import…' : 'Importer'}</span>
                  </button>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="rec-notes">
                  Étapes de préparation &amp; notes (1 étape par ligne — les temps se renseignent au-dessus)
                </label>
                <textarea
                  id="rec-notes"
                  className="textarea"
                  rows={5}
                  placeholder={'1. Couper les légumes en dés\n2. Faire revenir 10 min à feu doux\n3. Ajouter la crème et laisser mijoter 15 min…'}
                  value={form.notes || ''}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>

            {/* Actions pied de modale Édition */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6 }}>
              {onDelete ? (
                <button
                  type="button"
                  className="btn btn-highlight btn-sm"
                  onClick={() => {
                    onDelete(form.id);
                    onClose();
                  }}
                >
                  <Trash2 size={14} /> <span>Supprimer</span>
                </button>
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-outline" onClick={() => (startsInEdit ? onClose() : setIsEditing(false))}>
                  Annuler
                </button>
                <button type="button" className="btn btn-primary" onClick={handleSave}>
                  <Check size={16} /> <span>Enregistrer</span>
                </button>
              </div>
            </div>
          </>
        )}

        {zoomPhoto && (
          <div className="modal-backdrop" style={{ zIndex: 100 }} onClick={() => setZoomPhoto(null)}>
            <div style={{ position: 'relative', maxWidth: '94vw', maxHeight: '90vh' }}>
              <img src={zoomPhoto} alt="Recette plein écran" style={{ maxWidth: '94vw', maxHeight: '88vh', borderRadius: 16, display: 'block' }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
