import { INITIAL_FAMILIES, INITIAL_RECIPES } from '../data/initialRecipes';
import {
  DEFAULT_STAPLES,
  FAMILY_MEMBERS,
  getFamilyMembers,
  INITIAL_BABYSITTER_INFO,
  INITIAL_DAILY_BAGS,
  INITIAL_KIDS_GARDEN,
  INITIAL_PERSONAL_MEMOS,
  INITIAL_RESPONSIBILITIES,
  INITIAL_SETTINGS,
  INITIAL_WISHLIST,
} from '../data/initialState';
import { drawWeekPlan, getMondayOfWeek, toWeekKey } from '../engine/mealEngine';
import { GoogleDriveAdapter } from './GoogleDriveAdapter';
import { getPhotoLocal, putPhotoLocal } from './photoStore';

const LOCAL_KEY = 'appli_familiale_state_v2';

export const driveAdapter = new GoogleDriveAdapter();

/**
 * Remappe les anciens identifiants de membres (ex. issus d'une version antérieure)
 * vers les identifiants anonymisés (`parent1`, `parent2`, `enfant1`, `enfant2`) à partir
 * d'une table de correspondance fournie par `family_profile.json` sur Drive.
 */
function remapRatingsObject(ratings = {}, legacyIdMap = {}) {
  if (!legacyIdMap || Object.keys(legacyIdMap).length === 0) return ratings || {};
  const next = { ...(ratings || {}) };
  for (const [oldId, newId] of Object.entries(legacyIdMap)) {
    if (oldId === newId) continue;
    if (next[oldId] !== undefined) {
      if (next[newId] == null && next[oldId] != null) {
        next[newId] = next[oldId];
      }
      delete next[oldId];
    }
  }
  return next;
}

function remapWeekSlots(slots = [], legacyIdMap = {}) {
  if (!Array.isArray(slots) || !legacyIdMap || Object.keys(legacyIdMap).length === 0) return slots;
  return slots.map((s) =>
    s?.petitChef && legacyIdMap[s.petitChef]
      ? { ...s, petitChef: legacyIdMap[s.petitChef] }
      : s
  );
}

export function remapStateMemberIds(state, legacyIdMap = {}) {
  if (!legacyIdMap || Object.keys(legacyIdMap).length === 0) return state;
  const recipes = (state.recipes || []).map((r) => ({
    ...r,
    ratings: remapRatingsObject(r.ratings, legacyIdMap),
  }));
  const tasks = (state.responsibilities?.tasks || []).map((t) =>
    t?.assignee && legacyIdMap[t.assignee]
      ? { ...t, assignee: legacyIdMap[t.assignee] }
      : t
  );
  const week = state.week
    ? { ...state.week, slots: remapWeekSlots(state.week.slots, legacyIdMap) }
    : state.week;
  const weeks = {};
  for (const [k, w] of Object.entries(state.weeks || {})) {
    weeks[k] = w ? { ...w, slots: remapWeekSlots(w.slots, legacyIdMap) } : w;
  }
  return {
    ...state,
    recipes,
    week,
    weeks,
    responsibilities: {
      ...state.responsibilities,
      tasks,
    },
  };
}

function isGenericMembers(members = []) {
  const defaults = new Map(FAMILY_MEMBERS.map((m) => [m.id, m.name]));
  return (members || []).every((m) => defaults.get(m.id) === m.name);
}

/**
 * Applique un fichier privé `family_profile.json` (chargé depuis Google Drive ou importé localement)
 * sans jamais stocker de données personnelles dans le code source public.
 */
export function applyFamilyProfile(state, profileDoc) {
  if (!profileDoc || typeof profileDoc !== 'object') return state;

  const incomingMembers = Array.isArray(profileDoc.members) && profileDoc.members.length > 0
    ? profileDoc.members.map((m, idx) => {
        const fallback = FAMILY_MEMBERS.find((d) => d.id === m.id) || FAMILY_MEMBERS[idx] || {};
        return {
          ...fallback,
          ...m,
          age: m.age === '' || m.age === undefined ? null : m.age === null ? null : Number(m.age),
        };
      })
    : getFamilyMembers(state);

  const legacyIdMap = {
    ...(state.profileMeta?.legacyIdMap || {}),
    ...(profileDoc.legacyIdMap && typeof profileDoc.legacyIdMap === 'object' ? profileDoc.legacyIdMap : {}),
  };

  let next = remapStateMemberIds(
    {
      ...state,
      familyMembers: incomingMembers,
      profileMeta: {
        updatedAt: profileDoc.updatedAt || Date.now(),
        legacyIdMap,
      },
    },
    legacyIdMap
  );

  if (profileDoc.driveFolderId && !next.settings?.driveFolderId) {
    next = {
      ...next,
      settings: { ...next.settings, driveFolderId: profileDoc.driveFolderId },
    };
  }

  if (
    profileDoc.dailyBags &&
    JSON.stringify(next.dailyBags) === JSON.stringify(INITIAL_DAILY_BAGS)
  ) {
    next = { ...next, dailyBags: { ...next.dailyBags, ...profileDoc.dailyBags } };
  }

  if (
    profileDoc.babysitterInfo &&
    JSON.stringify(next.babysitterInfo) === JSON.stringify(INITIAL_BABYSITTER_INFO)
  ) {
    next = { ...next, babysitterInfo: { ...next.babysitterInfo, ...profileDoc.babysitterInfo } };
  }

  if (profileDoc.chantierSeed) {
    const curShop = next.wishlist?.chantierShopping || [];
    const curTodos = next.wishlist?.chantierTodos || [];
    const shopIsDemo = curShop.length === 0 || curShop.every((it) => String(it.id || '').startsWith('ch-s-demo'));
    const todosIsDemo = curTodos.length === 0 || curTodos.every((it) => String(it.id || '').startsWith('ch-t-demo'));
    next = {
      ...next,
      wishlist: {
        ...next.wishlist,
        chantierShopping:
          shopIsDemo && Array.isArray(profileDoc.chantierSeed.shopping)
            ? profileDoc.chantierSeed.shopping
            : curShop,
        chantierTodos:
          todosIsDemo && Array.isArray(profileDoc.chantierSeed.todos)
            ? profileDoc.chantierSeed.todos
            : curTodos,
      },
    };
  }

  return next;
}

