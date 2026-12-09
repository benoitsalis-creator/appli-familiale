import { FAMILY_MEMBERS, getFamilyMembers, getKidsMembers, WEEK_SLOTS_TEMPLATE } from '../data/initialState';
import { blobToDataUrl, dataUrlToBlob } from './photoStore';

// Scope `drive` (au lieu de `drive.file`) afin que les deux parents voient et modifient
// exactement LES MÊMES fichiers partagés dans Maison/ sans créer de doublons !
const SCOPES = 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/calendar.events';

/**
 * Adaptateur Google Drive (`Maison/` + sous-dossier `Maison/photos/`) + Google Agenda (1 clic, sans doublons).
 * Utilise Google Identity Services côté navigateur (100 % gratuit, aucun serveur requis).
 */
export class GoogleDriveAdapter {
  constructor() {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
  }

  isConnected() {
    return Boolean(this.accessToken && Date.now() < this.tokenExpiresAt);
  }

  async loadGisScript() {
    if (window.google?.accounts?.oauth2) return;
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = resolve;
      s.onerror = () =>
        reject(new Error('Impossible de charger Google Identity Services (hors-ligne ou bloqué).'));
      document.head.appendChild(s);
    });
  }

  async signIn(clientId, forceConsent = false, options = {}) {
    if (!clientId || !clientId.trim()) {
      throw new Error(
        'Renseignez votre identifiant Client OAuth Google dans les Réglages pour activer la synchro Drive.'
      );
    }

    // Sur APK Android natif (Capacitor), les popups GIS ouvrent des onglets Chrome isolés.
    // On utilise donc un vrai Chrome Custom Tab + retour par lien profond vers l'APK !
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    const nativeOAuth = cap?.Plugins?.NativeOAuth;
    if (nativeOAuth && typeof nativeOAuth.startAuth === 'function') {
      const redirectUri = String(options.oauthRedirectUrl || '').trim();
      if (!redirectUri) {
        throw new Error(
          'Dans l’APK Android, renseignez d’abord « URL de votre PWA (redirection OAuth) » dans Réglages → Google Drive (puis ajoutez-la dans Google Cloud Console → URI de redirection autorisés).'
        );
      }
      const params = new URLSearchParams({
        client_id: clientId.trim(),
        redirect_uri: redirectUri,
        response_type: 'token',
        scope: SCOPES,
        include_granted_scopes: 'true',
        state: 'appli_native_oauth',
        prompt: forceConsent ? 'consent' : 'select_account',
      });
      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      const res = await nativeOAuth.startAuth({ authUrl });
      if (res?.error) {
        throw new Error(res.error);
      }
      if (!res?.accessToken) {
        throw new Error('Connexion annulée ou jeton Google non reçu.');
      }
      const expiresSec = Number(res.expiresIn || 3600);
      this.accessToken = res.accessToken;
      this.tokenExpiresAt = Date.now() + Math.max(60, expiresSec - 60) * 1000;
      return true;
    }

    await this.loadGisScript();
    return new Promise((resolve, reject) => {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId.trim(),
        scope: SCOPES,
        callback: (resp) => {
          if (resp.error) {
            reject(new Error(resp.error_description || resp.error));
            return;
          }
          this.accessToken = resp.access_token;
          this.tokenExpiresAt = Date.now() + (resp.expires_in - 60) * 1000;
          resolve(true);
        },
      });
      tokenClient.requestAccessToken({ prompt: forceConsent ? 'consent' : '' });
    });
  }

  signOut() {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
  }

  async driveFetch(url, options = {}) {
    if (!this.isConnected()) throw new Error('Non connecté à Google Drive.');
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        ...(options.headers || {}),
      },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Erreur Google API (${res.status}) : ${txt.slice(0, 140)}`);
    }
    return res;
  }

  /**
   * Liste TOUS les fichiers portant ce nom dans le dossier, du plus récent au plus ancien.
   */
  async findAllFilesInFolder(folderId, filename, mimeType = null) {
    const mimeClause = mimeType ? ` and mimeType='${mimeType}'` : '';
    const q = encodeURIComponent(
      `name='${filename}' and '${folderId}' in parents and trashed=false${mimeClause}`
    );
    const res = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,size)&supportsAllDrives=true&includeItemsFromAllDrives=true`
    );
    const data = await res.json();
    return data.files || [];
  }

  async findFileInFolder(folderId, filename) {
    const files = await this.findAllFilesInFolder(folderId, filename);
    return files[0] || null;
  }

  async readJsonById(fileId) {
    const res = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`
    );
    return await res.json();
  }

  async readAllJsonCopies(folderId, filename) {
    const files = await this.findAllFilesInFolder(folderId, filename);
    const docs = [];
    for (const f of files) {
      try {
        const data = await this.readJsonById(f.id);
        docs.push({ file: f, data });
      } catch {
        // Ignorer un éventuel fichier corrompu
      }
    }
    return { files, docs };
  }

  async trashFile(fileId) {
    await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?supportsAllDrives=true`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({ trashed: true }),
      }
    );
  }

  async writeJsonFile(folderId, filename, payload, targetFileId = null) {
    const existingId = targetFileId || (await this.findFileInFolder(folderId, filename))?.id;
    const content = JSON.stringify(payload, null, 2);

    if (existingId) {
      await this.driveFetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=media&supportsAllDrives=true`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json; charset=UTF-8' },
          body: content,
        }
      );
      return existingId;
    }

    const boundary = 'appli_familiale_boundary';
    const metadata = JSON.stringify({
      name: filename,
      parents: [folderId],
      mimeType: 'application/json',
    });
    const multipart =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n` +
      `--${boundary}--`;

    const res = await this.driveFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true',
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body: multipart,
      }
    );
    const created = await res.json();
    return created.id;
  }

  /**
   * Crée ou retrouve le sous-dossier `Maison/photos/` afin que les photos ne gonflent jamais `recipes.json`.
   */
  async ensurePhotosFolder(parentFolderId) {
    const folders = await this.findAllFilesInFolder(
      parentFolderId,
      'photos',
      'application/vnd.google-apps.folder'
    );
    if (folders.length > 0) return folders[0].id;

    const res = await this.driveFetch(
      'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify({
          name: 'photos',
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId],
        }),
      }
    );
    const created = await res.json();
    return created.id;
  }

  async uploadPhotoToDrive(photosFolderId, photoId, dataUrl) {
    const filename = `${photoId}.jpg`;
    const existing = await this.findFileInFolder(photosFolderId, filename);
    if (existing) return existing.id;

    const blob = dataUrlToBlob(dataUrl);
    const meta = new Blob(
      [JSON.stringify({ name: filename, parents: [photosFolderId], mimeType: blob.type || 'image/jpeg' })],
      { type: 'application/json' }
    );
    const form = new FormData();
    form.append('metadata', meta);
    form.append('file', blob, filename);

    const res = await this.driveFetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true',
      {
        method: 'POST',
        body: form,
      }
    );
    const created = await res.json();
    return created.id;
  }

  async downloadPhotoFromDrive(driveFileId) {
    const res = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media&supportsAllDrives=true`
    );
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  }

  /**
   * Synchronise les 10 créneaux de la semaine vers Google Agenda (sans doublons).
   */
  async syncWeekToGoogleCalendar(mondayIso, weekSlots, recipes, responsibilities, familyMembers = FAMILY_MEMBERS) {
    const members = getFamilyMembers(familyMembers);
    const kidIds = new Set(getKidsMembers(members).map((m) => m.id));
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const memberById = new Map(members.map((m) => [m.id, m]));
    const monday = new Date(mondayIso);
    let syncedCount = 0;

    for (const tpl of WEEK_SLOTS_TEMPLATE) {
      const slot = weekSlots.find((s) => s.key === tpl.key);
      if (!slot) continue;
      const recipe =
        slot.specialType === 'decouverte'
          ? slot.discoveryRecipe
          : slot.recipeId
            ? byId.get(slot.recipeId)
            : null;
      if (!recipe && !slot.specialType) continue;

      const offset = tpl.dayIndex === 0 ? 6 : tpl.dayIndex - 1;
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + offset);
      const startHour = tpl.moment === 'midi' ? 12 : 19;
      dt.setHours(startHour, 0, 0, 0);
      const end = new Date(dt.getTime() + 45 * 60000);

      const title = recipe
        ? `${recipe.icon || '🍽️'} ${recipe.title}`
        : `🍽️ ${slot.specialType === 'restes' ? 'Restes' : slot.specialType === 'exterieur' ? 'Extérieur / Invités' : 'Repas'}`;

      const chef = slot.petitChef ? memberById.get(slot.petitChef)?.name : null;
      const side = slot.sideId ? byId.get(slot.sideId)?.title : null;
      const kidTasks = (responsibilities?.tasks || [])
        .filter((t) => kidIds.has(t.assignee))
        .map((t) => `• ${memberById.get(t.assignee)?.name || 'Enfant'} : ${t.title}`)
        .join('\n');

      const desc = [
        side ? `Accompagnement : ${side}` : '',
        chef ? `Petit Chef : ${chef}` : '',
        recipe?.notes ? `Note : ${recipe.notes}` : '',
        kidTasks ? `\nMissions enfants :\n${kidTasks}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const syncTag = `appliFamiliale_${mondayIso.slice(0, 10)}_${tpl.key}`;
      const listRes = await this.driveFetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?privateExtendedProperty=${encodeURIComponent(`syncTag=${syncTag}`)}`
      );
      const existing = (await listRes.json()).items?.[0];

      const body = {
        summary: title,
        description: desc,
        start: { dateTime: dt.toISOString() },
        end: { dateTime: end.toISOString() },
        extendedProperties: { private: { syncTag } },
      };

      if (existing) {
        await this.driveFetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events/${existing.id}`,
          { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        );
      } else {
        await this.driveFetch(
          'https://www.googleapis.com/calendar/v3/calendars/primary/events',
          { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        );
      }
      syncedCount += 1;
    }

    return syncedCount;
  }

  /**
   * Lit le fichier `missions_tour_de_controle.csv` (ou un Google Sheet du même nom exporté en CSV)
   * depuis le dossier privé Drive `Maison/`.
   */
  async readMissionsCsvFromFolder(folderId) {
    if (!folderId || !this.isConnected()) return null;
    const q = encodeURIComponent(
      `'${folderId}' in parents and trashed=false and (name='missions_tour_de_controle.csv' or name='missions_tour_de_controle' or name='Missions Tour de Contrôle')`
    );
    const res = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,mimeType)&supportsAllDrives=true&includeItemsFromAllDrives=true`
    );
    const files = (await res.json()).files || [];
    if (files.length === 0) return null;
    const f = files[0];
    if (f.mimeType === 'application/vnd.google-apps.spreadsheet') {
      const exp = await this.driveFetch(
        `https://www.googleapis.com/drive/v3/files/${f.id}/export?mimeType=text/csv&supportsAllDrives=true`
      );
      return await exp.text();
    }
    const raw = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media&supportsAllDrives=true`
    );
    return await raw.text();
  }

  /**
   * Liste les fichiers audio (.mp3, .m4a, .ogg, .wav, .aac, .webm) dans le sous-dossier `Maison/musiques/`.
   */
  async listAudioFilesInSubfolder(folderId, subfolderName = 'musiques') {
    if (!folderId || !this.isConnected()) return [];
    const folderQ = encodeURIComponent(
      `name='${subfolderName}' and '${folderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
    );
    const fRes = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${folderQ}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`
    );
    const sub = ((await fRes.json()).files || [])[0];
    if (!sub?.id) return [];

    const filesQ = encodeURIComponent(`'${sub.id}' in parents and trashed=false`);
    const listRes = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${filesQ}&pageSize=50&fields=files(id,name,mimeType,size)&supportsAllDrives=true&includeItemsFromAllDrives=true`
    );
    const files = (await listRes.json()).files || [];
    return files.filter(
      (f) =>
        /^audio\//i.test(f.mimeType || '') ||
        /\.(mp3|m4a|ogg|wav|aac|webm)$/i.test(f.name || '')
    );
  }

  async downloadBlobById(fileId) {
    const res = await this.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true`
    );
    return await res.blob();
  }
}

/**
 * Fallback 100 % hors-ligne : génère un fichier .ics importable en 1 tap dans Google Agenda sur Pixel !
 */
export function buildWeekIcsFile(mondayIso, weekSlots, recipes, familyMembers = FAMILY_MEMBERS) {
  const members = getFamilyMembers(familyMembers);
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const memberById = new Map(members.map((m) => [m.id, m]));
  const monday = new Date(mondayIso);
  const pad = (n) => String(n).padStart(2, '0');
  const fmtIcs = (d) =>
    `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//L Appli Familiale//Maison//FR',
    'CALSCALE:GREGORIAN',
  ];

  for (const tpl of WEEK_SLOTS_TEMPLATE) {
    const slot = weekSlots.find((s) => s.key === tpl.key);
    if (!slot) continue;
    const recipe =
      slot.specialType === 'decouverte'
        ? slot.discoveryRecipe
        : slot.recipeId
          ? byId.get(slot.recipeId)
          : null;
    if (!recipe && !slot.specialType) continue;

    const offset = tpl.dayIndex === 0 ? 6 : tpl.dayIndex - 1;
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + offset);
    dt.setHours(tpl.moment === 'midi' ? 12 : 19, 0, 0, 0);
    const end = new Date(dt.getTime() + 45 * 60000);
    const summary = recipe ? `${recipe.icon || '🍽️'} ${recipe.title}` : `🍽️ ${slot.specialType}`;
    const chef = slot.petitChef ? `Petit Chef : ${memberById.get(slot.petitChef)?.name}` : '';
    const side = slot.sideId ? `Accompagnement : ${byId.get(slot.sideId)?.title}` : '';

    lines.push(
      'BEGIN:VEVENT',
      `UID:appli-familiale-${mondayIso.slice(0, 10)}-${tpl.key}@maison`,
      `DTSTART:${fmtIcs(dt)}`,
      `DTEND:${fmtIcs(end)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${[side, chef, recipe?.notes || ''].filter(Boolean).join('\\n')}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
