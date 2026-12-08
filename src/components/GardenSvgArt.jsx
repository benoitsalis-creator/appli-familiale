/**
 * Illustrations SVG vectorielles style aquarelle / encre douce
 * pour les étapes intermédiaires, effets atmosphériques et skins bonus
 * de « Le Potager Collectif & la Maison Zinzine ».
 */

export function SeedMoundSvg({ tint = '#6A9C52' }) {
  return (
    <svg viewBox="0 0 120 100" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      {/* Butte de terre aquarelle */}
      <path d="M16 78 Q35 54 60 56 Q85 54 104 78 Q60 90 16 78 Z" fill="#A67449" stroke="#3B2B1E" strokeWidth="2.8" strokeLinejoin="round" />
      <path d="M28 74 Q58 63 90 74" fill="none" stroke="#7A5230" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      {/* Graine qui gigote */}
      <g className="garden-seed-wiggle">
        <ellipse cx="60" cy="51" rx="14" ry="18" fill={tint} stroke="#2E2620" strokeWidth="2.6" />
        <path d="M55 42 Q60 48 56 58" fill="none" stroke="#FAF7F2" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
        <circle cx="55" cy="51" r="2.1" fill="#2E2620" />
        <circle cx="65" cy="51" r="2.1" fill="#2E2620" />
        <path d="M57 56 Q60 59 63 56" fill="none" stroke="#2E2620" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* Petites étoiles scintillantes */}
      <path d="M26 42 L28 36 L30 42 L36 44 L30 46 L28 52 L26 46 L20 44 Z" fill="#F4C542" opacity="0.85" />
      <path d="M92 36 L93.5 31 L95 36 L100 37.5 L95 39 L93.5 44 L92 39 L87 37.5 Z" fill="#F4C542" opacity="0.85" />
    </svg>
  );
}

