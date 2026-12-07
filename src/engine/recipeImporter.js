import { guessAisle, guessFamilyAndIcon } from './mealEngine';
import { parseRecipeTextWithAi } from './aiAssistant';

const UNIT_PATTERN =
  /^(kg|g|gr|mg|l|dl|cl|ml|c\.?\s*à\s*s\.?|c\.?\s*à\s*c\.?|cuillères?\s+à\s+soupe|cuillères?\s+à\s+café|sachets?|boîtes?|boites?|tranches?|gousses?|brins?|bouquets?|pincées?|pincees?|verres?|pots?|rouleaux?|boules?|barquettes?|paquets?|pièces?|pieces?|bouteilles?)\b/i;

/**
 * Parse une ligne d'ingrédient en français (ex. "400 g de tagliatelles", "2 poireaux", "1 pot de crème fraîche")
 * en objet structuré { name, qty, unit, aisle }.
 */
export function parseFrenchIngredientLine(rawLine) {
  let line = String(rawLine || '')
    .replace(/^[-•*▪◦\d+.)]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!line || line.length < 2) return null;

  let qty = '';
  let unit = '';

  // Quantité en début de ligne (ex. "250", "1/2", "1,5", "2 à 3")
  const qtyMatch = line.match(/^(\d+(?:[.,/]\d+)?(?:\s*(?:à|-)\s*\d+)?)\s*(.*)$/);
  if (qtyMatch) {
    qty = qtyMatch[1].replace(',', '.').trim();
    line = qtyMatch[2].trim();

    const unitMatch = line.match(UNIT_PATTERN);
    if (unitMatch) {
      unit = unitMatch[1].trim();
      line = line.slice(unitMatch[0].length).trim();
    }
  }

  // Nettoie "de ", "d'", "du ", "des " en tête du nom
  line = line.replace(/^(?:de\s+la\s+|de\s+l['’]|des\s+|du\s+|de\s+|d['’])/i, '').trim();
  if (!line) return null;

  const name = line.charAt(0).toUpperCase() + line.slice(1);
  return {
    name,
    qty,
    unit,
    aisle: guessAisle(name),
  };
}

/**
 * Parse un bloc de lignes d'ingrédients collé (depuis Marmiton, Google Lens, un mail…).
 */
export function parseIngredientBlock(text) {
  return String(text || '')
    .split(/\n|;/)
    .map(parseFrenchIngredientLine)
    .filter(Boolean);
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  const el = typeof document !== 'undefined' ? document.createElement('textarea') : null;
  if (el) {
    el.innerHTML = str;
    return el.value;
  }
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function findRecipeNode(node) {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findRecipeNode(item);
      if (found) return found;
    }
    return null;
  }
  const type = node['@type'];
  const isRecipe =
    type === 'Recipe' ||
    (Array.isArray(type) && type.includes('Recipe'));
  if (isRecipe) return node;
  if (node['@graph']) return findRecipeNode(node['@graph']);
  return null;
}

function parseIsoDurationMinutes(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const h = Number(iso.match(/(\d+)H/i)?.[1] || 0);
  const m = Number(iso.match(/(\d+)M/i)?.[1] || 0);
  const total = h * 60 + m;
  return total > 0 ? total : null;
}

function extractInstructionsSummary(instructions) {
  if (!instructions) return '';
  if (typeof instructions === 'string') return decodeHtmlEntities(instructions).slice(0, 420);
  if (Array.isArray(instructions)) {
    const steps = instructions
      .map((step, i) => {
        if (typeof step === 'string') return `${i + 1}. ${decodeHtmlEntities(step)}`;
        if (step?.text) return `${i + 1}. ${decodeHtmlEntities(step.text)}`;
        if (Array.isArray(step?.itemListElement)) {
          return step.itemListElement.map((s) => decodeHtmlEntities(s?.text || '')).join(' ');
        }
        return '';
      })
      .filter(Boolean);
    return steps.join('\n').slice(0, 500);
  }
  return '';
}

