import { createEmptyRatings, FAMILY_MEMBERS, getFamilyMembers, WEEK_SLOTS_TEMPLATE } from '../data/initialState';
import { DISCOVERY_CATALOG } from '../data/discoveryCatalog';

export function getCurrentSeason(date = new Date()) {
  const m = date.getMonth() + 1;
  if (m === 12 || m <= 2) return 'hiver';
  if (m >= 3 && m <= 5) return 'printemps';
  if (m >= 6 && m <= 8) return 'ete';
  return 'automne';
}

export function getMondayOfWeek(date = new Date()) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function toWeekKey(dateOrIso = new Date()) {
  const d =
    typeof dateOrIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)
      ? new Date(`${dateOrIso}T12:00:00`)
      : new Date(dateOrIso);
  const mon = getMondayOfWeek(d);
  const y = mon.getFullYear();
  const m = String(mon.getMonth() + 1).padStart(2, '0');
  const day = String(mon.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function weekKeyToIso(weekKey) {
  const d = new Date(`${weekKey}T00:00:00`);
  return d.toISOString();
}

export function shiftWeekKey(weekKey, deltaWeeks = 0) {
  const d = new Date(`${weekKey}T12:00:00`);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return toWeekKey(d);
}

export function createEmptyWeek(weekKey) {
  return {
    mondayIso: weekKeyToIso(weekKey),
    slots: WEEK_SLOTS_TEMPLATE.map((t) => ({
      key: t.key,
      recipeId: null,
      sideId: null,
      starterId: null,
      dessertId: null,
      servingsOverride: null,
      variantMode: 'tous',
      variantFamily: null,
      variantParents: null,
      variantKids: null,
      petitChef: null,
      locked: false,
      specialType: null,
      discoveryRecipe: null,
      note: '',
    })),
    validatedAt: null,
    updatedAt: Date.now(),
  };
}

/**
 * Normalise le rôle d'une recette en 4 catégories propres :
 * 'plat' | 'accompagnement' | 'entree' | 'dessert'
 * (rétrocompatible avec l'ancien rôle 'entree_accompagnement').
 */
export function normalizeRecipeRole(recipe) {
  const role = recipe?.role;
  if (role === 'plat' || role === 'accompagnement' || role === 'entree' || role === 'dessert') {
    return role;
  }
  if (role === 'entree_accompagnement') {
    const t = String(recipe?.title || '').toLowerCase();
    if (/riz|p[âa]tes|pur[eé]e|semoule|quinoa|pommes? de terre|frites|haricots|galette|polenta|boulgour|l[eé]gumes/.test(t)) {
      return 'accompagnement';
    }
    return 'entree';
  }
  return 'plat';
}

export function isMainDish(recipe) {
  return normalizeRecipeRole(recipe) === 'plat';
}

/**
 * Recalcule proprement une quantité texte (ex. "400", "1,5", "1/2", "2 à 3") selon un ratio convives.
 */
export function scaleQuantity(rawQty, ratio = 1) {
  const txt = String(rawQty ?? '').trim();
  if (!txt || !Number.isFinite(ratio) || Math.abs(ratio - 1) < 0.01) return txt;

  const fmtNum = (n) => {
    if (!Number.isFinite(n)) return '';
    if (n >= 10) return String(Math.round(n));
    const rounded = Math.round(n * 4) / 4; // arrondi doux au quart (0.25, 0.5, 0.75)
    return String(Number(rounded.toFixed(2))).replace('.', ',');
  };

  // Plage "2 à 3" ou "2-3"
  const rangeMatch = txt.match(/^(\d+(?:[.,]\d+)?)\s*(à|-)\s*(\d+(?:[.,]\d+)?)$/i);
  if (rangeMatch) {
    const a = parseFloat(rangeMatch[1].replace(',', '.')) * ratio;
    const b = parseFloat(rangeMatch[3].replace(',', '.')) * ratio;
    return `${fmtNum(a)} ${rangeMatch[2]} ${fmtNum(b)}`;
  }

  // Fraction "1/2"
  const fracMatch = txt.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch && Number(fracMatch[2]) > 0) {
    const val = (Number(fracMatch[1]) / Number(fracMatch[2])) * ratio;
    return fmtNum(val);
  }

  // Nombre simple "250" ou "1,5"
  const numMatch = txt.match(/^(\d+(?:[.,]\d+)?)$/);
  if (numMatch) {
    const val = parseFloat(numMatch[1].replace(',', '.')) * ratio;
    return fmtNum(val);
  }

  return txt;
}

const SIDE_KEYWORDS_RE =
  /^(riz(?:\s+\w+)?|p[âa]tes(?:\s+\w+)?|galettes?(?:\s+de\s+sarrasin)?|pur[eé]e(?:\s+[\w\s]+)?|semoule|quinoa|boulgour|polenta|pommes?\s+de\s+terre(?:\s+\w+)?|frites|haricots\s+verts|salade(?:\s+verte)?|l[eé]gumes(?:\s+\w+)?|gnocchis?|lentilles|pain)$/i;

