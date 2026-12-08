import {
  FAMILY_MEMBERS,
  formatKidsNames,
  formatMemberLabel,
  getFamilyMembers,
  getKidsMembers,
  getParentsMembers,
} from '../data/initialState';
import { callGeminiJson } from './aiAssistant';
import { guessAisle } from './mealEngine';

export const CAPTURE_TARGETS = [
  { id: 'custom_folder', label: 'Dossier perso (Factures, Ordonnances, Jardin…)', icon: '📁' },
  { id: 'personal_memo', label: 'Mémo individuel (Parent 1 / Parent 2)', icon: '🗂️' },
  { id: 'medication', label: 'Rappel médicament / traitement', icon: '💊' },
  { id: 'media', label: 'Film, Série, Jeu vidéo ou Société', icon: '🎬' },
  { id: 'book', label: 'Livre conseillé', icon: '📚' },
  { id: 'recipe_habituelle', label: 'Recette habituelle', icon: '🏠' },
  { id: 'recipe_a_tester', label: 'Nouvelle recette à tester', icon: '🧪' },
  { id: 'shopping_food', label: 'Courses alimentaires', icon: '🛒' },
  { id: 'shopping_nonfood', label: 'Courses non alimentaires', icon: '🧼' },
  { id: 'chantier_shopping', label: 'Courses Chantier', icon: '🏗️' },
  { id: 'chantier_todo', label: 'To-Do Chantier', icon: '📋' },
  { id: 'outing', label: 'Sortie enfants', icon: '🎈' },
  { id: 'appointment', label: 'RDV familial', icon: '📅' },
  { id: 'quote', label: 'Pépite des enfants', icon: '💬' },
  { id: 'note', label: 'Note maison', icon: '📝' },
];

function capFirst(s) {
  const clean = String(s || '').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : '';
}

