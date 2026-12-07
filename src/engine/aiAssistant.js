import { guessAisle, guessFamilyAndIcon } from './mealEngine';

const GEMINI_FLASH_CANDIDATES = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
];

const cachedWorkingModelByKey = new Map();

function extractJsonFromText(text) {
  if (!text) throw new Error('Réponse IA vide.');
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.search(/[{[]/);
  const end = Math.max(cleaned.lastIndexOf('}'), cleaned.lastIndexOf(']'));
  if (start === -1 || end === -1) {
    throw new Error("Impossible d'analyser le JSON retourné par l'IA.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

function isModelRetryableError(status, errText = '') {
  const lower = String(errText || '').toLowerCase();
  if (status === 404 || status === 429 || status === 503) return true;
  if (
    lower.includes('no longer available') ||
    lower.includes('not found') ||
    lower.includes('deprecated') ||
    lower.includes('not supported') ||
    lower.includes('model') && (status === 400 || status === 403)
  ) {
    return true;
  }
  return false;
}

async function discoverFlashModelsForKey(trimmedKey) {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(trimmedKey)}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list = (data.models || [])
      .filter((m) => {
        const name = String(m.name || '').toLowerCase();
        const methods = m.supportedGenerationMethods || [];
        return (
          methods.includes('generateContent') &&
          name.includes('gemini') &&
          name.includes('flash') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !name.includes('audio') &&
          !name.includes('embedding') &&
          !name.includes('live')
        );
      })
      .map((m) => String(m.name).replace(/^models\//, ''))
      .sort()
      .reverse();
    return list;
  } catch {
    return [];
  }
}

async function invokeGeminiModel(trimmedKey, modelId, parts, temperature) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, status: res.status, errText };
  }
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { ok: true, json: extractJsonFromText(text), modelId };
}

export async function callGeminiJson(apiKey, parts, { temperature = 0.2 } = {}) {
  const trimmedKey = String(apiKey || '').trim();
  if (!trimmedKey) {
    throw new Error(
      "Ajoutez votre clé gratuite Google AI Studio (Gemini) dans ⚙️ Réglages pour utiliser l'OCR photo et les suggestions IA."
    );
  }

  const keyFingerprint = trimmedKey.slice(-8);
  const cached = cachedWorkingModelByKey.get(keyFingerprint);
  const tried = new Set();
  const ordered = cached
    ? [cached, ...GEMINI_FLASH_CANDIDATES.filter((m) => m !== cached)]
    : [...GEMINI_FLASH_CANDIDATES];

  let lastStatus = 0;
  let lastErr = '';

  const tryList = async (models) => {
    for (const modelId of models) {
      if (tried.has(modelId)) continue;
      tried.add(modelId);
      const result = await invokeGeminiModel(trimmedKey, modelId, parts, temperature);
      if (result.ok) {
        cachedWorkingModelByKey.set(keyFingerprint, modelId);
        return result.json;
      }
      lastStatus = result.status;
      lastErr = result.errText;
      if (!isModelRetryableError(result.status, result.errText)) {
        break;
      }
    }
    return null;
  };

  const firstPass = await tryList(ordered);
  if (firstPass !== null) return firstPass;

  // Ultime filet de sécurité : interroge la liste des modèles actifs de cette clé
  if (isModelRetryableError(lastStatus, lastErr)) {
    const discovered = await discoverFlashModelsForKey(trimmedKey);
    const secondPass = await tryList(discovered);
    if (secondPass !== null) return secondPass;
  }

  if (lastStatus === 400 || lastStatus === 403) {
    throw new Error('Clé Gemini invalide ou non autorisée. Vérifiez-la dans ⚙️ Réglages.');
  }
  if (lastStatus === 429) {
    throw new Error('Limite gratuite temporaire atteinte — réessayez dans quelques secondes.');
  }
  throw new Error(`Erreur Gemini (${lastStatus || 'réseau'}) : ${String(lastErr).slice(0, 140)}`);
}

export async function testGeminiKey(apiKey) {
  const trimmedKey = String(apiKey || '').trim();
  if (!trimmedKey) throw new Error('Collez d’abord votre clé API Gemini.');
  await callGeminiJson(trimmedKey, [{ text: 'Renvoie uniquement {"ok": true}' }], { temperature: 0 });
  return cachedWorkingModelByKey.get(trimmedKey.slice(-8)) || 'gemini-flash';
}

async function callGemini(apiKey, parts) {
  return callGeminiJson(apiKey, parts, { temperature: 0.2 });
}

function normalizeIngredients(rawList = []) {
  const validAisles = new Set([
    'fruits_legumes',
    'frais',
    'boucherie_poisson',
    'epicerie',
    'surgeles',
    'maison_hygiene',
    'autres',
  ]);
  return (Array.isArray(rawList) ? rawList : [])
    .map((item) => {
      if (typeof item === 'string') {
        return { name: item.trim(), qty: '', unit: '', aisle: guessAisle(item) };
      }
      const name = String(item?.name || '').trim();
      if (!name) return null;
      const aisle = validAisles.has(item.aisle) ? item.aisle : guessAisle(name);
      return {
        name,
        qty: item.qty != null ? String(item.qty).trim() : '',
        unit: item.unit != null ? String(item.unit).trim() : '',
        aisle,
      };
    })
    .filter(Boolean);
}

/**
 * OCR IA d'une photo de recette (livre, magazine, fiche papier) :
 * garde la photo jointe ET extrait titre, ingrédients structurés et résumé des étapes !
 */
export async function ocrRecipePhoto(apiKey, dataUrl) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Format image non pris en charge pour OCR.');
  const [, mimeType, base64Data] = match;

  const prompt = `Tu es un assistant cuisine français pour une famille (2 adultes, 2 enfants).
Lis cette photo de recette (OCR) et renvoie UNIQUEMENT un objet JSON valide avec ces champs :
{
  "title": "Titre exact de la recette en français",
  "prepTime": "Temps de préparation court (ex: 15 min) ou chaîne vide si non indiqué",
  "cookTime": "Temps de cuisson court (ex: 25 min) ou chaîne vide si non indiqué",
  "ingredients": [
    { "name": "Nom ingrédient", "qty": "200", "unit": "g", "aisle": "fruits_legumes|frais|boucherie_poisson|epicerie|surgeles|maison_hygiene|autres" }
  ],
  "notes": "UNIQUEMENT les étapes de réalisation, 1 étape par ligne, SANS mentionner les temps de préparation ou cuisson en ligne dédiée",
  "pace": ["rapide" et/ou "batch" et/ou "weekend"],
  "petit_chef": true ou false
}`;

  const parsed = await callGemini(apiKey, [
    { text: prompt },
    { inline_data: { mime_type: mimeType, data: base64Data } },
  ]);

  const title = String(parsed.title || '').trim();
  const guessed = guessFamilyAndIcon(title);
  return {
    title: title || undefined,
    family: guessed.family,
    icon: guessed.icon,
    prepTime: String(parsed.prepTime || '').trim(),
    cookTime: String(parsed.cookTime || '').trim(),
    ingredients: normalizeIngredients(parsed.ingredients),
    notes: String(parsed.notes || '').trim(),
    pace: Array.isArray(parsed.pace) && parsed.pace.length ? parsed.pace : guessed.pace,
    petit_chef: typeof parsed.petit_chef === 'boolean' ? parsed.petit_chef : undefined,
  };
}

/**
 * OCR IA d'une photo de facture ou document administratif :
 * extrait fournisseur, montant (€) et date limite de paiement tout en gardant la photo jointe !
 */
export async function ocrBillPhoto(apiKey, dataUrl) {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) throw new Error('Format image non pris en charge.');
  const [, mimeType, base64Data] = match;

  const prompt = `Lis cette photo de facture, devis ou document français et renvoie UNIQUEMENT un objet JSON valide :
{
  "supplier": "Nom du fournisseur / organisme (ex. EDF, Eau, Crèche, Artisan…)",
  "amount": "Montant TTC en nombre décimal sans symbole (ex. 142.50) ou chaîne vide si absent",
  "dueDate": "Date limite / échéance lisible (ex. avant le 15/12/2026) ou chaîne vide",
  "summary": "Résumé court en 1 ligne (ex. Facture électricité novembre)"
}`;

  const parsed = await callGemini(apiKey, [
    { text: prompt },
    { inline_data: { mime_type: mimeType, data: base64Data } },
  ]);

  const supplier = String(parsed.supplier || '').trim();
  const amount = parsed.amount != null ? String(parsed.amount).replace(',', '.').replace(/[^0-9.]/g, '') : '';
  const dueDate = String(parsed.dueDate || '').trim();
  const summary = String(parsed.summary || '').trim();
  const title = [supplier || summary || 'Facture photo', amount ? `${amount} €` : ''].filter(Boolean).join(' — ');
  const detail = [dueDate ? `Échéance : ${dueDate}` : '', summary && supplier ? summary : ''].filter(Boolean).join(' · ');

  return { title, detail, amount, dueDate, supplier };
}

