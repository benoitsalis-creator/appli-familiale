import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  Home,
  Mic,
  Settings,
  ShoppingCart,
  Smile,
  UtensilsCrossed,
} from 'lucide-react';
import {
  ageTagForMember,
  ATTITUDE_BADGES,
  createEmptyRatings,
  formatFamilyNames,
  formatKidsNames,
  getFamilyMembers,
  getKidsMembers,
  getMotifBackground,
  SENSATION_STICKERS,
  WEEK_SLOTS_TEMPLATE,
} from './data/initialState';
import {
  attachRecipeAsVariant,
  buildReadyMadeIngredient,
  compressImageFile,
  createEmptyWeek,
  drawWeekPlan,
  formatWeekRange,
  generateShoppingFromWeek,
  guessAisle,
  guessFamilyAndIcon,
  isReadyMadeMeal,
  mergeRecipesPair,
  toWeekKey,
} from './engine/mealEngine';
import { ocrRecipePhoto, prefillIngredientsBatch } from './engine/aiAssistant';
import { importRecipeFromUrl } from './engine/recipeImporter';
import { drainPendingNativeCaptures, syncNativeHomeWidget } from './native/widgetBridge';
import { classifyLocalCapture } from './engine/smartCapture';
import { buildWeekIcsFile } from './storage/GoogleDriveAdapter';
import { putPhotoLocal } from './storage/photoStore';
import {
  applyFamilyProfile,
  buildRecipesCsv,
  driveAdapter,
  loadLocalState,
  mergeRecipesSmart,
  saveLocalState,
  syncWithGoogleDrive,
} from './storage/StorageAdapter';
import { TodayView } from './views/TodayView';
import { PlanningView } from './views/PlanningView';
import { ShoppingView } from './views/ShoppingView';
import { IdeasView } from './views/IdeasView';
import { WishlistView } from './views/WishlistView';
import { VoiceCaptureModal } from './components/VoiceCaptureModal';
import { SmartCaptureModal } from './components/SmartCaptureModal';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { WheelRitualModal } from './components/WheelRitualModal';
import { A4SheetContent, PrintA4Modal } from './components/PrintA4View';
import { SettingsModal } from './components/SettingsModal';
import { SundayWizardModal } from './components/SundayWizardModal';
import { BabysitterModal } from './components/BabysitterModal';
import { MascotClown, MascotGalleryModal } from './components/MascotClown';
import { KidsTabletView } from './components/KidsTabletView';
import { MissionsRewardsModal } from './components/MissionsRewardsModal';
import { DuplicateResolverModal } from './components/DuplicateResolverModal';

const RECIPE_URL_RE =
  /(marmiton\.org|750g\.com|cuisineaz\.com|ricardocuisine\.com|hervecuisine\.com|atelierdeschefs\.fr|journaldesfemmes\.fr\/cuisine|ptitchef\.com|cuisineactuelle\.fr|elle\.fr\/Elle-a-Table|jow\.fr|\/recettes?\/)/i;