function normSearch(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function findMentionedMember(text, members) {
  const hay = normSearch(text);
  for (const m of members) {
    const token = normSearch(m?.name || '').trim();
    if (token.length >= 2 && hay.includes(token)) {
      return m;
    }
  }
  return null;
}

export function guessFolderIcon(folderName) {
  const t = String(folderName || '').toLowerCase();
  if (/facture|payer|banque|impôt|impot|argent|devis|remboursement|mutuelle/.test(t)) return '💶';
  if (/voiture|auto|garage|vélo|velo/.test(t)) return '🚗';
  if (/cadeau|noël|noel|anniversaire/.test(t)) return '🎁';
  if (/santé|sante|médecin|medecin|ordonnance|pharmacie/.test(t)) return '💊';
  if (/vacance|valise|voyage|week-end/.test(t)) return '🎒';
  if (/école|ecole|administratif|papier|dossier/.test(t)) return '📄';
  if (/jardin|plante|potager/.test(t)) return '🌱';
  return '📁';
}

function guessChantierCategory(text) {
  const t = text.toLowerCase();
  if (/bois|mdf|médium|medium|meuble|planche|étagère|etagere|placard|parquet|bardage|porte/.test(t)) {
    return 'bois_amenagement';
  }
  if (/plomb|lavabo|chauffage|carrelage|cuisine|robinet|tuyau|radiateur|wc|toilette|douche|évier|evier/.test(t)) {
    return 'plomberie_chauffage';
  }
  if (/électr|electr|prise|interrupteur|lampe|spot|peinture|enduit de finition|plinthe|joint/.test(t)) {
    return 'electricite_finitions';
  }
  return 'gros_oeuvre';
}

function guessRdvTheme(text, kids = []) {
  const t = text.toLowerCase();
  if (/médecin|medecin|docteur|pédiatre|pediatre|dentiste|ophtalmo|ostéo|osteo|vaccin|kiné|kine|pharmacie|rdv santé/.test(t)) {
    return 'medecin';
  }
  if (/repas de famille|dîner chez|diner chez|anniversaire|mamie|papi|parents|cousin|invité|invite|apéro|apero/.test(t)) {
    return 'famille';
  }
  if (/école|ecole|crèche|creche|maîtresse|maitresse|piscine|sport|judo|danse|spectacle|enfant/.test(t) || findMentionedMember(text, kids)) {
    return 'enfants';
  }
  if (/chantier|artisan|plombier|électricien|electricien|livraison|architecte|devis/.test(t)) {
    return 'maison';
  }
  return 'autre';
}

/**
 * Analyse locale instantanée (fonctionne 100 % hors-ligne sans clé IA !),
 * reconnaît les dossiers personnalisés existants ET la création de nouveaux dossiers à la volée.
 */
export function classifyLocalCapture(rawText, existingFolders = [], familyMembers = FAMILY_MEMBERS) {
  const raw = String(rawText || '').trim();
  if (!raw) return [];

  const members = getFamilyMembers(familyMembers);
  const kids = getKidsMembers(members);
  const kidsLabel = formatKidsNames(members);
  const defaultMedPerson = kids[kids.length - 1]?.name || members[0]?.name || 'Enfant';

  const segments = raw
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);

  return segments.map((seg, idx) => {
    const lower = seg.toLowerCase();
    const id = `cap-${Date.now()}-${idx}`;

    // 0a. Création / ajout explicite dans un dossier personnalisé ("Nouveau dossier X : ...", "Dossier X : ...")
    const folderExplicit = seg.match(/^(?:nouveau\s+)?dossier\s+([^:]+)\s*:\s*(.+)$/i);
    if (folderExplicit) {
      const folderName = capFirst(folderExplicit[1]);
      return {
        id,
        target: 'custom_folder',
        title: capFirst(folderExplicit[2]),
        meta: { folderName, folderIcon: guessFolderIcon(folderName), detail: '' },
      };
    }

    // 0b. Facture à payer (reconnu automatiquement !)
    const billMatch = seg.match(/^factures?(?:\s+à\s+payer|\s+a\s+payer)?\s*:?\s*(.+)$/i);
    if (billMatch) {
      return {
        id,
        target: 'custom_folder',
        title: capFirst(billMatch[1]),
        meta: { folderName: 'Factures à payer', folderIcon: '💶', detail: '' },
      };
    }

    // 0b2. Ordonnance (rangée directement dans Ordonnances & Santé !)
    const ordoMatch = seg.match(/^ordonnances?\s*:?\s*(.+)$/i);
    if (ordoMatch) {
      return {
        id,
        target: 'custom_folder',
        title: capFirst(ordoMatch[1]),
        meta: { folderName: 'Ordonnances & Santé', folderIcon: '💊', detail: '' },
      };
    }

    // 0b3. Médicament / traitement ("Médicament : Sirop matin et soir")
    const medMatch = seg.match(/^(?:médicaments?|medicaments?|traitement|antibio|sirop)\s*:?\s*(.+)$/i);
    if (medMatch) {
      const matchedMember = findMentionedMember(seg, members);
      const person = matchedMember?.name || defaultMedPerson;
      const times = [];
      if (/matin/i.test(seg)) times.push('matin');
      if (/midi/i.test(seg)) times.push('midi');
      if (/soir/i.test(seg)) times.push('soir');
      return {
        id,
        target: 'medication',
        title: capFirst(medMatch[1]),
        meta: { person, times: times.length > 0 ? times : ['matin', 'soir'], dosage: '' },
      };
    }

    // 0b4. Jardin / potager ("Jardin : acheter du terreau", "Potager : planter tomates")
    const gardenMatch = seg.match(/^(?:jardin|potager)\s*:?\s*(.+)$/i);
    if (gardenMatch) {
      return {
        id,
        target: 'custom_folder',
        title: capFirst(gardenMatch[1]),
        meta: { folderName: 'Jardin (À faire & Achats)', folderIcon: '🌱', detail: '' },
      };
    }

    // 0b-bis. Pépite des enfants ("Pépite : ...", "Petit mot : ...")
    const quoteMatch = seg.match(/^(?:pépite|pepite|petit mot|phrase)(?:\s+de\s+([^:]+))?\s*:?\s*(.+)$/i);
    if (quoteMatch) {
      const mentionedKid = findMentionedMember(quoteMatch[1] || seg, kids);
      const kid = mentionedKid?.name || (quoteMatch[1] ? capFirst(quoteMatch[1]) : kidsLabel);
      return {
        id,
        target: 'quote',
        title: capFirst(quoteMatch[2]),
        meta: { child: kid },
      };
    }

    // 0b-ter. Mémo personnel d'un parent ("Mémo <PrénomParent> travail : ...", "Mémo papa perso : ...")
    const memoPrefixMatch = seg.match(/^(?:mémo|memo)\s+([^:]+?)\s*:\s*(.+)$/i);
    if (memoPrefixMatch) {
      const parents = getParentsMembers(members);
      const headerTxt = memoPrefixMatch[1].trim();
      const matchedParent = findMentionedMember(headerTxt, parents);
      if (matchedParent) {
        const cleanedSub = headerTxt
          .replace(new RegExp(matchedParent.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
          .trim();
        const folderName = capFirst(cleanedSub || 'Perso');
        return {
          id,
          target: 'personal_memo',
          title: capFirst(memoPrefixMatch[2]),
          meta: {
            ownerId: matchedParent.id,
            folderName,
            folderIcon: /travail|boulot|pro/i.test(folderName) ? '💼' : guessFolderIcon(folderName),
          },
        };
      }
    }

    // 0c. Correspondance avec un dossier personnalisé déjà existant (ex. "Voiture : vidange")
    for (const f of existingFolders) {
      if (!f?.name) continue;
      const escaped = f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`^${escaped}\\s*:?\\s*(.+)$`, 'i');
      const m = seg.match(re);
      if (m && m[1].trim()) {
        return {
          id,
          target: 'custom_folder',
          title: capFirst(m[1]),
          meta: { folderName: f.name, folderIcon: f.icon || guessFolderIcon(f.name), detail: '' },
        };
      }
    }

    // 1a. Jeu vidéo / Jeu de société
    const gameMatch = seg.match(
      /^(?:jeux?\s+vid[eé]os?|jeux?\s+de\s+soci[eé]t[eé]|jeux?\s+de\s+plateau)(?:\s+(?:conseill[eé]s?|famille|en famille|en couple|solo))?\s*(?:par\s+([^:]+))?\s*:?\s*(.+)$/i
    );
    if (gameMatch) {
      const isBoard = /soci[eé]t[eé]|plateau/i.test(seg);
      const isFamily = /famille|enfant/i.test(seg) || Boolean(findMentionedMember(seg, kids));
      const isSolo = /\bsolo\b/i.test(seg);
      return {
        id,
        target: 'media',
        title: capFirst(gameMatch[2]),
        meta: {
          type: isBoard ? 'Jeu de société' : 'Jeu vidéo',
          audience: isSolo ? 'Solo' : isFamily ? 'En famille' : 'En couple',
          recommendedBy: capFirst(gameMatch[1] || ''),
        },
      };
    }

    // 1b. Film / Série / Documentaire
    const mediaMatch = seg.match(
      /^(?:film|série|serie|documentaire|docu)(?:\s+(?:conseillé|conseillée|à voir|a voir|famille|en famille|en couple|solo))?\s*(?:par\s+([^:]+))?\s*:?\s*(.+)$/i
    );
    if (mediaMatch) {
      const isSerie = /^série|^serie/i.test(seg);
      const isDoc = /^doc/i.test(seg);
      const isFamily = /famille|enfant/i.test(seg) || Boolean(findMentionedMember(seg, kids));
      const isSolo = /\bsolo\b/i.test(seg);
      return {
        id,
        target: 'media',
        title: capFirst(mediaMatch[2]),
        meta: {
          type: isSerie ? 'Série' : isDoc ? 'Documentaire' : 'Film',
          audience: isSolo ? 'Solo' : isFamily ? 'En famille' : 'En couple',
          recommendedBy: capFirst(mediaMatch[1] || ''),
        },
      };
    }

    // 2. Livre
    const bookMatch = seg.match(
      /^(?:livre|roman|bd|bande dessinée|histoire)(?:\s+(?:conseillé|à lire|a lire))?\s*(?:par\s+([^:]+))?\s*:?\s*(.+)$/i
    );
    if (bookMatch) {
      const forKids = /enfant|histoire/i.test(seg) || Boolean(findMentionedMember(seg, kids));
      return {
        id,
        target: 'book',
        title: capFirst(bookMatch[2]),
        meta: {
          recommendedBy: capFirst(bookMatch[1] || ''),
          forWho: forKids ? kidsLabel : 'Famille',
        },
      };
    }

    // 3. To-Do Chantier
    const todoChantierMatch = seg.match(
      /^(?:to[\s-]?do\s+chantier|tâche\s+chantier|tache\s+chantier|vérifier\s+chantier|verifier\s+chantier|chantier\s+to[\s-]?do|chantier\s+à\s+faire|chantier\s+a\s+faire)\s*:?\s*(.+)$/i
    );
    if (todoChantierMatch) {
      return {
        id,
        target: 'chantier_todo',
        title: capFirst(todoChantierMatch[1]),
        meta: { detail: '' },
      };
    }

    // 4. Courses Chantier
    const shopChantierMatch = seg.match(
      /^(?:courses?\s+chantier|achat\s+chantier|matériel\s+chantier|materiel\s+chantier|chantier|bricolage|leroy merlin|castorama)\s*:?\s*(.+)$/i
    );
    if (shopChantierMatch) {
      const content = capFirst(shopChantierMatch[1]);
      const isTodo = /^(vérifier|verifier|regarder|appeler|demander|mesurer|définir|definir|faire le point|contacter)/i.test(content);
      return {
        id,
        target: isTodo ? 'chantier_todo' : 'chantier_shopping',
        title: content,
        meta: isTodo ? { detail: '' } : { category: guessChantierCategory(content), detail: '' },
      };
    }

    // 5. Sortie enfants
    const outingMatch = seg.match(
      /^(?:sortie(?:\s+(?:avec les )?enfants)?|activité(?:\s+enfants)?|balade|week-end|weekend)\s*:?\s*(.+)$/i
    );
    if (outingMatch) {
      return {
        id,
        target: 'outing',
        title: capFirst(outingMatch[1]),
        meta: { location: '', weather: 'Toute météo', note: '' },
      };
    }

    // 6. RDV familial
    const rdvMatch = seg.match(
      /^(?:rdv|rendez-vous|rendez vous|médecin|medecin|pédiatre|pediatre|dentiste|repas de famille|agenda)\s*:?\s*(.+)$/i
    );
    if (rdvMatch || /\b(?:médecin|medecin|pédiatre|pediatre|dentiste|ophtalmo|repas de famille|anniversaire de)\b/i.test(lower)) {
      const title = capFirst(rdvMatch ? rdvMatch[1] : seg);
      return {
        id,
        target: 'appointment',
        title,
        meta: { theme: guessRdvTheme(seg, kids), dateText: '', note: '' },
      };
    }

    // 7. Recette à tester vs habituelle
    const recTestMatch = seg.match(
      /^(?:nouvelle recette|recette à tester|recette a tester|à tester|a tester|tester)\s*:?\s*(.+)$/i
    );
    if (recTestMatch) {
      return {
        id,
        target: 'recipe_a_tester',
        title: capFirst(recTestMatch[1]),
        meta: { originType: 'a_tester' },
      };
    }
    const recHabMatch = seg.match(
      /^(?:recette(?:\s+habituelle)?|idée de repas|idee de repas|repas|menu)\s*:?\s*(.+)$/i
    );
    if (recHabMatch) {
      return {
        id,
        target: 'recipe_habituelle',
        title: capFirst(recHabMatch[1]),
        meta: { originType: 'habituelle' },
      };
    }

    // 8. Courses non alimentaires vs alimentaires
    const nonFoodMatch = seg.match(
      /^(?:courses?\s+non\s+alimentaires?|hygiène|hygiene|maison|pharmacie)\s*:?\s*(.+)$/i
    );
    if (nonFoodMatch) {
      return {
        id,
        target: 'shopping_nonfood',
        title: capFirst(nonFoodMatch[1]),
        meta: { aisle: 'maison_hygiene' },
      };
    }
    const foodMatch = seg.match(/^(?:courses?|acheter|achète|achete|il faut|manque)\s*:?\s*(.+)$/i);
    if (foodMatch) {
      const item = capFirst(foodMatch[1]);
      const aisle = guessAisle(item);
      return {
        id,
        target: aisle === 'maison_hygiene' ? 'shopping_nonfood' : 'shopping_food',
        title: item,
        meta: { aisle },
      };
    }

    // 9. Note par défaut
    const noteMatch = seg.match(/^(?:note|pense-bête|pense bete|mémo|memo)\s*:?\s*(.+)$/i);
    return {
      id,
      target: 'note',
      title: capFirst(noteMatch ? noteMatch[1] : seg),
      meta: { content: '' },
    };
  });
}

/**
 * Routeur vocal universel intelligent (Gemini 2.5 Flash ou repli local instantané),
 * gère aussi la création/alimentation de dossiers personnalisés (ex. "Factures à payer").
 */
export async function classifySmartCapture(
  transcript,
  geminiApiKey = '',
  existingFolders = [],
  familyMembers = FAMILY_MEMBERS
) {
  const clean = String(transcript || '').trim();
  if (!clean) return [];

  if (!geminiApiKey || !geminiApiKey.trim()) {
    return classifyLocalCapture(clean, existingFolders, familyMembers);
  }

  try {
    const members = getFamilyMembers(familyMembers);
    const kids = getKidsMembers(members);
    const kidsLabel = formatKidsNames(members);
    const familyDesc = members.map((m) => formatMemberLabel(m)).join(', ');
    const memberNamesPipe = members.map((m) => m.name).join('|');
    const kidNamesPipe = [...kids.map((k) => k.name), kidsLabel].join('|');
    const forWhoPipe = [...members.filter((m) => m.role === 'parent').map((p) => p.name), kidsLabel, 'Famille'].join('|');
    const folderNames = existingFolders.map((f) => f.name).filter(Boolean).join(', ') || 'Factures à payer';

    const parents = getParentsMembers(members);
    const parentsInfo = parents.map((p) => `${p.id}=${p.name}`).join(', ');
    const prompt = `Tu es l'assistant vocal d'une application familiale (${familyDesc}, avec un suivi de travaux maison).
Dossiers personnalisés déjà existants : [${folderNames}].
Espaces mémo individuels parents : [${parentsInfo}].
Analyse cette dictée vocale et découpe-la en 1 ou plusieurs éléments rangés dans la bonne catégorie.
Renvoie UNIQUEMENT un objet JSON :
{
  "items": [
    {
      "target": "custom_folder|personal_memo|medication|media|book|recipe_habituelle|recipe_a_tester|shopping_food|shopping_nonfood|chantier_shopping|chantier_todo|outing|appointment|quote|note",
      "title": "Titre propre et concis en français",
      "meta": {
        "ownerId": "parent1|parent2 (si personal_memo)",
        "person": "${memberNamesPipe} (si medication)",
        "times": ["matin", "soir"],
        "child": "${kidNamesPipe} (si quote)",
        "folderName": "Nom du dossier ou sous-dossier (si custom_folder ou personal_memo, ex. 'Travail', 'Perso', 'Factures à payer')",
        "folderIcon": "1 emoji pertinent (si custom_folder ou personal_memo)",
        "detail": "précision, montant, échéance ou détail utile (si custom_folder ou chantier_*)",
        "type": "Film|Série|Documentaire|Jeu vidéo|Jeu de société (si media)",
        "audience": "Solo|En couple|En famille (si media)",
        "recommendedBy": "prénom si mentionné (si media/book)",
        "forWho": "${forWhoPipe} (si book)",
        "aisle": "fruits_legumes|frais|boucherie_poisson|epicerie|surgeles|maison_hygiene|autres (si shopping_*)",
        "category": "gros_oeuvre|bois_amenagement|plomberie_chauffage|electricite_finitions (si chantier_shopping)",
        "location": "lieu si mentionné (si outing)",
        "theme": "medecin|famille|enfants|maison|autre (si appointment)",
        "dateText": "date/heure en français si mentionnée (si appointment)",
        "content": "détails complémentaires si note"
      }
    }
  ]
}

Règles importantes :
- Si l'utilisateur dicte un mémo pour un des deux parents ("Mémo <parent> travail : ...") -> target: "personal_memo" avec ownerId (parent1 ou parent2) et folderName.
- Si l'utilisateur parle d'une facture à payer, ordonnance, jardin ou demande un nouveau dossier ("dossier X : ...") -> target: "custom_folder" avec folderName adapté.
- Médicament / sirop / antibio à prendre -> target: "medication".
- "film conseillé : ...", "jeu vidéo : ...", "jeu de société : ..." -> media ; "livre conseillé : ..." -> book
- achat/matériel travaux -> chantier_shopping ; action/vérif/contact travaux -> chantier_todo
- produits non alimentaires -> shopping_nonfood ; sorties enfants -> outing ; médecin/repas famille/école -> appointment
- recette à essayer -> recipe_a_tester ; recette habituelle -> recipe_habituelle

Dictée : "${clean.replace(/"/g, '\\"')}"`;

    const parsed = await callGeminiJson(geminiApiKey, [{ text: prompt }], { temperature: 0.1 });
    const validTargets = new Set(CAPTURE_TARGETS.map((t) => t.id));
    const items = (parsed.items || [])
      .filter((it) => it?.title && validTargets.has(it.target))
      .map((it, idx) => ({
        id: `cap-ai-${Date.now()}-${idx}`,
        target: it.target,
        title: capFirst(it.title),
        meta: {
          ...(it.meta || {}),
          ...(it.target === 'custom_folder'
            ? {
                folderName: capFirst(it.meta?.folderName || 'Factures à payer'),
                folderIcon: it.meta?.folderIcon || guessFolderIcon(it.meta?.folderName || ''),
              }
            : {}),
        },
      }));
    return items.length > 0 ? items : classifyLocalCapture(clean, existingFolders, familyMembers);
  } catch {
    return classifyLocalCapture(clean, existingFolders, familyMembers);
  }
}