/**
 * Fusion article par article (par horodatage) pour que les téléphones ne s'écrasent jamais.
 */
export function mergeByTimestamp(localList = [], remoteList = []) {
  const map = new Map();
  for (const item of remoteList) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of localList) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev || (item.updatedAt || 0) >= (prev.updatedAt || 0)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeTwoRecipes(base, incoming) {
  const newer = (incoming.updatedAt || 0) >= (base.updatedAt || 0) ? incoming : base;
  const older = newer === incoming ? base : incoming;

  // Fusionne les avis de chaque membre (aucun avis existant n'est écrasé par null)
  const ratingKeys = new Set([
    ...FAMILY_MEMBERS.map((m) => m.id),
    ...Object.keys(older.ratings || {}),
    ...Object.keys(newer.ratings || {}),
  ]);
  const ratings = {};
  for (const key of ratingKeys) {
    ratings[key] = newer.ratings?.[key] ?? older.ratings?.[key] ?? null;
  }

  // Fusionne les photos par id en conservant driveFileId ou dataUrl
  const photoMap = new Map();
  for (const ph of [...(older.photos || []), ...(newer.photos || [])]) {
    if (!ph?.id) continue;
    const prev = photoMap.get(ph.id) || {};
    photoMap.set(ph.id, {
      ...prev,
      ...ph,
      driveFileId: ph.driveFileId || prev.driveFileId,
      dataUrl: ph.dataUrl || prev.dataUrl,
    });
  }

  const ingredients =
    (newer.ingredients?.length || 0) >= (older.ingredients?.length || 0)
      ? newer.ingredients || []
      : older.ingredients || [];

  const photos = Array.from(photoMap.values());
  const notes = newer.notes || older.notes || '';
  const source_url = newer.source_url || older.source_url || null;
  const preferredSideIds = Array.from(
    new Set([...(older.preferredSideIds || []), ...(newer.preferredSideIds || [])])
  );
  const variantMap = new Map();
  for (const v of [...(older.variants || []), ...(newer.variants || [])]) {
    if (v?.id) variantMap.set(v.id, v);
  }
  const variants = Array.from(variantMap.values());
  const status = ingredients.length > 0 || photos.length > 0 || source_url ? 'complete' : newer.status || older.status;

  return {
    ...older,
    ...newer,
    ratings,
    ingredients,
    photos,
    notes,
    source_url,
    preferredSideIds,
    variants,
    status,
    updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0),
  };
}

/**
 * Fusion intelligente des recettes (par id ET par titre normalisé) pour éliminer tout doublon entre téléphones.
 */
export function mergeRecipesSmart(...lists) {
  const byId = new Map();
  const idByTitle = new Map();

  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const rec of list) {
      if (!rec?.title) continue;
      const normTitle = rec.title.trim().toLowerCase();
      const targetId = byId.has(rec.id) ? rec.id : idByTitle.get(normTitle) || rec.id;
      const existing = byId.get(targetId);
      const merged = existing ? mergeTwoRecipes(existing, { ...rec, id: targetId }) : { ...rec, id: targetId };
      byId.set(targetId, merged);
      idByTitle.set(normTitle, targetId);
    }
  }
  return Array.from(byId.values());
}

/**
 * Retire les dataUrl base64 lourdes avant sauvegarde JSON (Drive ou localStorage)
 * tout en les mettant en cache dans IndexedDB local !
 */
function stripPhotoDataUrlsForStorage(recipes) {
  return (recipes || []).map((r) => {
    if (!r.photos || r.photos.length === 0) return r;
    const cleanPhotos = r.photos.map((ph) => {
      if (ph.dataUrl && ph.id) {
        putPhotoLocal(ph.id, ph.dataUrl);
      }
      // On garde uniquement les métadonnées légères (driveFileId + id)
      return {
        id: ph.id,
        driveFileId: ph.driveFileId || null,
        addedAt: ph.addedAt || new Date().toISOString(),
      };
    });
    return { ...r, photos: cleanPhotos };
  });
}

