import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarPlus,
  Camera,
  Check,
  Dices,
  Film,
  FolderPlus,
  Hammer,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageCircleHeart,
  Mic,
  Pill,
  Pin,
  Plus,
  ScanText,
  Share2,
  ShoppingBag,
  StickyNote,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  CHANTIER_CATEGORIES,
  formatKidsNames,
  formatMemberLabel,
  getFamilyMembers,
  getKidsMembers,
  getParentsMembers,
  MEDIA_TYPES,
  RDV_THEMES,
} from '../data/initialState';
import { ocrBillPhoto } from '../engine/aiAssistant';
import { compressImageFile } from '../engine/mealEngine';
import { guessFolderIcon } from '../engine/smartCapture';
import { putPhotoLocal } from '../storage/photoStore';
import { resolvePhotoDataUrl } from '../storage/StorageAdapter';

const EMPTY = [];

const MED_MOMENTS = [
  { id: 'matin', label: '☀️ Matin', hour: 8 },
  { id: 'midi', label: '🍽️ Midi', hour: 12 },
  { id: 'soir', label: '🌙 Soir', hour: 19 },
];

const BOOK_STATUS_CYCLE = {
  a_lire: { label: 'À lire', next: 'en_cours' },
  en_cours: { label: 'En cours', next: 'lu' },
  lu: { label: 'Lu ✅', next: 'a_lire' },
};

const MEDIA_STATUS_CYCLE = {
  a_voir: { label: 'À voir', gameLabel: 'À faire', next: 'en_cours' },
  en_cours: { label: 'En cours', gameLabel: 'En cours', next: 'vu' },
  vu: { label: 'Vu ✅', gameLabel: 'Fini ✅', next: 'a_voir' },
};