export default function App() {
  const [state, setState] = useState(() => loadLocalState());
  const [kidsMode, setKidsMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'kids' || Boolean(state.settings?.kidsTabletMode);
  });
  const [tab, setTab] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    return ['today', 'planning', 'shopping', 'ideas', 'wishlist'].includes(t) ? t : 'today';
  });
  const [wishlistSub, setWishlistSub] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('sub') || 'chantier';
  });

  const [showVoice, setShowVoice] = useState(false);
  const [showSmartCapture, setShowSmartCapture] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get('action');
    return a === 'quick-capture' || a === 'voice' || a === 'capture';
  });
  const [smartCaptureAutoStart, setSmartCaptureAutoStart] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const a = params.get('action');
    return a === 'quick-capture' || a === 'voice' || a === 'capture';
  });
  const [smartCaptureInitialText, setSmartCaptureInitialText] = useState('');
  const [currentWeekKey] = useState(() => toWeekKey());
  const [selectedWeekKey, setSelectedWeekKey] = useState(() => toWeekKey());
  const [editingRecipeId, setEditingRecipeId] = useState(null);
  const [editingSlotContext, setEditingSlotContext] = useState(null);
  const [showDuplicateResolver, setShowDuplicateResolver] = useState(false);
  const [wheelSlotKey, setWheelSlotKey] = useState(null);
  const [showPrintA4, setShowPrintA4] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSundayWizard, setShowSundayWizard] = useState(false);
  const [showBabysitter, setShowBabysitter] = useState(false);
  const [missionsModalTab, setMissionsModalTab] = useState(null);
  const [showMascotGallery, setShowMascotGallery] = useState(false);
  const [mascotTrigger, setMascotTrigger] = useState(null);
  const [aiBatchProgress, setAiBatchProgress] = useState('');
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  // Refs pour synchro Google Drive silencieuse sans boucle infinie
  const stateRef = useRef(state);
  const syncInFlightRef = useRef(false);
  const skipNextAutoSyncRef = useRef(false);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const notify = (msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  };

  // Persistance locale hors-ligne (debounced 250ms pour éviter les micro-latences au tap sur mobile)
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  useEffect(() => {
    const id = setTimeout(() => {
      saveLocalState(latestStateRef.current);
    }, 250);
    return () => clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const flushNow = () => saveLocalState(latestStateRef.current);
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
    };
  }, []);

  // Applique le thème visuel sur le document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme || 'canopee');
  }, [state.settings.theme]);

  const runSilentDriveSync = async () => {
    if (syncInFlightRef.current) return;
    if (!driveAdapter.isConnected() || stateRef.current.settings.autoSyncDrive === false) return;
    syncInFlightRef.current = true;
    try {
      const { nextState } = await syncWithGoogleDrive(stateRef.current, { cleanupDuplicates: false });
      skipNextAutoSyncRef.current = true;
      setState(nextState);
    } catch {
      // Silencieux en arrière-plan (mode hors-ligne ou token expiré)
    } finally {
      syncInFlightRef.current = false;
    }
  };

  // Synchro Drive silencieuse automatique 3,5 s après toute modification
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return undefined;
    }
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return undefined;
    }
    if (!driveAdapter.isConnected() || state.settings.autoSyncDrive === false) return undefined;
    const timer = setTimeout(() => {
      runSilentDriveSync();
    }, 3500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.recipes,
    state.week,
    state.weeks,
    state.shopping,
    state.responsibilities,
    state.wishlist,
    state.dailyBags,
    state.babysitterInfo,
    state.settings.autoSyncDrive,
  ]);

  // Synchro silencieuse au retour sur l'appli + toutes les 15 s sur l'onglet Courses (caddie duo)
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        runSilentDriveSync();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    if (tab !== 'shopping') return undefined;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        runSilentDriveSync();
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [tab]);

  const activeWeek = useMemo(() => {
    if (state.weeks?.[selectedWeekKey]) return state.weeks[selectedWeekKey];
    if (state.week?.mondayIso && toWeekKey(state.week.mondayIso) === selectedWeekKey) {
      return state.week;
    }
    return createEmptyWeek(selectedWeekKey);
  }, [state.weeks, state.week, selectedWeekKey]);

  const todayWeek = useMemo(() => {
    if (state.weeks?.[currentWeekKey]) return state.weeks[currentWeekKey];
    return state.week;
  }, [state.weeks, state.week, currentWeekKey]);

  const programmedWeekKeys = useMemo(() => {
    const map = state.weeks || {};
    return Object.entries(map)
      .filter(([, w]) => (w?.slots || []).some((s) => s.recipeId || s.specialType))
      .map(([k]) => k)
      .sort();
  }, [state.weeks]);

  const triggerMascot = (type = 'random', gagId = null) => {
    if (!state.settings.mascotEnabled && type !== 'specific') return;
    setMascotTrigger({ id: Date.now() + Math.random(), type, gagId });
  };

  const motifBg = useMemo(
    () => getMotifBackground(state.settings.motif, state.settings.theme),
    [state.settings.motif, state.settings.theme]
  );

  const editingRecipe = useMemo(
    () => state.recipes.find((r) => r.id === editingRecipeId) || null,
    [state.recipes, editingRecipeId]
  );

  const resolvedSlotContext = useMemo(() => {
    if (!editingSlotContext) return null;
    const byId = new Map(state.recipes.map((r) => [r.id, r]));
    const slotMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === editingSlotContext.key);
    return {
      slot: editingSlotContext,
      slotLabel: slotMeta?.label || '',
      servingsOverride: editingSlotContext.servingsOverride || null,
      sideRecipe: editingSlotContext.sideId ? byId.get(editingSlotContext.sideId) || null : null,
      starterRecipe: editingSlotContext.starterId ? byId.get(editingSlotContext.starterId) || null : null,
      dessertRecipe: editingSlotContext.dessertId ? byId.get(editingSlotContext.dessertId) || null : null,
    };
  }, [editingSlotContext, state.recipes]);

  const unboughtCount = useMemo(
    () => state.shopping.items.filter((i) => !i.checked && !i.inPantry).length,
    [state.shopping.items]
  );

  /* --- Actions Recettes --- */
  const autoPrefillNewRecipesInBg = async (addedList) => {
    const apiKey = stateRef.current.settings.geminiApiKey?.trim();
    if (!apiKey || stateRef.current.settings.autoPrefillIngredients === false) return;
    const targets = addedList.filter(
      (r) => !r.readyMade && !isReadyMadeMeal(r.title) && (!r.ingredients || r.ingredients.length === 0)
    );
    if (targets.length === 0) return;
    try {
      const map = await prefillIngredientsBatch(apiKey, targets.slice(0, 10));
      const now = Date.now();
      let filled = 0;
      setState((prev) => ({
        ...prev,
        recipes: prev.recipes.map((r) => {
          const entry = map[r.id];
          const ings = Array.isArray(entry) ? entry : entry?.ingredients;
          const enhancedVariant = !Array.isArray(entry) ? entry?.enhancedVariant || null : null;
          if (ings && ings.length > 0 && !r.readyMade && (!r.ingredients || r.ingredients.length === 0)) {
            filled += 1;
            return {
              ...r,
              ingredients: ings,
              enhancedVariant: enhancedVariant || r.enhancedVariant || null,
              ingredientsSource: 'ia_suggere',
              status: 'complete',
              updatedAt: now,
            };
          }
          return r;
        }),
      }));
      if (filled > 0) {
        notify(`✨ Recette de base + variante améliorée suggérées pour ${filled} recette(s) !`);
      }
    } catch {
      // Silencieux si quota temporaire ou hors-ligne
    }
  };

  const handleAddRecipes = (newList) => {
    const normalized = newList.map((r) => {
      const readyMade = Boolean(r.readyMade || isReadyMadeMeal(r.title));
      const baseIngredients =
        r.ingredients?.length
          ? r.ingredients
          : readyMade
            ? buildReadyMadeIngredient(r.title)
            : [];
      return {
        originType: 'habituelle',
        ...r,
        readyMade,
        icon: readyMade && (!r.icon || r.icon === '🍽️') ? '🍱' : r.icon,
        ingredients: baseIngredients,
        ingredientsSource: readyMade
          ? 'plat_tout_fait'
          : baseIngredients.length
            ? r.ingredientsSource || 'maison'
            : null,
        status: readyMade || baseIngredients.length ? 'complete' : r.status || 'a_completer',
        updatedAt: Date.now(),
      };
    });
    setState((prev) => ({
      ...prev,
      recipes: [...normalized, ...prev.recipes],
    }));
    const readyCount = normalized.filter((r) => r.readyMade).length;
    notify(
      readyCount > 0 && readyCount === normalized.length
        ? `🍱 ${readyCount} plat(s) tout fait / surgelé ajouté(s) (1 article courses) !`
        : `${normalized.length} idée${normalized.length > 1 ? 's' : ''} ajoutée${normalized.length > 1 ? 's' : ''} à votre boîte !`
    );
    autoPrefillNewRecipesInBg(normalized);
  };

  const handleCreateManualRecipe = () => {
    const newRec = {
      id: `rec-${Date.now()}`,
      title: 'Nouvelle idée de repas',
      family: 'crepes_rapides',
      role: 'plat',
      originType: 'habituelle',
      ingredientsSource: null,
      icon: '🍽️',
      pace: ['rapide'],
      seasons: ['hiver', 'printemps', 'ete', 'automne'],
      petit_chef: false,
      diet: 'flexible',
      status: 'a_completer',
      ingredients: [],
      photos: [],
      source_url: null,
      ratings: createEmptyRatings(stateRef.current?.familyMembers),
      notes: '',
      updatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, recipes: [newRec, ...prev.recipes] }));
    setEditingRecipeId(newRec.id);
  };

  const handleSaveRecipe = (updated) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) => (r.id === updated.id ? updated : r)),
    }));
    notify(`« ${updated.title} » enregistrée ✓`);
  };

  const handleDeleteRecipe = (id) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.filter((r) => r.id !== id),
    }));
    notify('Recette supprimée.');
  };

  const handleOpenRecipe = (recipe, slot = null) => {
    if (!recipe?.id) return;
    setEditingRecipeId(recipe.id);
    setEditingSlotContext(slot || null);
  };

  const handleQuickCreateSide = (sideTitle) => {
    const clean = String(sideTitle || '').trim();
    if (!clean) return null;
    const existing = stateRef.current.recipes.find(
      (r) => r.title.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) return existing.id;
    const id = `rec-side-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newSide = {
      id,
      title: clean.charAt(0).toUpperCase() + clean.slice(1),
      family: 'entrees_accompagnements',
      role: 'accompagnement',
      originType: 'habituelle',
      servings: 4,
      icon: '🍚',
      pace: ['rapide'],
      seasons: ['hiver', 'printemps', 'ete', 'automne'],
      petit_chef: false,
      diet: 'flexible',
      status: 'complete',
      ingredients: [{ name: clean.charAt(0).toUpperCase() + clean.slice(1), qty: '', unit: '', aisle: guessAisle(clean) }],
      ingredientsSource: 'maison',
      photos: [],
      source_url: null,
      ratings: createEmptyRatings(stateRef.current?.familyMembers),
      notes: '',
      updatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, recipes: [newSide, ...prev.recipes] }));
    return id;
  };

  const rewriteRecipeIdInWeeks = (prev, oldId, newId) => {
    const fixSlots = (slots = []) =>
      slots.map((s) => ({
        ...s,
        recipeId: s.recipeId === oldId ? newId : s.recipeId,
        sideId: s.sideId === oldId ? newId : s.sideId,
        starterId: s.starterId === oldId ? newId : s.starterId,
        dessertId: s.dessertId === oldId ? newId : s.dessertId,
      }));
    const nextWeek = prev.week ? { ...prev.week, slots: fixSlots(prev.week.slots) } : prev.week;
    const nextWeeks = {};
    for (const [k, w] of Object.entries(prev.weeks || {})) {
      nextWeeks[k] = w ? { ...w, slots: fixSlots(w.slots) } : w;
    }
    return { week: nextWeek, weeks: nextWeeks };
  };

  const handleMergeDuplicate = (keepId, removeId) => {
    const keep = state.recipes.find((r) => r.id === keepId);
    const remove = state.recipes.find((r) => r.id === removeId);
    if (!keep || !remove) return;
    const merged = mergeRecipesPair(keep, remove);
    setState((prev) => {
      const updatedWeeks = rewriteRecipeIdInWeeks(prev, removeId, keepId);
      return {
        ...prev,
        ...updatedWeeks,
        recipes: prev.recipes
          .filter((r) => r.id !== removeId)
          .map((r) => (r.id === keepId ? merged : r)),
      };
    });
    notify(`🔀 Doublon fusionné dans « ${merged.title} » sans rien perdre !`);
  };

  const handleConvertToVariant = (baseId, variantRecId, audience = 'tous') => {
    const base = state.recipes.find((r) => r.id === baseId);
    const varRec = state.recipes.find((r) => r.id === variantRecId);
    if (!base || !varRec) return;
    const updatedBase = attachRecipeAsVariant(base, varRec, audience);
    setState((prev) => {
      const updatedWeeks = rewriteRecipeIdInWeeks(prev, variantRecId, baseId);
      return {
        ...prev,
        ...updatedWeeks,
        recipes: prev.recipes
          .filter((r) => r.id !== variantRecId)
          .map((r) => (r.id === baseId ? updatedBase : r)),
      };
    });
    notify(`✨ « ${varRec.title} » rattachée comme variante de « ${base.title} » !`);
  };

  const handleIgnoreDuplicatePair = (pairKey) => {
    setState((prev) => ({
      ...prev,
      ignoredDuplicatePairs: Array.from(new Set([...(prev.ignoredDuplicatePairs || []), pairKey])),
    }));
    notify('✅ Recettes conservées séparément.');
  };

  const handleRateRecipe = (recipeId, memberId, value) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) =>
        r.id === recipeId
          ? {
              ...r,
              ratings: { ...(r.ratings || {}), [memberId]: value },
              updatedAt: Date.now(),
            }
          : r
      ),
    }));
  };

  const handleBatchBookPhotos = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    const hasGemini = Boolean(state.settings.geminiApiKey?.trim() && state.settings.autoOcrPhotos !== false);
    const created = [];

    for (let i = 0; i < files.length; i++) {
      try {
        const dataUrl = await compressImageFile(files[i]);
        const photoId = `ph-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`;
        await putPhotoLocal(photoId, dataUrl);

        let ocrRes = null;
        if (hasGemini) {
          notify(`🔍 OCR IA photo ${i + 1}/${files.length}…`);
          try {
            ocrRes = await ocrRecipePhoto(state.settings.geminiApiKey, dataUrl);
          } catch {
            ocrRes = null;
          }
        }

        const baseName = files[i].name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .trim();
        const fallbackTitle = baseName && !/^img|^pxl|^dsc/i.test(baseName)
          ? baseName.charAt(0).toUpperCase() + baseName.slice(1)
          : `Recette photo ${i + 1} (à nommer)`;
        const title = ocrRes?.title || fallbackTitle;
        const guessed = guessFamilyAndIcon(title);

        created.push({
          id: `rec-photo-${Date.now()}-${i}`,
          title,
          family: ocrRes?.family || guessed.family,
          role: guessed.role || 'plat',
          icon: ocrRes?.icon || '📷',
          pace: ocrRes?.pace || guessed.pace,
          prepTime: ocrRes?.prepTime || '',
          cookTime: ocrRes?.cookTime || '',
          seasons: ['hiver', 'printemps', 'ete', 'automne'],
          petit_chef: ocrRes?.petit_chef ?? false,
          diet: 'flexible',
          status: ocrRes?.ingredients?.length ? 'complete' : 'a_completer',
          ingredients: ocrRes?.ingredients || [],
          photos: [{ id: photoId, dataUrl, driveFileId: null, addedAt: new Date().toISOString() }],
          source_url: null,
          ratings: createEmptyRatings(stateRef.current?.familyMembers),
          notes: ocrRes?.notes || 'Ajoutée depuis une photo de livre de recettes.',
          updatedAt: Date.now(),
        });
      } catch {
        // Ignorer fichier invalide
      }
    }
    if (created.length > 0) {
      setState((prev) => ({ ...prev, recipes: [...created, ...prev.recipes] }));
      notify(
        hasGemini
          ? `✨ ${created.length} photo(s) + OCR IA ajoutée(s) !`
          : `📷 ${created.length} photo(s) ajoutée(s) (ajoutez une clé Gemini gratuite dans ⚙️ pour l’OCR auto)`
      );
      if (created.length === 1) setEditingRecipeId(created[0].id);
    }
  };

  const handleImportUrlRecipe = async (url) => {
    try {
      const imported = await importRecipeFromUrl(url, stateRef.current.settings.geminiApiKey);
      const newRec = {
        id: `rec-url-${Date.now()}`,
        title: imported.title || 'Recette importée',
        family: imported.family || 'crepes_rapides',
        role: imported.role || 'plat',
        originType: 'a_tester',
        ingredientsSource: imported.ingredients?.length ? 'maison' : null,
        icon: imported.icon || '🍽️',
        pace: imported.pace || ['rapide'],
        prepTime: imported.prepTime || '',
        cookTime: imported.cookTime || '',
        seasons: ['hiver', 'printemps', 'ete', 'automne'],
        petit_chef: Boolean(imported.petit_chef),
        diet: 'flexible',
        status: imported.ingredients?.length ? 'complete' : 'a_completer',
        ingredients: imported.ingredients || [],
        photos: [],
        source_url: imported.source_url || url,
        ratings: createEmptyRatings(stateRef.current?.familyMembers),
        notes: imported.notes || '',
        updatedAt: Date.now(),
      };
      setState((prev) => ({ ...prev, recipes: [newRec, ...prev.recipes] }));
      setEditingRecipeId(newRec.id);
      notify(`🔗 « ${newRec.title} » importée (${newRec.ingredients.length} ingrédients) !`);
      return true;
    } catch (err) {
      notify(err.message || "Impossible d'importer ce lien.");
      return false;
    }
  };

  // Réception Android Web Share Target (Partager → L'Appli Familiale depuis Marmiton, 750g, Chrome…)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sUrl = (params.get('share_url') || '').trim();
    const sText = (params.get('share_text') || '').trim();
    const sTitle = (params.get('share_title') || '').trim();
    if (!sUrl && !sText && !sTitle) return undefined;

    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // Ignorer en mode fichier standalone
    }

    const foundUrl = sUrl || (sText.match(/https?:\/\/\S+/i)?.[0] ?? '');
    const timer = setTimeout(() => {
      if (foundUrl && RECIPE_URL_RE.test(foundUrl)) {
        setTab('ideas');
        notify('🔗 Import automatique de la recette partagée…');
        handleImportUrlRecipe(foundUrl);
        return;
      }

      const parts = [];
      if (sTitle) parts.push(sTitle);
      if (sText && sText !== sTitle) parts.push(sText);
      if (sUrl && !sText.includes(sUrl)) parts.push(sUrl);
      const combined = parts.join(' — ').trim();
      if (combined) {
        setSmartCaptureAutoStart(false);
        setSmartCaptureInitialText(combined);
        setShowSmartCapture(true);
      }
    }, 30);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePrefillMissingIngredients = async () => {
    const apiKey = state.settings.geminiApiKey?.trim();
    if (!apiKey) {
      notify("Ajoutez d'abord votre clé gratuite Google AI Studio dans ⚙️ Réglages !");
      setShowSettings(true);
      return;
    }
    const targets = state.recipes.filter(
      (r) => !r.readyMade && !isReadyMadeMeal(r.title) && (!r.ingredients || r.ingredients.length === 0)
    );
    if (targets.length === 0) {
      notify('Toutes vos recettes ont déjà leurs ingrédients ✓');
      return;
    }

    const chunkSize = 10;
    let filledCount = 0;
    try {
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        setAiBatchProgress(`IA ${Math.min(i + chunk.length, targets.length)}/${targets.length}…`);
        const map = await prefillIngredientsBatch(apiKey, chunk);
        const now = Date.now();
        setState((prev) => ({
          ...prev,
          recipes: prev.recipes.map((r) => {
            const entry = map[r.id];
            const ings = Array.isArray(entry) ? entry : entry?.ingredients;
            const enhancedVariant = !Array.isArray(entry) ? entry?.enhancedVariant || null : null;
            if (ings && ings.length > 0 && (!r.ingredients || r.ingredients.length === 0)) {
              filledCount += 1;
              return {
                ...r,
                ingredients: ings,
                enhancedVariant: enhancedVariant || r.enhancedVariant || null,
                ingredientsSource: 'ia_suggere',
                status: 'complete',
                updatedAt: now,
              };
            }
            return r;
          }),
        }));
      }
      notify(`✨ ${filledCount} recette(s) pré-remplie(s) (base + variante améliorée) !`);
    } catch (err) {
      notify(err.message || 'Erreur lors du pré-remplissage IA.');
    } finally {
      setAiBatchProgress('');
    }
  };

  const handleAdoptCatalogRecipe = (disc) => {
    const exists = state.recipes.some(
      (r) => r.title.toLowerCase() === disc.title.toLowerCase()
    );
    if (exists) {
      notify('Ce plat est déjà dans votre boîte à idées !');
      return;
    }
    const adopted = {
      ...disc,
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      status: 'complete',
      photos: [],
      source_url: null,
      ratings: createEmptyRatings(stateRef.current?.familyMembers),
      updatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, recipes: [adopted, ...prev.recipes] }));
    notify(`✨ « ${disc.title} » adopté dans votre boîte à idées !`);
    triggerMascot('celebrate');
  };

  /* --- Actions Planning (multi-semaines : passées, en cours & anticipation suivante) --- */
  const mutateWeek = (targetKey, mutateFn) => {
    setState((prev) => {
      const baseWeek =
        prev.weeks?.[targetKey] ||
        (prev.week?.mondayIso && toWeekKey(prev.week.mondayIso) === targetKey
          ? prev.week
          : createEmptyWeek(targetKey));
      const updatedWeek = {
        ...mutateFn(baseWeek, prev),
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        week: targetKey === currentWeekKey ? updatedWeek : prev.week,
        weeks: {
          ...(prev.weeks || {}),
          [targetKey]: updatedWeek,
        },
      };
    });
  };

  const handleDrawWeek = (opts = {}) => {
    const includeDiscovery = typeof opts === 'boolean' ? opts : Boolean(opts?.includeDiscovery);
    mutateWeek(selectedWeekKey, (w, prev) => ({
      ...w,
      slots: drawWeekPlan(w.slots, prev.recipes, prev.families, { includeDiscovery }),
    }));
    notify(`Semaine équilibrée tirée (${formatWeekRange(selectedWeekKey)}) !`);
    triggerMascot('wheel');
  };

  const handleUpdateSlot = (slotKey, patch) => {
    mutateWeek(selectedWeekKey, (w) => ({
      ...w,
      slots: w.slots.map((s) => (s.key === slotKey ? { ...s, ...patch } : s)),
    }));
  };

  const handleSwapSlots = (keyA, keyB) => {
    if (keyA === keyB) return;
    mutateWeek(selectedWeekKey, (w) => {
      const a = w.slots.find((s) => s.key === keyA);
      const b = w.slots.find((s) => s.key === keyB);
      if (!a || !b) return w;
      return {
        ...w,
        slots: w.slots.map((s) => {
          if (s.key === keyA) return { ...b, key: keyA };
          if (s.key === keyB) return { ...a, key: keyB };
          return s;
        }),
      };
    });
    notify('Deux repas échangés 🔀');
  };

  const handleSelectMealFromWheel = (slotKey, recipeId, petitChef) => {
    handleUpdateSlot(slotKey, {
      recipeId,
      petitChef,
      specialType: null,
      discoveryRecipe: null,
      locked: true,
    });
    notify('Plat validé au planning 🎉');
    triggerMascot('celebrate');
  };

  const handleAdoptDiscoverySlot = (slotKey) => {
    const slot = activeWeek.slots.find((s) => s.key === slotKey);
    if (!slot?.discoveryRecipe) return;
    const disc = slot.discoveryRecipe;
    const adopted = {
      ...disc,
      id: `rec-${Date.now()}`,
      status: 'complete',
      photos: [],
      source_url: null,
      ratings: createEmptyRatings(stateRef.current?.familyMembers),
      updatedAt: Date.now(),
    };
    setState((prev) => {
      const baseWeek = prev.weeks?.[selectedWeekKey] || activeWeek;
      const updatedWeek = {
        ...baseWeek,
        updatedAt: Date.now(),
        slots: baseWeek.slots.map((s) =>
          s.key === slotKey
            ? { ...s, specialType: null, discoveryRecipe: null, recipeId: adopted.id }
            : s
        ),
      };
      return {
        ...prev,
        recipes: [adopted, ...prev.recipes],
        week: selectedWeekKey === currentWeekKey ? updatedWeek : prev.week,
        weeks: { ...(prev.weeks || {}), [selectedWeekKey]: updatedWeek },
      };
    });
    notify(`✨ « ${disc.title} » ajouté à vos idées familiales !`);
    triggerMascot('celebrate');
  };

  /* --- Actions Responsabilités --- */
  const handleToggleMission = (taskId) => {
    let becameDone = false;
    setState((prev) => {
      const tasks = prev.responsibilities.tasks.map((t) => {
        if (t.id === taskId) {
          becameDone = !t.doneToday;
          return { ...t, doneToday: !t.doneToday };
        }
        return t;
      });
      const nextStars = Math.max(0, prev.responsibilities.jarStars + (becameDone ? 1 : -1));
      return {
        ...prev,
        responsibilities: { ...prev.responsibilities, tasks, jarStars: nextStars },
      };
    });
    if (becameDone) {
      notify('Bravo ! +1 ★ dans le bocal d’équipe !');
      triggerMascot('celebrate');
    }
  };

  const handleRotateMissions = () => {
    const kids = getKidsMembers(stateRef.current?.familyMembers);
    const idA = kids[0]?.id || 'enfant1';
    const idB = kids[1]?.id || 'enfant2';
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        tasks: prev.responsibilities.tasks.map((t) => {
          if (t.assignee === idA) return { ...t, assignee: idB, doneToday: false };
          if (t.assignee === idB) return { ...t, assignee: idA, doneToday: false };
          return t;
        }),
      },
    }));
    const label = kids.length >= 2 ? `${kids[0].name} ↔ ${kids[1].name}` : 'des enfants';
    notify(`Rotation ${label} effectuée 🔄`);
  };

  const handleAddTask = (taskArg, assigneeArg, iconArg = '⭐') => {
    const payload = typeof taskArg === 'object' && taskArg !== null
      ? taskArg
      : { title: taskArg, assignee: assigneeArg, icon: iconArg };
    if (!payload.title?.trim()) return;
    const kids = getKidsMembers(stateRef.current?.familyMembers);
    const assignee = payload.assignee || kids[0]?.id || 'enfant1';
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        tasks: [
          ...prev.responsibilities.tasks,
          {
            id: `t-${Date.now()}`,
            title: payload.title.trim(),
            icon: payload.icon || '⭐',
            assignee,
            ageTag: payload.ageTag || ageTagForMember(assignee, prev.familyMembers),
            doneToday: false,
          },
        ],
      },
    }));
    notify('Mission ajoutée !');
  };

  const handleUpdateResponsibilities = (patch) => {
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        ...patch,
      },
    }));
  };

  const handleUpdateTask = (taskId, patch) => {
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        tasks: prev.responsibilities.tasks.map((t) =>
          t.id === taskId ? { ...t, ...patch } : t
        ),
      },
    }));
  };

  const handleDeleteTask = (taskId) => {
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        tasks: prev.responsibilities.tasks.filter((t) => t.id !== taskId),
      },
    }));
    notify('Mission supprimée.');
  };

  const handleResetDailyMissions = () => {
    setState((prev) => ({
      ...prev,
      responsibilities: {
        ...prev.responsibilities,
        tasks: prev.responsibilities.tasks.map((t) => ({ ...t, doneToday: false })),
      },
    }));
    notify('☀️ Toutes les missions sont prêtes pour la journée !');
  };

  const handleClaimReward = () => {
    const rewardTitle = state.responsibilities?.jarReward || 'Récompense familiale';
    setState((prev) => {
      const history = prev.responsibilities?.rewardHistory || [];
      return {
        ...prev,
        responsibilities: {
          ...prev.responsibilities,
          jarStars: 0,
          rewardHistory: [
            {
              id: `rh-${Date.now()}`,
              title: prev.responsibilities?.jarReward || 'Récompense familiale',
              stars: prev.responsibilities?.jarStars || 0,
              date: new Date().toISOString(),
            },
            ...history,
          ],
        },
      };
    });
    notify(`🎉 Bravo toute l’équipe ! « ${rewardTitle} » validée — nouveau bocal lancé !`);
    triggerMascot('celebrate');
  };

  /* --- Actions Courses --- */
  const handleGenerateShopping = () => {
    const generated = generateShoppingFromWeek(activeWeek.slots, state.recipes);
    setState((prev) => {
      const existingByName = new Map(
        prev.shopping.items.map((i) => [i.name.toLowerCase(), i])
      );
      const merged = [...prev.shopping.items];
      for (const item of generated) {
        if (!existingByName.has(item.name.toLowerCase())) {
          merged.push(item);
        }
      }
      return { ...prev, shopping: { ...prev.shopping, items: merged } };
    });
    setTab('shopping');
    notify(`Courses mises à jour (${generated.length} articles · ${formatWeekRange(selectedWeekKey)}) 🛒`);
  };

  const handleAddIngredientsFromRecipe = (recipe) => {
    const itemsToAdd = (recipe.ingredients || []).map((ing) => ({
      id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: ing.name,
      qty: ing.qty || '',
      unit: ing.unit || '',
      aisle: ing.aisle || guessAisle(ing.name),
      checked: false,
      inPantry: false,
      fromMeals: [recipe.title],
      productUrl: '',
      updatedAt: Date.now(),
    }));
    if (itemsToAdd.length === 0) return;
    setState((prev) => ({
      ...prev,
      shopping: { ...prev.shopping, items: [...itemsToAdd, ...prev.shopping.items] },
    }));
    notify(`${itemsToAdd.length} ingrédient(s) envoyé(s) dans les courses !`);
  };

  const handleAddShoppingItem = (itemArg, qtyArg = '', aisleArg = null) => {
    const payload = typeof itemArg === 'object' && itemArg !== null
      ? itemArg
      : { name: itemArg, qty: qtyArg, unit: '', aisle: aisleArg };
    if (!payload.name?.trim()) return;
    const item = {
      id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: payload.name.trim(),
      qty: String(payload.qty || '').trim(),
      unit: String(payload.unit || '').trim(),
      aisle: payload.aisle || guessAisle(payload.name),
      checked: false,
      inPantry: false,
      fromMeals: [],
      productUrl: '',
      updatedAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      shopping: { ...prev.shopping, items: [item, ...prev.shopping.items] },
    }));
  };

  const handleToggleShoppingItem = (id) => {
    setState((prev) => ({
      ...prev,
      shopping: {
        ...prev.shopping,
        items: prev.shopping.items.map((i) =>
          i.id === id ? { ...i, checked: !i.checked, updatedAt: Date.now() } : i
        ),
      },
    }));
  };

  const handleTogglePantry = (id) => {
    setState((prev) => ({
      ...prev,
      shopping: {
        ...prev.shopping,
        items: prev.shopping.items.map((i) =>
          i.id === id ? { ...i, inPantry: !i.inPantry, updatedAt: Date.now() } : i
        ),
      },
    }));
  };

  const handleDeleteShoppingItem = (id) => {
    setState((prev) => ({
      ...prev,
      shopping: {
        ...prev.shopping,
        items: prev.shopping.items.filter((i) => i.id !== id),
      },
    }));
  };

  const handleUpdateItemUrl = (id, productUrl) => {
    setState((prev) => ({
      ...prev,
      shopping: {
        ...prev.shopping,
        items: prev.shopping.items.map((i) =>
          i.id === id ? { ...i, productUrl, updatedAt: Date.now() } : i
        ),
      },
    }));
    notify('Lien produit habituel mémorisé ✓');
  };

  const handleClearCheckedShopping = () => {
    setState((prev) => ({
      ...prev,
      shopping: {
        ...prev.shopping,
        items: prev.shopping.items.filter((i) => !i.checked && !i.inPantry),
      },
    }));
    notify('Articles cochés retirés 🧹');
  };

  /* --- Actions Pense-bête (Livres, Films/Séries, Notes) --- */
  const handleAddBook = (book) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, books: [{ id: `b-${Date.now()}`, ...book }, ...prev.wishlist.books] },
    }));
    notify('Livre ajouté 📚');
  };

  const handleUpdateBook = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        books: prev.wishlist.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      },
    }));
  };

  const handleDeleteBook = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, books: prev.wishlist.books.filter((b) => b.id !== id) },
    }));
  };

  const handleAddMedia = (media) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, media: [{ id: `m-${Date.now()}`, ...media }, ...prev.wishlist.media] },
    }));
    notify('Film / Série ajouté 🎬');
  };

  const handleUpdateMedia = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        media: prev.wishlist.media.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      },
    }));
  };

  const handleDeleteMedia = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, media: prev.wishlist.media.filter((m) => m.id !== id) },
    }));
  };

  const handleAddNote = (note) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        notes: [{ id: `n-${Date.now()}`, pinned: false, updatedAt: new Date().toISOString(), ...note }, ...prev.wishlist.notes],
      },
    }));
    notify('Note ajoutée 📝');
  };

  const handleUpdateNote = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        notes: prev.wishlist.notes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
        ),
      },
    }));
  };

  const handleDeleteNote = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, notes: (prev.wishlist.notes || []).filter((n) => n.id !== id) },
    }));
  };

  /* --- Sorties enfants, RDV famille & Chantier Maison --- */
  const handleAddOuting = (outing) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        outings: [{ id: `out-${Date.now()}`, done: false, updatedAt: Date.now(), ...outing }, ...(prev.wishlist.outings || [])],
      },
    }));
    notify('Sortie enfants ajoutée 🎈');
  };

  const handleUpdateOuting = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        outings: (prev.wishlist.outings || []).map((o) =>
          o.id === id ? { ...o, ...patch, updatedAt: Date.now() } : o
        ),
      },
    }));
  };

  const handleDeleteOuting = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, outings: (prev.wishlist.outings || []).filter((o) => o.id !== id) },
    }));
  };

  const handleAddAppointment = (appt) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        appointments: [{ id: `rdv-${Date.now()}`, done: false, updatedAt: Date.now(), ...appt }, ...(prev.wishlist.appointments || [])],
      },
    }));
    notify('RDV familial ajouté 📅');
  };

  const handleUpdateAppointment = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        appointments: (prev.wishlist.appointments || []).map((a) =>
          a.id === id ? { ...a, ...patch, updatedAt: Date.now() } : a
        ),
      },
    }));
  };

  const handleDeleteAppointment = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, appointments: (prev.wishlist.appointments || []).filter((a) => a.id !== id) },
    }));
  };

  const handleExportAppointmentIcs = (appt) => {
    const dt = new Date(Date.now() + 24 * 3600 * 1000);
    dt.setHours(10, 0, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (d) =>
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const end = new Date(dt.getTime() + 60 * 60000);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//L Appli Familiale//RDV//FR',
      'BEGIN:VEVENT',
      `UID:${appt.id}@maison`,
      `DTSTART:${fmt(dt)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${appt.title}`,
      `DESCRIPTION:${appt.dateText ? `Quand : ${appt.dateText}` : 'RDV familial'}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rdv-${appt.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    notify('📅 Fichier .ics téléchargé pour Google Agenda !');
  };

  const handleAddChantierShopping = (item) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        chantierShopping: [
          { id: `ch-s-${Date.now()}`, category: 'gros_oeuvre', detail: '', done: false, updatedAt: Date.now(), ...item },
          ...(prev.wishlist.chantierShopping || []),
        ],
      },
    }));
    notify('Article chantier ajouté 🏗️');
  };

  const handleUpdateChantierShopping = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        chantierShopping: (prev.wishlist.chantierShopping || []).map((i) =>
          i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i
        ),
      },
    }));
  };

  const handleDeleteChantierShopping = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, chantierShopping: (prev.wishlist.chantierShopping || []).filter((i) => i.id !== id) },
    }));
  };

  const handleAddChantierTodo = (todo) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        chantierTodos: [
          { id: `ch-t-${Date.now()}`, detail: '', done: false, updatedAt: Date.now(), ...todo },
          ...(prev.wishlist.chantierTodos || []),
        ],
      },
    }));
    notify('Tâche chantier ajoutée 📋');
  };

  const handleUpdateChantierTodo = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        chantierTodos: (prev.wishlist.chantierTodos || []).map((i) =>
          i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i
        ),
      },
    }));
  };

  const handleDeleteChantierTodo = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: { ...prev.wishlist, chantierTodos: (prev.wishlist.chantierTodos || []).filter((i) => i.id !== id) },
    }));
  };

  /* --- Dossiers personnalisés (Factures à payer, etc.) avec photo & validation --- */
  const handleAddCustomFolder = (name, icon = '📁') => {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const existing = (state.wishlist.customFolders || []).find(
      (f) => f.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (existing) return existing.id;
    const id = `folder-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        customFolders: [
          ...(prev.wishlist.customFolders || []),
          { id, name: clean, icon, items: [], updatedAt: Date.now() },
        ],
      },
    }));
    notify(`📁 Dossier « ${clean} » créé !`);
    return id;
  };

  const handleDeleteCustomFolder = (folderId) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        customFolders: (prev.wishlist.customFolders || []).filter((f) => f.id !== folderId),
      },
    }));
    notify('Dossier supprimé.');
  };

  const handleAddCustomFolderItem = (folderId, item) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        customFolders: (prev.wishlist.customFolders || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                updatedAt: Date.now(),
                items: [
                  {
                    id: `fit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    title: item.title,
                    detail: item.detail || '',
                    amount: item.amount ?? null,
                    photo: item.photo || null,
                    done: false,
                    updatedAt: Date.now(),
                  },
                  ...(f.items || []),
                ],
              }
            : f
        ),
      },
    }));
    notify('Ajouté dans le dossier ✓');
  };

  const handleUpdateCustomFolderItem = (folderId, itemId, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        customFolders: (prev.wishlist.customFolders || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                updatedAt: Date.now(),
                items: (f.items || []).map((it) =>
                  it.id === itemId ? { ...it, ...patch, updatedAt: Date.now() } : it
                ),
              }
            : f
        ),
      },
    }));
  };

  const handleDeleteCustomFolderItem = (folderId, itemId) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        customFolders: (prev.wishlist.customFolders || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                updatedAt: Date.now(),
                items: (f.items || []).filter((it) => it.id !== itemId),
              }
            : f
        ),
      },
    }));
  };

  /* --- Médicaments & Rappels traitements --- */
  const handleAddMedication = (med) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        medications: [
          {
            id: `med-${Date.now()}`,
            name: med.name,
            person: med.person || getKidsMembers(prev.familyMembers).slice(-1)[0]?.name || 'Enfant',
            dosage: med.dosage || '',
            times: med.times?.length ? med.times : ['matin'],
            endDate: med.endDate || '',
            active: true,
            takenByDate: {},
            updatedAt: Date.now(),
          },
          ...(prev.wishlist.medications || []),
        ],
      },
    }));
    notify(`💊 Traitement « ${med.name} » ajouté !`);
  };

  const handleUpdateMedication = (id, patch) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        medications: (prev.wishlist.medications || []).map((m) =>
          m.id === id ? { ...m, ...patch, updatedAt: Date.now() } : m
        ),
      },
    }));
  };

  const handleToggleMedicationDose = (medId, dateIso, momentId) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        medications: (prev.wishlist.medications || []).map((m) => {
          if (m.id !== medId) return m;
          const prevDay = m.takenByDate?.[dateIso] || {};
          return {
            ...m,
            takenByDate: {
              ...(m.takenByDate || {}),
              [dateIso]: { ...prevDay, [momentId]: !prevDay[momentId] },
            },
            updatedAt: Date.now(),
          };
        }),
      },
    }));
  };

  const handleDeleteMedication = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        medications: (prev.wishlist.medications || []).filter((m) => m.id !== id),
      },
    }));
  };

  const handleExportMedicationIcs = (med) => {
    const HOURS = { matin: 8, midi: 12, soir: 19 };
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (d) =>
      `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const events = (med.times || ['matin']).map((momentId) => {
      const start = new Date();
      start.setHours(HOURS[momentId] ?? 8, 0, 0, 0);
      const end = new Date(start.getTime() + 15 * 60000);
      return [
        'BEGIN:VEVENT',
        `UID:${med.id}-${momentId}@maison`,
        `DTSTART:${fmt(start)}`,
        `DTEND:${fmt(end)}`,
        'RRULE:FREQ=DAILY;COUNT=7',
        `SUMMARY:💊 ${med.name} — ${med.person || 'Famille'}`,
        `DESCRIPTION:${med.dosage ? `Posologie : ${med.dosage}` : 'Rappel médicament'}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT5M',
        'ACTION:DISPLAY',
        `DESCRIPTION:💊 ${med.name} (${med.person || 'Famille'})`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n');
    });
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//L Appli Familiale//Sante//FR',
      ...events,
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rappel-${med.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    notify('🔔 Rappels quotidiens (.ics) téléchargés — ouvrez le fichier pour activer l’alarme Google Agenda !');
  };

  /* --- Pépites des enfants, Sac d'école & Fiche Grands-parents --- */
  const handleAddQuote = (quote) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        quotes: [
          {
            id: `q-${Date.now()}`,
            child: quote.child || getKidsMembers(prev.familyMembers).slice(-1)[0]?.name || 'Enfant',
            text: quote.text,
            date: quote.date || new Date().toISOString().slice(0, 10),
            updatedAt: Date.now(),
          },
          ...(prev.wishlist.quotes || []),
        ],
      },
    }));
    notify('💬 Pépite enregistrée !');
  };

  const handleDeleteQuote = (id) => {
    setState((prev) => ({
      ...prev,
      wishlist: {
        ...prev.wishlist,
        quotes: (prev.wishlist.quotes || []).filter((q) => q.id !== id),
      },
    }));
  };

  const handleUpdateDailyBag = (dayNum, text) => {
    setState((prev) => ({
      ...prev,
      dailyBags: {
        ...(prev.dailyBags || {}),
        [dayNum]: text,
      },
    }));
    notify('🎒 Rappel sac mis à jour !');
  };

  const handleSaveBabysitterInfo = (info) => {
    setState((prev) => ({
      ...prev,
      babysitterInfo: { ...(prev.babysitterInfo || {}), ...info },
    }));
    notify('👵 Fiche Grands-parents / Babysitter enregistrée !');
  };

  const handleCommitSmartCapture = (items) => {
    const newRecipesToPrefill = [];
    let lastTab = null;
    let lastSub = null;

    setState((prev) => {
      const next = {
        ...prev,
        recipes: [...prev.recipes],
        shopping: { ...prev.shopping, items: [...prev.shopping.items] },
        wishlist: {
          ...prev.wishlist,
          books: [...(prev.wishlist.books || [])],
          media: [...(prev.wishlist.media || [])],
          outings: [...(prev.wishlist.outings || [])],
          appointments: [...(prev.wishlist.appointments || [])],
          chantierShopping: [...(prev.wishlist.chantierShopping || [])],
          chantierTodos: [...(prev.wishlist.chantierTodos || [])],
          customFolders: (prev.wishlist.customFolders || []).map((f) => ({ ...f, items: [...(f.items || [])] })),
          medications: [...(prev.wishlist.medications || [])],
          quotes: [...(prev.wishlist.quotes || [])],
          notes: [...(prev.wishlist.notes || [])],
        },
      };
      const now = Date.now();

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const m = it.meta || {};
        const uid = `${now}-${i}`;

        if (it.target === 'custom_folder') {
          const folderName = (m.folderName || 'Factures à payer').trim();
          const norm = folderName.toLowerCase();
          let folder = next.wishlist.customFolders.find((f) => f.name.trim().toLowerCase() === norm);
          if (!folder) {
            folder = {
              id: `folder-${uid}`,
              name: folderName,
              icon: m.folderIcon || '📁',
              items: [],
              updatedAt: now,
            };
            next.wishlist.customFolders.push(folder);
          }
          folder.items.unshift({
            id: `fit-${uid}`,
            title: it.title,
            detail: m.detail || '',
            amount: m.amount ?? null,
            photo: it.photo || null,
            done: false,
            updatedAt: now,
          });
          folder.updatedAt = now;
          lastTab = 'wishlist'; lastSub = 'folders';
        } else if (it.target === 'personal_memo') {
          const ownerId = m.ownerId === 'parent2' ? 'parent2' : 'parent1';
          const folderName = (m.folderName || 'Perso').trim();
          const ownerList = [...(next.personalMemos?.[ownerId] || [])];
          let targetIdx = ownerList.findIndex(
            (f) => f.name.trim().toLowerCase() === folderName.toLowerCase()
          );
          if (targetIdx === -1) {
            ownerList.push({
              id: `pm-${ownerId}-${uid}`,
              name: folderName,
              icon: m.folderIcon || (/travail|boulot|pro/i.test(folderName) ? '💼' : '✨'),
              privateLocal: /travail|boulot|pro/i.test(folderName),
              items: [],
              updatedAt: now,
            });
            targetIdx = ownerList.length - 1;
          }
          const targetFolder = {
            ...ownerList[targetIdx],
            items: [
              {
                id: `pmi-${uid}`,
                title: it.title,
                detail: m.detail || '',
                done: false,
                updatedAt: now,
              },
              ...(ownerList[targetIdx].items || []),
            ],
            updatedAt: now,
          };
          ownerList[targetIdx] = targetFolder;
          next.personalMemos = {
            ...(next.personalMemos || {}),
            [ownerId]: ownerList,
          };
          lastTab = 'wishlist';
          lastSub = ownerId === 'parent2' ? 'memo_p2' : 'memo_p1';
        } else if (it.target === 'medication') {
          const kidsList = getKidsMembers(prev.familyMembers);
          next.wishlist.medications.unshift({
            id: `med-${uid}`,
            name: it.title,
            person: m.person || kidsList[kidsList.length - 1]?.name || 'Enfant',
            dosage: m.dosage || '',
            times: m.times?.length ? m.times : ['matin', 'soir'],
            endDate: '',
            active: true,
            takenByDate: {},
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'meds';
        } else if (it.target === 'quote') {
          const kidsList = getKidsMembers(prev.familyMembers);
          const matchedKid = kidsList.find((k) =>
            String(it.title || '').toLowerCase().includes(String(k.name || '').toLowerCase())
          );
          next.wishlist.quotes.unshift({
            id: `q-${uid}`,
            child: m.child || matchedKid?.name || formatKidsNames(prev.familyMembers),
            text: it.title,
            date: new Date().toISOString().slice(0, 10),
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'quotes';
        } else if (it.target === 'media') {
          next.wishlist.media.unshift({
            id: `m-${uid}`,
            title: it.title,
            type: m.type || 'Film',
            audience: m.audience || 'En couple',
            platform: m.platform || 'À voir',
            recommendedBy: m.recommendedBy || '',
            status: 'a_voir',
            progress: '',
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'media';
        } else if (it.target === 'book') {
          next.wishlist.books.unshift({
            id: `b-${uid}`,
            title: it.title,
            author: m.author || '',
            recommendedBy: m.recommendedBy || '',
            forWho: m.forWho || 'Famille',
            status: 'a_lire',
            note: '',
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'books';
        } else if (it.target === 'recipe_habituelle' || it.target === 'recipe_a_tester') {
          const guessed = guessFamilyAndIcon(it.title);
          const readyMade = isReadyMadeMeal(it.title);
          const rec = {
            id: `rec-cap-${uid}`,
            title: it.title,
            family: guessed.family,
            role: guessed.role || 'plat',
            originType: it.target === 'recipe_a_tester' ? 'a_tester' : 'habituelle',
            readyMade,
            ingredientsSource: readyMade ? 'plat_tout_fait' : null,
            icon: readyMade ? '🍱' : guessed.icon,
            pace: readyMade ? ['rapide'] : guessed.pace,
            seasons: ['hiver', 'printemps', 'ete', 'automne'],
            petit_chef: false,
            diet: 'flexible',
            status: readyMade || it.photo ? 'complete' : 'a_completer',
            ingredients: readyMade ? buildReadyMadeIngredient(it.title) : [],
            photos: it.photo ? [it.photo] : [],
            source_url: null,
            ratings: createEmptyRatings(stateRef.current?.familyMembers),
            notes: '',
            updatedAt: now,
          };
          next.recipes.unshift(rec);
          if (!readyMade) {
            newRecipesToPrefill.push(rec);
          }
          lastTab = 'ideas';
        } else if (it.target === 'shopping_food' || it.target === 'shopping_nonfood') {
          next.shopping.items.unshift({
            id: `shop-${uid}`,
            name: it.title,
            qty: '',
            unit: '',
            aisle: it.target === 'shopping_nonfood' ? 'maison_hygiene' : m.aisle || guessAisle(it.title),
            checked: false,
            inPantry: false,
            fromMeals: [],
            productUrl: '',
            updatedAt: now,
          });
          lastTab = 'shopping';
        } else if (it.target === 'chantier_shopping') {
          next.wishlist.chantierShopping.unshift({
            id: `ch-s-${uid}`,
            title: it.title,
            category: m.category || 'gros_oeuvre',
            detail: m.detail || '',
            store: m.store || '',
            amount: m.amount ?? null,
            done: false,
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'chantier';
        } else if (it.target === 'chantier_todo') {
          next.wishlist.chantierTodos.unshift({
            id: `ch-t-${uid}`,
            title: it.title,
            detail: m.detail || '',
            done: false,
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'chantier';
        } else if (it.target === 'outing') {
          next.wishlist.outings.unshift({
            id: `out-${uid}`,
            title: it.title,
            location: m.location || '',
            weather: m.weather || 'Toute météo',
            note: '',
            done: false,
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'outings';
        } else if (it.target === 'appointment') {
          next.wishlist.appointments.unshift({
            id: `rdv-${uid}`,
            title: it.title,
            theme: m.theme || 'autre',
            dateText: m.dateText || '',
            done: false,
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'appointments';
        } else {
          next.wishlist.notes.unshift({
            id: `n-${uid}`,
            title: it.title,
            content: m.content || '',
            pinned: false,
            updatedAt: now,
          });
          lastTab = 'wishlist'; lastSub = 'notes';
        }
      }
      return next;
    });

    if (lastTab) setTab(lastTab);
    if (lastSub) setWishlistSub(lastSub);
    notify(`✅ ${items.length} élément${items.length > 1 ? 's' : ''} rangé${items.length > 1 ? 's' : ''} au bon endroit !`);
    if (newRecipesToPrefill.length > 0) {
      autoPrefillNewRecipesInBg(newRecipesToPrefill);
    }
  };

  /* --- Sync Google Agenda / .ics & Google Drive --- */
  const handleSyncCalendar = async () => {
    if (driveAdapter.isConnected()) {
      try {
        const count = await driveAdapter.syncWeekToGoogleCalendar(
          activeWeek.mondayIso,
          activeWeek.slots,
          state.recipes,
          state.responsibilities,
          state.familyMembers
        );
        notify(`📅 ${count} repas synchronisés dans Google Agenda (${formatWeekRange(selectedWeekKey)}) !`);
        return;
      } catch (err) {
        notify(`Google Agenda : ${err.message}`);
      }
    }
    // Fallback universel 1 clic : téléchargement du fichier .ics ouvrable directement dans Google Agenda !
    const ics = buildWeekIcsFile(
      activeWeek.mondayIso,
      activeWeek.slots,
      state.recipes,
      state.familyMembers
    );
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planning-repas-${activeWeek.mondayIso.slice(0, 10)}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`📅 Fichier agenda (.ics) téléchargé (${formatWeekRange(selectedWeekKey)}) !`);
  };

  const handleUpdateFamilyMembers = (nextMembers) => {
    setState((prev) => ({
      ...prev,
      familyMembers: nextMembers,
      profileMeta: {
        ...(prev.profileMeta || {}),
        updatedAt: Date.now(),
      },
    }));
  };

  const handleImportFamilyProfile = (profileDoc) => {
    setState((prev) => applyFamilyProfile(prev, profileDoc));
  };

  const handleSyncDrive = async () => {
    const { nextState, stats } = await syncWithGoogleDrive(stateRef.current, { cleanupDuplicates: false });
    skipNextAutoSyncRef.current = true;
    setState(nextState);
    return stats;
  };

  const handleCleanupDriveDuplicates = async () => {
    const { nextState, stats } = await syncWithGoogleDrive(stateRef.current, { cleanupDuplicates: true });
    skipNextAutoSyncRef.current = true;
    setState(nextState);
    return stats;
  };

  const handleExportRecipes = () => {
    const members = getFamilyMembers(state.familyMembers);
    const payload = {
      schema_version: 3,
      updated_at: new Date().toISOString(),
      members: members.map((m) => m.id),
      families: state.families,
      recipes: state.recipes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recipes.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('recipes.json exporté !');
  };

  const handleExportCsv = () => {
    const csv = buildRecipesCsv(state.recipes, state.families, state.familyMembers);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recettes-appli-familiale.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify('Tableau CSV exporté (ouvrable dans Google Sheets / Excel) 📊');
  };

  const handleImportRecipes = (json) => {
    const incoming = Array.isArray(json) ? json : json.recipes;
    if (!Array.isArray(incoming)) throw new Error('Format invalide');
    setState((prev) => ({
      ...prev,
      families: json.families || prev.families,
      recipes: mergeRecipesSmart(prev.recipes, incoming),
    }));
  };

  const updateSettings = (patch) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleAddPersonalMemoFolder = (ownerId, name, icon = '📁', privateLocal = true) => {
    const clean = String(name || '').trim();
    if (!clean) return null;
    const id = `pm-${ownerId}-${Date.now()}`;
    setState((prev) => {
      const list = prev.personalMemos?.[ownerId] || [];
      return {
        ...prev,
        personalMemos: {
          ...(prev.personalMemos || {}),
          [ownerId]: [
            ...list,
            { id, name: clean, icon, privateLocal: Boolean(privateLocal), items: [], updatedAt: Date.now() },
          ],
        },
      };
    });
    notify(`Sous-dossier « ${clean} » créé ${privateLocal ? '🔒 (privé local)' : '☁️'} !`);
    return id;
  };

  const handleTogglePersonalMemoPrivacy = (ownerId, folderId) => {
    setState((prev) => ({
      ...prev,
      personalMemos: {
        ...(prev.personalMemos || {}),
        [ownerId]: (prev.personalMemos?.[ownerId] || []).map((f) =>
          f.id === folderId ? { ...f, privateLocal: !f.privateLocal, updatedAt: Date.now() } : f
        ),
      },
    }));
    notify('Confidentialité du sous-dossier mise à jour ✓');
  };

  const handleDeletePersonalMemoFolder = (ownerId, folderId) => {
    setState((prev) => ({
      ...prev,
      personalMemos: {
        ...(prev.personalMemos || {}),
        [ownerId]: (prev.personalMemos?.[ownerId] || []).filter((f) => f.id !== folderId),
      },
    }));
    notify('Sous-dossier supprimé.');
  };

  const handleAddPersonalMemoItem = (ownerId, folderId, item) => {
    setState((prev) => ({
      ...prev,
      personalMemos: {
        ...(prev.personalMemos || {}),
        [ownerId]: (prev.personalMemos?.[ownerId] || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                items: [
                  {
                    id: `pmi-${Date.now()}`,
                    title: item.title,
                    detail: item.detail || '',
                    done: false,
                    updatedAt: Date.now(),
                  },
                  ...(f.items || []),
                ],
                updatedAt: Date.now(),
              }
            : f
        ),
      },
    }));
  };

  const handleUpdatePersonalMemoItem = (ownerId, folderId, itemId, patch) => {
    setState((prev) => ({
      ...prev,
      personalMemos: {
        ...(prev.personalMemos || {}),
        [ownerId]: (prev.personalMemos?.[ownerId] || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                items: (f.items || []).map((it) =>
                  it.id === itemId ? { ...it, ...patch, updatedAt: Date.now() } : it
                ),
                updatedAt: Date.now(),
              }
            : f
        ),
      },
    }));
  };

  const handleDeletePersonalMemoItem = (ownerId, folderId, itemId) => {
    setState((prev) => ({
      ...prev,
      personalMemos: {
        ...(prev.personalMemos || {}),
        [ownerId]: (prev.personalMemos?.[ownerId] || []).map((f) =>
          f.id === folderId
            ? {
                ...f,
                items: (f.items || []).filter((it) => it.id !== itemId),
                updatedAt: Date.now(),
              }
            : f
        ),
      },
    }));
  };

  const handleSpendJoker = (kidId) => {
    if (!kidId) return;
    mutateWeek(selectedWeekKey, (wk) => {
      const curJokers = { enfant1: 1, enfant2: 1, ...(wk.jokers || {}) };
      const nextVal = Math.max(0, (curJokers[kidId] ?? 1) - 1);
      return {
        ...wk,
        jokers: { ...curJokers, [kidId]: nextVal },
        updatedAt: Date.now(),
      };
    });
    const kid = getFamilyMembers(stateRef.current?.familyMembers).find((m) => m.id === kidId);
    notify(`🃏 Jeton « Pouvoir Repas » utilisé par ${kid?.name || 'Enfant'} (0 étoile perdue au bocal !)`);
  };

  const handleAddCriticSticker = (recipe, childId, stickerId) => {
    if (!recipe) return;
    const stickerMeta = SENSATION_STICKERS.find((s) => s.id === stickerId);
    setState((prev) => {
      const g = prev.kidsGarden || { waterDrops: 1, album: [], badges: [] };
      const entry = {
        id: `alb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        recipeId: recipe.id,
        title: recipe.title,
        icon: recipe.icon || '🍽️',
        childId,
        stickerId,
        date: new Date().toISOString().slice(0, 10),
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        kidsGarden: {
          ...g,
          waterDrops: (g.waterDrops ?? 1) + 1,
          album: [entry, ...(g.album || [])].slice(0, 60),
        },
      };
    });
    notify(`${stickerMeta?.emoji || '⭐'} Sticker « ${stickerMeta?.label || 'Bravo'} » collé dans l’Album ! +1 💧 pour le Potager !`);
  };

  const handleAwardAttitudeBadge = (badgeId) => {
    const badgeMeta = ATTITUDE_BADGES.find((b) => b.id === badgeId);
    setState((prev) => {
      const g = prev.kidsGarden || { waterDrops: 1, album: [], badges: [] };
      const entry = {
        id: `bdg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        badgeId,
        date: new Date().toISOString().slice(0, 10),
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        kidsGarden: {
          ...g,
          waterDrops: (g.waterDrops ?? 1) + 1,
          badges: [entry, ...(g.badges || [])].slice(0, 100),
        },
      };
    });
    notify(`🏅 Badge « ${badgeMeta?.title || 'Bravo'} » débloqué ! +1 💧 pour le Potager collectif !`);
  };

  const handleUpdateGarden = (updater) => {
    setState((prev) => {
      const nextGarden =
        typeof updater === 'function' ? updater(prev.kidsGarden) : { ...(prev.kidsGarden || {}), ...updater };
      return {
        ...prev,
        kidsGarden: {
          ...nextGarden,
          updatedAt: Date.now(),
        },
      };
    });
  };

  // Synchronise en silence le widget d'écran d'accueil Android natif (APK Capacitor, debounced 400ms)
  useEffect(() => {
    const id = setTimeout(() => {
      syncNativeHomeWidget(state, todayWeek);
    }, 400);
    return () => clearTimeout(id);
  }, [state, todayWeek]);

  // Récupère les dictées rapides enregistrées depuis le widget micro Android (sans ouvrir l'appli)
  useEffect(() => {
    let active = true;
    const absorbPending = async () => {
      const pending = await drainPendingNativeCaptures();
      if (!active || !pending.length) return;
      const allItems = [];
      for (const entry of pending) {
        const rawText = String(entry?.text || '').trim();
        if (!rawText) continue;
        const parsed = classifyLocalCapture(rawText, state.wishlist?.customFolders || [], state.familyMembers);
        if (parsed.length > 0) {
          const override = entry?.targetOverride;
          for (const it of parsed) {
            allItems.push(override ? { ...it, target: override } : it);
          }
        } else {
          allItems.push({
            target: entry?.targetOverride || 'note',
            title: rawText,
            detail: '',
          });
        }
      }
      if (allItems.length > 0) {
        handleCommitSmartCapture(allItems);
        notify(`🎙️ ${allItems.length} dictée${allItems.length > 1 ? 's' : ''} du widget importée${allItems.length > 1 ? 's' : ''} !`);
      }
    };
    absorbPending();
    const onVisible = () => {
      if (document.visibilityState === 'visible') absorbPending();
    };
    window.addEventListener('focus', absorbPending);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.removeEventListener('focus', absorbPending);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEnterKidsMode = () => {
    updateSettings({ kidsTabletMode: true, mascotEnabled: true });
    setKidsMode(true);
    notify('🦕 Mode Tablette Enfants activé (repas protégés en lecture seule)');
  };

  const handleExitKidsMode = () => {
    updateSettings({ kidsTabletMode: false });
    setKidsMode(false);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('mode') === 'kids') {
        url.searchParams.delete('mode');
        window.history.replaceState({}, '', url.pathname + url.search);
      }
    } catch {
      // Ignorer en mode fichier standalone
    }
    notify('🔓 Mode Parents réactivé');
  };

  if (kidsMode) {
    return (
      <>
        <KidsTabletView
          state={state}
          todayWeek={todayWeek}
          motifBg={motifBg}
          onToggleMission={handleToggleMission}
          onRateRecipe={handleRateRecipe}
          onAddCriticSticker={handleAddCriticSticker}
          onAwardAttitudeBadge={handleAwardAttitudeBadge}
          onUpdateGarden={handleUpdateGarden}
          onTriggerMascot={triggerMascot}
          onOpenMascotGallery={() => setShowMascotGallery(true)}
          onExitKidsMode={handleExitKidsMode}
        />

        <MascotClown
          enabled={true}
          frequency="rigolo"
          soundEnabled={state.settings.wheelSound}
          triggerEvent={mascotTrigger}
        />

        {showMascotGallery && (
          <MascotGalleryModal
            enabled={true}
            frequency="rigolo"
            onChangeMode={() => {}}
            onPlayGag={(gagId) => {
              setShowMascotGallery(false);
              setMascotTrigger({ id: Date.now() + Math.random(), type: 'specific', gagId });
            }}
            onClose={() => setShowMascotGallery(false)}
          />
        )}

        {toast && <div className="toast" role="status">{toast}</div>}
      </>
    );
  }

  return (
    <>
      <div className="app-shell">
        {/* En-tête avec frise motif discrète */}
        <header className="app-header">
          <div className="motif-strip" style={{ backgroundImage: motifBg }} />
          <div className="header-inner">
            <div className="brand-group">
              <div className="brand-mark" aria-hidden="true">🏡</div>
              <div>
                <h1 className="brand-title serif">L'Appli Familiale</h1>
                <span className="brand-sub">{formatFamilyNames(state.familyMembers)}</span>
              </div>
            </div>

            <div className="header-actions">
              <button
                type="button"
                className="icon-btn accent"
                onClick={() => {
                  setSmartCaptureInitialText('');
                  setSmartCaptureAutoStart(false);
                  setShowSmartCapture(true);
                }}
                title="Capture Express : dicter un film, livre, course, chantier, sortie, RDV ou recette"
                aria-label="Capture Express vocale"
              >
                <Mic size={18} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowMascotGallery(true)}
                title="Théâtre des 34 gags animés de Papa & Maman"
                aria-label="Personnages clowns Papa et Maman"
                style={{
                  borderColor: state.settings.mascotEnabled ? 'var(--brass)' : 'var(--border)',
                  opacity: state.settings.mascotEnabled ? 1 : 0.55,
                }}
              >
                <Smile size={18} />
              </button>
              <button
                type="button"
                className="sync-pill"
                onClick={() => setShowSettings(true)}
                title="Ambiance, IA & Synchronisation Maison/"
              >
                <span className={`sync-dot ${driveAdapter.isConnected() ? 'connected' : ''}`} />
                <Settings size={15} />
              </button>
            </div>
          </div>
        </header>

        {/* Contenu de l'onglet actif */}
        <main className="app-main">
          {tab === 'today' && (
            <TodayView
              state={{ ...state, week: todayWeek }}
              onOpenRecipe={handleOpenRecipe}
              onRateRecipe={handleRateRecipe}
              onToggleMission={handleToggleMission}
              onOpenVoice={() => {
                setSmartCaptureInitialText('');
                setSmartCaptureAutoStart(true);
                setShowSmartCapture(true);
              }}
              onOpenWheel={(slotKey) => {
                setSelectedWeekKey(currentWeekKey);
                setWheelSlotKey(slotKey);
              }}
              onGoToTab={setTab}
              onGoToWishlistSub={(sub) => {
                setWishlistSub(sub);
                setTab('wishlist');
              }}
              onUpdateDailyBag={handleUpdateDailyBag}
              onToggleMedicationDose={handleToggleMedicationDose}
              onOpenBabysitter={() => setShowBabysitter(true)}
              onOpenMissionsModal={(initialTab) => setMissionsModalTab(initialTab || 'rewards')}
              onAwardAttitudeBadge={handleAwardAttitudeBadge}
              onUpdateGarden={handleUpdateGarden}
              onTriggerMascot={triggerMascot}
            />
          )}

          {tab === 'planning' && (
            <PlanningView
              state={state}
              activeWeek={activeWeek}
              selectedWeekKey={selectedWeekKey}
              currentWeekKey={currentWeekKey}
              programmedWeekKeys={programmedWeekKeys}
              onSelectWeekKey={setSelectedWeekKey}
              onDrawWeek={handleDrawWeek}
              onUpdateSlot={handleUpdateSlot}
              onSwapSlots={handleSwapSlots}
              onOpenWheel={(slotKey) => setWheelSlotKey(slotKey)}
              onOpenRecipe={handleOpenRecipe}
              onAdoptDiscovery={handleAdoptDiscoverySlot}
              onGenerateShopping={handleGenerateShopping}
              onOpenPrintA4={() => setShowPrintA4(true)}
              onOpenSundayWizard={() => setShowSundayWizard(true)}
              onSyncCalendar={handleSyncCalendar}
              onRotateMissions={handleRotateMissions}
              onAddTask={handleAddTask}
              onOpenMissionsModal={(initialTab) => setMissionsModalTab(initialTab || 'missions')}
              onTriggerMascot={triggerMascot}
            />
          )}

          {tab === 'shopping' && (
            <ShoppingView
              state={state}
              onAddItem={handleAddShoppingItem}
              onToggleItem={handleToggleShoppingItem}
              onTogglePantry={handleTogglePantry}
              onDeleteItem={handleDeleteShoppingItem}
              onUpdateItemUrl={handleUpdateItemUrl}
              onClearChecked={handleClearCheckedShopping}
              onChangeRetailer={(retailer) => updateSettings({ retailer })}
              notify={notify}
            />
          )}

          {tab === 'ideas' && (
            <IdeasView
              state={state}
              onOpenRecipe={handleOpenRecipe}
              onCreateRecipe={handleCreateManualRecipe}
              onOpenVoice={() => setShowVoice(true)}
              onBatchBookPhotos={handleBatchBookPhotos}
              onAdoptCatalogRecipe={handleAdoptCatalogRecipe}
              onQuickRate={handleRateRecipe}
              onImportUrlRecipe={handleImportUrlRecipe}
              onPrefillMissingIngredients={handlePrefillMissingIngredients}
              onOpenDuplicates={() => setShowDuplicateResolver(true)}
              aiBatchProgress={aiBatchProgress}
            />
          )}

          {tab === 'wishlist' && (
            <WishlistView
              key={wishlistSub}
              state={state}
              initialSubTab={wishlistSub}
              onAddBook={handleAddBook}
              onUpdateBook={handleUpdateBook}
              onDeleteBook={handleDeleteBook}
              onAddMedia={handleAddMedia}
              onUpdateMedia={handleUpdateMedia}
              onDeleteMedia={handleDeleteMedia}
              onAddNote={handleAddNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onAddOuting={handleAddOuting}
              onUpdateOuting={handleUpdateOuting}
              onDeleteOuting={handleDeleteOuting}
              onAddAppointment={handleAddAppointment}
              onUpdateAppointment={handleUpdateAppointment}
              onDeleteAppointment={handleDeleteAppointment}
              onAddChantierShopping={handleAddChantierShopping}
              onUpdateChantierShopping={handleUpdateChantierShopping}
              onDeleteChantierShopping={handleDeleteChantierShopping}
              onAddChantierTodo={handleAddChantierTodo}
              onUpdateChantierTodo={handleUpdateChantierTodo}
              onDeleteChantierTodo={handleDeleteChantierTodo}
              onAddCustomFolder={handleAddCustomFolder}
              onDeleteCustomFolder={handleDeleteCustomFolder}
              onAddCustomFolderItem={handleAddCustomFolderItem}
              onUpdateCustomFolderItem={handleUpdateCustomFolderItem}
              onDeleteCustomFolderItem={handleDeleteCustomFolderItem}
              onAddPersonalMemoFolder={handleAddPersonalMemoFolder}
              onTogglePersonalMemoPrivacy={handleTogglePersonalMemoPrivacy}
              onDeletePersonalMemoFolder={handleDeletePersonalMemoFolder}
              onAddPersonalMemoItem={handleAddPersonalMemoItem}
              onUpdatePersonalMemoItem={handleUpdatePersonalMemoItem}
              onDeletePersonalMemoItem={handleDeletePersonalMemoItem}
              onAddMedication={handleAddMedication}
              onUpdateMedication={handleUpdateMedication}
              onToggleMedicationDose={handleToggleMedicationDose}
              onDeleteMedication={handleDeleteMedication}
              onExportMedicationIcs={handleExportMedicationIcs}
              onAddQuote={handleAddQuote}
              onDeleteQuote={handleDeleteQuote}
              onExportAppointmentIcs={handleExportAppointmentIcs}
              onOpenSmartCapture={() => {
                setSmartCaptureInitialText('');
                setSmartCaptureAutoStart(false);
                setShowSmartCapture(true);
              }}
              notify={notify}
            />
          )}
        </main>

        {/* Barre de navigation basse (5 onglets ergonomiques mobile) */}
        <nav className="bottom-nav" aria-label="Navigation principale">
          {[
            { id: 'today', label: "Aujourd'hui", Icon: Home },
            { id: 'planning', label: 'Planning', Icon: CalendarDays },
            { id: 'shopping', label: 'Courses', Icon: ShoppingCart, badge: unboughtCount },
            { id: 'ideas', label: 'Idées', Icon: UtensilsCrossed },
            { id: 'wishlist', label: 'Maison+', Icon: Bookmark },
          ].map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${tab === id ? 'active' : ''}`}
              onClick={() => setTab(id)}
            >
              <Icon size={20} strokeWidth={tab === id ? 2.2 : 1.8} />
              <span>{label}</span>
              {badge > 0 && <span className="nav-badge">{badge}</span>}
            </button>
          ))}
        </nav>
      </div>

      {/* Feuille d'impression A4 Paysage dédiée (@media print) */}
      <div className="print-only-sheet">
        <A4SheetContent
          week={activeWeek}
          recipes={state.recipes}
          responsibilities={state.responsibilities}
          settings={state.settings}
          familyMembers={state.familyMembers}
        />
      </div>

      {/* Personnage Clown inattendu (désactivable en 1 clic) */}
      <MascotClown
        enabled={state.settings.mascotEnabled}
        frequency={state.settings.mascotFrequency}
        soundEnabled={state.settings.wheelSound}
        triggerEvent={mascotTrigger}
        onDisable={() => {
          updateSettings({ mascotEnabled: false });
          notify('😴 Personnage mis au dodo (réactivable via le bouton 😊 en haut).');
        }}
      />

      {/* Modales */}
      {showSmartCapture && (
        <SmartCaptureModal
          geminiApiKey={state.settings.geminiApiKey}
          existingFolders={state.wishlist.customFolders || []}
          familyMembers={state.familyMembers}
          autoStart={smartCaptureAutoStart}
          initialText={smartCaptureInitialText}
          onClose={() => {
            setShowSmartCapture(false);
            setSmartCaptureInitialText('');
          }}
          onCommitItems={handleCommitSmartCapture}
          onSwitchToMealBatch={() => setShowVoice(true)}
        />
      )}

      {showVoice && (
        <VoiceCaptureModal
          families={state.families}
          onClose={() => setShowVoice(false)}
          onAddRecipes={handleAddRecipes}
        />
      )}

      {editingRecipe && (
        <RecipeDetailModal
          recipe={editingRecipe}
          allRecipes={state.recipes}
          slotContext={resolvedSlotContext}
          families={state.families}
          familyMembers={state.familyMembers}
          settings={state.settings}
          onClose={() => {
            setEditingRecipeId(null);
            setEditingSlotContext(null);
          }}
          onSave={handleSaveRecipe}
          onQuickRate={handleRateRecipe}
          onQuickCreateSide={handleQuickCreateSide}
          onDelete={handleDeleteRecipe}
          onAddIngredientsToShopping={handleAddIngredientsFromRecipe}
          notify={notify}
        />
      )}

      {showDuplicateResolver && (
        <DuplicateResolverModal
          recipes={state.recipes}
          familyMembers={state.familyMembers}
          ignoredPairs={state.ignoredDuplicatePairs || []}
          onMergeDuplicate={handleMergeDuplicate}
          onConvertToVariant={handleConvertToVariant}
          onIgnorePair={handleIgnoreDuplicatePair}
          onClose={() => setShowDuplicateResolver(false)}
        />
      )}

      {wheelSlotKey && (
        <WheelRitualModal
          slotKey={wheelSlotKey}
          weekSlots={activeWeek.slots}
          recipes={state.recipes}
          families={state.families}
          familyMembers={state.familyMembers}
          jokers={activeWeek.jokers || { enfant1: 1, enfant2: 1 }}
          settings={state.settings}
          onSpendJoker={handleSpendJoker}
          onClose={() => setWheelSlotKey(null)}
          onSelectMeal={handleSelectMealFromWheel}
        />
      )}

      {showSundayWizard && (
        <SundayWizardModal
          state={state}
          activeWeek={activeWeek}
          selectedWeekKey={selectedWeekKey}
          currentWeekKey={currentWeekKey}
          onSelectWeekKey={setSelectedWeekKey}
          onChangePlanningDay={(dayId) => updateSettings({ planningDay: dayId })}
          onDrawWeek={handleDrawWeek}
          onOpenWheel={(slotKey) => {
            setShowSundayWizard(false);
            setWheelSlotKey(slotKey);
          }}
          onRotateMissions={handleRotateMissions}
          onGenerateShopping={handleGenerateShopping}
          onOpenPrintA4={() => {
            setShowSundayWizard(false);
            setShowPrintA4(true);
          }}
          onSyncCalendar={handleSyncCalendar}
          onClose={() => setShowSundayWizard(false)}
        />
      )}

      {showBabysitter && (
        <BabysitterModal
          state={{ ...state, week: todayWeek }}
          onSaveInfo={handleSaveBabysitterInfo}
          onClose={() => setShowBabysitter(false)}
          notify={notify}
        />
      )}

      {showPrintA4 && (
        <PrintA4Modal
          week={activeWeek}
          recipes={state.recipes}
          responsibilities={state.responsibilities}
          settings={state.settings}
          familyMembers={state.familyMembers}
          onClose={() => setShowPrintA4(false)}
        />
      )}

      {missionsModalTab && (
        <MissionsRewardsModal
          responsibilities={state.responsibilities}
          familyMembers={state.familyMembers}
          initialTab={missionsModalTab}
          onUpdateResponsibilities={handleUpdateResponsibilities}
          onAddTask={handleAddTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onRotateMissions={handleRotateMissions}
          onResetDailyMissions={handleResetDailyMissions}
          onClaimReward={handleClaimReward}
          onClose={() => setMissionsModalTab(null)}
        />
      )}

      {showSettings && (
        <SettingsModal
          state={state}
          onUpdateSettings={updateSettings}
          onUpdateFamilyMembers={handleUpdateFamilyMembers}
          onImportFamilyProfile={handleImportFamilyProfile}
          onSyncDrive={handleSyncDrive}
          onCleanupDriveDuplicates={handleCleanupDriveDuplicates}
          onExportRecipes={handleExportRecipes}
          onExportCsv={handleExportCsv}
          onImportRecipes={handleImportRecipes}
          onOpenMascotGallery={() => setShowMascotGallery(true)}
          onOpenMissionsModal={(initialTab) => setMissionsModalTab(initialTab || 'missions')}
          onEnterKidsMode={handleEnterKidsMode}
          onUpdateGarden={handleUpdateGarden}
          onClose={() => setShowSettings(false)}
          notify={notify}
        />
      )}

      {showMascotGallery && (
        <MascotGalleryModal
          enabled={state.settings.mascotEnabled}
          frequency={state.settings.mascotFrequency}
          onChangeMode={(enabled, frequency) =>
            updateSettings({ mascotEnabled: enabled, mascotFrequency: frequency })
          }
          onPlayGag={(gagId) => {
            if (!state.settings.mascotEnabled) updateSettings({ mascotEnabled: true });
            setShowMascotGallery(false);
            setMascotTrigger({ id: Date.now() + Math.random(), type: 'specific', gagId });
          }}
          onClose={() => setShowMascotGallery(false)}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