/**
 * Pré-remplit automatiquement les ingrédients à partir du consensus des recettes françaises
 * les mieux notées (style Marmiton 4,8★+), calibrées pour 2 adultes + 2 enfants,
 * AVEC 2 variantes :
 * - `ingredients` : Recette de base (simple, rapide, efficace en semaine)
 * - `enhancedVariant` : Recette améliorée / gourmande (astuce + 2–3 ingrédients bonus)
 */
export async function prefillIngredientsBatch(apiKey, recipesList) {
  if (!recipesList || recipesList.length === 0) return {};

  const simplified = recipesList.map((r) => ({
    id: r.id,
    title: r.title,
    notes: r.notes || '',
  }));

  const prompt = `Tu es un chef familial français. Pour chaque plat ci-dessous, appuie-toi sur les recettes françaises les mieux notées (type Marmiton 4.8★+, classiques approuvées en famille) calibrées pour 4 personnes (2 adultes + 2 enfants, sans sel/poivre/eau).
Pour CHAQUE plat, renvoie DEUX variantes dans le JSON :
1) "ingredients" : la **Recette de base** (simple, rapide, efficace pour un soir de semaine).
2) "enhancedVariant" : la **Recette améliorée / gourmande** (un titre court + 1 astuce de chef + 2 à 3 ingrédients bonus optionnels).

Renvoie UNIQUEMENT un objet JSON valide :
{
  "results": [
    {
      "id": "id-de-la-recette",
      "ingredients": [
        { "name": "Carottes", "qty": "4", "unit": "pièces", "aisle": "fruits_legumes" }
      ],
      "enhancedVariant": {
        "label": "Version rôtie & noisettes",
        "tip": "Rôtir les légumes 20 min au four avant de mixer, puis parsemer de noisettes torréfiées.",
        "extraIngredients": [
          { "name": "Noisettes concassées", "qty": "40", "unit": "g", "aisle": "epicerie" }
        ]
      }
    }
  ]
}
Rayons autorisés : fruits_legumes, frais, boucherie_poisson, epicerie, surgeles, maison_hygiene, autres.

Recettes à compléter :
${JSON.stringify(simplified, null, 2)}`;

  const parsed = await callGemini(apiKey, [{ text: prompt }]);
  const map = {};
  for (const row of parsed.results || []) {
    if (!row?.id) continue;
    const baseIngs = normalizeIngredients(row.ingredients);
    const enh = row.enhancedVariant
      ? {
          label: String(row.enhancedVariant.label || 'Version améliorée').trim(),
          tip: String(row.enhancedVariant.tip || '').trim(),
          extraIngredients: normalizeIngredients(row.enhancedVariant.extraIngredients),
        }
      : null;
    map[row.id] = { ingredients: baseIngs, enhancedVariant: enh };
  }
  return map;
}