export function createDefaultState() {
  const mondayIso = getMondayOfWeek().toISOString();
  const weekKey = toWeekKey(mondayIso);
  const initialSlots = drawWeekPlan([], INITIAL_RECIPES, INITIAL_FAMILIES, { includeDiscovery: true });
  const initialWeek = {
    mondayIso,
    slots: initialSlots,
    validatedAt: null,
    updatedAt: Date.now(),
  };
  return {
    schemaVersion: 4,
    familyMembers: FAMILY_MEMBERS,
    profileMeta: { updatedAt: 0, legacyIdMap: {} },
    families: INITIAL_FAMILIES,
    recipes: INITIAL_RECIPES,
    week: initialWeek,
    weeks: {
      [weekKey]: initialWeek,
    },
    responsibilities: INITIAL_RESPONSIBILITIES,
    kidsGarden: INITIAL_KIDS_GARDEN,
    personalMemos: INITIAL_PERSONAL_MEMOS,
    shopping: {
      items: [],
      staples: DEFAULT_STAPLES,
    },
    wishlist: INITIAL_WISHLIST,
    dailyBags: INITIAL_DAILY_BAGS,
    babysitterInfo: INITIAL_BABYSITTER_INFO,
    ignoredDuplicatePairs: [],
    settings: INITIAL_SETTINGS,
    lastSyncedAt: null,
    driveDuplicatesCount: 0,
  };
}

function ensureStarterFolders(folders = [], migratedFlag = false) {
  const list = Array.isArray(folders) ? [...folders] : [];
  if (migratedFlag) return list;
  const hasOrdo = list.some((f) => /ordonnance|sant[eé]/i.test(f.name || ''));
  if (!hasOrdo) {
    list.push({
      id: 'folder-ordonnances',
      name: 'Ordonnances & Santé',
      icon: '💊',
      items: [],
      updatedAt: Date.now(),
    });
  }
  const hasJardin = list.some((f) => /jardin|potager/i.test(f.name || ''));
  if (!hasJardin) {
    list.push({
      id: 'folder-jardin',
      name: 'Jardin (À faire & Achats)',
      icon: '🌱',
      items: [],
      updatedAt: Date.now(),
    });
  }
  return list;
}

function normalizePersonalMemos(raw = {}) {
  return {
    parent1:
      Array.isArray(raw?.parent1) && raw.parent1.length > 0
        ? raw.parent1
        : INITIAL_PERSONAL_MEMOS.parent1,
    parent2:
      Array.isArray(raw?.parent2) && raw.parent2.length > 0
        ? raw.parent2
        : INITIAL_PERSONAL_MEMOS.parent2,
  };
}

export function loadLocalState() {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    const activeWeek = parsed.week?.mondayIso ? parsed.week : def.week;
    const activeKey = toWeekKey(activeWeek.mondayIso);
    const mergedWeeks = {
      ...(parsed.weeks || {}),
      [activeKey]: activeWeek,
    };
    const mergedSettings = { ...def.settings, ...(parsed.settings || {}) };
    const customFolders = ensureStarterFolders(
      parsed.wishlist?.customFolders || def.wishlist.customFolders,
      Boolean(mergedSettings._v7StarterFoldersAdded)
    );
    mergedSettings._v7StarterFoldersAdded = true;

    return {
      ...def,
      ...parsed,
      familyMembers:
        Array.isArray(parsed.familyMembers) && parsed.familyMembers.length > 0
          ? parsed.familyMembers
          : def.familyMembers,
      profileMeta: parsed.profileMeta || def.profileMeta,
      week: activeWeek,
      weeks: mergedWeeks,
      settings: mergedSettings,
      ignoredDuplicatePairs: Array.isArray(parsed.ignoredDuplicatePairs) ? parsed.ignoredDuplicatePairs : [],
      responsibilities: { ...def.responsibilities, ...(parsed.responsibilities || {}) },
      kidsGarden: {
        ...def.kidsGarden,
        ...(parsed.kidsGarden || {}),
        album: Array.isArray(parsed.kidsGarden?.album) ? parsed.kidsGarden.album : [],
        badges: Array.isArray(parsed.kidsGarden?.badges) ? parsed.kidsGarden.badges : [],
      },
      personalMemos: normalizePersonalMemos(parsed.personalMemos),
      shopping: { ...def.shopping, ...(parsed.shopping || {}) },
      wishlist: {
        ...def.wishlist,
        ...(parsed.wishlist || {}),
        customFolders,
        medications: Array.isArray(parsed.wishlist?.medications) ? parsed.wishlist.medications : [],
      },
      dailyBags: { ...def.dailyBags, ...(parsed.dailyBags || {}) },
      babysitterInfo: { ...def.babysitterInfo, ...(parsed.babysitterInfo || {}) },
    };
  } catch {
    return createDefaultState();
  }
}

