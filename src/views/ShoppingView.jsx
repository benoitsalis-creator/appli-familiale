import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Laptop,
  Link2,
  Mic,
  MicOff,
  Plus,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { AISLES } from '../data/initialState';
import { getRetailerSearchUrl, guessAisle } from '../engine/mealEngine';

const EMPTY_LIST = [];

const RETAILERS = [
  { id: 'u', label: 'Courses U' },
  { id: 'carrefour', label: 'Carrefour' },
  { id: 'leclerc', label: 'E.Leclerc' },
];

export function ShoppingView({
  state,
  onAddItem,
  onToggleItem,
  onTogglePantry,
  onDeleteItem,
  onUpdateItemUrl,
  onClearChecked,
  onChangeRetailer,
  notify,
}) {
  const [mode, setMode] = useState('magasin'); // 'magasin' | 'drive'
  const [filter, setFilter] = useState('all'); // 'all' | 'todo' | 'pantry'
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [manualAisle, setManualAisle] = useState('');
  const [listening, setListening] = useState(false);
  const [editingUrlId, setEditingUrlId] = useState(null);
  const [urlDraft, setUrlDraft] = useState('');
  const recognitionRef = useRef(null);

  const items = state.shopping?.items || EMPTY_LIST;
  const staples = state.shopping?.staples || EMPTY_LIST;
  const retailer = state.settings?.retailer || 'u';
  const retailerMeta = RETAILERS.find((r) => r.id === retailer) || RETAILERS[0];

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const effectiveAisle = manualAisle || (name.trim() ? guessAisle(name) : 'epicerie');

  const existingNames = useMemo(
    () => new Set(items.filter((i) => !i.checked).map((i) => i.name.trim().toLowerCase())),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'todo') return !item.checked && !item.inPantry;
      if (filter === 'pantry') return Boolean(item.inPantry);
      return true;
    });
  }, [items, filter]);

  const groupedByAisle = useMemo(() => {
    return AISLES.map((aisle) => ({
      ...aisle,
      items: filteredItems
        .filter((i) => (i.aisle || 'autres') === aisle.id)
        .sort((a, b) => Number(a.checked) - Number(b.checked)),
    })).filter((g) => g.items.length > 0);
  }, [filteredItems]);

  const remainingCount = items.filter((i) => !i.checked && !i.inPantry).length;
  const checkedCount = items.filter((i) => i.checked).length;

  const handleAddSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onAddItem({
      name: trimmed,
      qty: qty.trim(),
      unit: '',
      aisle: manualAisle || guessAisle(trimmed),
    });
    setName('');
    setQty('');
    setManualAisle('');
  };

  const handleToggleVoice = () => {
    if (!speechSupported) {
      notify?.('Dictée vocale non disponible sur ce navigateur.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = 'fr-FR';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      const parts = transcript
        .split(/[,;\n]+|\bet\b/i)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      parts.forEach((p) => {
        const clean = p.charAt(0).toUpperCase() + p.slice(1);
        onAddItem({ name: clean, qty: '', unit: '', aisle: guessAisle(clean) });
      });
      if (parts.length > 0) {
        notify?.(`${parts.length} article${parts.length > 1 ? 's' : ''} ajouté${parts.length > 1 ? 's' : ''} à la voix 🎙️`);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const copyText = async (text, successMsg) => {
    try {
      await navigator.clipboard.writeText(text);
      notify?.(successMsg);
    } catch {
      notify?.('Copie impossible automatiquement — sélectionnez le texte manuellement.');
    }
  };

  const handleCopyGrouped = () => {
    const toCopy = AISLES.map((aisle) => {
      const aisleItems = items.filter(
        (i) => (i.aisle || 'autres') === aisle.id && !i.checked && !i.inPantry
      );
      if (aisleItems.length === 0) return null;
      const lines = aisleItems.map((i) => {
        const q = [i.qty, i.unit].filter(Boolean).join(' ');
        return `  • ${i.name}${q ? ` (${q})` : ''}`;
      });
      return `${aisle.icon} ${aisle.label}\n${lines.join('\n')}`;
    }).filter(Boolean);

    if (toCopy.length === 0) {
      notify?.('Rien à copier : tous les articles sont déjà cochés ou au placard !');
      return;
    }
    copyText(toCopy.join('\n\n'), 'Liste copiée par rayon 📋');
  };

  const startEditUrl = (item) => {
    setEditingUrlId(item.id);
    setUrlDraft(item.productUrl || '');
  };

  const saveUrl = (itemId) => {
    onUpdateItemUrl(itemId, urlDraft.trim());
    setEditingUrlId(null);
    setUrlDraft('');
    notify?.('Lien produit favori enregistré 🔗');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* En-tête + switch Mode Magasin / Mode Commande Drive */}
      <section className="card">
        <div className="section-head" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="section-title" style={{ fontSize: '1.25rem' }}>
              Liste de courses
            </h2>
            <p className="section-sub">
              {remainingCount} article{remainingCount > 1 ? 's' : ''} à acheter
            </p>
          </div>

          <div
            style={{
              display: 'inline-flex',
              padding: 3,
              borderRadius: 14,
              background: 'var(--surface-warm)',
              border: '1px solid var(--border)',
              gap: 3,
            }}
          >
            <button
              type="button"
              className={`btn btn-xs ${mode === 'magasin' ? 'btn-primary' : ''}`}
              onClick={() => setMode('magasin')}
            >
              <Store size={14} /> Mode Magasin
            </button>
            <button
              type="button"
              className={`btn btn-xs ${mode === 'drive' ? 'btn-primary' : ''}`}
              onClick={() => setMode('drive')}
            >
              <Laptop size={14} /> Mode Commande Drive
            </button>
          </div>
        </div>

        {/* Sélecteur d'enseigne + mode d'emploi clair en Mode Commande Drive */}
        {mode === 'drive' && (
          <div
            className="card-warm"
            style={{
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 700 }}>
                🛒 Mode Commande Drive — votre enseigne :
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {RETAILERS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`chip ${retailer === r.id ? 'active' : ''}`}
                    style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                    onClick={() => onChangeRetailer(r.id)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--muted)', lineHeight: 1.45 }}>
              <strong>Comment ça marche :</strong> sur chaque article ci-dessous, touchez{' '}
              <strong>« Chercher sur {retailerMeta.label} »</strong> pour ouvrir directement la recherche du produit sur le site du Drive (sans rien retaper), ajoutez au panier, puis cochez l’article ici ! Astuce : cliquez sur <strong>« + Lien »</strong> une seule fois pour mémoriser l’URL de votre marque habituelle (elle s’ouvrira ensuite en 1 tap via <strong>« Mon produit favori »</strong>).
            </div>
          </div>
        )}
      </section>

      {/* Ajout rapide + micro vocal */}
      <section className="card" style={{ padding: 13 }}>
        <form
          onSubmit={handleAddSubmit}
          style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}
        >
          <input
            type="text"
            className="input"
            style={{ flex: '2 1 160px' }}
            placeholder="Ajouter un article (ex. Poireaux, Comté…)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            type="text"
            className="input"
            style={{ flex: '0 1 92px' }}
            placeholder="Qté"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <select
            aria-label="Rayon"
            className="select"
            style={{ flex: '1 1 140px' }}
            value={effectiveAisle}
            onChange={(e) => setManualAisle(e.target.value)}
          >
            {AISLES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.icon} {a.label}
              </option>
            ))}
          </select>
          {speechSupported && (
            <button
              type="button"
              className={`icon-btn ${listening ? 'mic-live' : ''}`}
              title={listening ? 'Arrêter la dictée' : 'Dicter des articles'}
              onClick={handleToggleVoice}
            >
              {listening ? <MicOff size={17} /> : <Mic size={17} />}
            </button>
          )}
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={16} /> Ajouter
          </button>
        </form>

        {/* Nos indispensables en 1 tap */}
        <div style={{ marginTop: 11 }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            Nos indispensables (1 tap) :
          </div>
          <div className="chip-bar">
            {staples.map((st) => {
              const alreadyIn = existingNames.has(st.name.trim().toLowerCase());
              return (
                <button
                  key={st.name}
                  type="button"
                  className={`chip ${alreadyIn ? 'active' : ''}`}
                  onClick={() =>
                    onAddItem({
                      name: st.name,
                      qty: '',
                      unit: '',
                      aisle: st.aisle || guessAisle(st.name),
                    })
                  }
                >
                  {alreadyIn ? <Check size={12} /> : '+'} {st.name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filtres rapides */}
      <div className="chip-bar" role="tablist" aria-label="Filtrer la liste de courses">
        <button
          type="button"
          className={`chip ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          Tout voir ({items.length})
        </button>
        <button
          type="button"
          className={`chip ${filter === 'todo' ? 'active' : ''}`}
          onClick={() => setFilter('todo')}
        >
          À acheter ({remainingCount})
        </button>
        <button
          type="button"
          className={`chip ${filter === 'pantry' ? 'active' : ''}`}
          onClick={() => setFilter('pantry')}
        >
          Déjà au placard ({items.filter((i) => i.inPantry).length})
        </button>
      </div>

      {/* Liste groupée par rayon */}
      {groupedByAisle.length === 0 ? (
        <section className="card" style={{ textAlign: 'center', padding: '28px 18px' }}>
          <div style={{ fontSize: '2rem', marginBottom: 6 }}>🧺</div>
          <div className="serif" style={{ fontSize: '1.08rem', color: 'var(--primary)' }}>
            {items.length === 0
              ? 'Votre liste de courses est toute vide'
              : 'Aucun article dans ce filtre'}
          </div>
          <p className="section-sub">
            {items.length === 0
              ? 'Générez la liste depuis le Planning ou ajoutez vos indispensables ci-dessus.'
              : 'Essayez le filtre « Tout voir » pour afficher toute la liste.'}
          </p>
        </section>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {groupedByAisle.map((group) => (
            <section key={group.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 4px',
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    color: 'var(--primary)',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  {group.icon} {group.label}
                </h3>
                <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                  {group.items.length}
                </span>
              </div>

              {group.items.map((item) => {
                const qtyText = [item.qty, item.unit].filter(Boolean).join(' ');
                const searchHref = item.productUrl || getRetailerSearchUrl(retailer, item.name);
                const isEditingUrl = editingUrlId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`shopping-row ${item.checked ? 'checked' : ''} ${mode === 'drive' ? 'compact' : ''}`}
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(item.checked)}
                        onChange={() => onToggleItem(item.id)}
                        aria-label={`Cocher ${item.name}`}
                        style={{
                          width: 20,
                          height: 20,
                          accentColor: 'var(--primary)',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      />

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontWeight: 600,
                              fontSize: mode === 'drive' ? '0.88rem' : '0.94rem',
                              textDecoration: item.checked ? 'line-through' : 'none',
                            }}
                          >
                            {item.name}
                          </span>
                          {qtyText && (
                            <span className="pill" style={{ padding: '1px 7px', fontSize: '0.72rem' }}>
                              {qtyText}
                            </span>
                          )}
                          {item.inPantry && (
                            <span className="pill pill-accent" style={{ padding: '1px 7px', fontSize: '0.7rem' }}>
                              Au placard
                            </span>
                          )}
                        </div>
                        {item.fromMeals && item.fromMeals.length > 0 && (
                          <div style={{ fontSize: '0.73rem', color: 'var(--muted)', marginTop: 1 }}>
                            Pour : {item.fromMeals.join(', ')}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <button
                          type="button"
                          className={`btn btn-xs ${item.inPantry ? 'btn-accent' : 'btn-outline'}`}
                          title="Déjà au placard"
                          onClick={() => onTogglePantry(item.id)}
                        >
                          Placard
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline"
                          title="Supprimer cet article"
                          onClick={() => onDeleteItem(item.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Barre d'actions Drive en Mode Commande Drive */}
                    {mode === 'drive' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingLeft: 29 }}>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline"
                          onClick={() => copyText(item.name, `« ${item.name} » copié`)}
                        >
                          <Copy size={12} /> Copier
                        </button>
                        <a
                          href={searchHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`btn btn-xs ${item.productUrl ? 'btn-primary' : 'btn-soft'}`}
                          style={{ textDecoration: 'none' }}
                        >
                          <ExternalLink size={12} />
                          {item.productUrl ? 'Mon produit favori' : `Chercher sur ${retailerMeta.label}`}
                        </a>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline"
                          title="Enregistrer le lien produit favori"
                          onClick={() => (isEditingUrl ? setEditingUrlId(null) : startEditUrl(item))}
                        >
                          <Link2 size={12} /> {item.productUrl ? 'Lien' : '+ Lien'}
                        </button>
                      </div>
                    )}

                    {/* Champ rapide d'édition du lien produit favori */}
                    {mode === 'drive' && isEditingUrl && (
                      <div style={{ display: 'flex', gap: 6, paddingLeft: 29, alignItems: 'center' }}>
                        <input
                          type="url"
                          className="input"
                          style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                          placeholder="Coller l’URL de votre produit favori…"
                          value={urlDraft}
                          onChange={(e) => setUrlDraft(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-xs btn-primary"
                          onClick={() => saveUrl(item.id)}
                        >
                          <Check size={13} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-outline"
                          onClick={() => setEditingUrlId(null)}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
      )}

      {/* Pied de page : copier par rayon & effacer cochés */}
      <section style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <button type="button" className="btn btn-soft" onClick={handleCopyGrouped}>
          <Copy size={15} /> 📋 Copier par rayon
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={checkedCount === 0}
          style={{ opacity: checkedCount === 0 ? 0.5 : 1 }}
          onClick={onClearChecked}
        >
          🧹 Effacer les cochés ({checkedCount})
        </button>
      </section>
    </div>
  );
}
