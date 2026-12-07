import { FAMILY_MEMBERS, getFamilyMembers, RATING_OPTIONS } from '../data/initialState';

export function RatingStrip({ ratings = {}, onRate, compact = false, members = FAMILY_MEMBERS }) {
  const list = getFamilyMembers(members);
  return (
    <div className={`rating-grid ${compact ? '' : 'cols-4'}`}>
      {list.map((member) => {
        const current = ratings?.[member.id] ?? null;
        return (
          <div key={member.id} className="member-rating-box">
            <div className="member-rating-head">
              <span>
                {member.emoji} {member.name}
              </span>
              {member.age && (
                <span style={{ fontSize: '0.7rem', color: 'var(--muted)', fontWeight: 400 }}>
                  {member.age} ans
                </span>
              )}
            </div>
            <div className="rating-btn-row" role="group" aria-label={`Avis de ${member.name}`}>
              {RATING_OPTIONS.map((opt) => {
                const isSelected = current === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`rate-btn ${isSelected ? 'selected' : ''}`}
                    title={`${member.name} : ${opt.label}`}
                    onClick={() => onRate(member.id, isSelected ? null : opt.value)}
                  >
                    {opt.emoji}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function MiniRatingsSummary({ ratings = {}, members = FAMILY_MEMBERS }) {
  const list = getFamilyMembers(members);
  const entries = list.map((m) => {
    const val = ratings?.[m.id];
    const opt = RATING_OPTIONS.find((o) => o.value === val);
    return { member: m, opt };
  }).filter((e) => e.opt);

  if (entries.length === 0) {
    return (
      <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
        Pas encore noté par la famille
      </span>
    );
  }

  return (
    <div className="mini-ratings">
      {entries.map(({ member, opt }) => (
        <span key={member.id} className="mini-rate-pill" title={`${member.name} : ${opt.label}`}>
          <span>{member.name.slice(0, 3)}.</span>
          <span>{opt.emoji}</span>
        </span>
      ))}
    </div>
  );
}