export function WishlistView({
  state,
  initialSubTab = 'chantier',
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onAddMedia,
  onUpdateMedia,
  onDeleteMedia,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAddOuting,
  onUpdateOuting,
  onDeleteOuting,
  onAddAppointment,
  onUpdateAppointment,
  onDeleteAppointment,
  onAddChantierShopping,
  onUpdateChantierShopping,
  onDeleteChantierShopping,
  onAddChantierTodo,
  onUpdateChantierTodo,
  onDeleteChantierTodo,
  onAddCustomFolder,
  onDeleteCustomFolder,
  onAddCustomFolderItem,
  onUpdateCustomFolderItem,
  onDeleteCustomFolderItem,
  onAddPersonalMemoFolder,
  onTogglePersonalMemoPrivacy,
  onDeletePersonalMemoFolder,
  onAddPersonalMemoItem,
  onUpdatePersonalMemoItem,
  onDeletePersonalMemoItem,
  onAddMedication,
  onUpdateMedication,
  onToggleMedicationDose,
  onDeleteMedication,
  onExportMedicationIcs,
  onAddQuote,
  onDeleteQuote,
  onExportAppointmentIcs,
  onOpenSmartCapture,
  notify,
}) {
  const members = useMemo(() => getFamilyMembers(state.familyMembers), [state.familyMembers]);
  const kids = useMemo(() => getKidsMembers(members), [members]);
  const parents = useMemo(() => getParentsMembers(members), [members]);
  const parent1 = parents[0] || { id: 'parent1', name: 'Maman', emoji: '🌿' };
  const parent2 = parents[1] || { id: 'parent2', name: 'Papa', emoji: '🦚' };
  const kidsLabel = formatKidsNames(members);
  const kidsLabelWithAge = formatKidsNames(members, { withAge: true });
  const parentsLabel =
    parents.length >= 2 ? `${parents[0].name} et ${parents[1].name}` : 'les deux parents';
  const defaultKidName = kids[kids.length - 1]?.name || kids[0]?.name || 'Enfant';

  const [subTab, setSubTab] = useState(initialSubTab);

  // Dossiers personnalisés (Factures à payer, Ordonnances & Santé, Jardin…)
  const customFolders = state.wishlist?.customFolders || EMPTY;
  const [selectedFolderId, setSelectedFolderId] = useState(() => customFolders[0]?.id || null);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderItemTitle, setFolderItemTitle] = useState('');
  const [folderItemDetail, setFolderItemDetail] = useState('');
  const [folderItemAmount, setFolderItemAmount] = useState('');
  const [folderItemPhoto, setFolderItemPhoto] = useState(null);
  const [billOcrBusy, setBillOcrBusy] = useState(false);
  const [resolvedDocPhotos, setResolvedDocPhotos] = useState({});
  const [zoomDoc, setZoomDoc] = useState(null); // { src, title, detail }

  // Mémos personnels Parent 1 & Parent 2 (avec sous-dossiers + option Privé local)
  const [selectedMemoFolderByOwner, setSelectedMemoFolderByOwner] = useState({ parent1: null, parent2: null });
  const [newMemoFolderName, setNewMemoFolderName] = useState('');
  const [newMemoFolderPrivate, setNewMemoFolderPrivate] = useState(true);
  const [memoItemTitle, setMemoItemTitle] = useState('');
  const [memoItemDetail, setMemoItemDetail] = useState('');

  // Médicaments & traitements en cours
  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const [medName, setMedName] = useState('');
  const [medPerson, setMedPerson] = useState('');
  const effectiveMedPerson = medPerson || defaultKidName;
  const [medDosage, setMedDosage] = useState('');
  const [medTimes, setMedTimes] = useState(['matin', 'soir']);
  const [medEndDate, setMedEndDate] = useState('');

  const activeFolder =
    customFolders.find((f) => f.id === selectedFolderId) || customFolders[0] || null;

  useEffect(() => {
    let cancelled = false;
    async function loadFolderPhotos() {
      for (const f of customFolders) {
        for (const it of f.items || []) {
          if (!it.photo?.id || resolvedDocPhotos[it.photo.id]) continue;
          const url = await resolvePhotoDataUrl(it.photo);
          if (!cancelled && url) {
            setResolvedDocPhotos((prev) => ({ ...prev, [it.photo.id]: url }));
          }
        }
      }
    }
    loadFolderPhotos();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customFolders]);

  const customFoldersRemaining = useMemo(
    () =>
      customFolders.reduce(
        (acc, f) => acc + (f.items || []).filter((it) => !it.done).length,
        0
      ),
    [customFolders]
  );

  // Chantier forms + Mode Magasin
  const [chShopTitle, setChShopTitle] = useState('');
  const [chShopCat, setChShopCat] = useState('gros_oeuvre');
  const [chShopDetail, setChShopDetail] = useState('');
  const [chShopStore, setChShopStore] = useState('');
  const [chShopAmount, setChShopAmount] = useState('');
  const [chStoreMode, setChStoreMode] = useState(false);
  const [chTodoTitle, setChTodoTitle] = useState('');
  const [chTodoDetail, setChTodoDetail] = useState('');

  // Pépites des enfants form
  const [quoteChild, setQuoteChild] = useState('');
  const effectiveQuoteChild = quoteChild || defaultKidName;
  const [quoteText, setQuoteText] = useState('');

  // Sorties enfants form
  const [outTitle, setOutTitle] = useState('');
  const [outLoc, setOutLoc] = useState('');
  const [outWeather, setOutWeather] = useState('Toute météo');

  // RDV form
  const [rdvTitle, setRdvTitle] = useState('');
  const [rdvTheme, setRdvTheme] = useState('medecin');
  const [rdvDate, setRdvDate] = useState('');
  const [rdvFilter, setRdvFilter] = useState('all');

  // Livres form
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookBy, setBookBy] = useState('');
  const [bookFor, setBookFor] = useState('Famille');

  // Films / Séries / Jeux form
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaType, setMediaType] = useState('Film');
  const [mediaAudience, setMediaAudience] = useState('En couple');
  const [mediaPlatform, setMediaPlatform] = useState('');
  const [mediaRecommendedBy, setMediaRecommendedBy] = useState('');
  const [mediaCategoryFilter, setMediaCategoryFilter] = useState('all'); // all | screen | video_game | board_game
  const [mediaAudienceFilter, setMediaAudienceFilter] = useState('all');
  const [pickedMedia, setPickedMedia] = useState(null);

  // Notes form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const books = state.wishlist?.books || EMPTY;
  const media = state.wishlist?.media || EMPTY;
  const outings = state.wishlist?.outings || EMPTY;
  const appointments = state.wishlist?.appointments || EMPTY;
  const chantierShopping = state.wishlist?.chantierShopping || EMPTY;
  const chantierTodos = state.wishlist?.chantierTodos || EMPTY;
  const medications = state.wishlist?.medications || EMPTY;
  const quotes = state.wishlist?.quotes || EMPTY;
  const notes = state.wishlist?.notes || EMPTY;
  const personalMemos = state.personalMemos || { parent1: EMPTY, parent2: EMPTY };
  const p1Pending = (personalMemos.parent1 || EMPTY).reduce(
    (sum, f) => sum + (f.items || EMPTY).filter((it) => !it.done).length,
    0
  );
  const p2Pending = (personalMemos.parent2 || EMPTY).reduce(
    (sum, f) => sum + (f.items || EMPTY).filter((it) => !it.done).length,
    0
  );

  const activeMedsCount = useMemo(
    () => medications.filter((m) => m.active !== false).length,
    [medications]
  );

  const ordoFolder = useMemo(
    () => customFolders.find((f) => /ordonnance|sant[eé]/i.test(f.name || '')) || null,
    [customFolders]
  );

  const sortedNotes = useMemo(
    () => [...notes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)),
    [notes]
  );

  const filteredAppointments = useMemo(
    () => (rdvFilter === 'all' ? appointments : appointments.filter((a) => a.theme === rdvFilter)),
    [appointments, rdvFilter]
  );

  const filteredMedia = useMemo(() => {
    const typeGroup = (t) => MEDIA_TYPES.find((mt) => mt.id === t)?.group || 'screen';
    return media.filter((m) => {
      if (mediaCategoryFilter !== 'all' && typeGroup(m.type) !== mediaCategoryFilter) {
        return false;
      }
      if (mediaAudienceFilter === 'all') return true;
      if (mediaAudienceFilter === 'En famille') {
        return String(m.audience || '').startsWith('En famille');
      }
      return m.audience === mediaAudienceFilter;
    });
  }, [media, mediaCategoryFilter, mediaAudienceFilter]);

  const chantierRemaining =
    chantierShopping.filter((i) => !i.done).length + chantierTodos.filter((i) => !i.done).length;

  const activeFolderPendingTotal = useMemo(() => {
    if (!activeFolder) return 0;
    return (activeFolder.items || [])
      .filter((it) => !it.done)
      .reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
  }, [activeFolder]);

  const chantierBudget = useMemo(() => {
    let pending = 0;
    let total = 0;
    for (const it of chantierShopping) {
      const val = Number(it.amount) || 0;
      if (val > 0) {
        total += val;
        if (!it.done) pending += val;
      }
    }
    return { pending, total };
  }, [chantierShopping]);

  const handlePickTonightMovie = () => {
    const pool = filteredMedia.filter((m) => m.status !== 'vu');
    if (pool.length === 0) {
      notify('Aucun film/série « À voir » dans ce filtre !');
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setPickedMedia(chosen);
    notify(`🎬 Ce soir : « ${chosen.title} » !`);
  };

  const handleShareDocPhoto = async (photoSrc, title, detail = '') => {
    if (!photoSrc) return;
    const safeName = `${String(title || 'ordonnance').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'document'}.jpg`;
    const shareText = `Bonjour, voici le document : ${title}${detail ? ` (${detail})` : ''}.`;
    try {
      const resp = await fetch(photoSrc);
      const blob = await resp.blob();
      const file = new File([blob], safeName, { type: blob.type || 'image/jpeg' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: title || 'Ordonnance / Document',
          text: shareText,
        });
        notify('📤 Photo prête à envoyer (Mail, Pharmacie, WhatsApp…) !');
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }

    // Fallback universel : téléchargement image + ouverture mail pré-rempli
    try {
      const a = document.createElement('a');
      a.href = photoSrc;
      a.download = safeName;
      a.click();
      notify('📥 Image téléchargée — vous pouvez la joindre directement à votre e-mail !');
    } catch {
      notify('Impossible de partager cette photo sur ce navigateur.');
    }
  };

  const handleNewItemPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      const photoId = `ph-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await putPhotoLocal(photoId, dataUrl);
      setFolderItemPhoto({ id: photoId, dataUrl, driveFileId: null, addedAt: new Date().toISOString() });
    } catch {
      notify('Impossible de lire la photo.');
    }
    e.target.value = '';
  };

  const handleRunBillOcr = async () => {
    const apiKey = state.settings?.geminiApiKey?.trim();
    if (!apiKey) {
      notify("Ajoutez votre clé Gemini gratuite dans ⚙️ Réglages pour lire les factures !");
      return;
    }
    if (!folderItemPhoto?.dataUrl) return;
    setBillOcrBusy(true);
    try {
      const parsed = await ocrBillPhoto(apiKey, folderItemPhoto.dataUrl);
      if (parsed.title) setFolderItemTitle(parsed.title);
      if (parsed.detail) setFolderItemDetail(parsed.detail);
      if (parsed.amount !== null && parsed.amount !== undefined && !Number.isNaN(Number(parsed.amount))) {
        setFolderItemAmount(String(parsed.amount));
      }
      notify('✨ Facture lue par l’IA ! Vérifiez et ajoutez.');
    } catch (err) {
      notify(err.message || 'Impossible de lire cette facture.');
    } finally {
      setBillOcrBusy(false);
    }
  };

  const handleAttachPhotoToExisting = async (folderId, itemId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      const photoId = `ph-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await putPhotoLocal(photoId, dataUrl);
      setResolvedDocPhotos((prev) => ({ ...prev, [photoId]: dataUrl }));
      onUpdateCustomFolderItem(folderId, itemId, {
        photo: { id: photoId, dataUrl, driveFileId: null, addedAt: new Date().toISOString() },
      });
      notify('📷 Photo jointe !');
    } catch {
      notify('Impossible de lire la photo.');
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* En-tête + 9 sous-onglets */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="section-head">
          <div>
            <h2 className="section-title" style={{ fontSize: '1.25rem' }}>
              Maison, Santé, Chantier &amp; Dossiers
            </h2>
            <p className="section-sub">
              Ordonnances + partage pharmacie, rappels médicaments, factures, jardin, chantier &amp; souvenirs
            </p>
          </div>
          {onOpenSmartCapture && (
            <button type="button" className="btn btn-accent btn-sm" onClick={onOpenSmartCapture}>
              <Mic size={15} />
              <span>Dicter / Photo</span>
            </button>
          )}
        </div>

        <div className="chip-bar">
          {[
            { id: 'folders', label: `📁 Dossiers (${customFoldersRemaining})` },
            { id: 'memo_p1', label: `${parent1.emoji} Mémo ${parent1.name} (${p1Pending})` },
            { id: 'memo_p2', label: `${parent2.emoji} Mémo ${parent2.name} (${p2Pending})` },
            { id: 'meds', label: `💊 Santé (${activeMedsCount})` },
            { id: 'chantier', label: `🏗️ Chantier (${chantierRemaining})` },
            { id: 'quotes', label: `💬 Pépites (${quotes.length})` },
            { id: 'outings', label: `🎈 Sorties (${outings.filter((o) => !o.done).length})` },
            { id: 'appointments', label: `📅 RDV (${appointments.length})` },
            { id: 'media', label: `🎬 Films, Séries & Jeux (${media.length})` },
            { id: 'books', label: `📚 Livres (${books.length})` },
            { id: 'notes', label: `📝 Notes (${notes.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip ${subTab === t.id ? 'active' : ''}`}
              onClick={() => setSubTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* ==================== 0. DOSSIERS PERSONNALISÉS (Factures, Voiture, etc.) ==================== */}
      {subTab === 'folders' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Barre des dossiers + création nouveau dossier */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FolderPlus size={17} /> Mes dossiers thématiques
              </h3>
              <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                Créez-en ici ou à la voix (« Nouveau dossier Factures à payer : … »)
              </span>
            </div>

            <div className="chip-bar">
              {customFolders.map((f) => {
                const pending = (f.items || []).filter((i) => !i.done).length;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip ${activeFolder?.id === f.id ? 'active' : ''}`}
                    onClick={() => setSelectedFolderId(f.id)}
                  >
                    {f.icon || '📁'} {f.name} ({pending})
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                const createdId = onAddCustomFolder(newFolderName.trim(), guessFolderIcon(newFolderName));
                if (createdId) setSelectedFolderId(createdId);
                setNewFolderName('');
              }}
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
            >
              <input
                className="input"
                style={{ flex: 1, minWidth: 190 }}
                placeholder="Créer un nouveau dossier (ex. Voiture, Idées cadeaux, Administratif…)"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
              <button type="submit" className="btn btn-soft btn-sm">
                <FolderPlus size={15} /> Créer dossier
              </button>
            </form>
          </section>

          {/* Contenu du dossier sélectionné */}
          {activeFolder && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="section-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 className="section-title" style={{ fontSize: '1.15rem' }}>
                    {activeFolder.icon || '📁'} {activeFolder.name}
                  </h3>
                  {activeFolderPendingTotal > 0 && (
                    <span className="pill pill-accent">
                      💶 Total à régler : {activeFolderPendingTotal.toFixed(2).replace(/\.00$/, '')} €
                    </span>
                  )}
                </div>
                {customFolders.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-outline btn-xs"
                    onClick={() => onDeleteCustomFolder(activeFolder.id)}
                  >
                    <Trash2 size={13} /> Supprimer dossier
                  </button>
                )}
              </div>

              {/* Ajout d'une action / facture + photo directe / galerie + OCR IA */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!folderItemTitle.trim() && !folderItemPhoto) return;
                  const parsedAmount = parseFloat(String(folderItemAmount).replace(',', '.'));
                  onAddCustomFolderItem(activeFolder.id, {
                    title: folderItemTitle.trim() || 'Document photo',
                    detail: folderItemDetail.trim(),
                    amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null,
                    photo: folderItemPhoto,
                  });
                  if (folderItemPhoto?.dataUrl) {
                    setResolvedDocPhotos((prev) => ({ ...prev, [folderItemPhoto.id]: folderItemPhoto.dataUrl }));
                  }
                  setFolderItemTitle('');
                  setFolderItemDetail('');
                  setFolderItemAmount('');
                  setFolderItemPhoto(null);
                }}
                className="card-warm"
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div className="grid-2">
                  <input
                    className="input"
                    placeholder="Action ou facture (ex. Facture EDF) *"
                    value={folderItemTitle}
                    onChange={(e) => setFolderItemTitle(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      placeholder="Échéance / détail"
                      value={folderItemDetail}
                      onChange={(e) => setFolderItemDetail(e.target.value)}
                    />
                    <input
                      className="input"
                      style={{ width: 92 }}
                      inputMode="decimal"
                      placeholder="€"
                      value={folderItemAmount}
                      onChange={(e) => setFolderItemAmount(e.target.value)}
                    />
                  </div>
                </div>

                {folderItemPhoto?.dataUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <img
                      src={folderItemPhoto.dataUrl}
                      alt="Aperçu document"
                      style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--brass)' }}
                    />
                    <button
                      type="button"
                      className="btn btn-accent btn-xs"
                      disabled={billOcrBusy}
                      onClick={handleRunBillOcr}
                    >
                      <ScanText size={13} />
                      <span>{billOcrBusy ? 'Lecture IA…' : '🔍 Lire facture (OCR IA)'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => setFolderItemPhoto(null)}
                    >
                      Retirer photo
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                      <Camera size={14} />
                      <span>📸 Appareil photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        style={{ display: 'none' }}
                        onChange={handleNewItemPhoto}
                      />
                    </label>
                    <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                      <ImageIcon size={14} />
                      <span>🖼️ Galerie</span>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={handleNewItemPhoto}
                      />
                    </label>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={15} /> Ajouter à « {activeFolder.name} »
                  </button>
                </div>
              </form>

              {/* Liste cochable des actions / factures du dossier */}
              {(activeFolder.items || []).length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)', textAlign: 'center', padding: '12px 0' }}>
                  Ce dossier est vide — ajoutez un élément ci-dessus ou dictez « Facture à payer : … » avec le bouton micro !
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {(activeFolder.items || []).map((item) => {
                    const photoSrc = item.photo ? item.photo.dataUrl || resolvedDocPhotos[item.photo.id] : null;
                    return (
                      <div
                        key={item.id}
                        className={`shopping-row ${item.done ? 'checked' : ''}`}
                        style={{ alignItems: 'flex-start', gap: 10 }}
                      >
                        <button
                          type="button"
                          className="mission-check"
                          style={{
                            width: 28,
                            height: 28,
                            marginTop: 1,
                            background: item.done ? 'var(--primary)' : 'var(--bg)',
                            color: item.done ? '#FAF7F2' : 'transparent',
                            borderColor: item.done ? 'var(--primary)' : 'var(--brass)',
                          }}
                          onClick={() => onUpdateCustomFolderItem(activeFolder.id, item.id, { done: !item.done })}
                          aria-label="Valider"
                        >
                          <Check size={15} />
                        </button>

                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.92rem', textDecoration: item.done ? 'line-through' : 'none' }}>
                              {item.title}
                            </span>
                            {Number(item.amount) > 0 && (
                              <span className="pill pill-brass" style={{ fontSize: '0.72rem' }}>
                                {Number(item.amount).toFixed(2).replace(/\.00$/, '')} €
                              </span>
                            )}
                          </div>
                          {item.detail && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                              {item.detail}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                            {photoSrc && (
                              <>
                                <img
                                  src={photoSrc}
                                  alt={item.title}
                                  onClick={() => setZoomDoc({ src: photoSrc, title: item.title, detail: item.detail })}
                                  style={{
                                    width: 68,
                                    height: 68,
                                    objectFit: 'cover',
                                    borderRadius: 10,
                                    border: '1px solid var(--brass)',
                                    cursor: 'zoom-in',
                                  }}
                                />
                                <button
                                  type="button"
                                  className="btn btn-soft btn-xs"
                                  onClick={() => handleShareDocPhoto(photoSrc, item.title, item.detail)}
                                  title="Partager ou envoyer cette photo par e-mail (ex. pharmacie)"
                                >
                                  <Share2 size={12} /> <span>Envoyer / Pharmacie</span>
                                </button>
                              </>
                            )}
                            {!photoSrc && (
                              <>
                                <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                                  <Camera size={12} /> <span>📸 Photo</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    style={{ display: 'none' }}
                                    onChange={(e) => handleAttachPhotoToExisting(activeFolder.id, item.id, e)}
                                  />
                                </label>
                                <label className="btn btn-outline btn-xs" style={{ cursor: 'pointer' }}>
                                  <ImageIcon size={12} /> <span>🖼️ Galerie</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    style={{ display: 'none' }}
                                    onChange={(e) => handleAttachPhotoToExisting(activeFolder.id, item.id, e)}
                                  />
                                </label>
                              </>
                            )}
                            <span className={`pill ${item.done ? 'pill-primary' : 'pill-accent'}`} style={{ fontSize: '0.72rem' }}>
                              {item.done ? 'Validé ✅' : 'À faire'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onDeleteCustomFolderItem(activeFolder.id, item.id)}
                          style={{ color: 'var(--muted)', padding: 4 }}
                          aria-label="Supprimer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {zoomDoc && (
        <div className="modal-backdrop" style={{ zIndex: 100 }} onClick={() => setZoomDoc(null)}>
          <div
            style={{ maxWidth: '94vw', maxHeight: '92vh', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomDoc.src}
              alt={zoomDoc.title || 'Document plein écran'}
              style={{ maxWidth: '94vw', maxHeight: '78vh', borderRadius: 16, display: 'block' }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => handleShareDocPhoto(zoomDoc.src, zoomDoc.title, zoomDoc.detail)}
              >
                <Share2 size={15} /> Envoyer par mail / Pharmacie
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoomDoc(null)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 0B. SANTÉ, ORDONNANCES & RAPPEL MÉDICAMENTS ==================== */}
      {subTab === 'meds' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Raccourci rapide vers le dossier Photos d'ordonnances */}
          {ordoFolder && (
            <section
              className="card-warm"
              style={{
                borderColor: 'var(--brass)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--primary)' }}>
                  📄 Photos d’ordonnances ({(ordoFolder.items || []).length})
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  Conservez vos ordonnances en photo et envoyez-les à la pharmacie en 1 clic par mail.
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setSelectedFolderId(ordoFolder.id);
                  setSubTab('folders');
                }}
              >
                <Camera size={14} /> Ouvrir Ordonnances
              </button>
            </section>
          )}

          {/* Ajout d'un traitement / rappel médicament */}
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!medName.trim()) return;
              onAddMedication?.({
                name: medName.trim(),
                person: effectiveMedPerson,
                dosage: medDosage.trim(),
                times: medTimes.length > 0 ? medTimes : ['matin'],
                endDate: medEndDate.trim(),
              });
              setMedName('');
              setMedDosage('');
              setMedEndDate('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 9 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Pill size={17} /> Rappel &amp; suivi des médicaments
            </h3>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
              Cochez chaque prise du jour — synchronisé entre {parentsLabel} pour ne jamais douter si la dose a été donnée !
            </p>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Médicament (ex. Amoxicilline, Doliprane…) *"
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
              />
              <select
                className="select"
                value={effectiveMedPerson}
                onChange={(e) => setMedPerson(e.target.value)}
              >
                {[...kids.slice().reverse(), ...parents].map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.emoji} {formatMemberLabel(m)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Posologie (ex. 1 pipette / 5 ml)"
                value={medDosage}
                onChange={(e) => setMedDosage(e.target.value)}
              />
              <input
                className="input"
                placeholder="Durée / jusqu'au (ex. 7 jours, 14/12)"
                value={medEndDate}
                onChange={(e) => setMedEndDate(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {MED_MOMENTS.map((m) => {
                  const selected = medTimes.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`chip ${selected ? 'active' : ''}`}
                      onClick={() =>
                        setMedTimes((prev) =>
                          prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                        )
                      }
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Ajouter traitement
              </button>
            </div>
          </form>

          {/* Liste des traitements suivis */}
          {medications.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.88rem' }}>
              Aucun traitement en cours — tant mieux ! Ajoutez un médicament ci-dessus dès qu’un suivi est nécessaire (il s’affichera aussi en 1 clic sur « Aujourd’hui »).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {medications.map((med) => {
                const todayMap = med.takenByDate?.[todayIso] || {};
                const isActive = med.active !== false;
                return (
                  <div
                    key={med.id}
                    className="card"
                    style={{ opacity: isActive ? 1 : 0.6, display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span className="serif" style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)' }}>
                            💊 {med.name}
                          </span>
                          <span className="pill pill-accent" style={{ fontSize: '0.72rem' }}>
                            {med.person || 'Famille'}
                          </span>
                          {!isActive && (
                            <span className="pill" style={{ fontSize: '0.72rem' }}>Terminé ✓</span>
                          )}
                        </div>
                        {(med.dosage || med.endDate) && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: 2 }}>
                            {[med.dosage, med.endDate ? `Jusqu’au ${med.endDate}` : ''].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteMedication?.(med.id)}
                        style={{ color: 'var(--muted)', padding: 4 }}
                        aria-label="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {/* Prises d'aujourd'hui cochables */}
                    {isActive && (
                      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                        {(med.times || ['matin']).map((momentId) => {
                          const meta = MED_MOMENTS.find((x) => x.id === momentId) || { label: momentId };
                          const taken = Boolean(todayMap[momentId]);
                          return (
                            <button
                              key={momentId}
                              type="button"
                              className={`btn btn-xs ${taken ? 'btn-primary' : 'btn-outline'}`}
                              onClick={() => onToggleMedicationDose?.(med.id, todayIso, momentId)}
                            >
                              {taken ? <Check size={13} /> : null}
                              <span>{meta.label} {taken ? 'donné ✓' : ''}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onUpdateMedication?.(med.id, { active: !isActive })}
                      >
                        {isActive ? 'Marquer traitement terminé' : 'Réactiver le traitement'}
                      </button>
                      {isActive && onExportMedicationIcs && (
                        <button
                          type="button"
                          className="btn btn-soft btn-xs"
                          onClick={() => onExportMedicationIcs(med)}
                        >
                          <Bell size={13} /> Rappel alarme (.ics)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 1. CHANTIER MAISON ==================== */}
      {subTab === 'chantier' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Courses Chantier */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="section-head" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 className="section-title" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Hammer size={17} /> Courses Chantier
                </h3>
                <span className="pill pill-accent">
                  {chantierShopping.filter((i) => !i.done).length} à acheter
                </span>
                {chantierBudget.total > 0 && (
                  <span className="pill pill-brass">
                    💶 Reste : {chantierBudget.pending.toFixed(0)} € (total {chantierBudget.total.toFixed(0)} €)
                  </span>
                )}
              </div>
              <button
                type="button"
                className={`btn btn-xs ${chStoreMode ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setChStoreMode((v) => !v)}
              >
                <ShoppingBag size={13} />
                <span>{chStoreMode ? '🛒 Mode Magasin actif' : '🛒 Mode Magasin'}</span>
              </button>
            </div>

            {!chStoreMode && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chShopTitle.trim()) return;
                  const parsedAmount = parseFloat(String(chShopAmount).replace(',', '.'));
                  onAddChantierShopping({
                    title: chShopTitle.trim(),
                    category: chShopCat,
                    detail: chShopDetail.trim(),
                    store: chShopStore.trim(),
                    amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null,
                  });
                  setChShopTitle('');
                  setChShopDetail('');
                  setChShopStore('');
                  setChShopAmount('');
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                <div className="grid-2">
                  <input
                    className="input"
                    placeholder="Matériel à acheter (ex. Vis bois 5×60) *"
                    value={chShopTitle}
                    onChange={(e) => setChShopTitle(e.target.value)}
                  />
                  <select
                    className="select"
                    value={chShopCat}
                    onChange={(e) => setChShopCat(e.target.value)}
                  >
                    {CHANTIER_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid-2">
                  <input
                    className="input"
                    placeholder="Précision / quantité / pièce"
                    value={chShopDetail}
                    onChange={(e) => setChShopDetail(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      placeholder="Magasin (Leroy Merlin…)"
                      value={chShopStore}
                      onChange={(e) => setChShopStore(e.target.value)}
                    />
                    <input
                      className="input"
                      style={{ width: 82 }}
                      inputMode="decimal"
                      placeholder="€"
                      value={chShopAmount}
                      onChange={(e) => setChShopAmount(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={15} /> Ajouter au chantier
                  </button>
                </div>
              </form>
            )}

            {CHANTIER_CATEGORIES.map((cat) => {
              const items = chantierShopping.filter(
                (i) => i.category === cat.id && (!chStoreMode || !i.done)
              );
              if (items.length === 0) return null;
              return (
                <div key={cat.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {cat.icon} {cat.label}
                  </div>
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className={`shopping-row ${item.done ? 'checked' : ''}`}
                      style={{ alignItems: 'flex-start' }}
                    >
                      <button
                        type="button"
                        className="mission-check"
                        style={{
                          width: chStoreMode ? 32 : 26,
                          height: chStoreMode ? 32 : 26,
                          marginTop: 1,
                          background: item.done ? 'var(--primary)' : 'var(--bg)',
                          color: item.done ? '#FAF7F2' : 'transparent',
                          borderColor: item.done ? 'var(--primary)' : 'var(--brass)',
                        }}
                        onClick={() => onUpdateChantierShopping(item.id, { done: !item.done })}
                        aria-label="Cocher"
                      >
                        <Check size={chStoreMode ? 17 : 14} />
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, fontSize: chStoreMode ? '0.98rem' : '0.9rem', textDecoration: item.done ? 'line-through' : 'none' }}>
                            {item.title}
                          </span>
                          {item.store && (
                            <span className="pill" style={{ fontSize: '0.7rem' }}>
                              🏪 {item.store}
                            </span>
                          )}
                          {Number(item.amount) > 0 && (
                            <span className="pill pill-brass" style={{ fontSize: '0.7rem' }}>
                              {Number(item.amount).toFixed(2).replace(/\.00$/, '')} €
                            </span>
                          )}
                        </div>
                        {item.detail && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                            {item.detail}
                          </div>
                        )}
                      </div>
                      {!chStoreMode && (
                        <button
                          type="button"
                          onClick={() => onDeleteChantierShopping(item.id)}
                          style={{ color: 'var(--muted)', padding: 4 }}
                          aria-label="Supprimer"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </section>

          {/* To-Do List Chantier */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: '1.1rem' }}>
                📋 To-Do List Chantier (Vérifications, contacts &amp; recherches)
              </h3>
              <span className="pill pill-primary">
                {chantierTodos.filter((i) => !i.done).length} en cours
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chTodoTitle.trim()) return;
                onAddChantierTodo({ title: chTodoTitle.trim(), detail: chTodoDetail.trim() });
                setChTodoTitle('');
                setChTodoDetail('');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 200 }}
                  placeholder="Tâche / contact / tuto à vérifier *"
                  value={chTodoTitle}
                  onChange={(e) => setChTodoTitle(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> Ajouter
                </button>
              </div>
              <input
                className="input"
                placeholder="Détails (optionnel)"
                value={chTodoDetail}
                onChange={(e) => setChTodoDetail(e.target.value)}
              />
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {chantierTodos.map((todo) => (
                <div
                  key={todo.id}
                  className={`shopping-row ${todo.done ? 'checked' : ''}`}
                  style={{ alignItems: 'flex-start' }}
                >
                  <button
                    type="button"
                    className="mission-check"
                    style={{
                      width: 26,
                      height: 26,
                      marginTop: 1,
                      background: todo.done ? 'var(--primary)' : 'var(--bg)',
                      color: todo.done ? '#FAF7F2' : 'transparent',
                      borderColor: todo.done ? 'var(--primary)' : 'var(--brass)',
                    }}
                    onClick={() => onUpdateChantierTodo(todo.id, { done: !todo.done })}
                    aria-label="Cocher"
                  >
                    <Check size={14} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', textDecoration: todo.done ? 'line-through' : 'none' }}>
                      {todo.title}
                    </div>
                    {todo.detail && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 2 }}>
                        {todo.detail}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteChantierTodo(todo.id)}
                    style={{ color: 'var(--muted)', padding: 4 }}
                    aria-label="Supprimer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== 1B. PÉPITES DES ENFANTS ==================== */}
      {subTab === 'quotes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!quoteText.trim()) return;
              onAddQuote?.({
                child: effectiveQuoteChild,
                text: quoteText.trim(),
                date: new Date().toISOString().slice(0, 10),
              });
              setQuoteText('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <MessageCircleHeart size={17} /> Pépites &amp; mots rigolos de {kidsLabel}
            </h3>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--muted)' }}>
              Dictez aussi au micro : « Pépite : les nuages sont en purée » !
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={effectiveQuoteChild}
                onChange={(e) => setQuoteChild(e.target.value)}
              >
                {kids.slice().reverse().map((k) => (
                  <option key={k.id} value={k.name}>
                    {k.emoji} {formatMemberLabel(k)}
                  </option>
                ))}
                <option value={kidsLabel}>
                  {kids.map((k) => k.emoji).join('')} {kidsLabel}
                </option>
              </select>
              <input
                className="input"
                style={{ flex: 1, minWidth: 200 }}
                placeholder="Qu'a-t-il dit aujourd'hui ? *"
                value={quoteText}
                onChange={(e) => setQuoteText(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Garder
              </button>
            </div>
          </form>

          {quotes.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.88rem' }}>
              Aucune pépite enregistrée pour l’instant — un vrai petit trésor à relire dans quelques années !
            </div>
          ) : (
            <div className="grid-cards">
              {quotes.map((q) => {
                const matchedKid = kids.find(
                  (k) => k.name.toLowerCase() === String(q.child || '').toLowerCase()
                );
                return (
                <div
                  key={q.id}
                  className="card-warm"
                  style={{ display: 'flex', flexDirection: 'column', gap: 8, borderColor: 'var(--brass)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="pill pill-accent" style={{ fontSize: '0.74rem' }}>
                      {matchedKid?.emoji || '💬'} {q.child || 'Enfants'}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {q.date && (
                        <span style={{ fontSize: '0.73rem', color: 'var(--muted)' }}>
                          {new Date(q.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteQuote?.(q.id)}
                        style={{ color: 'var(--muted)', padding: 2 }}
                        aria-label="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <p className="serif" style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.35, color: 'var(--ink)' }}>
                    « {q.text} »
                  </p>
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. SORTIES ENFANTS ==================== */}
      {subTab === 'outings' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!outTitle.trim()) return;
              onAddOuting({ title: outTitle.trim(), location: outLoc.trim(), weather: outWeather, note: '' });
              setOutTitle('');
              setOutLoc('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.05rem' }}>
              🎈 Idées de sorties avec {kidsLabelWithAge}
            </h3>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Idée de sortie (ex. Ferme pédagogique) *"
                value={outTitle}
                onChange={(e) => setOutTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Lieu / ville (optionnel)"
                value={outLoc}
                onChange={(e) => setOutLoc(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={outWeather}
                onChange={(e) => setOutWeather(e.target.value)}
              >
                <option value="Toute météo">🌤️ Toute météo</option>
                <option value="Soleil / Sec">☀️ Soleil / Extérieur</option>
                <option value="Jour de pluie">🌧️ Jour de pluie (intérieur)</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Ajouter
              </button>
            </div>
          </form>

          <div className="grid-cards">
            {outings.map((o) => (
              <div key={o.id} className="card" style={{ opacity: o.done ? 0.6 : 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div className="serif" style={{ fontSize: '1.05rem', textDecoration: o.done ? 'line-through' : 'none' }}>
                    🎈 {o.title}
                  </div>
                  <button type="button" onClick={() => onDeleteOuting(o.id)} style={{ color: 'var(--muted)' }} aria-label="Supprimer">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {o.location && (
                    <span className="pill" style={{ fontSize: '0.74rem' }}>
                      <MapPin size={12} /> {o.location}
                    </span>
                  )}
                  <span className="pill pill-primary" style={{ fontSize: '0.74rem' }}>{o.weather || 'Toute météo'}</span>
                </div>
                <button
                  type="button"
                  className={`btn btn-xs ${o.done ? 'btn-outline' : 'btn-soft'}`}
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => onUpdateOuting(o.id, { done: !o.done })}
                >
                  {o.done ? 'Fait ✅ (remettre à faire)' : 'Marquer comme fait'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== 3. RDV FAMILIAUX ==================== */}
      {subTab === 'appointments' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!rdvTitle.trim()) return;
              onAddAppointment({ title: rdvTitle.trim(), theme: rdvTheme, dateText: rdvDate.trim(), done: false });
              setRdvTitle('');
              setRdvDate('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.05rem' }}>
              📅 Rendez-vous &amp; moments familiaux par thématique
            </h3>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Ex : Pédiatre, Repas chez Mamie… *"
                value={rdvTitle}
                onChange={(e) => setRdvTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Quand ? (ex. Mardi 12 à 16h30)"
                value={rdvDate}
                onChange={(e) => setRdvDate(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <select
                className="select"
                style={{ width: 'auto' }}
                value={rdvTheme}
                onChange={(e) => setRdvTheme(e.target.value)}
              >
                {RDV_THEMES.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.icon} {th.label}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Ajouter RDV
              </button>
            </div>
          </form>

          <div className="chip-bar">
            <button type="button" className={`chip ${rdvFilter === 'all' ? 'active' : ''}`} onClick={() => setRdvFilter('all')}>
              Tous ({appointments.length})
            </button>
            {RDV_THEMES.map((th) => (
              <button
                key={th.id}
                type="button"
                className={`chip ${rdvFilter === th.id ? 'active' : ''}`}
                onClick={() => setRdvFilter(th.id)}
              >
                {th.icon} {th.label}
              </button>
            ))}
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '0.88rem' }}>
              Aucun rendez-vous enregistré — dictez par exemple « RDV médecin : dentiste mardi 14h » avec le micro !
            </div>
          ) : (
            <div className="grid-cards">
              {filteredAppointments.map((a) => {
                const th = RDV_THEMES.find((x) => x.id === a.theme) || RDV_THEMES[RDV_THEMES.length - 1];
                return (
                  <div key={a.id} className="card" style={{ opacity: a.done ? 0.58 : 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div className="serif" style={{ fontSize: '1.05rem', textDecoration: a.done ? 'line-through' : 'none' }}>
                        {th.icon} {a.title}
                      </div>
                      <button type="button" onClick={() => onDeleteAppointment(a.id)} style={{ color: 'var(--muted)' }} aria-label="Supprimer">
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="pill pill-primary" style={{ fontSize: '0.74rem' }}>{th.label}</span>
                      {a.dateText && <span className="pill pill-accent" style={{ fontSize: '0.74rem' }}>⏰ {a.dateText}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-soft btn-xs"
                        onClick={() => onUpdateAppointment(a.id, { done: !a.done })}
                      >
                        {a.done ? 'Passé ✅' : 'Marquer passé'}
                      </button>
                      {onExportAppointmentIcs && (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => onExportAppointmentIcs(a)}
                        >
                          <CalendarPlus size={13} /> Agenda (.ics)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== 4. FILMS, SÉRIES & JEUX ==================== */}
      {subTab === 'media' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!mediaTitle.trim()) return;
              onAddMedia({
                title: mediaTitle.trim(),
                type: mediaType,
                audience: mediaAudience,
                platform: mediaPlatform.trim() || '',
                recommendedBy: mediaRecommendedBy.trim(),
                status: 'a_voir',
                progress: '',
              });
              setMediaTitle('');
              setMediaPlatform('');
              setMediaRecommendedBy('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <div className="section-head">
              <h3 className="section-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Film size={16} /> Ajouter un film, une série ou un jeu
              </h3>
              <button type="button" className="btn btn-accent btn-xs" onClick={handlePickTonightMovie}>
                <Dices size={14} /> Tirage au sort ce soir !
              </button>
            </div>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Titre (ex. It Takes Two, Karak, film…) *"
                value={mediaTitle}
                onChange={(e) => setMediaTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Support / joueurs (Netflix, Switch, 2–4 j.…)"
                value={mediaPlatform}
                onChange={(e) => setMediaPlatform(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select className="select" style={{ width: 'auto' }} value={mediaType} onChange={(e) => setMediaType(e.target.value)}>
                {MEDIA_TYPES.map((mt) => (
                  <option key={mt.id} value={mt.id}>
                    {mt.icon} {mt.id}
                  </option>
                ))}
              </select>
              <select className="select" style={{ width: 'auto' }} value={mediaAudience} onChange={(e) => setMediaAudience(e.target.value)}>
                <option value="Solo">🧑 Solo</option>
                <option value="En couple">💑 En couple</option>
                <option value="En famille">👨‍👩‍👦‍👦 En famille</option>
              </select>
              <input
                className="input"
                style={{ flex: '1 1 130px', padding: '7px 10px' }}
                placeholder="Conseillé par…"
                value={mediaRecommendedBy}
                onChange={(e) => setMediaRecommendedBy(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
                <Plus size={15} /> Ajouter
              </button>
            </div>
          </form>

          {pickedMedia && (
            <div className="card" style={{ borderColor: 'var(--brass)', borderWidth: 2, background: 'var(--accent-soft)' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary)' }}>🎲 TIRAGE SOIRÉE</div>
              <div className="serif" style={{ fontSize: '1.15rem', marginTop: 2 }}>
                {(MEDIA_TYPES.find((mt) => mt.id === pickedMedia.type)?.icon || '🎬')} {pickedMedia.title}{' '}
                <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  ({pickedMedia.type} · {pickedMedia.audience})
                </span>
              </div>
            </div>
          )}

          {/* Filtre par type (Films/Séries, Jeux vidéo, Jeux de société) */}
          <div className="chip-bar">
            {[
              { id: 'all', label: 'Tous types' },
              { id: 'screen', label: '🎬 Films & Séries' },
              { id: 'video_game', label: '🎮 Jeux vidéo' },
              { id: 'board_game', label: '🎲 Jeux de société' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`chip ${mediaCategoryFilter === cat.id ? 'active' : ''}`}
                onClick={() => setMediaCategoryFilter(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="chip-bar">
            {['all', 'Solo', 'En couple', 'En famille'].map((aud) => (
              <button
                key={aud}
                type="button"
                className={`chip ${mediaAudienceFilter === aud ? 'active' : ''}`}
                onClick={() => setMediaAudienceFilter(aud)}
              >
                {aud === 'all' ? 'Tous publics' : aud}
              </button>
            ))}
          </div>

          <div className="grid-cards">
            {filteredMedia.map((item) => {
              const st = MEDIA_STATUS_CYCLE[item.status] || MEDIA_STATUS_CYCLE.a_voir;
              const typeMeta = MEDIA_TYPES.find((mt) => mt.id === item.type) || MEDIA_TYPES[0];
              return (
                <div key={item.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div className="serif" style={{ fontSize: '1.05rem' }}>
                      {typeMeta.icon} {item.title}
                    </div>
                    <button type="button" onClick={() => onDeleteMedia(item.id)} style={{ color: 'var(--muted)' }} aria-label="Supprimer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="pill" style={{ fontSize: '0.74rem' }}>{typeMeta.id}</span>
                    <span className="pill pill-primary" style={{ fontSize: '0.74rem' }}>{item.audience}</span>
                    {item.platform && <span className="pill" style={{ fontSize: '0.74rem' }}>{item.platform}</span>}
                    {item.recommendedBy && <span className="pill pill-accent" style={{ fontSize: '0.74rem' }}>💡 {item.recommendedBy}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-soft btn-xs"
                      onClick={() => onUpdateMedia(item.id, { status: st.next })}
                    >
                      {typeMeta.isGame ? st.gameLabel : st.label} ↻
                    </button>
                    {(item.type === 'Série' || item.type === 'Jeu vidéo') && (
                      <input
                        className="input"
                        style={{ padding: '4px 8px', fontSize: '0.78rem', maxWidth: 120 }}
                        placeholder={item.type === 'Jeu vidéo' ? 'Ex : Chap. 3' : 'Ex : S1 E4'}
                        value={item.progress || ''}
                        onChange={(e) => onUpdateMedia(item.id, { progress: e.target.value })}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 5. LIVRES ==================== */}
      {subTab === 'books' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!bookTitle.trim()) return;
              onAddBook({
                title: bookTitle.trim(),
                author: bookAuthor.trim(),
                recommendedBy: bookBy.trim(),
                forWho: bookFor,
                status: 'a_lire',
                note: '',
              });
              setBookTitle('');
              setBookAuthor('');
              setBookBy('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={16} /> Ajouter un livre conseillé
            </h3>
            <div className="grid-2">
              <input className="input" placeholder="Titre du livre *" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} />
              <input className="input" placeholder="Auteur" value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Conseillé par…" value={bookBy} onChange={(e) => setBookBy(e.target.value)} />
              <select className="select" style={{ width: 'auto' }} value={bookFor} onChange={(e) => setBookFor(e.target.value)}>
                <option value="Famille">Pour : Famille</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.name}>Pour : {p.name}</option>
                ))}
                <option value={kidsLabel}>Pour : {kidsLabel}</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Ajouter
              </button>
            </div>
          </form>

          <div className="grid-cards">
            {books.map((book) => {
              const st = BOOK_STATUS_CYCLE[book.status] || BOOK_STATUS_CYCLE.a_lire;
              return (
                <div key={book.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div className="serif" style={{ fontSize: '1.05rem' }}>📖 {book.title}</div>
                      {book.author && <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{book.author}</div>}
                    </div>
                    <button type="button" onClick={() => onDeleteBook(book.id)} style={{ color: 'var(--muted)' }} aria-label="Supprimer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="pill pill-brass" style={{ fontSize: '0.74rem' }}>{book.forWho}</span>
                    {book.recommendedBy && <span className="pill pill-accent" style={{ fontSize: '0.74rem' }}>💡 {book.recommendedBy}</span>}
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-xs"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={() => onUpdateBook(book.id, { status: st.next })}
                  >
                    {st.label} ↻
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 6. NOTES MAISON ==================== */}
      {subTab === 'notes' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              if (!noteTitle.trim() && !noteContent.trim()) return;
              onAddNote({ title: noteTitle.trim() || 'Note maison', content: noteContent.trim() });
              setNoteTitle('');
              setNoteContent('');
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <h3 className="section-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <StickyNote size={16} /> Nouvelle note maison
            </h3>
            <input className="input" placeholder="Titre (ex. Valise week-end, Idées cadeaux…)" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
            <textarea className="textarea" rows={3} placeholder="Contenu de la note…" value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={15} /> Ajouter note
              </button>
            </div>
          </form>

          <div className="grid-cards">
            {sortedNotes.map((n) => (
              <div key={n.id} className="card" style={{ borderColor: n.pinned ? 'var(--brass)' : 'var(--border)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div className="serif" style={{ fontSize: '1.05rem' }}>{n.pinned ? '📌 ' : ''}{n.title}</div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 30, height: 30 }}
                      onClick={() => onUpdateNote(n.id, { pinned: !n.pinned })}
                      title="Épingler"
                    >
                      <Pin size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 30, height: 30 }}
                      onClick={() => onDeleteNote(n.id)}
                      title="Supprimer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <textarea
                  className="textarea"
                  rows={3}
                  style={{ fontSize: '0.84rem' }}
                  value={n.content || ''}
                  onChange={(e) => onUpdateNote(n.id, { content: e.target.value })}
                />
              </div>
            ))}
          </div>
        </div>
      )}
      {/* ==================== 7. MÉMO PERSONNEL PARENT 1 / PARENT 2 (sous-dossiers + 🔒 Privé local) ==================== */}
      {(subTab === 'memo_p1' || subTab === 'memo_p2') && (() => {
        const ownerId = subTab === 'memo_p1' ? 'parent1' : 'parent2';
        const ownerMeta = ownerId === 'parent1' ? parent1 : parent2;
        const ownerFolders = personalMemos[ownerId] || EMPTY;
        const selectedId = selectedMemoFolderByOwner[ownerId];
        const activeMemoFolder = ownerFolders.find((f) => f.id === selectedId) || ownerFolders[0] || null;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="section-head">
                <div>
                  <h3 className="section-title" style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>{ownerMeta.emoji}</span> Mémo {ownerMeta.name}
                  </h3>
                  <p className="section-sub" style={{ margin: '2px 0 0' }}>
                    Sous-dossiers libres (Travail, Perso, Projets…) · les dossiers 🔒 Privé local restent uniquement sur cet appareil.
                  </p>
                </div>
              </div>

              <div className="chip-bar">
                {ownerFolders.map((f) => {
                  const openCount = (f.items || []).filter((it) => !it.done).length;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip ${activeMemoFolder?.id === f.id ? 'active' : ''}`}
                      onClick={() =>
                        setSelectedMemoFolderByOwner((prev) => ({ ...prev, [ownerId]: f.id }))
                      }
                    >
                      <span>{f.icon || '📁'} {f.name}</span>
                      {f.privateLocal && <Lock size={11} />}
                      <span>({openCount})</span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = newMemoFolderName.trim();
                  if (!clean) return;
                  const createdId = onAddPersonalMemoFolder?.(
                    ownerId,
                    clean,
                    /travail|boulot|pro/i.test(clean) ? '💼' : guessFolderIcon(clean),
                    newMemoFolderPrivate
                  );
                  if (createdId) {
                    setSelectedMemoFolderByOwner((prev) => ({ ...prev, [ownerId]: createdId }));
                  }
                  setNewMemoFolderName('');
                }}
                style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}
              >
                <input
                  className="input"
                  style={{ flex: '1 1 170px', padding: '7px 10px' }}
                  placeholder="Nouveau sous-dossier (ex. Travail, Cadeaux, Sport…)"
                  value={newMemoFolderName}
                  onChange={(e) => setNewMemoFolderName(e.target.value)}
                />
                <button
                  type="button"
                  className={`chip ${newMemoFolderPrivate ? 'active' : ''}`}
                  onClick={() => setNewMemoFolderPrivate((v) => !v)}
                  title="Un sous-dossier Privé local n'est jamais synchronisé sur Google Drive"
                >
                  {newMemoFolderPrivate ? <Lock size={12} /> : <Unlock size={12} />}
                  <span>{newMemoFolderPrivate ? 'Privé local' : 'Sync Drive'}</span>
                </button>
                <button type="submit" className="btn btn-soft btn-xs">
                  <FolderPlus size={13} /> Créer
                </button>
              </form>
            </section>

            {activeMemoFolder && (
              <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="section-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h4 className="serif" style={{ margin: 0, fontSize: '1.1rem', color: 'var(--primary)' }}>
                      {activeMemoFolder.icon || '📁'} {activeMemoFolder.name}
                    </h4>
                    <span className={`pill ${activeMemoFolder.privateLocal ? 'pill-highlight' : 'pill-primary'}`} style={{ fontSize: '0.72rem' }}>
                      {activeMemoFolder.privateLocal ? '🔒 Privé local (jamais sur Drive)' : '☁️ Synchronisé sur Drive'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => onTogglePersonalMemoPrivacy?.(ownerId, activeMemoFolder.id)}
                      title="Basculer entre Privé local (uniquement cet appareil) et Synchronisé sur Drive"
                    >
                      {activeMemoFolder.privateLocal ? <Unlock size={13} /> : <Lock size={13} />}
                      <span>{activeMemoFolder.privateLocal ? 'Synchroniser' : 'Passer privé'}</span>
                    </button>
                    {ownerFolders.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onDeletePersonalMemoFolder?.(ownerId, activeMemoFolder.id)}
                        aria-label="Supprimer ce sous-dossier"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!memoItemTitle.trim()) return;
                    onAddPersonalMemoItem?.(ownerId, activeMemoFolder.id, {
                      title: memoItemTitle.trim(),
                      detail: memoItemDetail.trim(),
                    });
                    setMemoItemTitle('');
                    setMemoItemDetail('');
                  }}
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  <div className="grid-2">
                    <input
                      className="input"
                      placeholder={`Ajouter dans ${activeMemoFolder.name}… *`}
                      value={memoItemTitle}
                      onChange={(e) => setMemoItemTitle(e.target.value)}
                    />
                    <input
                      className="input"
                      placeholder="Détail, lien ou échéance (optionnel)"
                      value={memoItemDetail}
                      onChange={(e) => setMemoItemDetail(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Plus size={15} /> Ajouter
                    </button>
                  </div>
                </form>

                {(activeMemoFolder.items || []).length === 0 ? (
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--muted)', textAlign: 'center', padding: '10px 0' }}>
                    Sous-dossier vide — dictez aussi « Mémo {ownerMeta.name} {activeMemoFolder.name} : … » !
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {(activeMemoFolder.items || []).map((it) => (
                      <div
                        key={it.id}
                        className="shopping-row"
                        style={{ opacity: it.done ? 0.6 : 1, alignItems: 'flex-start' }}
                      >
                        <button
                          type="button"
                          className="mission-check"
                          style={{
                            width: 24,
                            height: 24,
                            background: it.done ? 'var(--primary)' : 'transparent',
                            color: it.done ? '#FAF7F2' : 'var(--muted)',
                            border: `1.5px solid ${it.done ? 'var(--primary)' : 'var(--border-strong)'}`,
                          }}
                          onClick={() =>
                            onUpdatePersonalMemoItem?.(ownerId, activeMemoFolder.id, it.id, {
                              done: !it.done,
                            })
                          }
                          aria-label="Cocher"
                        >
                          {it.done && <Check size={14} />}
                        </button>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem', textDecoration: it.done ? 'line-through' : 'none' }}>
                            {it.title}
                          </div>
                          {it.detail && (
                            <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{it.detail}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeletePersonalMemoItem?.(ownerId, activeMemoFolder.id, it.id)}
                          style={{ color: 'var(--muted)' }}
                          aria-label="Supprimer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        );
      })()}
    </div>
  );
}
