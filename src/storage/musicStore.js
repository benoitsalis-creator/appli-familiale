/**
 * Stockage audio local hors-ligne (IndexedDB) pour la Boîte à Musique Disco des enfants.
 * Aucun MP3 n'est embarqué dans l'APK : les parents ajoutent des fichiers depuis l'appareil
 * ou synchronisent le dossier privé Google Drive `Maison/musiques/`.
 */

const DB_NAME = 'appli_familiale_music_v1';
const STORE_NAME = 'tracks';

const TRACK_COLORS = ['#E5A938', '#4E9A7A', '#D96B52', '#5A8CC2', '#9C6FB8', '#D97B93'];
const TRACK_EMOJIS = ['🎵', '🎶', '🪩', '🎸', '🥁', '🎹', '🎷', '🎤', '🌟', '🦄'];

function openMusicDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function cleanTrackTitle(filename) {
  return String(filename || 'Chanson')
    .replace(/\.(mp3|m4a|ogg|wav|aac|flac|webm)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

export async function listLocalTracks() {
  try {
    const db = await openMusicDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).map((t) => ({
          id: t.id,
          title: t.title,
          emoji: t.emoji || '🎵',
          color: t.color || '#E5A938',
          source: t.source || 'local',
          driveId: t.driveId || null,
          size: t.size || 0,
          addedAt: t.addedAt || 0,
        }));
        rows.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getTrackBlobUrl(trackId) {
  const db = await openMusicDb();
  const rec = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(trackId);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  if (!rec?.blob) return null;
  return URL.createObjectURL(rec.blob);
}

export async function saveLocalTrackBlob({ id, title, blob, source = 'local', driveId = null, idx = 0 }) {
  const db = await openMusicDb();
  const trackId = id || `trk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    id: trackId,
    title: cleanTrackTitle(title),
    emoji: TRACK_EMOJIS[Math.abs(idx + trackId.length) % TRACK_EMOJIS.length],
    color: TRACK_COLORS[Math.abs(idx + trackId.length) % TRACK_COLORS.length],
    source,
    driveId,
    size: blob?.size || 0,
    blob,
    addedAt: Date.now(),
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  return record;
}

export async function deleteLocalTrack(trackId) {
  const db = await openMusicDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(trackId);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