export function ShySproutSvg({ tint = '#65A450' }) {
  return (
    <svg viewBox="0 0 120 120" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <path d="M18 98 Q38 78 60 80 Q82 78 102 98 Q60 109 18 98 Z" fill="#9E6E46" stroke="#3B2B1E" strokeWidth="2.6" />
      <path d="M60 88 Q58 62 60 44" fill="none" stroke="#4F8A42" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M60 88 Q58 62 60 44" fill="none" stroke="#2E3B26" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M60 58 C42 42 26 46 28 60 C30 70 46 70 60 62 Z" fill="#7AC05B" stroke="#2E3B26" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M60 54 C78 36 96 42 92 56 C89 66 74 66 60 59 Z" fill="#6BB050" stroke="#2E3B26" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Bourgeon teinté à la couleur de la plante */}
      <circle cx="60" cy="36" r="11" fill={tint} stroke="#2E2620" strokeWidth="2.5" />
      <circle cx="56" cy="35" r="1.8" fill="#2E2620" />
      <circle cx="64" cy="35" r="1.8" fill="#2E2620" />
      <path d="M57 40 Q60 43 63 40" fill="none" stroke="#2E2620" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyPlotMoundSvg({ pulse = false }) {
  return (
    <svg viewBox="0 0 120 75" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <ellipse cx="60" cy="54" rx="44" ry="14" fill="rgba(128, 86, 48, 0.55)" stroke="#4C3522" strokeWidth="2" strokeDasharray="5 4" />
      <g className={pulse ? 'garden-sparkle-pulse' : ''}>
        <circle cx="60" cy="36" r="16" fill="rgba(250, 247, 242, 0.92)" stroke="#C5A467" strokeWidth="2.4" />
        <path d="M60 28 V44 M52 36 H68" stroke="#3F6255" strokeWidth="3.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function NoueStage1BootsSvg() {
  return (
    <svg viewBox="0 0 220 120" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      {/* Touffes d'herbe tendre */}
      <path d="M18 96 Q24 68 32 94 M28 96 Q38 60 44 96 M40 96 Q50 72 56 96" fill="none" stroke="#5E9C43" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M150 92 Q160 66 168 92 M162 94 Q174 58 182 94 M178 94 Q190 70 198 94" fill="none" stroke="#64A847" strokeWidth="4.5" strokeLinecap="round" />
      {/* Paire de bottes jaunes dans la boue */}
      <ellipse cx="106" cy="96" rx="42" ry="12" fill="#8C6239" opacity="0.65" />
      {/* Botte gauche */}
      <path d="M76 42 L98 42 L98 84 L112 88 C116 90 116 97 110 98 L76 98 Z" fill="#F7C948" stroke="#2F261D" strokeWidth="2.8" strokeLinejoin="round" />
      <rect x="75" y="92" width="38" height="6" rx="3" fill="#463E38" />
      {/* Botte droite */}
      <path d="M108 46 L128 46 L128 84 L142 88 C146 90 146 96 140 97 L108 97 Z" fill="#FFDA66" stroke="#2F261D" strokeWidth="2.8" strokeLinejoin="round" />
      <rect x="107" y="91" width="36" height="6" rx="3" fill="#463E38" />
    </svg>
  );
}

export function TobogganStage1RopeSvg() {
  return (
    <svg viewBox="0 0 110 180" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <path d="M22 10 Q30 58 26 105 Q22 138 36 164" fill="none" stroke="#C5985A" strokeWidth="7" strokeLinecap="round" />
      <path d="M22 10 Q30 58 26 105 Q22 138 36 164" fill="none" stroke="#4D3720" strokeWidth="2.2" strokeDasharray="6 6" strokeLinecap="round" />
      {[42, 82, 122, 158].map((cy, idx) => (
        <ellipse key={cy} cx={idx === 3 ? 34 : 26} cy={cy} rx="7" ry="5" fill="#B58242" stroke="#3D2B19" strokeWidth="2" />
      ))}
    </svg>
  );
}

export function TobogganStage2YellowSvg() {
  return (
    <svg viewBox="0 0 180 180" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <path d="M18 16 C56 32 92 92 152 146 L136 164 C78 110 42 54 12 36 Z" fill="#F5C33B" stroke="#2E261E" strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 16 C56 32 92 92 152 146" fill="none" stroke="#FFF1B8" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      <path d="M144 152 L162 156 L152 168 L136 164 Z" fill="#E39A27" stroke="#2E261E" strokeWidth="2.6" />
    </svg>
  );
}

export function WatchtowerStage1StiltsSvg() {
  return (
    <svg viewBox="0 0 220 260" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      {/* Pilotis en bois */}
      <g stroke="#3B291C" strokeWidth="3" strokeLinejoin="round">
        <rect x="52" y="128" width="12" height="118" fill="#B78352" />
        <rect x="152" y="128" width="12" height="118" fill="#B78352" />
        <rect x="102" y="136" width="10" height="110" fill="#9E6F43" />
        <rect x="44" y="122" width="128" height="14" rx="3" fill="#C99664" />
        <line x1="64" y1="142" x2="152" y2="220" stroke="#9B6C41" strokeWidth="6" />
        <line x1="152" y1="142" x2="64" y2="220" stroke="#9B6C41" strokeWidth="6" />
      </g>
      {/* Panneau Chantier cartoon */}
      <g transform="translate(80, 74)">
        <rect x="26" y="34" width="7" height="22" fill="#8C6239" stroke="#3B291C" strokeWidth="2" />
        <polygon points="30,4 58,40 2,40" fill="#F7C948" stroke="#C75C30" strokeWidth="4" strokeLinejoin="round" />
        <text x="30" y="34" textAnchor="middle" fontSize="20" fontWeight="900" fill="#2E261E">!</text>
      </g>
    </svg>
  );
}

export function WatchtowerStage2CabinSvg() {
  return (
    <svg viewBox="0 0 220 280" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <g stroke="#3B291C" strokeWidth="3" strokeLinejoin="round">
        {/* Pilotis */}
        <rect x="58" y="150" width="12" height="118" fill="#B78352" />
        <rect x="148" y="150" width="12" height="118" fill="#B78352" />
        <line x1="70" y1="162" x2="148" y2="242" stroke="#9B6C41" strokeWidth="6" />
        <line x1="148" y1="162" x2="70" y2="242" stroke="#9B6C41" strokeWidth="6" />
        {/* Cabane vigie */}
        <rect x="52" y="102" width="114" height="52" rx="4" fill="#C99664" />
        <rect x="64" y="70" width="8" height="34" fill="#A67449" />
        <rect x="146" y="70" width="8" height="34" fill="#A67449" />
        {/* Toit */}
        <polygon points="40,74 109,24 178,74" fill="#B47A48" />
        {/* Longue-vue dorée */}
        <path d="M52 54 L94 64 L92 71 L50 61 Z" fill="#E6B94D" />
        {/* Petit drapeau */}
        <line x1="109" y1="24" x2="109" y2="4" stroke="#3B291C" strokeWidth="2.8" />
        <path d="M109 6 L138 12 L109 20 Z" fill="#D9544D" />
      </g>
    </svg>
  );
}

export function FestiveGarlandSvg() {
  const colors = ['#E65F5C', '#F4C542', '#52B788', '#4EA8DE', '#B57EDC', '#F28F3B', '#E65F5C', '#F4C542'];
  return (
    <svg viewBox="0 0 320 90" style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }} aria-hidden="true">
      <path d="M4 12 Q160 82 316 14" fill="none" stroke="#3D3024" strokeWidth="2.6" />
      {colors.map((c, idx) => {
        const t = (idx + 0.7) / (colors.length + 0.4);
        const x = 4 + t * 312;
        const y = (1 - t) * (1 - t) * 12 + 2 * (1 - t) * t * 82 + t * t * 14;
        return (
          <polygon
            key={idx}
            points={`${x - 11},${y} ${x + 11},${y + 2} ${x},${y + 26}`}
            fill={c}
            stroke="#2E261E"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );
}

export function WaffleRoofOverlaySvg() {
  return (
    <svg viewBox="0 0 380 120" style={{ width: '100%', height: '100%', display: 'block' }} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="waffleGrid" width="24" height="22" patternUnits="userSpaceOnUse">
          <rect width="24" height="22" fill="#E9B24C" />
          <rect x="3" y="3" width="18" height="16" rx="3" fill="#C98827" stroke="#8C5312" strokeWidth="1.5" />
        </pattern>
      </defs>
      <polygon points="22,12 346,24 374,114 48,100" fill="url(#waffleGrid)" stroke="#5A3410" strokeWidth="3.5" strokeLinejoin="round" />
      {/* Coulis de sirop doré qui dégouline */}
      <path
        d="M52 100 Q80 116 104 102 Q130 122 156 105 Q190 118 220 107 Q258 124 286 110 Q320 120 368 114 L346 24 L22 12 Z"
        fill="rgba(255, 214, 102, 0.25)"
      />
      <path d="M84 101 Q92 119 102 103 M165 105 Q176 121 186 106 M262 109 Q272 124 282 110" fill="#B5651D" stroke="#5A3410" strokeWidth="2" opacity="0.88" />
    </svg>
  );
}

export function PortholeWindowsOverlaySvg({ fishSwim = false }) {
  const holes = [
    { cx: 282, cy: 237, r: 24 },
    { cx: 350, cy: 241, r: 22 },
    { cx: 468, cy: 246, r: 28 },
    { cx: 306, cy: 332, r: 32 },
  ];
  return (
    <svg viewBox="0 0 1024 669" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
      {holes.map((h, i) => (
        <g key={i}>
          <circle cx={h.cx} cy={h.cy} r={h.r + 7} fill="#D5A64A" stroke="#4D3616" strokeWidth="3.5" />
          <circle cx={h.cx} cy={h.cy} r={h.r} fill="#76C5D8" stroke="#365A66" strokeWidth="2.5" />
          {/* Reflet d'eau */}
          <path d={`M${h.cx - h.r * 0.55} ${h.cy - h.r * 0.35} A${h.r * 0.6} ${h.r * 0.6} 0 0 1 ${h.cx + h.r * 0.35} ${h.cy - h.r * 0.5}`} fill="none" stroke="#EAF9FC" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
          {/* Petit poisson curieux */}
          <g className={fishSwim ? 'garden-fish-swim' : ''} style={{ transformOrigin: `${h.cx}px ${h.cy}px` }}>
            <ellipse cx={h.cx - 2} cy={h.cy + 3} rx={h.r * 0.36} ry={h.r * 0.22} fill="#F2853F" stroke="#5A2B12" strokeWidth="1.6" />
            <polygon points={`${h.cx - h.r * 0.35},${h.cy + 3} ${h.cx - h.r * 0.62},${h.cy - 4} ${h.cx - h.r * 0.62},${h.cy + 10}`} fill="#F2853F" stroke="#5A2B12" strokeWidth="1.4" />
            <circle cx={h.cx + h.r * 0.16} cy={h.cy + 1} r="2.2" fill="#222" />
          </g>
          {/* Rivets en laiton */}
          {[0, 90, 180, 270].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={h.cx + Math.cos(rad) * (h.r + 3.5)}
                cy={h.cy + Math.sin(rad) * (h.r + 3.5)}
                r="2.4"
                fill="#FFF1C2"
                stroke="#5A3F16"
                strokeWidth="1"
              />
            );
          })}
        </g>
      ))}
    </svg>
  );
}

export function DinoGarageOverlaySvg() {
  return (
    <svg viewBox="0 0 140 120" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      {/* Gentil dinosaure vert qui passe la tête hors de l'abri */}
      <path d="M22 108 Q24 58 46 46 Q68 38 78 52 Q84 62 72 72 Q58 76 54 108 Z" fill="#6BB863" stroke="#263B22" strokeWidth="3" strokeLinejoin="round" />
      {/* Crêtes rigolotes */}
      <path d="M36 48 L30 38 L42 42 L42 32 L52 40" fill="#F29F3F" stroke="#263B22" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="61" cy="54" r="4" fill="#FFF" stroke="#263B22" strokeWidth="1.6" />
      <circle cx="62" cy="54" r="2" fill="#1F1F1F" />
      <path d="M58 64 Q66 68 74 63" fill="none" stroke="#263B22" strokeWidth="2.2" strokeLinecap="round" />
      {/* Fusée en carton à côté */}
      <g transform="translate(84, 34)">
        <path d="M20 8 C30 22 34 46 32 70 L8 70 C6 46 10 22 20 8 Z" fill="#E6C396" stroke="#4D351E" strokeWidth="2.5" />
        <polygon points="8,56 0,72 10,68" fill="#D9544D" stroke="#4D351E" strokeWidth="2" />
        <polygon points="32,56 40,72 30,68" fill="#D9544D" stroke="#4D351E" strokeWidth="2" />
        <circle cx="20" cy="36" r="7" fill="#9BD7E8" stroke="#4D351E" strokeWidth="2.2" />
      </g>
    </svg>
  );
}

export function SlidingPlushieSvg() {
  return (
    <svg viewBox="0 0 64 64" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
      {/* Petit ourson peluche qui glisse les bras en l'air */}
      <circle cx="18" cy="18" r="8" fill="#C98A54" stroke="#3D2614" strokeWidth="2.4" />
      <circle cx="46" cy="18" r="8" fill="#C98A54" stroke="#3D2614" strokeWidth="2.4" />
      <circle cx="32" cy="30" r="17" fill="#DDA16A" stroke="#3D2614" strokeWidth="2.6" />
      <ellipse cx="32" cy="35" rx="8" ry="6" fill="#F8E2C8" />
      <circle cx="26" cy="27" r="2.4" fill="#2A1C12" />
      <circle cx="38" cy="27" r="2.4" fill="#2A1C12" />
      <circle cx="32" cy="33" r="2.6" fill="#4A2F1B" />
      <path d="M28 38 Q32 41 36 38" fill="none" stroke="#4A2F1B" strokeWidth="2" strokeLinecap="round" />
      {/* Petite écharpe rouge */}
      <path d="M20 44 Q32 50 44 44 L42 52 Q32 56 22 52 Z" fill="#E05246" stroke="#3D2614" strokeWidth="2" />
    </svg>
  );
}

export function WatercolorCloudSvg({ opacity = 0.72 }) {
  return (
    <svg viewBox="0 0 180 72" style={{ width: '100%', height: 'auto', display: 'block', opacity }} aria-hidden="true">
      <path
        d="M28 54 C14 54 8 44 14 34 C19 26 30 25 38 28 C44 14 62 8 78 14 C88 6 108 8 118 20 C134 16 150 24 152 38 C164 40 168 54 152 56 Z"
        fill="#FFFFFF"
      />
      <path
        d="M36 52 C68 56 122 56 146 50"
        fill="none"
        stroke="#CDE9F5"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  );
}

export function ButterflySvg({ colorA = '#F48FB1', colorB = '#FFD54F' }) {
  return (
    <svg viewBox="0 0 48 40" style={{ width: '100%', height: 'auto', display: 'block' }} aria-hidden="true">
      <g className="garden-wing-flap">
        <ellipse cx="14" cy="15" rx="11" ry="9" fill={colorA} stroke="#3B2B20" strokeWidth="1.6" />
        <ellipse cx="34" cy="15" rx="11" ry="9" fill={colorA} stroke="#3B2B20" strokeWidth="1.6" />
        <ellipse cx="16" cy="27" rx="8" ry="7" fill={colorB} stroke="#3B2B20" strokeWidth="1.5" />
        <ellipse cx="32" cy="27" rx="8" ry="7" fill={colorB} stroke="#3B2B20" strokeWidth="1.5" />
      </g>
      <rect x="22" y="12" width="4" height="19" rx="2" fill="#3B2B20" />
    </svg>
  );
}

export function WaterRipplesSvg() {
  return (
    <svg viewBox="0 0 1024 669" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
      <g className="garden-water-shimmer" stroke="#FFFFFF" strokeLinecap="round" fill="none">
        <path d="M890 486 Q914 480 936 490" strokeWidth="3" opacity="0.7" />
        <path d="M812 528 Q846 520 874 532" strokeWidth="3.2" opacity="0.65" />
        <path d="M708 564 Q748 556 782 568" strokeWidth="3.4" opacity="0.72" />
        <path d="M582 606 Q624 598 662 612" strokeWidth="3.5" opacity="0.7" />
        <path d="M518 642 Q556 634 590 646" strokeWidth="3.2" opacity="0.68" />
      </g>
    </svg>
  );
}