/**
 * Extrait une recette structurée à partir d'un texte brut collé (Marmiton, 750g, blog…).
 */
export async function parseRecipeTextWithAi(apiKey, rawText, sourceUrl = '') {
  const prompt = `Tu es un assistant cuisine français. Extrais la recette du texte suivant en JSON valide uniquement :
{
  "title": "Titre du plat",
  "prepTime": "Temps de préparation court (ex: 15 min) ou chaîne vide si absent",
  "cookTime": "Temps de cuisson court (ex: 25 min) ou chaîne vide si absent",
  "ingredients": [
    { "name": "Nom ingrédient", "qty": "250", "unit": "g", "aisle": "fruits_legumes|frais|boucherie_poisson|epicerie|surgeles|maison_hygiene|autres" }
  ],
  "notes": "UNIQUEMENT les étapes de réalisation, 1 étape par ligne, SANS ligne Préparation/Cuisson/Temps",
  "pace": ["rapide" | "batch" | "weekend"],
  "petit_chef": true ou false
}
URL d'origine : ${sourceUrl}
Texte :
${rawText.slice(0, 12000)}`;

  const parsed = await callGemini(apiKey, [{ text: prompt }]);
  const title = String(parsed.title || '').trim();
  const guessed = guessFamilyAndIcon(title);
  return {
    title,
    family: guessed.family,
    icon: guessed.icon,
    prepTime: String(parsed.prepTime || '').trim(),
    cookTime: String(parsed.cookTime || '').trim(),
    ingredients: normalizeIngredients(parsed.ingredients),
    notes: String(parsed.notes || '').trim(),
    pace: Array.isArray(parsed.pace) && parsed.pace.length ? parsed.pace : guessed.pace,
    petit_chef: Boolean(parsed.petit_chef),
  };
}