function stripCustomFolderPhotosForStorage(folders = []) {
  return (folders || []).map((f) => ({
    ...f,
    items: (f.items || []).map((it) => {
      if (!it.photo) return it;
      if (it.photo.dataUrl && it.photo.id) {
        putPhotoLocal(it.photo.id, it.photo.dataUrl);
      }
      return {
        ...it,
        photo: {
          id: it.photo.id,
          driveFileId: it.photo.driveFileId || null,
          addedAt: it.photo.addedAt || new Date().toISOString(),
        },
      };
    }),
  }));
}

function mergeCustomFolders(...lists) {
  const byKey = new Map();
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const f of list) {
      if (!f?.name) continue;
      const key = f.name.trim().toLowerCase();
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { ...f, items: [...(f.items || [])] });
      } else {
        byKey.set(key, {
          ...existing,
          ...f,
          id: existing.id,
          items: mergeByTimestamp(existing.items || [], f.items || []),
          updatedAt: Math.max(existing.updatedAt || 0, f.updatedAt || 0),
        });
      }
    }
  }
  return Array.from(byKey.values());
}

async function externalizeFolderPhotosToDrive(folderId, customFolders = []) {
  let photosFolderId = null;
  let uploadedCount = 0;
  const out = [];
  for (const f of customFolders) {
    const nextItems = [];
    for (const it of f.items || []) {
      if (!it.photo) {
        nextItems.push(it);
        continue;
      }
      const ph = it.photo;
      if (ph.driveFileId) {
        if (ph.dataUrl) await putPhotoLocal(ph.id, ph.dataUrl);
        nextItems.push({ ...it, photo: { id: ph.id, driveFileId: ph.driveFileId, addedAt: ph.addedAt } });
        continue;
      }
      const dataUrl = ph.dataUrl || (await getPhotoLocal(ph.id));
      if (dataUrl) {
        await putPhotoLocal(ph.id, dataUrl);
        try {
          if (!photosFolderId) photosFolderId = await driveAdapter.ensurePhotosFolder(folderId);
          const driveFileId = await driveAdapter.uploadPhotoToDrive(photosFolderId, ph.id, dataUrl);
          uploadedCount += 1;
          nextItems.push({ ...it, photo: { id: ph.id, driveFileId, addedAt: ph.addedAt || new Date().toISOString() } });
        } catch {
          nextItems.push({ ...it, photo: { id: ph.id, driveFileId: null, addedAt: ph.addedAt } });
        }
      } else {
        nextItems.push({ ...it, photo: { id: ph.id, driveFileId: null, addedAt: ph.addedAt } });
      }
    }
    out.push({ ...f, items: nextItems });
  }
  return { folders: out, uploadedCount };
}

export function saveLocalState(state) {
  try {
    // Stocke les photos lourdes dans IndexedDB et garde localStorage ultra-léger
    const lightState = {
      ...state,
      recipes: stripPhotoDataUrlsForStorage(state.recipes),
      wishlist: {
        ...state.wishlist,
        customFolders: stripCustomFolderPhotosForStorage(state.wishlist?.customFolders),
      },
    };
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(lightState));
  } catch {
    // Quota atteint
  }
}

/**
 * Résout l'image d'une photo (d'abord mémoire, puis IndexedDB, puis téléchargement depuis Maison/photos/).
 */
