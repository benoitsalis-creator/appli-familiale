import { useState } from 'react';
import { Check, Copy, Edit3, X } from 'lucide-react';
import { formatKidsNames } from '../data/initialState';
import { getTodaySlotKey, getTomorrowSlotKey } from '../engine/mealEngine';

export function BabysitterModal({ state, onSaveInfo, onClose, notify }) {
  const info = state.babysitterInfo || {};
  const kidsLabel = formatKidsNames(state.familyMembers, { withAge: true });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    address: info.address || '',
    emergencyContacts: info.emergencyContacts || '',
    bedtimeRoutine: info.bedtimeRoutine || '',
    allergiesNotes: info.allergiesNotes || '',
  });

  const byId = new Map(state.recipes.map((r) => [r.id, r]));
  const getSlotTitle = (key) => {
    const slot = state.week.slots.find((s) => s.key === key);
    if (!slot) return 'À voir ensemble';
    const rec = slot.specialType === 'decouverte' ? slot.discoveryRecipe : byId.get(slot.recipeId);
    return rec ? `${rec.icon || '🍽️'} ${rec.title}` : slot.specialType || 'À voir ensemble';
  };

  const todayMeal = getSlotTitle(getTodaySlotKey());
  const tomorrowMeal = getSlotTitle(getTomorrowSlotKey());

  const handleCopyShare = async () => {
    const text = [
      `🏡 FICHE MAISON — ${kidsLabel}`,
      `🍽️ Repas prévu ce soir : ${todayMeal}`,
      `🍽️ Repas demain : ${tomorrowMeal}`,
      form.bedtimeRoutine ? `🌙 Rituel coucher : ${form.bedtimeRoutine}` : '',
      form.allergiesNotes ? `⚠️ Allergies / consignes : ${form.allergiesNotes}` : '',
      form.address ? `📍 Adresse / accès : ${form.address}` : '',
      form.emergencyContacts ? `📞 Contacts :\n${form.emergencyContacts}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      notify('📋 Fiche Grands-parents / Babysitter copiée (prête à envoyer par SMS / WhatsApp) !');
    } catch {
      notify('Copie impossible sur cet appareil.');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.25rem', color: 'var(--primary)' }}>
              👵 Mode Grands-parents / Babysitter
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Récapitulatif clair pour {kidsLabel}, prêt à copier par SMS.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => setEditing((v) => !v)}
            >
              <Edit3 size={13} /> {editing ? 'Aperçu' : 'Modifier'}
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
        </div>

        {editing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label className="field-label">📍 Adresse &amp; code / clés maison</label>
              <input
                className="input"
                placeholder="Ex : 12 rue des Lilas · Clé sous..."
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">🌙 Rituel du soir (doudou, histoire, heure)</label>
              <textarea
                className="textarea"
                rows={2}
                value={form.bedtimeRoutine}
                onChange={(e) => setForm({ ...form, bedtimeRoutine: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">⚠️ Allergies / petites habitudes</label>
              <textarea
                className="textarea"
                rows={2}
                value={form.allergiesNotes}
                onChange={(e) => setForm({ ...form, allergiesNotes: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">📞 Numéros utiles &amp; urgences</label>
              <textarea
                className="textarea"
                rows={3}
                value={form.emergencyContacts}
                onChange={(e) => setForm({ ...form, emergencyContacts: e.target.value })}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                onSaveInfo(form);
                setEditing(false);
                notify('Fiche maison enregistrée ✓');
              }}
            >
              <Check size={16} /> Enregistrer la fiche
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card-warm" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem' }}>
              <div><strong>🍽️ Repas ce soir :</strong> {todayMeal}</div>
              <div><strong>🍽️ Demain :</strong> {tomorrowMeal}</div>
            </div>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem' }}>
              <div><strong>🌙 Rituel coucher :</strong><br />{form.bedtimeRoutine || 'Non renseigné'}</div>
              <div><strong>⚠️ Allergies / consignes :</strong><br />{form.allergiesNotes || 'Aucune'}</div>
              {form.address && <div><strong>📍 Adresse / accès :</strong><br />{form.address}</div>}
              <div>
                <strong>📞 Contacts utiles :</strong>
                <pre style={{ margin: '4px 0 0', fontFamily: 'inherit', whiteSpace: 'pre-wrap' }}>
                  {form.emergencyContacts}
                </pre>
              </div>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleCopyShare}>
              <Copy size={16} /> Copier la fiche (pour SMS / WhatsApp)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
