import { useEffect, useRef, useState } from 'react';
import { Camera, Check, FolderPlus, Mic, MicOff, ScanText, Sparkles, Trash2, X } from 'lucide-react';
import { getParentsMembers } from '../data/initialState';
import { ocrBillPhoto } from '../engine/aiAssistant';
import { compressImageFile } from '../engine/mealEngine';
import { CAPTURE_TARGETS, classifySmartCapture, guessFolderIcon } from '../engine/smartCapture';
import { putPhotoLocal } from '../storage/photoStore';

const EXAMPLES = [
  'Facture à payer : EDF 142 € avant le 15',
  'Pépite : Les nuages sont en purée',
  'Nouveau dossier Voiture : changer les pneus hiver',
  "Film conseillé : L'Armée des douze singes",
  'Chantier : acheter du scotch de masquage',
  'RDV médecin : pédiatre mardi 16h',
];

export function SmartCaptureModal({
  geminiApiKey,
  existingFolders = [],
  familyMembers,
  autoStart = false,
  initialText = '',
  onClose,
  onCommitItems,
  onSwitchToMealBatch,
}) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState(initialText);
  const [analyzing, setAnalyzing] = useState(false);
  const [items, setItems] = useState([]);
  const [attachedPhoto, setAttachedPhoto] = useState(null);
  const [billOcrBusy, setBillOcrBusy] = useState(false);
  const [error, setError] = useState('');
  const recRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const stopMic = () => {
    if (recRef.current) {
      try { recRef.current.stop(); } catch { /* ignore */ }
    }
    setListening(false);
  };

  const runAnalyze = async (textOverride = null) => {
    const text = (textOverride ?? transcript).trim();
    if (!text) return;
    setAnalyzing(true);
    setError('');
    try {
      const parsed = await classifySmartCapture(text, geminiApiKey, existingFolders, familyMembers);
      setItems((prev) => [...prev, ...parsed]);
      setTranscript('');
    } catch {
      setError("Impossible d'analyser la dictée — réessayez.");
    } finally {
      setAnalyzing(false);
    }
  };

  const startMic = () => {
    setError('');
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setError('Micro navigateur indisponible — utilisez le micro du clavier de votre Pixel ci-dessous !');
      return;
    }
    const rec = new SR();
    rec.lang = 'fr-FR';
    rec.continuous = false;
    rec.interimResults = true;
    let finalText = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += `${piece.trim()} `;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalText + interim).trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setError('Autorisez le micro ou utilisez la touche micro du clavier Pixel.');
      }
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      if (finalText.trim()) {
        runAnalyze(finalText.trim());
      }
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  useEffect(() => {
    if (initialText && initialText.trim()) {
      const timer = setTimeout(() => runAnalyze(initialText.trim()), 40);
      return () => {
        clearTimeout(timer);
        stopMic();
      };
    }
    if (autoStart && speechSupported) {
      const timer = setTimeout(() => startMic(), 250);
      return () => {
        clearTimeout(timer);
        stopMic();
      };
    }
    return () => stopMic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runBillOcr = async (dataUrl) => {
    if (!geminiApiKey?.trim()) {
      setError("Ajoutez votre clé gratuite Gemini dans ⚙️ Réglages pour lire la facture automatiquement.");
      return;
    }
    setBillOcrBusy(true);
    setError('');
    try {
      const res = await ocrBillPhoto(geminiApiKey, dataUrl);
      setItems((prev) => [
        {
          id: `cap-bill-${Date.now()}`,
          target: 'custom_folder',
          title: res.title || 'Facture photo',
          meta: {
            folderName: 'Factures à payer',
            folderIcon: '💶',
            detail: res.detail || '',
            amount: res.amount || '',
          },
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err.message || 'Lecture OCR facture impossible.');
    } finally {
      setBillOcrBusy(false);
    }
  };

  const handlePhotoPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      const photoId = `ph-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      await putPhotoLocal(photoId, dataUrl);
      setAttachedPhoto({
        id: photoId,
        dataUrl,
        driveFileId: null,
        addedAt: new Date().toISOString(),
      });
    } catch {
      setError('Impossible de lire cette photo.');
    }
    e.target.value = '';
  };

  const updateItem = (id, patch) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const updateItemMeta = (id, metaPatch) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, meta: { ...(it.meta || {}), ...metaPatch } } : it))
    );
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleSave = async () => {
    let finalItems = [...items];
    if (transcript.trim()) {
      setAnalyzing(true);
      try {
        const extra = await classifySmartCapture(transcript.trim(), geminiApiKey, existingFolders, familyMembers);
        finalItems = [...finalItems, ...extra];
      } finally {
        setAnalyzing(false);
      }
    }
    if (finalItems.length === 0 && attachedPhoto) {
      finalItems = [
        {
          id: `cap-photo-${Date.now()}`,
          target: 'custom_folder',
          title: 'Document / Facture photo',
          meta: { folderName: 'Factures à payer', folderIcon: '💶', detail: '' },
        },
      ];
    }
    if (finalItems.length === 0) return;

    if (attachedPhoto) {
      finalItems[0] = {
        ...finalItems[0],
        photo: attachedPhoto,
      };
    }

    onCommitItems(finalItems);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              🎙️ Capture Express
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Dictez ou photographiez : facture à payer, nouveau dossier, pépite enfants, film, livre, course, chantier, sortie, RDV ou recette !
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        {/* Boutons Micro + Photo directe + Galerie */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-accent ${listening ? 'mic-live' : ''}`}
            style={{ padding: '12px 20px', borderRadius: 999, fontSize: '0.94rem' }}
            onClick={() => (listening ? stopMic() : startMic())}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>{listening ? 'Écoute…' : 'Parler'}</span>
          </button>

          <label
            className="btn btn-primary"
            style={{ padding: '12px 16px', borderRadius: 999, cursor: 'pointer', fontSize: '0.88rem' }}
          >
            <Camera size={17} />
            <span>📸 Appareil photo</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handlePhotoPick}
            />
          </label>

          <label
            className="btn btn-outline"
            style={{ padding: '12px 14px', borderRadius: 999, cursor: 'pointer', fontSize: '0.86rem' }}
          >
            <span>🖼️ Galerie</span>
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handlePhotoPick}
            />
          </label>
        </div>

        {error && (
          <div style={{ fontSize: '0.78rem', color: 'var(--terracotta)', textAlign: 'center' }}>
            {error}
          </div>
        )}

        {/* Aperçu photo jointe + bouton OCR Facture */}
        {attachedPhoto && (
          <div
            className="card-warm"
            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', flexWrap: 'wrap' }}
          >
            <img
              src={attachedPhoto.dataUrl}
              alt="Pièce jointe"
              style={{ width: 52, height: 52, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--brass)' }}
            />
            <div style={{ flex: 1, minWidth: 130, fontSize: '0.8rem' }}>
              <strong>📷 Photo jointe</strong>
              <div style={{ color: 'var(--muted)', fontSize: '0.74rem' }}>
                Rangée dans <code>Maison/photos/</code>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-soft btn-xs"
              disabled={billOcrBusy}
              onClick={() => runBillOcr(attachedPhoto.dataUrl)}
            >
              <ScanText size={13} />
              <span>{billOcrBusy ? 'Lecture…' : 'Lire facture (OCR IA)'}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              style={{ width: 30, height: 30 }}
              onClick={() => setAttachedPhoto(null)}
              aria-label="Retirer photo"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Zone texte éditable */}
        <div>
          <label className="field-label" htmlFor="smart-cap-input">
            Votre demande {geminiApiKey ? '(classement intelligent Gemini actif ✨)' : '(classement hors-ligne par mots-clés)'}
          </label>
          <textarea
            id="smart-cap-input"
            className="textarea"
            rows={3}
            placeholder="Ex : Facture à payer : EDF 142€ avant le 15&#10;Nouveau dossier Voiture : contrôle technique&#10;Film conseillé : L'Armée des douze singes"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            {onSwitchToMealBatch && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => {
                  onClose();
                  onSwitchToMealBatch();
                }}
              >
                🍽️ Mode rafale 100 % repas
              </button>
            )}
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={!transcript.trim() || analyzing}
              onClick={() => runAnalyze()}
            >
              <Sparkles size={14} />
              <span>{analyzing ? 'Classement…' : 'Classer automatiquement'}</span>
            </button>
          </div>
        </div>

        {/* Exemples cliquables */}
        {items.length === 0 && !transcript && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>Exemples rapides (touchez pour tester) :</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="chip"
                  style={{ fontSize: '0.74rem', padding: '5px 10px' }}
                  onClick={() => setTranscript(ex)}
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Éléments classés prêts à valider */}
        {items.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)' }}>
              Prêt à ranger ({items.length}) :
            </div>
            {items.map((it) => (
              <div
                key={it.id}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'var(--surface)',
                  border: '1px solid var(--brass)',
                }}
              >
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    className="select"
                    style={{ width: 'auto', maxWidth: 230, padding: '6px 8px', fontSize: '0.8rem', fontWeight: 600 }}
                    value={it.target}
                    onChange={(e) => {
                      const nextTarget = e.target.value;
                      updateItem(it.id, {
                        target: nextTarget,
                        meta:
                          nextTarget === 'custom_folder' && !it.meta?.folderName
                            ? { ...(it.meta || {}), folderName: 'Factures à payer', folderIcon: '💶' }
                            : it.meta,
                      });
                    }}
                  >
                    {CAPTURE_TARGETS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.icon} {t.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 30, height: 30, marginLeft: 'auto' }}
                    onClick={() => removeItem(it.id)}
                    aria-label="Retirer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Si Dossier perso : choix ou création du nom de dossier à la volée ! */}
                {it.target === 'custom_folder' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FolderPlus size={14} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                      <input
                        className="input"
                        style={{ padding: '6px 9px', fontSize: '0.82rem' }}
                        placeholder="Nom du dossier (ex. Factures à payer, Voiture…)"
                        value={it.meta?.folderName || ''}
                        onChange={(e) =>
                          updateItemMeta(it.id, {
                            folderName: e.target.value,
                            folderIcon: guessFolderIcon(e.target.value),
                          })
                        }
                      />
                    </div>
                    {existingFolders.length > 0 && (
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {existingFolders.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            className="chip"
                            style={{ fontSize: '0.7rem', padding: '3px 8px' }}
                            onClick={() => updateItemMeta(it.id, { folderName: f.name, folderIcon: f.icon })}
                          >
                            {f.icon} {f.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Si Mémo personnel Parent 1 / Parent 2 : choix du parent et du sous-dossier */}
                {it.target === 'personal_memo' && (() => {
                  const parents = getParentsMembers(familyMembers);
                  const curOwner = it.meta?.ownerId === 'parent2' ? 'parent2' : 'parent1';
                  return (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {parents.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`chip ${curOwner === p.id ? 'active' : ''}`}
                          style={{ fontSize: '0.72rem', padding: '3px 8px' }}
                          onClick={() => updateItemMeta(it.id, { ownerId: p.id })}
                        >
                          {p.emoji} {p.name}
                        </button>
                      ))}
                      <input
                        className="input"
                        style={{ flex: '1 1 120px', padding: '5px 8px', fontSize: '0.8rem' }}
                        placeholder="Sous-dossier (Travail, Perso…)"
                        value={it.meta?.folderName || ''}
                        onChange={(e) => updateItemMeta(it.id, { folderName: e.target.value })}
                      />
                    </div>
                  );
                })()}

                <input
                  className="input"
                  style={{ padding: '7px 10px' }}
                  value={it.title}
                  onChange={(e) => updateItem(it.id, { title: e.target.value })}
                />
              </div>
            ))}
          </div>
        )}

        {/* Astuce raccourci écran d'accueil Pixel */}
        <div className="card-warm" style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
          💡 <strong>Bouton dédié sur votre smartphone Android</strong> : appui long sur l’icône <strong>🏡 L’Appli Familiale</strong> → glissez <strong>« 🎙️ Capture Express »</strong> sur votre écran d’accueil !
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={analyzing || (items.length === 0 && !transcript.trim() && !attachedPhoto)}
            onClick={handleSave}
          >
            <Check size={16} />
            <span>Ranger maintenant</span>
          </button>
        </div>
      </div>
    </div>
  );
}
