import { Printer, X } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  formatFamilyNames,
  formatKidsNames,
  getFamilyMembers,
  getKidsMembers,
  getMotifBackground,
  WEEK_SLOTS_TEMPLATE,
} from '../data/initialState';
import { formatWeekRange } from '../engine/mealEngine';

export function A4SheetContent({ week, recipes, responsibilities, settings, familyMembers = FAMILY_MEMBERS }) {
  const members = getFamilyMembers(familyMembers);
  const kidIds = new Set(getKidsMembers(members).map((m) => m.id));
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const memberById = new Map(members.map((m) => [m.id, m]));
  const motifBg = getMotifBackground(settings.motif, settings.theme);

  const kidTasks = (responsibilities.tasks || []).filter((t) => kidIds.has(t.assignee));

  return (
    <div className="a4-preview-paper">
      <div
        style={{
          height: 16,
          width: '100%',
          backgroundImage: motifBg,
          borderBottom: '1px solid var(--brass)',
        }}
      />
      <div style={{ padding: '14px 18px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            borderBottom: '1.5px solid var(--brass)',
            paddingBottom: 8,
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h1 className="serif" style={{ margin: 0, fontSize: '1.45rem', color: 'var(--primary)' }}>
              Notre Semaine à la Maison
            </h1>
            <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
              {formatWeekRange(week.mondayIso)} · {formatFamilyNames(members)}
            </div>
          </div>
          <div
            style={{
              fontSize: '0.8rem',
              padding: '5px 12px',
              borderRadius: 999,
              border: '1px solid var(--brass)',
              background: 'var(--bg)',
              color: 'var(--primary)',
            }}
          >
            🫙 Objectif bocal : <strong>{responsibilities.jarReward}</strong>
          </div>
        </div>

        {/* Grille des 10 repas */}
        <div className="a4-grid">
          {WEEK_SLOTS_TEMPLATE.map((tpl) => {
            const slot = week.slots.find((s) => s.key === tpl.key) || {};
            const recipe =
              slot.specialType === 'decouverte'
                ? slot.discoveryRecipe
                : slot.recipeId
                  ? byId.get(slot.recipeId)
                  : null;
            const side = slot.sideId ? byId.get(slot.sideId) : null;
            const chef = slot.petitChef ? memberById.get(slot.petitChef) : null;

            return (
              <div
                key={tpl.key}
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '8px 9px',
                  background: 'var(--bg)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 5,
                  minHeight: 88,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {tpl.label}
                  </span>
                  {slot.specialType === 'decouverte' && (
                    <span style={{ fontSize: '0.68rem', color: 'var(--terracotta)', fontWeight: 600 }}>
                      ✨ Déc.
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '1.35rem', lineHeight: 1 }}>
                    {recipe ? recipe.icon : slot.specialType === 'restes' ? '🥡' : '🍽️'}
                  </span>
                  <span className="serif" style={{ fontSize: '0.84rem', lineHeight: 1.2 }}>
                    {recipe
                      ? recipe.title
                      : slot.specialType === 'restes'
                        ? 'Restes'
                        : slot.specialType === 'exterieur'
                          ? 'Extérieur'
                          : 'À choisir'}
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {side && <div>+ {side.icon} {side.title}</div>}
                  {chef && (
                    <div style={{ color: 'var(--ink)', fontWeight: 600 }}>
                      👨‍🍳 Petit Chef : {chef.emoji} {chef.name}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bandeau responsabilités à cocher au crayon sur le frigo */}
        <div
          style={{
            border: '1.5px dashed var(--brass)',
            borderRadius: 12,
            padding: '10px 14px',
            background: '#FFFFFF',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div className="serif" style={{ fontSize: '0.96rem', color: 'var(--highlight)' }}>
              Missions de la semaine (à cocher au crayon sur le frigo)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', marginTop: 6, fontSize: '0.8rem' }}>
              {kidTasks.map((t) => {
                const m = memberById.get(t.assignee);
                return (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span>
                      {m?.emoji} <strong>{m?.name}</strong> : {t.icon} {t.title}
                    </span>
                    <span style={{ letterSpacing: 2, color: 'var(--muted)' }}>☐☐☐☐☐☐☐</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', textAlign: 'right' }}>
            Étoiles gagnées :<br />
            <span style={{ fontSize: '1rem', letterSpacing: 3 }}>☆☆☆☆☆☆☆☆☆☆</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrintA4Modal({ week, recipes, responsibilities, settings, familyMembers = FAMILY_MEMBERS, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 880 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: '1.22rem', color: 'var(--primary)' }}>
              🖨️ Aperçu A4 « Spécial Frigo »
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--muted)' }}>
              Format A4 paysage économe en encre, lisible par {formatKidsNames(familyMembers, { withAge: true })}.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <Printer size={15} />
              <span>Imprimer / PDF</span>
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
        </div>

        <A4SheetContent
          week={week}
          recipes={recipes}
          responsibilities={responsibilities}
          settings={settings}
          familyMembers={familyMembers}
        />
      </div>
    </div>
  );
}
