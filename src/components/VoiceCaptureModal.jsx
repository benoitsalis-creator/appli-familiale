import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Plus, Trash2, X } from 'lucide-react';
import { parseVoiceBatch } from '../engine/mealEngine';

export function VoiceCaptureModal({ families, onClose, onAddRecipes }) {
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [defaultOrigin, setDefaultOrigin] = useState('habituelle'); // 'habituelle' | 'a_tester'
  const [drafts, setDrafts] = useState([]);
  const [speechError, setSpeechError] = useState('');
  const recRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recRef.current) {
        try { recRef.current.stop(); } catch { /* ignore */ }
      }
    };
  }, []);

  const toggleMic = () => {
    setSpeechError('');
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSpeechError("La dictée vocale directe n'est pas disponible dans ce navigateur — utilisez le micro du clavier Pixel dans la zone ci-dessous !");
      return;
    }
    const rec = new SR();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    let finalBuf = transcript ? `${transcript}. ` : '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalBuf += `${piece.trim()}. `;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalBuf + interim).trim());
    };
    rec.onerror = (e) => {
      setSpeechError(
        e.error === 'not-allowed'
          ? "Autorisez l'accès au micro ou utilisez le bouton micro du clavier de votre Pixel."
          : 'Micro interrompu — vous pouvez continuer ou corriger le texte ci-dessous.'
      );
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleSplit = () => {
    const parsed = parseVoiceBatch(transcript).map((r) => ({ ...r, originType: defaultOrigin }));
    if (parsed.length === 0) return;
    setDrafts((prev) => [...prev, ...parsed]);
    setTranscript('');
  };

  const updateDraft = (id, patch) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDraft = (id) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSaveAll = () => {
    let toAdd = [...drafts];
    if (transcript.trim()) {
      toAdd = [
        ...toAdd,
        ...parseVoiceBatch(transcript).map((r) => ({ ...r, originType: defaultOrigin })),
      ];
    }
    if (toAdd.length === 0) return;
    onAddRecipes(toAdd);
    onClose();
  };

  const previewCount = drafts.length + (transcript.trim() ? parseVoiceBatch(transcript).length : 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              🎙️ Dictée repas en rafale
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Dictez ou écrivez plusieurs plats séparés par des virgules, points ou retours à la ligne.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={18} />
          </button>
        </div>

        <div className="grid-2" style={{ background: 'var(--surface-warm)', padding: 4, borderRadius: 14 }}>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: defaultOrigin === 'habituelle' ? 'var(--surface)' : 'transparent',
              color: defaultOrigin === 'habituelle' ? 'var(--primary)' : 'var(--muted)',
              boxShadow: defaultOrigin === 'habituelle' ? 'var(--shadow-sm)' : 'none',
            }}
            onClick={() => setDefaultOrigin('habituelle')}
          >
            🏠 Recettes habituelles
          </button>
          <button
            type="button"
            className="btn btn-sm"
            style={{
              background: defaultOrigin === 'a_tester' ? 'var(--surface)' : 'transparent',
              color: defaultOrigin === 'a_tester' ? 'var(--primary)' : 'var(--muted)',
              boxShadow: defaultOrigin === 'a_tester' ? 'var(--shadow-sm)' : 'none',
            }}
            onClick={() => setDefaultOrigin('a_tester')}
          >
            🧪 Nouvelles à tester
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className={`btn btn-accent ${listening ? 'mic-live' : ''}`}
            style={{ padding: '14px 24px', borderRadius: 999, fontSize: '0.96rem' }}
            onClick={toggleMic}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>
              {listening
                ? 'Arrêter la dictée'
                : speechSupported
                  ? 'Appuyer et dicter vos idées'
                  : 'Utiliser le micro du clavier'}
            </span>
          </button>
          {speechError && (
            <div style={{ fontSize: '0.78rem', color: 'var(--terracotta)', textAlign: 'center' }}>
              {speechError}
            </div>
          )}
        </div>

        <div>
          <label className="field-label" htmlFor="voice-batch-input">
            Texte dicté (séparez chaque plat par un point, une virgule ou un retour à la ligne)
          </label>
          <textarea
            id="voice-batch-input"
            className="textarea"
            rows={4}
            placeholder="Ex : Quiche lorraine. Gratin de chou-fleur. Pâtes au thon. Poulet rôti pommes de terre..."
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleSplit}
              disabled={!transcript.trim()}
            >
              <Plus size={15} />
              <span>Découper en cartes</span>
            </button>
          </div>
        </div>

        {drafts.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--primary)' }}>
              {drafts.length} idée{drafts.length > 1 ? 's' : ''} prête{drafts.length > 1 ? 's' : ''} à ajouter :
            </div>
            {drafts.map((d) => (
              <div
                key={d.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                }}
              >
                <span style={{ fontSize: '1.15rem' }}>{d.icon}</span>
                <input
                  className="input"
                  style={{ padding: '6px 9px', flex: 1 }}
                  value={d.title}
                  onChange={(e) => updateDraft(d.id, { title: e.target.value })}
                />
                <select
                  className="select"
                  style={{ width: 'auto', maxWidth: 145, padding: '6px 8px', fontSize: '0.8rem' }}
                  value={d.family}
                  onChange={(e) => updateDraft(d.id, { family: e.target.value })}
                >
                  {families.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.icon} {f.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 32, height: 32 }}
                  onClick={() => removeDraft(d.id)}
                  aria-label="Retirer"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={previewCount === 0}
            onClick={handleSaveAll}
          >
            <Plus size={16} />
            <span>
              Enregistrer {previewCount > 0 ? `(${previewCount})` : ''}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