/**
 * Détecte un titre composite plat + accompagnement (ex. "Fondue de poireaux et riz")
 * afin de proposer une dissociation en 1 clic.
 */
export function detectCompositeDishTitle(title) {
  const clean = String(title || '').trim();
  if (!clean) return null;
  const m = clean.match(/^(.{4,}?)\s+(?:et|avec|\+|accompagn[eé]e?\s+de)\s+(.{2,})$/i);
  if (!m) return null;
  const baseRaw = m[1].trim();
  const sideRaw = m[2].replace(/^(?:de\s+la\s+|du\s+|des\s+|de\s+|d['’]|un\s+|une\s+|son\s+|sa\s+|ses\s+)/i, '').trim();
  if (!SIDE_KEYWORDS_RE.test(sideRaw)) return null;
  return {
    baseTitle: baseRaw.charAt(0).toUpperCase() + baseRaw.slice(1),
    sideTitle: sideRaw.charAt(0).toUpperCase() + sideRaw.slice(1),
  };
}

const STOP_WORDS = new Set([
  'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'au', 'aux', 'a', 'en', 'et', 'avec',
  'pour', 'sur', 'dans', 'maison', 'recette', 'facile', 'rapide', 'simple', 'petit', 'petite',
]);

function normalizeTitleTokens(title) {
  return String(title || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

export function makeDuplicatePairKey(idA, idB) {
  return [String(idA), String(idB)].sort().join('::');
}

/**
 * Repère les paires de recettes potentiellement en doublon ou variantes proches
 * sans jamais fusionner automatiquement.
 */
export function findPotentialDuplicates(recipes = [], ignoredPairs = []) {
  const ignored = new Set(ignoredPairs || []);
  const tokenized = recipes.map((r) => ({
    recipe: r,
    tokens: normalizeTitleTokens(r.title),
    norm: String(r.title || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
  }));

  const pairs = [];
  for (let i = 0; i < tokenized.length; i += 1) {
    for (let j = i + 1; j < tokenized.length; j += 1) {
      const x = tokenized[i];
      const y = tokenized[j];
      const pairKey = makeDuplicatePairKey(x.recipe.id, y.recipe.id);
      if (ignored.has(pairKey)) continue;
      if (x.tokens.length === 0 || y.tokens.length === 0) continue;

      const setX = new Set(x.tokens);
      const setY = new Set(y.tokens);
      let common = 0;
      for (const tok of setX) {
        if (setY.has(tok)) common += 1;
      }
      if (common === 0) continue;

      const jaccard = common / new Set([...setX, ...setY]).size;
      const containment = common / Math.min(setX.size, setY.size);
      const exactNorm = x.norm === y.norm;
      const score = exactNorm ? 1 : Math.max(jaccard, containment * 0.85);

      if (exactNorm || jaccard >= 0.5 || (containment >= 0.95 && Math.min(setX.size, setY.size) >= 1)) {
        const reason = exactNorm
          ? 'Même titre exact'
          : jaccard >= 0.75
            ? 'Titres quasi identiques'
            : 'Même base (doublon ou variante ?)';
        pairs.push({
          id: pairKey,
          a: x.recipe,
          b: y.recipe,
          score,
          reason,
        });
      }
    }
  }

  return pairs.sort((p1, p2) => p2.score - p1.score);
}

/**
 * Fusionne 2 vrais doublons en gardant primary comme fiche principale sans rien perdre.
 */
export function mergeRecipesPair(primary, secondary) {
  const ingMap = new Map();
  for (const ing of [...(primary.ingredients || []), ...(secondary.ingredients || [])]) {
    const key = String(ing?.name || '').trim().toLowerCase();
    if (!key) continue;
    if (!ingMap.has(key)) ingMap.set(key, ing);
  }
  const photoMap = new Map();
  for (const ph of [...(primary.photos || []), ...(secondary.photos || [])]) {
    if (ph?.id && !photoMap.has(ph.id)) photoMap.set(ph.id, ph);
  }
  const ratingKeys = new Set([
    ...FAMILY_MEMBERS.map((m) => m.id),
    ...Object.keys(primary.ratings || {}),
    ...Object.keys(secondary.ratings || {}),
  ]);
  const ratings = {};
  for (const key of ratingKeys) {
    ratings[key] = primary.ratings?.[key] ?? secondary.ratings?.[key] ?? null;
  }
  const notes = [primary.notes?.trim(), secondary.notes?.trim()]
    .filter((n, idx, arr) => n && arr.indexOf(n) === idx)
    .join('\n');
  const preferredSideIds = Array.from(
    new Set([...(primary.preferredSideIds || []), ...(secondary.preferredSideIds || [])])
  );
  const varMap = new Map();
  for (const v of [...(primary.variants || []), ...(secondary.variants || [])]) {
    if (v?.id) varMap.set(v.id, v);
  }

  const ingredients = Array.from(ingMap.values());
  const photos = Array.from(photoMap.values());
  return {
    ...secondary,
    ...primary,
    prepTime: primary.prepTime || secondary.prepTime || '',
    cookTime: primary.cookTime || secondary.cookTime || '',
    servings: primary.servings || secondary.servings || 4,
    ingredients,
    photos,
    ratings,
    notes,
    preferredSideIds,
    variants: Array.from(varMap.values()),
    source_url: primary.source_url || secondary.source_url || null,
    status: ingredients.length > 0 || photos.length > 0 || primary.source_url || secondary.source_url ? 'complete' : primary.status,
    updatedAt: Date.now(),
  };
}

/**
 * Rattache une 2e recette comme variante/garniture d'une recette Base.
 */
export function attachRecipeAsVariant(baseRecipe, variantRecipe, audience = 'tous') {
  const baseIngNames = new Set((baseRecipe.ingredients || []).map((i) => i.name.trim().toLowerCase()));
  const extraIngredients = (variantRecipe.ingredients || []).filter(
    (i) => !baseIngNames.has(i.name.trim().toLowerCase())
  );
  // Raccourcit intelligemment le nom de la variante si elle commence par le titre de la base
  const basePrefix = String(baseRecipe.title || '').trim();
  let label = String(variantRecipe.title || 'Variante').trim();
  if (basePrefix && label.toLowerCase().startsWith(basePrefix.toLowerCase()) && label.length > basePrefix.length + 2) {
    label = label
      .slice(basePrefix.length)
      .replace(/^[\s:\-–—]+|^(?:aux?|à la|à l['’]|de|du|des)\s+/i, '')
      .trim();
    if (label) label = label.charAt(0).toUpperCase() + label.slice(1);
  }
  const newVariant = {
    id: `var-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    label: label || variantRecipe.title,
    audience,
    linkedRecipeId: null,
    extraIngredients,
    note: String(variantRecipe.notes || '').trim(),
  };
  return {
    ...baseRecipe,
    variants: [...(baseRecipe.variants || []), newVariant],
    updatedAt: Date.now(),
  };
}

/**
 * Retourne les variantes actives choisies sur un créneau (mode famille ou mode Parents/Enfants).
 */
export function getSlotSelectedVariants(recipe, slot) {
  const list = recipe?.variants || [];
  if (!slot || list.length === 0) return { mode: 'tous', family: null, parents: null, kids: null, activeList: [] };
  const mode = slot.variantMode === 'split' ? 'split' : 'tous';
  if (mode === 'split') {
    const parents = list.find((v) => v.id === slot.variantParents) || null;
    const kids = list.find((v) => v.id === slot.variantKids) || null;
    const activeList = [parents, kids].filter((v, idx, arr) => v && arr.findIndex((x) => x?.id === v.id) === idx);
    return { mode, family: null, parents, kids, activeList };
  }
  const family = list.find((v) => v.id === slot.variantFamily) || null;
  return { mode, family, parents: null, kids: null, activeList: family ? [family] : [] };
}

export function getWeekRelativeLabel(weekKey, currentWeekKey) {
  const a = new Date(`${weekKey}T12:00:00`);
  const b = new Date(`${currentWeekKey}T12:00:00`);
  const diffWeeks = Math.round((a - b) / (7 * 24 * 3600 * 1000));
  if (diffWeeks === 0) return 'Semaine en cours';
  if (diffWeeks === 1) return 'Semaine prochaine (+1)';
  if (diffWeeks === -1) return 'Semaine dernière (-1)';
  if (diffWeeks > 1) return `Dans ${diffWeeks} semaines (+${diffWeeks})`;
  return `Il y a ${Math.abs(diffWeeks)} semaines (${diffWeeks})`;
}

export function formatWeekRange(mondayIso) {
  const start =
    typeof mondayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(mondayIso)
      ? new Date(`${mondayIso}T12:00:00`)
      : new Date(mondayIso);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (dt) =>
    dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `Semaine du ${fmt(start)} au ${fmt(end)}`;
}

export function getTodaySlotKey(date = new Date()) {
  const day = date.getDay(); // 0=dim..6=sam
  const hour = date.getHours();
  if (day === 1) return 'lun_soir';
  if (day === 2) return 'mar_soir';
  if (day === 3) return hour < 14 ? 'mer_midi' : 'mer_soir';
  if (day === 4) return 'jeu_soir';
  if (day === 5) return 'ven_soir';
  if (day === 6) return hour < 14 ? 'sam_midi' : 'sam_soir';
  return hour < 14 ? 'dim_midi' : 'dim_soir';
}

export function getTomorrowSlotKey(date = new Date()) {
  const tmr = new Date(date);
  tmr.setDate(tmr.getDate() + 1);
  tmr.setHours(18, 0, 0, 0);
  return getTodaySlotKey(tmr);
}

export const VEGGIE_LEVELS = [
  { score: 0, short: '0/3', icon: '⚪', label: 'Peu / pas de légumes' },
  { score: 1, short: '1/3', icon: '🥬', label: 'Un peu de légumes' },
  { score: 2, short: '2/3', icon: '🥦', label: 'Équilibré en légumes' },
  { score: 3, short: '3/3', icon: '🥗', label: 'Riche en légumes' },
];

const READY_MADE_RE =
  /(surgel[eé]e?s?|picard|tout\s+fait|toute?\s+pr[eê]te?s?|plat\s+pr[eé]par[eé]|en\s+bo[îi]te|bo[îi]te\s+de|en\s+bocal|conserve|traiteur|po[êe]l[eé]e\s+surgel|pizza\s+surgel|paella\s+surgel|cordon\s+bleu|poisson\s+pan[eé]|nuggets)/i;

export function isReadyMadeMeal(title) {
  return READY_MADE_RE.test(String(title || '').trim());
}

export function buildReadyMadeIngredient(title) {
  const clean = String(title || '').trim();
  if (!clean) return [];
  const isFrozen = /surgel[eé]|picard/i.test(clean);
  const isFresh = /traiteur|frais|fraîche|cordon bleu|frais/i.test(clean);
  return [
    {
      name: clean,
      qty: '1',
      unit: '',
      aisle: isFrozen ? 'surgeles' : isFresh ? 'frais' : 'epicerie',
    },
  ];
}

const VEGGIE_KEYWORDS = [
  /carotte/, /poireau/, /courgette/, /tomate/, /brocoli/, /haricot/,
  /[eé]pinard/, /blette/, /potiron/, /butternut/, /courge/, /champignon/,
  /betterave/, /chou/, /salade/, /concombre/, /radis/, /poivron/,
  /aubergine/, /petits?\s*pois/, /lentille/, /pois\s*chiche/, /ratatouille/,
  /l[eé]gume/, /endive/, /fenouil/, /asperge/, /c[eé]leri/, /navet/,
  /panais/, /avocat/, /m[aâ]che/, /roquette/, /artichaut/, /ma[iï]s/,
];

/**
 * Retourne la note légumes d'une recette (0 à 3) :
 * utilise la note manuelle `veggieScore` si renseignée, sinon l'estime intelligemment.
 */
export function estimateVeggieScore(recipe) {
  if (!recipe) return 1;
  if (typeof recipe.veggieScore === 'number' && !Number.isNaN(recipe.veggieScore)) {
    return Math.max(0, Math.min(3, Math.round(recipe.veggieScore)));
  }
  if (
    recipe.family === 'soupes' ||
    recipe.family === 'legumes_cuisines' ||
    recipe.family === 'entrees_accompagnements'
  ) {
    return 3;
  }
  const haystack = [
    recipe.title || '',
    recipe.notes || '',
    ...(recipe.ingredients || []).map((i) => i.name || ''),
  ]
    .join(' ')
    .toLowerCase();

  let matches = 0;
  for (const re of VEGGIE_KEYWORDS) {
    if (re.test(haystack)) matches += 1;
  }
  if (matches >= 3) return 3;
  if (matches === 2) return 2;
  if (matches === 1) {
    return recipe.family === 'monde_composer' || recipe.family === 'mijotes_four' ? 2 : 1;
  }
  if (recipe.family === 'reconfort_fromage') return 0;
  return 0;
}

/**
 * Calcule l'équilibre nutritionnel en légumes sur les repas programmés de la semaine.
 * Un accompagnement légumes (sideId) ajoute +1 au repas (plafonné à 3).
 */
export function computeWeekVeggieStats(weekSlots, recipes) {
  const byId = new Map((recipes || []).map((r) => [r.id, r]));
  let plannedCount = 0;
  let totalScore = 0;
  let richCount = 0;
  let lowCount = 0;

  for (const slot of weekSlots || []) {
    const rec =
      slot.specialType === 'decouverte' && slot.discoveryRecipe
        ? slot.discoveryRecipe
        : !slot.specialType && slot.recipeId
          ? byId.get(slot.recipeId)
          : null;
    if (!rec) continue;
    let score = estimateVeggieScore(rec);
    if (slot.sideId) {
      const side = byId.get(slot.sideId);
      const sideBonus = side ? Math.min(2, Math.max(1, estimateVeggieScore(side) - 1)) : 1;
      score = Math.min(3, score + sideBonus);
    }
    plannedCount += 1;
    totalScore += score;
    if (score >= 2) richCount += 1;
    if (score === 0) lowCount += 1;
  }

  const maxScore = plannedCount * 3;
  const average = plannedCount > 0 ? totalScore / plannedCount : 0;
  const percent = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  let level = 'ok';
  let tip = 'Bel équilibre légumes cette semaine 🥦';
  if (plannedCount === 0) {
    level = 'empty';
    tip = 'Tirez ou choisissez vos repas pour suivre l’équilibre légumes.';
  } else if (average >= 1.9) {
    level = 'top';
    tip = `Super équilibre ! ${richCount}/${plannedCount} repas bien pourvus en légumes 🥗`;
  } else if (average < 1.35) {
    level = 'low';
    tip = 'Semaine un peu légère en légumes : ajoutez 1 soupe, 1 plat légumes ou une entrée crudités 🥕';
  } else {
    level = 'ok';
    tip = `${richCount}/${plannedCount} repas riches en légumes — pensez aux crudités en accompagnement !`;
  }

  return { plannedCount, totalScore, maxScore, average, percent, richCount, lowCount, level, tip };
}

/**
 * Calcule l'équilibre des goûts individuels sur la semaine (et pas seulement la moyenne) :
 * combien de plats adorés (😍=3), aimés (🙂=2) et bof (😐=1) chaque membre obtient cette semaine.
 */
export function computeTasteEquity(weekSlots, recipes, familyMembers = FAMILY_MEMBERS) {
  const members = getFamilyMembers(familyMembers);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const stats = {};
  for (const m of members) {
    stats[m.id] = { loves: 0, likes: 0, mehs: 0, rated: 0 };
  }

  for (const slot of weekSlots) {
    if (!slot.recipeId || slot.specialType) continue;
    const recipe = byId.get(slot.recipeId);
    if (!recipe || !recipe.ratings) continue;
    for (const m of members) {
      const val = recipe.ratings[m.id];
      if (val === 3) { stats[m.id].loves += 1; stats[m.id].rated += 1; }
      else if (val === 2) { stats[m.id].likes += 1; stats[m.id].rated += 1; }
      else if (val === 1) { stats[m.id].mehs += 1; stats[m.id].rated += 1; }
    }
  }
  return stats;
}

/**
 * Score d'équité d'une recette candidate par rapport à l'état actuel de la semaine :
 * booste les plats adorés (😍) par les membres ayant reçu le MOINS de favoris jusqu'ici,
 * et rééquilibre doucement l'apport en légumes sur la semaine.
 */
function scoreRecipeForEquity(recipe, slotRule, season, currentEquity, veggieStats, members = FAMILY_MEMBERS) {
  let score = 10 + Math.random() * 4;

  // Pertinence rythme du créneau
  const pace = recipe.pace || [];
  if (slotRule === 'semaine') {
    if (pace.includes('rapide') || pace.includes('batch')) score += 10;
    else score -= 6;
  } else if (slotRule === 'mercredi') {
    if (recipe.petit_chef) score += 7;
    if (pace.includes('rapide')) score += 4;
  } else if (slotRule === 'weekend') {
    if (pace.includes('weekend') || pace.includes('batch')) score += 5;
  }

  // Saisonnalité douce
  if (recipe.seasons && recipe.seasons.includes(season)) {
    score += 4;
  } else {
    score -= 3;
  }

  // Équilibre individuel des goûts des 4 membres
  const ratings = recipe.ratings || {};
  const minLoves = Math.min(...members.map((m) => currentEquity[m.id]?.loves || 0));

  for (const m of members) {
    const r = ratings[m.id];
    const memberLoves = currentEquity[m.id]?.loves || 0;
    if (r === 3) {
      // Gros bonus si ce membre a besoin de ses plats préférés cette semaine !
      const equityBoost = memberLoves <= minLoves ? 9 : 3.5;
      score += equityBoost;
    } else if (r === 2) {
      score += 2;
    } else if (r === 1) {
      // Malus modéré (un plat adoré par un autre reste possible, mais pas trop souvent)
      score -= 3;
    }
  }

  // Équilibre nutritionnel doux en légumes sur la semaine
  const vScore = estimateVeggieScore(recipe);
  if (veggieStats && veggieStats.plannedCount >= 2 && veggieStats.average < 1.6) {
    if (vScore >= 2) score += 5;
    else if (vScore === 0) score -= 3;
  } else if (vScore >= 2) {
    score += 1.5;
  }

  return score;
}

export function getCandidatesForSlot(slotKey, weekSlots, recipes, families, options = {}) {
  const slotMeta = WEEK_SLOTS_TEMPLATE.find((s) => s.key === slotKey) || { rule: 'semaine' };
  const season = options.season || getCurrentSeason();
  const members = getFamilyMembers(options.familyMembers);

  const usedIds = new Set(
    weekSlots
      .filter((s) => s.key !== slotKey && s.recipeId && !s.specialType)
      .map((s) => s.recipeId)
  );

  // Compter l'usage actuel par famille (hors créneau courant)
  const familyCounts = {};
  const byId = new Map(recipes.map((r) => [r.id, r]));
  for (const s of weekSlots) {
    if (s.key === slotKey || !s.recipeId || s.specialType) continue;
    const rec = byId.get(s.recipeId);
    if (rec?.family) {
      familyCounts[rec.family] = (familyCounts[rec.family] || 0) + 1;
    }
  }
  const familyLimits = new Map(families.map((f) => [f.id, f.default_max_per_week]));

  const mainDishes = recipes.filter((r) => isMainDish(r));

  let pool = mainDishes.filter((r) => {
    if (usedIds.has(r.id)) return false;
    const limit = familyLimits.get(r.family);
    if (limit != null && (familyCounts[r.family] || 0) >= limit) return false;
    return true;
  });

  // Fallback si la liste est courte
  if (pool.length < 3) {
    pool = mainDishes.filter((r) => !usedIds.has(r.id));
  }
  if (pool.length === 0) {
    pool = mainDishes;
  }

  const otherSlots = weekSlots.filter((s) => s.key !== slotKey);
  const equity = computeTasteEquity(otherSlots, recipes, members);
  const veggieStats = computeWeekVeggieStats(otherSlots, recipes);

  return pool
    .map((r) => ({ recipe: r, score: scoreRecipeForEquity(r, slotMeta.rule, season, equity, veggieStats, members) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.recipe);
}

/**
 * Tire au sort les créneaux non verrouillés de la semaine en équilibrant familles + goûts de chacun.
 */
export function drawWeekPlan(currentSlots, recipes, families, { includeDiscovery = false } = {}) {
  const slots = WEEK_SLOTS_TEMPLATE.map((tpl) => {
    const existing = currentSlots.find((s) => s.key === tpl.key);
    if (existing && existing.locked) return { ...existing };
    return {
      key: tpl.key,
      recipeId: existing?.locked ? existing.recipeId : null,
      sideId: existing?.locked ? existing.sideId : null,
      petitChef: existing?.locked ? existing.petitChef : null,
      locked: false,
      specialType: null,
      discoveryRecipe: null,
      note: '',
    };
  });

  // Option : placer 1 case Découverte sur un créneau libre (ex. jeudi soir ou samedi midi)
  let discoverySlotKey = null;
  if (includeDiscovery) {
    const preferred = ['jeu_soir', 'sam_midi', 'mer_soir', 'ven_soir'];
    discoverySlotKey = preferred.find((k) => !slots.find((s) => s.key === k)?.locked) || null;
  }

  const season = getCurrentSeason();
  const existingTitles = new Set(recipes.map((r) => r.title.toLowerCase()));

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot.locked) continue;

    if (slot.key === discoverySlotKey) {
      const discPool = DISCOVERY_CATALOG.filter(
        (d) => !existingTitles.has(d.title.toLowerCase()) && d.seasons.includes(season)
      );
      const chosenDisc = (discPool.length ? discPool : DISCOVERY_CATALOG)[
        Math.floor(Math.random() * (discPool.length ? discPool.length : DISCOVERY_CATALOG.length))
      ];
      slots[i] = {
        ...slot,
        specialType: 'decouverte',
        discoveryRecipe: chosenDisc,
        petitChef: chosenDisc.petit_chef ? (Math.random() > 0.5 ? 'enfant1' : 'enfant2') : null,
      };
      continue;
    }

    const candidates = getCandidatesForSlot(slot.key, slots, recipes, families, { season });
    if (candidates.length > 0) {
      // Choisit parmi les 3 meilleurs scores pour garder de la variété ludique
      const topK = candidates.slice(0, Math.min(3, candidates.length));
      const picked = topK[Math.floor(Math.random() * topK.length)];
      slots[i] = {
        ...slot,
        recipeId: picked.id,
        petitChef: picked.petit_chef && (slot.key === 'mer_midi' || Math.random() < 0.35)
          ? (Math.random() > 0.5 ? 'enfant1' : 'enfant2')
          : null,
      };
    }
  }

  return slots;
}

export function pickGuidedOptions(slotKey, weekSlots, recipes, families, count = 3) {
  const candidates = getCandidatesForSlot(slotKey, weekSlots, recipes, families);
  // Assure si possible des familles différentes parmi les 3 cartes
  const picked = [];
  const usedFam = new Set();
  for (const r of candidates) {
    if (picked.length >= count) break;
    if (!usedFam.has(r.family) || candidates.length <= count) {
      picked.push(r);
      usedFam.add(r.family);
    }
  }
  for (const r of candidates) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.id === r.id)) picked.push(r);
  }
  return picked;
}

/**
 * Recherche « J'ai ça dans mon frigo » dans les recettes familiales ET le catalogue Découverte.
 */
export function matchByIngredients(queryText, familyRecipes) {
  const tokens = queryText
    .toLowerCase()
    .split(/[,;\n+]+|\bet\b/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) return { family: [], discovery: [] };

  const scoreItem = (r) => {
    const haystack = [
      r.title,
      r.notes || '',
      ...(r.ingredients || []).map((i) => i.name),
    ]
      .join(' ')
      .toLowerCase();
    const matched = tokens.filter((tok) => haystack.includes(tok));
    return { recipe: r, matched, count: matched.length };
  };

  const family = familyRecipes
    .map(scoreItem)
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  const existingTitles = new Set(familyRecipes.map((r) => r.title.toLowerCase()));
  const discovery = DISCOVERY_CATALOG
    .filter((d) => !existingTitles.has(d.title.toLowerCase()))
    .map(scoreItem)
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  return { family, discovery };
}

export function guessAisle(name) {
  const n = (name || '').toLowerCase();
  if (/carotte|poireau|courgette|tomate|oignon|salade|pomme|banane|poire|citron|blette|épinard|epinard|potiron|butternut|brocoli|champignon|betterave|légume|fruit|persil|ciboulette|ail|patate/.test(n)) {
    return 'fruits_legumes';
  }
  if (/lait|crème|creme|beurre|fromage|parmesan|comté|comte|chèvre|chevre|mozza|ricotta|œuf|oeuf|yaourt|lardon|jambon|pâte brisée|pâte à pizza|gnocchi/.test(n)) {
    return 'frais';
  }
  if (/poulet|bœuf|boeuf|viande|saumon|truite|poisson|steak|canard|porc|dinde/.test(n)) {
    return 'boucherie_poisson';
  }
  if (/surgelé|surgele|petits pois|glace/.test(n)) {
    return 'surgeles';
  }
  if (/papier|lessive|savon|liquide|éponge|dentifrice|couche|mouchoir/.test(n)) {
    return 'maison_hygiene';
  }
  return 'epicerie';
}

export function guessFamilyAndIcon(title) {
  const t = (title || '').toLowerCase();
  if (/g[âa]teau|tarte aux|clafoutis|crumble|mousse au chocolat|compote|cookie|muffin|brownie|flan|tiramisu|cr[êe]pes? sucr[eé]es?|gaufre|cake sucr[eé]|yaourt maison|fondant au chocolat|riz au lait/.test(t)) {
    return { family: 'crepes_rapides', icon: '🍰', pace: ['rapide'], role: 'dessert' };
  }
  if (/^(?:riz(?:\s+\w+)?|pur[eé]e(?:\s+[\w\s]+)?|semoule|quinoa|boulgour|polenta|haricots verts|pommes de terre|frites)\b/.test(t)) {
    return { family: 'entrees_accompagnements', icon: '🍚', pace: ['rapide'], role: 'accompagnement' };
  }
  if (/carotte râpée|betterave|salade|concombre|radis|avocat|taboul[eé]/.test(t)) {
    return { family: 'entrees_accompagnements', icon: '🥗', pace: ['rapide'], role: 'entree' };
  }
  if (/pâte|pate|tagliatelle|spaghetti|gnocchi|orzo|macaroni|carbonara|pesto/.test(t)) return { family: 'pates', icon: '🍝', pace: ['rapide'] };
  if (/soupe|velouté|veloute|bouillon|potage/.test(t)) return { family: 'soupes', icon: '🥣', pace: ['batch', 'rapide'] };
  if (/raclette|tartiflette|fondue savoyarde|mont d'or|aligot/.test(t)) return { family: 'reconfort_fromage', icon: '🧀', pace: ['weekend'] };
  if (/lasagne|bourguignon|gratin|parmentier|blanquette|mijoté|rôti|roti/.test(t)) return { family: 'mijotes_four', icon: '🍲', pace: ['batch', 'weekend'] };
  if (/crêpe|crepe|galette|croque|pizza|quiche|tarte|omelette|quesadilla|tartine/.test(t)) return { family: 'crepes_rapides', icon: '🥞', pace: ['rapide'] };
  if (/bibimbap|fajita|nem|samoussa|curry|dahl|wok|chili|riz sauté|couscous|tajine|ramen|pad thai/.test(t)) return { family: 'monde_composer', icon: '🌍', pace: ['rapide'] };
  if (/poireau|épinard|epinard|courgette|haricot|légume|ratatouille|brocoli/.test(t)) return { family: 'legumes_cuisines', icon: '🥬', pace: ['rapide'] };
  return { family: 'crepes_rapides', icon: '🍽️', pace: ['rapide'] };
}

/**
 * Découpe une dictée vocale en rafale en plusieurs idées de repas propres.
 */
export function parseVoiceBatch(transcript) {
  if (!transcript || !transcript.trim()) return [];
  const rawParts = transcript
    .split(/[.!?\n;•]+|,/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  return rawParts.map((raw) => {
    const clean = raw
      .replace(/^(ajouter|ajoute|nouvelle idée de repas|idée de repas|repas)\s*:?\s*/i, '')
      .trim();
    if (!clean) return null;
    const title = clean.charAt(0).toUpperCase() + clean.slice(1);
    const guessed = guessFamilyAndIcon(title);
    const readyMade = isReadyMadeMeal(title);
    return {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      family: guessed.family,
      role: guessed.role || 'plat',
      icon: readyMade ? '🍱' : guessed.icon,
      pace: readyMade ? ['rapide'] : guessed.pace,
      servings: 4,
      seasons: ['hiver', 'printemps', 'ete', 'automne'],
      petit_chef: false,
      diet: 'flexible',
      readyMade,
      ingredientsSource: readyMade ? 'plat_tout_fait' : null,
      status: readyMade ? 'complete' : 'a_completer',
      ingredients: readyMade ? buildReadyMadeIngredient(title) : [],
      photos: [],
      source_url: null,
      ratings: createEmptyRatings(),
      notes: '',
    };
  }).filter(Boolean);
}

/**
 * Génère les articles de courses à partir des 10 créneaux validés :
 * - additionne les doublons
 * - recalcule les quantités selon le nombre de convives du créneau
 * - inclut variantes (famille ou Parents/Enfants), accompagnement, entrée et dessert.
 */
export function generateShoppingFromWeek(weekSlots, recipes) {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const aggregated = new Map();

  const pushIngredient = (ing, mealLabel, ratio = 1) => {
    const key = (ing?.name || '').trim().toLowerCase();
    if (!key) return;
    const scaledQty = scaleQuantity(ing.qty || '', ratio);
    if (aggregated.has(key)) {
      const cur = aggregated.get(key);
      const q1 = parseFloat(String(cur.qty || '').replace(',', '.'));
      const q2 = parseFloat(String(scaledQty || '').replace(',', '.'));
      if (!Number.isNaN(q1) && !Number.isNaN(q2) && (cur.unit || '') === (ing.unit || '')) {
        const sum = q1 + q2;
        cur.qty = sum >= 10 ? String(Math.round(sum)) : String(Number(sum.toFixed(2))).replace('.', ',');
      } else if (scaledQty && !cur.qty) {
        cur.qty = scaledQty;
      }
      if (mealLabel && !cur.fromMeals.includes(mealLabel)) cur.fromMeals.push(mealLabel);
    } else {
      aggregated.set(key, {
        id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: ing.name.trim(),
        qty: scaledQty,
        unit: ing.unit || '',
        aisle: ing.aisle || guessAisle(ing.name),
        checked: false,
        inPantry: false,
        fromMeals: mealLabel ? [mealLabel] : [],
        productUrl: '',
        updatedAt: Date.now(),
      });
    }
  };

  const collectFromRecipe = (rec, servingsOverride = null, labelPrefix = '') => {
    if (!rec) return;
    const baseServings = Number(rec.servings) || 4;
    const targetServings = Number(servingsOverride) || baseServings;
    const ratio = baseServings > 0 ? targetServings / baseServings : 1;
    const mealLabel = labelPrefix || rec.title;

    if (rec.ingredients && rec.ingredients.length > 0) {
      for (const ing of rec.ingredients) {
        pushIngredient(ing, mealLabel, ratio);
      }
    } else {
      const key = `ingrédients pour ${rec.title.toLowerCase()}`;
      if (!aggregated.has(key)) {
        aggregated.set(key, {
          id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: `Ingrédients : ${rec.title}`,
          qty: '',
          unit: '',
          aisle: 'autres',
          checked: false,
          inPantry: false,
          fromMeals: [mealLabel],
          productUrl: '',
          updatedAt: Date.now(),
        });
      }
    }
  };

  for (const slot of weekSlots) {
    const slotServings = slot.servingsOverride || null;
    let mainRec = null;
    if (slot.specialType === 'decouverte' && slot.discoveryRecipe) {
      mainRec = slot.discoveryRecipe;
      collectFromRecipe(mainRec, slotServings);
    } else if (!slot.specialType && slot.recipeId) {
      mainRec = byId.get(slot.recipeId);
      collectFromRecipe(mainRec, slotServings);
    }

    // Variantes choisies sur le créneau (famille ou Parents + Enfants)
    if (mainRec) {
      const selVars = getSlotSelectedVariants(mainRec, slot);
      const isSplitTwo = selVars.mode === 'split' && selVars.activeList.length === 2;
      for (const v of selVars.activeList) {
        const varRatio = isSplitTwo ? 0.5 : 1;
        const varLabel = `${mainRec.title} (${v.label})`;
        for (const ing of v.extraIngredients || []) {
          pushIngredient(ing, varLabel, varRatio);
        }
        if (v.linkedRecipeId) {
          const linked = byId.get(v.linkedRecipeId);
          if (linked) {
            const linkedTarget = isSplitTwo
              ? Math.max(2, Math.round(((slotServings || mainRec.servings || 4) / 2)))
              : slotServings;
            collectFromRecipe(linked, linkedTarget, varLabel);
          }
        }
      }
    }

    if (slot.sideId) collectFromRecipe(byId.get(slot.sideId), slotServings);
    if (slot.starterId) collectFromRecipe(byId.get(slot.starterId), slotServings);
    if (slot.dessertId) collectFromRecipe(byId.get(slot.dessertId), slotServings);
  }

  return Array.from(aggregated.values());
}

export function getRetailerSearchUrl(retailer, itemName) {
  const q = encodeURIComponent(itemName);
  if (retailer === 'carrefour') return `https://www.carrefour.fr/s?q=${q}`;
  if (retailer === 'leclerc') return `https://www.e.leclerc/recherche?q=${q}`;
  return `https://www.coursesu.com/recherche?q=${q}`;
}

/**
 * Compresse une photo prise depuis le Pixel (ou un fichier livre de recettes) en JPEG léger.
 */
export function compressImageFile(file, maxDim = 960, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture photo impossible'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* --- Audio doux pour la Grande Roue (Web Audio API + SpeechSynthesis FR) --- */

let audioCtx = null;
function getAudioCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  return audioCtx;
}

export function playWheelWinChime() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // Do-Mi-Sol-Do doux
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.09;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {
    // Ignore si audio bloqué
  }
}

export function speakMealFrench(text) {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    u.rate = 0.96;
    u.pitch = 1.08;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore
  }
}
