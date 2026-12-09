import { useEffect, useState } from 'react';
import { CloudDownload, Pause, Play, SkipBack, SkipForward, Trash2, Upload, X } from 'lucide-react';
import {
  deleteLocalTrack,
  listLocalTracks,
  saveLocalTrackBlob,
} from '../storage/musicStore';
import { driveAdapter } from '../storage/StorageAdapter';

/**
 * Boîte à Musique Disco des Enfants (façon mini-Toniebox, 100 % sans pub, hors-ligne).
 * Ouverte en tapant sur la 🪩 Citrouille-Discothèque dans la Maison Zinzine !
 */
export function DiscoMusicModal({
  driveFolderId,
  isParentContext = false,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onTracksChanged,
  onClose,
}) {
  const [tracks, setTracks] = useState([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [parentToolsOpen, setParentToolsOpen] = useState(isParentContext);

  const reloadTracks = async () => {
    const list = await listLocalTracks();
    setTracks(list);
    onTracksChanged?.(list);
  };

  useEffect(() => {
    let alive = true;
    listLocalTracks()
      .then((list) => {
        if (!alive) return;
        setTracks(list);
        onTracksChanged?.(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLocalImport = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    setStatusMsg('');
    try {
      let added = 0;
      for (const f of files) {
        await saveLocalTrackBlob({
          title: f.name,
          blob: f,
          source: 'local',
          idx: tracks.length + added,
        });
        added += 1;
      }
      await reloadTracks();
      setStatusMsg(`✅ ${added} musique${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''} sur cet appareil (hors-ligne) !`);
    } catch (err) {
      setStatusMsg(err.message || 'Impossible d’importer ce fichier audio.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleSyncDriveMusic = async () => {
    if (!driveAdapter.isConnected() || !driveFolderId) {
      setStatusMsg('Connecte d’abord Google Drive dans ⚙️ Réglages pour importer Maison/musiques/.');
      return;
    }
    setBusy(true);
    setStatusMsg('Recherche dans Drive Maison/musiques/…');
    try {
      const remoteFiles = await driveAdapter.listAudioFilesInSubfolder(driveFolderId, 'musiques');
      if (remoteFiles.length === 0) {
        setStatusMsg('Aucune musique trouvée dans Maison/musiques/ — déposes-y tes fichiers MP3/M4A !');
        return;
      }
      const existing = await listLocalTracks();
      const existingDriveIds = new Set(existing.map((t) => t.driveId).filter(Boolean));
      let downloaded = 0;
      for (const rf of remoteFiles) {
        if (existingDriveIds.has(rf.id)) continue;
        setStatusMsg(`Téléchargement hors-ligne (${downloaded + 1}/${remoteFiles.length}) : ${rf.name}…`);
        const blob = await driveAdapter.downloadBlobById(rf.id);
        await saveLocalTrackBlob({
          id: `drv-${rf.id}`,
          title: rf.name,
          blob,
          source: 'drive',
          driveId: rf.id,
          idx: existing.length + downloaded,
        });
        downloaded += 1;
      }
      await reloadTracks();
      setStatusMsg(
        downloaded > 0
          ? `✅ ${downloaded} nouvelle${downloaded > 1 ? 's' : ''} musique${downloaded > 1 ? 's' : ''} téléchargée${downloaded > 1 ? 's' : ''} depuis Maison/musiques/ !`
          : `✅ Toutes les musiques de Maison/musiques/ (${remoteFiles.length}) sont déjà prêtes hors-ligne !`
      );
    } catch (err) {
      setStatusMsg(err.message || 'Erreur lors de la synchronisation de Maison/musiques/.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveTrack = async (id) => {
    await deleteLocalTrack(id);
    await reloadTracks();
  };

  const currentTrack = tracks.find((t) => t.id === currentTrackId) || null;

  return (
    <div className="modal-backdrop" style={{ zIndex: 1360 }} onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 560, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              🪩 Boîte à Musique Disco
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--muted)' }}>
              100 % sans pub &amp; hors-ligne · La Citrouille danse pendant la musique !
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        {/* Lecteur actif XXL */}
        {currentTrack && (
          <div
            className="card-warm"
            style={{
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              border: `2px solid ${currentTrack.color}`,
            }}
          >
            <div style={{ fontSize: '2.2rem', lineHeight: 1 }}>{currentTrack.emoji}</div>
            <div className="serif" style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--ink)', textAlign: 'center' }}>
              {currentTrack.title}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="icon-btn" onClick={onPrevTrack} aria-label="Précédente">
                <SkipBack size={20} />
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ borderRadius: 999, padding: '12px 24px', fontSize: '1.05rem' }}
                onClick={onTogglePlay}
              >
                {isPlaying ? <Pause size={22} /> : <Play size={22} />}
                <span>{isPlaying ? 'Pause' : 'Écouter'}</span>
              </button>
              <button type="button" className="icon-btn" onClick={onNextTrack} aria-label="Suivante">
                <SkipForward size={20} />
              </button>
            </div>
          </div>
        )}

        {/* Grosses pochettes visuelles enfants */}
        {tracks.length === 0 ? (
          <div className="card-warm" style={{ padding: 20, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '2.6rem' }}>🎵🪩🎶</div>
            <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
              Aucune chanson ajoutée pour l’instant !
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
              Parents : importez des MP3/M4A ci-dessous ou déposez-les dans votre dossier Google Drive{' '}
              <code>Maison/musiques/</code>.
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
            {tracks.map((tr) => {
              const active = tr.id === currentTrackId;
              return (
                <div key={tr.id} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => onPlayTrack?.(tr)}
                    style={{
                      width: '100%',
                      padding: '14px 10px',
                      borderRadius: 18,
                      border: `2.5px solid ${active ? 'var(--primary)' : tr.color}`,
                      background: active ? tr.color : 'var(--surface-warm)',
                      color: active ? '#FAF7F2' : 'var(--ink)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      textAlign: 'center',
                      minHeight: 112,
                      justifyContent: 'center',
                    }}
                  >
                    <span style={{ fontSize: '2.1rem', lineHeight: 1 }}>
                      {active && isPlaying ? '🪩' : tr.emoji}
                    </span>
                    <span style={{ fontWeight: 800, fontSize: '0.86rem', lineHeight: 1.25 }}>
                      {tr.title}
                    </span>
                  </button>
                  {parentToolsOpen && (
                    <button
                      type="button"
                      onClick={() => handleRemoveTrack(tr.id)}
                      aria-label="Supprimer cette chanson"
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'rgba(250,247,242,0.92)',
                        color: 'var(--terracotta)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Section Parents : ajouter depuis le téléphone ou depuis Drive Maison/musiques/ */}
        <div className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary)' }}>
              🎧 Gestion des musiques (Parents)
            </span>
            {!isParentContext && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => setParentToolsOpen((v) => !v)}
              >
                {parentToolsOpen ? 'Masquer' : 'Ajouter / Gérer'}
              </button>
            )}
          </div>

          {(parentToolsOpen || tracks.length === 0) && (
            <>
              <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
                📁 Dossier Google Drive : <code>Maison/musiques/</code> (formats MP3, M4A, OGG, WAV) — ou sélection directe sur la tablette.
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <label className="btn btn-primary btn-xs" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  <span>Importer des MP3 locaux</span>
                  <input
                    type="file"
                    accept="audio/*"
                    multiple
                    disabled={busy}
                    style={{ display: 'none' }}
                    onChange={handleLocalImport}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-accent btn-xs"
                  disabled={busy}
                  onClick={handleSyncDriveMusic}
                >
                  <CloudDownload size={14} />
                  <span>{busy ? 'Chargement…' : 'Synchroniser Maison/musiques/'}</span>
                </button>
              </div>
              {statusMsg && (
                <div style={{ fontSize: '0.78rem', color: 'var(--primary)', fontWeight: 600 }}>
                  {statusMsg}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