export async function resolvePhotoDataUrl(photo) {
  if (!photo) return null;
  if (photo.dataUrl) return photo.dataUrl;
  const cached = await getPhotoLocal(photo.id);
  if (cached) return cached;
  if (photo.driveFileId && driveAdapter.isConnected()) {
    try {
      const dataUrl = await driveAdapter.downloadPhotoFromDrive(photo.driveFileId);
      await putPhotoLocal(photo.id, dataUrl);
      return dataUrl;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Externalise toutes les photos non encore envoyées dans `Maison/photos/`
 * pour que `recipes.json` reste léger (~20 Ko au lieu de 200+ Ko !).
 */
async function externalizePhotosToDrive(folderId, recipes) {
  let photosFolderId = null;
  let uploadedCount = 0;
  const updatedRecipes = [];

  for (const r of recipes) {
    if (!r.photos || r.photos.length === 0) {
      updatedRecipes.push(r);
      continue;
    }
    const newPhotos = [];
    for (const ph of r.photos) {
      if (ph.driveFileId) {
        if (ph.dataUrl) await putPhotoLocal(ph.id, ph.dataUrl);
        newPhotos.push({ id: ph.id, driveFileId: ph.driveFileId, addedAt: ph.addedAt });
        continue;
      }
      const dataUrl = ph.dataUrl || (await getPhotoLocal(ph.id));
      if (dataUrl) {
        await putPhotoLocal(ph.id, dataUrl);
        try {
          if (!photosFolderId) {
            photosFolderId = await driveAdapter.ensurePhotosFolder(folderId);
          }
          const driveFileId = await driveAdapter.uploadPhotoToDrive(photosFolderId, ph.id, dataUrl);
          uploadedCount += 1;
          newPhotos.push({ id: ph.id, driveFileId, addedAt: ph.addedAt || new Date().toISOString() });
        } catch {
          newPhotos.push({ id: ph.id, driveFileId: null, addedAt: ph.addedAt || new Date().toISOString() });
        }
      } else {
        newPhotos.push({ id: ph.id, driveFileId: null, addedAt: ph.addedAt });
      }
    }
    updatedRecipes.push({ ...r, photos: newPhotos });
  }

  return { recipes: updatedRecipes, uploadedCount };
}

/**
 * Synchronise l'état complet avec le dossier Google Drive `Maison/`.
 * - Fusionne automatiquement toutes les copies existantes (zéro perte entre téléphones)
 * - Externalise les photos dans `Maison/photos/` (recipes.json reste léger et lisible !)
 * - Option `cleanupDuplicates: true` : envoie les anciens doublons à la corbeille Drive.
 */
export async function syncWithGoogleDrive(state, { cleanupDuplicates = false } = {}) {
  const folderId = state.settings.driveFolderId;
  if (!folderId) throw new Error('ID du dossier Maison/ manquant.');

  const [profileAll, recipesAll, shoppingAll, weeksAll, respAll, wishAll] = await Promise.all([
    driveAdapter.readAllJsonCopies(folderId, 'family_profile.json').catch(() => ({ files: [], docs: [] })),
    driveAdapter.readAllJsonCopies(folderId, 'recipes.json').catch(() => ({ files: [], docs: [] })),
    driveAdapter.readAllJsonCopies(folderId, 'shopping.json').catch(() => ({ files: [], docs: [] })),
    driveAdapter.readAllJsonCopies(folderId, 'weeks.json').catch(() => ({ files: [], docs: [] })),
    driveAdapter.readAllJsonCopies(folderId, 'responsibilities.json').catch(() => ({ files: [], docs: [] })),
    driveAdapter.readAllJsonCopies(folderId, 'notes_wishlist.json').catch(() => ({ files: [], docs: [] })),
  ]);

  const totalDuplicates =
    Math.max(0, profileAll.files.length - 1) +
    Math.max(0, recipesAll.files.length - 1) +
    Math.max(0, shoppingAll.files.length - 1) +
    Math.max(0, weeksAll.files.length - 1) +
    Math.max(0, respAll.files.length - 1) +
    Math.max(0, wishAll.files.length - 1);

  // 0. Applique le profil familial privé (`Maison/family_profile.json`) s'il existe
  const remoteProfileDoc = profileAll.docs[0]?.data || null;
  const remoteProfileTs = remoteProfileDoc?.updatedAt || 0;
  const localProfileTs = state.profileMeta?.updatedAt || 0;
  const activeLegacyMap = {
    ...(state.profileMeta?.legacyIdMap || {}),
    ...(remoteProfileDoc?.legacyIdMap || {}),
  };

  let workingState = state;
  if (remoteProfileDoc && (remoteProfileTs > localProfileTs || isGenericMembers(state.familyMembers))) {
    workingState = applyFamilyProfile(state, remoteProfileDoc);
  } else if (Object.keys(activeLegacyMap).length > 0) {
    workingState = remapStateMemberIds(
      {
        ...state,
        profileMeta: { updatedAt: localProfileTs, legacyIdMap: activeLegacyMap },
      },
      activeLegacyMap
    );
  }

  const activeMembers = getFamilyMembers(workingState);

  // 1. Fusionne TOUTES les copies de recipes.json (plus la version locale) en remappant les anciens IDs
  const remoteRecipeLists = recipesAll.docs.map((d) =>
    (d.data?.recipes || []).map((r) => ({
      ...r,
      ratings: remapRatingsObject(r.ratings, activeLegacyMap),
    }))
  );
  const mergedRawRecipes = mergeRecipesSmart(...remoteRecipeLists, workingState.recipes);

  // 2. Externalise les photos vers Maison/photos/ (y compris les anciennes photos base64 intégrées !)
  const { recipes: cleanRecipes, uploadedCount } = await externalizePhotosToDrive(
    folderId,
    mergedRawRecipes
  );

  // 3. Fusionne shopping.json
  let mergedShopping = workingState.shopping.items;
  for (const d of shoppingAll.docs) {
    if (Array.isArray(d.data?.items)) {
      mergedShopping = mergeByTimestamp(mergedShopping, d.data.items);
    }
  }

  // 4. Fusionne notes_wishlist.json (Livres, Films, Sorties, RDV, Chantier, Dossiers perso, Médicaments & Notes)
  let mergedBooks = workingState.wishlist.books || [];
  let mergedMedia = workingState.wishlist.media || [];
  let mergedOutings = workingState.wishlist.outings || [];
  let mergedAppointments = workingState.wishlist.appointments || [];
  let mergedChantierShopping = workingState.wishlist.chantierShopping || [];
  let mergedChantierTodos = workingState.wishlist.chantierTodos || [];
  let mergedNotes = workingState.wishlist.notes || [];
  let mergedQuotes = workingState.wishlist.quotes || [];
  let mergedMedications = workingState.wishlist.medications || [];
  const remoteFolderLists = [];
  for (const d of wishAll.docs) {
    if (Array.isArray(d.data?.books)) mergedBooks = mergeByTimestamp(mergedBooks, d.data.books);
    if (Array.isArray(d.data?.media)) mergedMedia = mergeByTimestamp(mergedMedia, d.data.media);
    if (Array.isArray(d.data?.outings)) mergedOutings = mergeByTimestamp(mergedOutings, d.data.outings);
    if (Array.isArray(d.data?.appointments)) mergedAppointments = mergeByTimestamp(mergedAppointments, d.data.appointments);
    if (Array.isArray(d.data?.chantierShopping)) mergedChantierShopping = mergeByTimestamp(mergedChantierShopping, d.data.chantierShopping);
    if (Array.isArray(d.data?.chantierTodos)) mergedChantierTodos = mergeByTimestamp(mergedChantierTodos, d.data.chantierTodos);
    if (Array.isArray(d.data?.notes)) mergedNotes = mergeByTimestamp(mergedNotes, d.data.notes);
    if (Array.isArray(d.data?.quotes)) mergedQuotes = mergeByTimestamp(mergedQuotes, d.data.quotes);
    if (Array.isArray(d.data?.medications)) mergedMedications = mergeByTimestamp(mergedMedications, d.data.medications);
    if (Array.isArray(d.data?.customFolders)) remoteFolderLists.push(d.data.customFolders);
  }
  // Retire les éléments de démonstration chantier si de vrais éléments existent déjà
  if (mergedChantierShopping.some((it) => !String(it.id || '').startsWith('ch-s-demo'))) {
    mergedChantierShopping = mergedChantierShopping.filter((it) => !String(it.id || '').startsWith('ch-s-demo'));
  }
  if (mergedChantierTodos.some((it) => !String(it.id || '').startsWith('ch-t-demo'))) {
    mergedChantierTodos = mergedChantierTodos.filter((it) => !String(it.id || '').startsWith('ch-t-demo'));
  }

  const mergedRawFolders = mergeCustomFolders(...remoteFolderLists, workingState.wishlist.customFolders || []);
  const { folders: cleanCustomFolders, uploadedCount: folderPhotosUploaded } =
    await externalizeFolderPhotosToDrive(folderId, mergedRawFolders);

  // 4b. Fusionne les mémos personnels NON privés (les sous-dossiers `privateLocal: true` ne quittent JAMAIS le téléphone !)
  const localMemos = normalizePersonalMemos(workingState.personalMemos);
  const mergeParentMemos = (ownerKey) => {
    const localList = localMemos[ownerKey] || [];
    const privateOnly = localList.filter((f) => f.privateLocal);
    const localShared = localList.filter((f) => !f.privateLocal);
    const remoteSharedLists = wishAll.docs
      .map((d) => (Array.isArray(d.data?.personalMemos?.[ownerKey]) ? d.data.personalMemos[ownerKey] : []))
      .map((arr) => arr.filter((f) => !f.privateLocal));
    const mergedShared = mergeCustomFolders(...remoteSharedLists, localShared);
    const privateNames = new Set(privateOnly.map((f) => String(f.name || '').trim().toLowerCase()));
    const filteredShared = mergedShared.filter(
      (f) => !privateNames.has(String(f.name || '').trim().toLowerCase())
    );
    return {
      allLocal: [...filteredShared, ...privateOnly],
      sharedForDrive: filteredShared,
    };
  };
  const mergedP1 = mergeParentMemos('parent1');
  const mergedP2 = mergeParentMemos('parent2');
  const mergedPersonalMemosLocal = { parent1: mergedP1.allLocal, parent2: mergedP2.allLocal };
  const sharedPersonalMemosDrive = { parent1: mergedP1.sharedForDrive, parent2: mergedP2.sharedForDrive };

  // 4c. Fusionne l'Album du Petit Critique, les Badges d'Attitude et la Maison Zinzine / Potager Collectif
  let mergedAlbum = workingState.kidsGarden?.album || [];
  let mergedBadges = workingState.kidsGarden?.badges || [];
  let latestGarden = workingState.kidsGarden || { waterDrops: 2, album: [], badges: [], updatedAt: 0 };
  let mergedBadgesResetAt = latestGarden.badgesResetAt || 0;
  let mergedAlbumResetAt = latestGarden.albumResetAt || 0;
  let mergedNoue = latestGarden.noueStage || 0;
  const mergedConstructions = {
    toboggan: latestGarden.constructions?.toboggan || 0,
    tour: latestGarden.constructions?.tour || 0,
    brouette: latestGarden.constructions?.brouette || 0,
    plongeoir: latestGarden.constructions?.plongeoir || 0,
  };
  const mergedSkins = {
    roof: new Set(['slate', ...(latestGarden.unlockedSkins?.roof || [])]),
    windows: new Set(['classic', ...(latestGarden.unlockedSkins?.windows || [])]),
    shed: new Set(['normal', ...(latestGarden.unlockedSkins?.shed || [])]),
  };
  for (const d of respAll.docs) {
    const g = d.data?.kidsGarden;
    if (g && typeof g === 'object') {
      if (typeof g.badgesResetAt === 'number') mergedBadgesResetAt = Math.max(mergedBadgesResetAt, g.badgesResetAt);
      if (typeof g.albumResetAt === 'number') mergedAlbumResetAt = Math.max(mergedAlbumResetAt, g.albumResetAt);
      if (Array.isArray(g.album)) mergedAlbum = mergeByTimestamp(mergedAlbum, g.album);
      if (Array.isArray(g.badges)) mergedBadges = mergeByTimestamp(mergedBadges, g.badges);
      if ((g.updatedAt || 0) > (latestGarden.updatedAt || 0)) {
        latestGarden = g;
      }
      if (typeof g.noueStage === 'number') mergedNoue = Math.max(mergedNoue, g.noueStage);
      if (g.constructions) {
        mergedConstructions.toboggan = Math.max(mergedConstructions.toboggan, g.constructions.toboggan || 0);
        mergedConstructions.tour = Math.max(mergedConstructions.tour, g.constructions.tour || 0);
        mergedConstructions.brouette = Math.max(mergedConstructions.brouette, g.constructions.brouette || 0);
        mergedConstructions.plongeoir = Math.max(mergedConstructions.plongeoir, g.constructions.plongeoir || 0);
      }
      (g.unlockedSkins?.roof || []).forEach((s) => mergedSkins.roof.add(s));
      (g.unlockedSkins?.windows || []).forEach((s) => mergedSkins.windows.add(s));
      (g.unlockedSkins?.shed || []).forEach((s) => mergedSkins.shed.add(s));
    }
  }
  if (mergedBadgesResetAt > 0) {
    mergedBadges = mergedBadges.filter((b) => (b?.updatedAt || 0) > mergedBadgesResetAt);
  }
  if (mergedAlbumResetAt > 0) {
    mergedAlbum = mergedAlbum.filter((a) => (a?.updatedAt || 0) > mergedAlbumResetAt);
  }
  const mergedKidsGarden = {
    ...latestGarden,
    waterDrops: typeof latestGarden.waterDrops === 'number' ? latestGarden.waterDrops : 2,
    noueStage: latestGarden.noueStage ?? mergedNoue,
    constructions: {
      ...mergedConstructions,
      ...(latestGarden.constructions || {}),
    },
    watchtowerBalloons: typeof latestGarden.watchtowerBalloons === 'number' ? latestGarden.watchtowerBalloons : 0,
    decorBalloons: Array.isArray(latestGarden.decorBalloons) ? latestGarden.decorBalloons : [],
    unlockedSkins: {
      roof: Array.from(mergedSkins.roof),
      windows: Array.from(mergedSkins.windows),
      shed: Array.from(mergedSkins.shed),
    },
    album: mergedAlbum,
    badges: mergedBadges,
    badgesResetAt: mergedBadgesResetAt,
    albumResetAt: mergedAlbumResetAt,
    updatedAt: latestGarden.updatedAt || Date.now(),
  };

  // 5. Fusionne TOUTES les semaines programmées (passées, en cours, futures) par horodatage
  const mergedWeeks = { ...(workingState.weeks || {}) };
  if (workingState.week?.mondayIso) {
    const k = toWeekKey(workingState.week.mondayIso);
    mergedWeeks[k] = workingState.week;
  }
  for (const d of weeksAll.docs) {
    const remoteMap = d.data?.weeks && typeof d.data.weeks === 'object' ? d.data.weeks : {};
    for (const [k, w] of Object.entries(remoteMap)) {
      if (!w?.mondayIso) continue;
      const cleanW = { ...w, slots: remapWeekSlots(w.slots, activeLegacyMap) };
      const cur = mergedWeeks[k];
      if (!cur || (cleanW.updatedAt || 0) > (cur.updatedAt || 0)) {
        mergedWeeks[k] = cleanW;
      }
    }
    const legacy = d.data?.current;
    if (legacy?.mondayIso) {
      const lk = toWeekKey(legacy.mondayIso);
      const cur = mergedWeeks[lk];
      const remoteTs = legacy.updatedAt || Date.parse(d.data?.updated_at || '') || 0;
      if (!cur || remoteTs > (cur.updatedAt || 0)) {
        mergedWeeks[lk] = {
          ...legacy,
          slots: remapWeekSlots(legacy.slots, activeLegacyMap),
          updatedAt: remoteTs,
        };
      }
    }
  }
  const activeKey = workingState.week?.mondayIso ? toWeekKey(workingState.week.mondayIso) : toWeekKey();
  const mergedWeek = mergedWeeks[activeKey] || workingState.week;

  const now = new Date().toISOString();

  // 6. Écrit dans le fichier principal le plus récent de chaque collection
  const keepIds = {
    profile: profileAll.files[0]?.id || null,
    recipes: recipesAll.files[0]?.id || null,
    weeks: weeksAll.files[0]?.id || null,
    resp: respAll.files[0]?.id || null,
    shopping: shoppingAll.files[0]?.id || null,
    wish: wishAll.files[0]?.id || null,
  };

  const writeOps = [
    driveAdapter.writeJsonFile(
      folderId,
      'recipes.json',
      {
        schema_version: 3,
        updated_at: now,
        members: activeMembers.map((m) => m.id),
        families: workingState.families,
        recipes: cleanRecipes,
      },
      keepIds.recipes
    ),
    driveAdapter.writeJsonFile(
      folderId,
      'weeks.json',
      { updated_at: now, current: mergedWeek, weeks: mergedWeeks },
      keepIds.weeks
    ),
    driveAdapter.writeJsonFile(
      folderId,
      'responsibilities.json',
      { updated_at: now, ...workingState.responsibilities, kidsGarden: mergedKidsGarden },
      keepIds.resp
    ),
    driveAdapter.writeJsonFile(
      folderId,
      'shopping.json',
      { updated_at: now, items: mergedShopping, staples: workingState.shopping.staples },
      keepIds.shopping
    ),
    driveAdapter.writeJsonFile(
      folderId,
      'notes_wishlist.json',
      {
        updated_at: now,
        books: mergedBooks,
        media: mergedMedia,
        outings: mergedOutings,
        appointments: mergedAppointments,
        chantierShopping: mergedChantierShopping,
        chantierTodos: mergedChantierTodos,
        customFolders: cleanCustomFolders,
        personalMemos: sharedPersonalMemosDrive,
        medications: mergedMedications,
        quotes: mergedQuotes,
        notes: mergedNotes,
        dailyBags: workingState.dailyBags,
        babysitterInfo: workingState.babysitterInfo,
      },
      keepIds.wish
    ),
  ];

  // Met à jour `family_profile.json` uniquement si modifié localement ou inexistant sur Drive
  if (!remoteProfileDoc || localProfileTs > remoteProfileTs) {
    writeOps.push(
      driveAdapter.writeJsonFile(
        folderId,
        'family_profile.json',
        {
          ...(remoteProfileDoc || {}),
          schema_version: 1,
          updatedAt: Math.max(localProfileTs, Date.now()),
          driveFolderId: folderId,
          members: activeMembers,
          legacyIdMap: activeLegacyMap,
          dailyBags: workingState.dailyBags,
          babysitterInfo: workingState.babysitterInfo,
        },
        keepIds.profile
      )
    );
  }

  await Promise.all(writeOps);

  // 7. Si nettoyage demandé, met les anciens doublons à la corbeille Drive (réversible)
  let trashedDuplicates = 0;
  if (cleanupDuplicates && totalDuplicates > 0) {
    const obsoleteFiles = [
      ...profileAll.files.slice(1),
      ...recipesAll.files.slice(1),
      ...shoppingAll.files.slice(1),
      ...weeksAll.files.slice(1),
      ...respAll.files.slice(1),
      ...wishAll.files.slice(1),
    ];
    for (const f of obsoleteFiles) {
      try {
        await driveAdapter.trashFile(f.id);
        trashedDuplicates += 1;
      } catch {
        // Peut échouer si un doublon appartient à un autre compte non-éditeur
      }
    }
  }

  return {
    nextState: {
      ...workingState,
      familyMembers: activeMembers,
      kidsGarden: mergedKidsGarden,
      personalMemos: mergedPersonalMemosLocal,
      recipes: cleanRecipes,
      week: mergedWeek,
      weeks: mergedWeeks,
      shopping: { ...workingState.shopping, items: mergedShopping },
      wishlist: {
        books: mergedBooks,
        media: mergedMedia,
        outings: mergedOutings,
        appointments: mergedAppointments,
        chantierShopping: mergedChantierShopping,
        chantierTodos: mergedChantierTodos,
        customFolders: cleanCustomFolders,
        medications: mergedMedications,
        quotes: mergedQuotes,
        notes: mergedNotes,
      },
      lastSyncedAt: now,
      driveDuplicatesCount: Math.max(0, totalDuplicates - trashedDuplicates),
    },
    stats: {
      recipesCount: cleanRecipes.length,
      uploadedPhotos: uploadedCount + folderPhotosUploaded,
      duplicatesFound: totalDuplicates,
      trashedDuplicates,
    },
  };
}

/**
 * Exporte les recettes au format CSV (ouvrable directement dans Google Sheets / Excel).
 */
export function buildRecipesCsv(recipes, families, familyMembers = FAMILY_MEMBERS) {
  const members = getFamilyMembers(familyMembers);
  const famById = new Map(families.map((f) => [f.id, f.label]));
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Nom',
    'Famille',
    'Rôle',
    'Rythme',
    'Petit Chef',
    'Ingrédients',
    ...members.map((m) => `Note ${m.name}`),
    'Lien',
    'Notes',
  ];
  const rows = recipes.map((r) => [
    r.title,
    famById.get(r.family) || r.family,
    r.role,
    (r.pace || []).join(', '),
    r.petit_chef ? 'Oui' : 'Non',
    (r.ingredients || []).map((i) => `${i.qty ? i.qty + ' ' : ''}${i.unit ? i.unit + ' ' : ''}${i.name}`).join(' ; '),
    ...members.map((m) => r.ratings?.[m.id] ?? ''),
    r.source_url || '',
    r.notes || '',
  ]);
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(esc).join(';')).join('\r\n');
}