function formatMinutesLabel(min) {
  if (!min || min <= 0) return '';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rem = min % 60;
  return rem > 0 ? `${h} h ${rem}` : `${h} h`;
}

function extractRecipeFromHtml(html, url) {
  const scripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    try {
      const json = JSON.parse(m[1].trim());
      const node = findRecipeNode(json);
      if (!node) continue;

      const title = decodeHtmlEntities(node.name || '').trim();
      const rawIngs = Array.isArray(node.recipeIngredient) ? node.recipeIngredient : [];
      const ingredients = rawIngs
        .map((l) => parseFrenchIngredientLine(decodeHtmlEntities(l)))
        .filter(Boolean);

      const prepMin = parseIsoDurationMinutes(node.prepTime) || 0;
      const cookMin = parseIsoDurationMinutes(node.cookTime) || 0;
      const totalMin = parseIsoDurationMinutes(node.totalTime) || prepMin + cookMin;

      const guessed = guessFamilyAndIcon(title);
      const pace = totalMin > 0 && totalMin <= 25 ? ['rapide'] : totalMin >= 50 ? ['batch', 'weekend'] : guessed.pace;
      const stepsSummary = extractInstructionsSummary(node.recipeInstructions);

      return {
        title: title || 'Recette importée',
        family: guessed.family,
        role: guessed.role || 'plat',
        icon: guessed.icon,
        pace,
        prepTime: formatMinutesLabel(prepMin),
        cookTime: formatMinutesLabel(cookMin),
        ingredients,
        notes: stepsSummary.trim(),
        source_url: url,
      };
    } catch {
      // Continuer vers le bloc JSON-LD suivant
    }
  }
  return null;
}

async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Importe une recette depuis une URL (Marmiton, 750g, CuisineAZ, blogs…) :
 * 1) Tente la lecture JSON-LD schema.org/Recipe (zéro clé IA nécessaire)
 * 2) Sinon tente via lecteur texte + Gemini Flash si configuré
 */
export async function importRecipeFromUrl(url, geminiApiKey = '') {
  const cleanUrl = String(url || '').trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error("L'adresse doit commencer par https:// (ex. https://www.marmiton.org/...)");
  }

  let html = '';
  try {
    const res = await fetchWithTimeout(
      `https://api.allorigins.win/raw?url=${encodeURIComponent(cleanUrl)}`,
      10000
    );
    if (res.ok) html = await res.text();
  } catch {
    // Fallback lecteur texte ci-dessous
  }

  if (html) {
    const fromSchema = extractRecipeFromHtml(html, cleanUrl);
    if (fromSchema && (fromSchema.ingredients.length > 0 || fromSchema.title)) {
      return fromSchema;
    }
  }

  // Fallback 2 : Jina Reader (texte propre de la page) + parsing
  let pageText = '';
  try {
    const res = await fetchWithTimeout(`https://r.jina.ai/${cleanUrl}`, 12000);
    if (res.ok) pageText = await res.text();
  } catch {
    // Ignore
  }

  if (pageText && geminiApiKey?.trim()) {
    const parsed = await parseRecipeTextWithAi(geminiApiKey, pageText, cleanUrl);
    return { ...parsed, source_url: cleanUrl };
  }

  if (pageText) {
    // Extraction heuristique basique du titre si pas de clé Gemini
    const titleMatch = pageText.match(/^Title:\s*(.+)$/m) || pageText.match(/^#\s+(.+)$/m);
    const title = titleMatch ? titleMatch[1].replace(/\s*[-|].*$/, '').trim() : 'Recette importée';
    const guessed = guessFamilyAndIcon(title);
    return {
      title,
      family: guessed.family,
      role: guessed.role || 'plat',
      icon: guessed.icon,
      pace: guessed.pace,
      ingredients: [],
      notes: 'Lien récupéré — collez la liste des ingrédients ou ajoutez votre clé Gemini gratuite pour l’extraction auto.',
      source_url: cleanUrl,
    };
  }

  throw new Error(
    "Ce site bloque l'accès automatique direct. Copiez les ingrédients depuis Chrome et utilisez « Coller des ingrédients » !"
  );
}
