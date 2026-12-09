/**
 * Catalogue centralisé & extensible de « Le Potager Collectif & la Maison Zinzine ».
 * Chaque élément peut pointer vers un PNG aquarelle détouré dans /assets/garden/
 * ou vers une illustration SVG aquarelle/encre de repli (remplaçable en 1 ligne).
 */

export const GARDEN_BASE_MEDIA = './assets/garden/maison_base.webp';
export const GARDEN_BASE_VIDEO = './assets/garden/maison_base_loop.mp4';

export const NOUE_STAGES = [
  {
    stage: 1,
    id: 'noue_1',
    cost: 1,
    icon: '👢',
    label: 'Touffes & Bottes',
    funDescription: 'Des touffes d’herbe tendre et des bottes jaunes qui font Splatch !',
    tapAnimation: 'splash',
    tapSound: 'splatch',
    gagBubble: 'Splatch ! 💦',
  },
  {
    stage: 2,
    id: 'noue_2',
    cost: 2,
    icon: '🦆',
    label: 'Rivière à Bulles',
    funDescription: 'L’eau claire remplit la noue avec un gros canard qui lâche des bulles !',
    backdropAsset: './assets/garden/noue_eau.webp',
    stickerAsset: './assets/garden/canard_bulles.webp',
    slot: { left: 67, top: 75, width: 11.5, zIndex: 36 },
    tapAnimation: 'wiggle',
    tapSound: 'couic',
    gagBubble: 'Couic-couic ! 🫧',
  },
  {
    stage: 3,
    id: 'noue_3',
    cost: 3,
    icon: '🌉',
    label: 'Pont des Explorateurs',
    funDescription: 'Un pont en bois et des pas japonais pour traverser la rivière !',
    backdropAsset: './assets/garden/noue_pont.webp',
    tapZone: { left: 60, top: 76, width: 28, height: 14 },
    tapAnimation: 'bounce',
    tapSound: 'footsteps',
    gagBubble: 'Trot-trot-trot ! 👣',
  },
  {
    stage: 4,
    id: 'noue_4',
    cost: 4,
    icon: '👑',
    label: 'Nénuphar-Trampoline',
    funDescription: 'La grenouille couronnée rebondit sur son nénuphar fleuri !',
    stickerAsset: './assets/garden/grenouille_nenuphar.webp',
    slot: { left: 53.5, top: 81.5, width: 13.5, zIndex: 38 },
    tapAnimation: 'hop',
    tapSound: 'croa',
    gagBubble: 'Croâ-boing ! 🐸',
  },
];

// 5 parcelles cliquables calibrées sur le premier plan et les berges de maison_base.webp
export const GARDEN_PLOT_SLOTS = [
  { id: 'plot_1', label: 'Parcelle 1', left: 2.5, top: 62, width: 15.5, zIndex: 42 },
  { id: 'plot_2', label: 'Parcelle 2', left: 17, top: 71.5, width: 14.5, zIndex: 44 },
  { id: 'plot_3', label: 'Parcelle 3', left: 32.5, top: 73, width: 14.5, zIndex: 45 },
  { id: 'plot_4', label: 'Parcelle 4', left: 82.5, top: 69, width: 15.5, zIndex: 44 },
  { id: 'plot_5', label: 'Parcelle 5', left: 55.5, top: 55.5, width: 12.5, zIndex: 37 },
];

export const PLANT_SPECIES = [
  {
    id: 'carrot_rocket',
    name: 'Carotte-Fusée',
    icon: '🚀',
    tint: '#E87B35',
    asset: './assets/garden/carotte_fusee.webp',
    tapAnimation: 'launch',
    tapSound: 'launch',
    idleDuration: '4.1s',
    gagBubble: '3, 2, 1… Pfiouuu ! 🚀',
    stages: [
      { stage: 1, cost: 1, label: 'Graine casquée', funDescription: 'Une petite graine qui gigote déjà !' },
      { stage: 2, cost: 1, label: 'Pousse turbo', funDescription: 'Les fanes bouclées sortent de terre !' },
      { stage: 3, cost: 2, label: 'Carotte-Fusée !', funDescription: 'Touche-la pour la faire décoller dans les nuages !' },
    ],
  },
  {
    id: 'trumpet_mushroom',
    name: 'Champignon-Trompette',
    icon: '🎺',
    tint: '#D9544D',
    asset: './assets/garden/champignon_trompette.webp',
    tapAnimation: 'trumpet',
    tapSound: 'trumpet',
    idleDuration: '4.8s',
    gagBubble: 'Pouet-pouet ♪♫',
    stages: [
      { stage: 1, cost: 1, label: 'Spore musicale', funDescription: 'On dirait qu’elle fredonne sous terre…' },
      { stage: 2, cost: 1, label: 'Mini champi', funDescription: 'Un chapeau à pois commence à pointer !' },
      { stage: 3, cost: 2, label: 'Champi-Trompette !', funDescription: 'Chaque tap joue une nouvelle note rigolote !' },
    ],
  },
  {
    id: 'broccoli_umbrella',
    name: 'Brocoli-Parapluie',
    icon: '☂️',
    tint: '#4D9453',
    asset: './assets/garden/brocoli_parapluie.webp',
    tapAnimation: 'umbrella',
    tapSound: 'umbrella',
    idleDuration: '5.3s',
    gagBubble: 'Pluie d’étoiles ✨',
    stages: [
      { stage: 1, cost: 1, label: 'Graine verte', funDescription: 'Une petite boule verte toute douce.' },
      { stage: 2, cost: 1, label: 'Tige souriante', funDescription: 'Elle sort son joli sourire !' },
      { stage: 3, cost: 2, label: 'Brocoli-Parapluie !', funDescription: 'Il s’ouvre en grand et fait tomber des étoiles !' },
    ],
  },
  {
    id: 'spring_fern',
    name: 'Fougère-Ressort',
    icon: '🌀',
    tint: '#559B49',
    asset: './assets/garden/fougere_ressort.webp',
    tapAnimation: 'spring',
    tapSound: 'boing',
    idleDuration: '4.5s',
    gagBubble: 'Zboing ! 🌀',
    stages: [
      { stage: 1, cost: 1, label: 'Crosse enroulée', funDescription: 'Un mini ressort tout serré !' },
      { stage: 2, cost: 1, label: 'Spirale curieuse', funDescription: 'Deux lanternes oranges apparaissent !' },
      { stage: 3, cost: 2, label: 'Fougère-Ressort !', funDescription: 'Au tap elle se déroule d’un coup : Zboing !' },
    ],
  },
  {
    id: 'spaghetti_tree',
    name: 'Arbre à Spaghettis',
    icon: '🍝',
    tint: '#D49A3E',
    asset: './assets/garden/arbre_spaghettis.webp',
    tapAnimation: 'samba',
    tapSound: 'samba',
    idleDuration: '5.6s',
    gagBubble: 'Samba des nouilles ! 🍝',
    stages: [
      { stage: 1, cost: 1, label: 'Nouille plantée', funDescription: 'Qui a planté un spaghetti dans le jardin ?' },
      { stage: 2, cost: 1, label: 'Arbuste basilic', funDescription: 'Des feuilles de basilic et une petite tomate !' },
      { stage: 3, cost: 2, label: 'Arbre à Spaghettis !', funDescription: 'Chatouille-le pour faire danser les nouilles !' },
    ],
  },
  {
    id: 'disco_pumpkin',
    name: 'Citrouille-Disco',
    icon: '🪩',
    tint: '#C96BB2',
    asset: './assets/garden/citrouille_disco.webp',
    tapAnimation: 'rainbow',
    tapSound: 'disco',
    idleDuration: '4.4s',
    gagBubble: 'Boîte à Musique Disco ! 🪩🎵',
    stages: [
      { stage: 1, cost: 1, label: 'Graine à paillettes', funDescription: 'Ça brille déjà dans la terre !' },
      { stage: 2, cost: 1, label: 'Courge brillante', funDescription: 'Elle prépare ses facettes arc-en-ciel !' },
      { stage: 3, cost: 2, label: 'Citrouille-Disco !', funDescription: 'Touche-la pour ouvrir la Boîte à Musique des enfants !' },
    ],
  },
  {
    id: 'balloon_plant',
    name: 'Plante à Ballons',
    icon: '🎈',
    tint: '#F07167',
    asset: './assets/garden/plante_ballons.webp',
    tapAnimation: 'float',
    tapSound: 'umbrella',
    idleDuration: '3.8s',
    gagBubble: 'Youpi, ça vole à l’hélium ! 🎈',
    stages: [
      { stage: 1, cost: 1, label: 'Graine légère', funDescription: 'Une petite graine qui a envie de s’envoler !' },
      { stage: 2, cost: 1, label: 'Lianes gonflées', funDescription: 'Les premières petites bulles colorées poussent !' },
      { stage: 3, cost: 2, label: 'Plante à Ballons Hélium !', funDescription: 'Elle monte dans le ciel et débloque les ballons déco partout !' },
    ],
  },
  {
    id: 'treehouse_tree',
    name: 'Arbre-Cabane',
    icon: '🌳',
    tint: '#568C48',
    asset: './assets/garden/arbre_cabane.webp',
    tapAnimation: 'bounce',
    tapSound: 'xylophone',
    idleDuration: '5.8s',
    gagBubble: 'Coucou depuis la cabane ! 🌳🏠',
    stages: [
      { stage: 1, cost: 1, label: 'Gland magique', funDescription: 'Un petit gland bien caché dans la terre.' },
      { stage: 2, cost: 1, label: 'Jeune chêne', funDescription: 'Ses branches s’étirent pour accueillir une cabane !' },
      { stage: 3, cost: 2, label: 'Arbre-Cabane !', funDescription: 'Une vraie cabane perchée avec son échelle de corde !' },
    ],
  },
  {
    id: 'paintball_cannon',
    name: 'Canon à Peinture',
    icon: '🎨',
    tint: '#E07A5F',
    asset: './assets/garden/canon_peinture.webp',
    tapAnimation: 'paintball',
    tapSound: 'pouet',
    idleDuration: '4.6s',
    gagBubble: 'SPLAT ! Peinture partout ! 🎨',
    stages: [
      { stage: 1, cost: 1, label: 'Graine tachée', funDescription: 'Elle a déjà de la peinture plein les feuilles !' },
      { stage: 2, cost: 1, label: 'Fleur-trompette', funDescription: 'Des billes multicolores se préparent…' },
      { stage: 3, cost: 2, label: 'Canon à Peinture !', funDescription: 'Touche-le pour tirer des taches colorées (attention à Maman !)' },
    ],
  },
];

export const CONSTRUCTIONS_CATALOG = [
  {
    id: 'toboggan',
    name: 'Toboggan de la Fenêtre',
    icon: '🌈',
    slot: { left: 44.2, top: 34.5, width: 15.8, zIndex: 32 },
    tapAnimation: 'slide',
    tapSound: 'wheee',
    gagBubble: 'Whiiiiii ! 🧸✨',
    stages: [
      { stage: 1, cost: 2, label: 'Corde à nœuds', funDescription: 'Une corde d’aventurier pend à la fenêtre !' },
      { stage: 2, cost: 3, label: 'Toboggan jaune', funDescription: 'Un toboggan express tout droit dans l’herbe !' },
      {
        stage: 3,
        cost: 4,
        label: 'Méga Tube Arc-en-ciel',
        asset: './assets/garden/toboggan_tube.webp',
        funDescription: 'Une petite peluche glisse dedans quand on le touche !',
      },
    ],
  },
  {
    id: 'tour',
    name: 'Tour des Petits Chefs',
    icon: '🗼',
    slot: { left: 65, top: 11.5, width: 24.5, zIndex: 31 },
    tapAnimation: 'watchtower',
    tapSound: 'alert',
    gagBubble: 'Alerte Mission ! 🔔',
    stages: [
      { stage: 1, cost: 2, label: 'Pilotis & Chantier', funDescription: 'Les grands pilotis en bois sont posés !' },
      { stage: 2, cost: 3, label: 'Cabane Vigie', funDescription: 'La cabane perchée et sa longue-vue !' },
      {
        stage: 3,
        cost: 5,
        label: 'Tour Complète (QG Missions) !',
        asset: './assets/garden/tour_controle.webp',
        funDescription: 'Ouvre le QG des 100 Missions Pat’ Patrouille + ballons hélium !',
      },
    ],
  },
  {
    id: 'brouette',
    name: 'Brouette & Guirlandes',
    icon: '🎏',
    slot: { left: 25.5, top: 54.5, width: 13.5, zIndex: 33 },
    tapAnimation: 'wiggle',
    tapSound: 'pouet',
    gagBubble: 'En avant la fête ! 🎉',
    stages: [
      {
        stage: 1,
        cost: 1,
        label: 'Brouette & Bottes',
        asset: './assets/garden/brouette_bottes.webp',
        funDescription: 'La brouette rouge, la pelle et les bottes jaunes !',
      },
      {
        stage: 2,
        cost: 2,
        label: 'Guirlandes de Fête',
        asset: './assets/garden/brouette_bottes.webp',
        funDescription: 'Des fanions colorés et pots fleuris qui dansent au vent !',
      },
    ],
  },
  {
    id: 'plongeoir',
    name: 'Plongeoir de la Noue',
    icon: '🏊',
    slot: { left: 42.5, top: 70.5, width: 14.5, zIndex: 35 },
    tapAnimation: 'dive',
    tapSound: 'splash',
    gagBubble: 'PLOUF ! Super plongeon de Papa ! 💦',
    stages: [
      {
        stage: 1,
        cost: 2,
        label: 'Plongeoir en bois',
        asset: './assets/garden/plongeoir_noue.webp',
        funDescription: 'Touche le plongeoir pour voir Papa faire un grand plongeon dans la noue !',
      },
    ],
  },
];

export const HOUSE_SKINS_CATALOG = {
  roof: {
    groupLabel: 'Le Toit',
    icon: '🏠',
    options: [
      {
        id: 'slate',
        name: 'Ardoise d’origine',
        icon: '🪨',
        cost: 0,
        funDescription: 'Le vrai toit en ardoise de la maison.',
        tapSound: 'pouet',
      },
      {
        id: 'candy',
        name: 'Tuiles Bonbons',
        icon: '🍬',
        cost: 3,
        asset: './assets/garden/maison_bonbon.webp',
        clipPath: 'polygon(17% 15.5%, 54.2% 15.5%, 54.2% 32.6%, 17% 32.6%)',
        funDescription: 'Un toit arc-en-ciel avec pluie de confettis sucrés au tap !',
        tapAnimation: 'confetti',
        tapSound: 'umbrella',
        gagBubble: 'Pluie de bonbons ! 🍬',
      },
      {
        id: 'waffle',
        name: 'Toit en Gaufres',
        icon: '🧇',
        cost: 3,
        funDescription: 'Des gaufres géantes dorées avec sirop d’érable !',
        tapAnimation: 'bounce',
        tapSound: 'pouet',
        gagBubble: 'Miam les gaufres ! 🧇',
      },
    ],
  },
  windows: {
    groupLabel: 'Les Fenêtres',
    icon: '🪟',
    options: [
      {
        id: 'classic',
        name: 'Classiques',
        icon: '🪟',
        cost: 0,
        funDescription: 'Les fenêtres d’origine.',
        tapSound: 'pouet',
      },
      {
        id: 'gingerbread',
        name: 'Pain d’épices',
        icon: '🍪',
        cost: 2,
        asset: './assets/garden/maison_bonbon.webp',
        clipPath: 'polygon(18% 31.2%, 52.5% 31.2%, 52.5% 56.5%, 18% 56.5%)',
        funDescription: 'Contours croquants en pain d’épices et sucre glace !',
        tapAnimation: 'wiggle',
        tapSound: 'xylophone',
        gagBubble: 'Miam pain d’épices ! 🍪',
      },
      {
        id: 'porthole',
        name: 'Hublots Sous-marin',
        icon: '🐠',
        cost: 3,
        funDescription: 'Un petit poisson curieux nage derrière le hublot au tap !',
        tapAnimation: 'fish',
        tapSound: 'splash',
        gagBubble: 'Bloup-bloup ! 🐠',
      },
    ],
  },
  shed: {
    groupLabel: 'L’Abri Bois',
    icon: '🦕',
    options: [
      {
        id: 'normal',
        name: 'Abri normal',
        icon: '🪵',
        cost: 0,
        funDescription: 'L’abri bois bien rangé.',
        tapSound: 'pouet',
      },
      {
        id: 'dino_garage',
        name: 'Garage à Dino',
        icon: '🦕',
        cost: 3,
        funDescription: 'Un gentil dinosaure et une fusée en carton se cachent dedans !',
        tapAnimation: 'bounce',
        tapSound: 'croa',
        gagBubble: 'Graou rigolo ! 🦕🚀',
      },
    ],
  },
};

export const DEFAULT_ZINZINE_STATE = {
  noueStage: 0,
  plots: [null, null, null, null, null],
  constructions: { toboggan: 0, tour: 0, brouette: 0, plongeoir: 0 },
  watchtowerBalloons: 0,
  decorBalloons: [],
  unlockedSkins: {
    roof: ['slate'],
    windows: ['classic'],
    shed: ['normal'],
  },
  activeSkins: {
    roof: 'slate',
    windows: 'classic',
    shed: 'normal',
  },
  muted: false,
};

export const DEMO_ZINZINE_STATE = {
  noueStage: 4,
  plots: [
    { plantId: 'balloon_plant', stage: 3 },
    { plantId: 'paintball_cannon', stage: 3 },
    { plantId: 'carrot_rocket', stage: 3 },
    { plantId: 'disco_pumpkin', stage: 3 },
    { plantId: 'treehouse_tree', stage: 3 },
  ],
  constructions: { toboggan: 3, tour: 3, brouette: 2, plongeoir: 1 },
  watchtowerBalloons: 5,
  decorBalloons: [
    { id: 'demo-b1', x: 18, y: 14, color: '#F07167' },
    { id: 'demo-b2', x: 56, y: 12, color: '#F4C95D' },
    { id: 'demo-b3', x: 88, y: 16, color: '#4EA8DE' },
  ],
  unlockedSkins: {
    roof: ['slate', 'candy', 'waffle'],
    windows: ['classic', 'gingerbread', 'porthole'],
    shed: ['normal', 'dino_garage'],
  },
  activeSkins: {
    roof: 'candy',
    windows: 'gingerbread',
    shed: 'dino_garage',
  },
  muted: false,
};

/**
 * Normalise state.kidsGarden tout en préservant 100 % des anciennes données v1.0/v1.1
 * (waterDrops, album, badges, harvests).
 */
export function normalizeKidsGarden(raw) {
  const g = raw && typeof raw === 'object' ? raw : {};
  const plots = Array.isArray(g.plots) && g.plots.length === 5
    ? g.plots
    : [...DEFAULT_ZINZINE_STATE.plots];
  const constructions = {
    ...DEFAULT_ZINZINE_STATE.constructions,
    ...(g.constructions || {}),
  };
  const unlockedSkins = {
    roof: Array.from(new Set(['slate', ...(g.unlockedSkins?.roof || [])])),
    windows: Array.from(new Set(['classic', ...(g.unlockedSkins?.windows || [])])),
    shed: Array.from(new Set(['normal', ...(g.unlockedSkins?.shed || [])])),
  };
  const activeSkins = {
    ...DEFAULT_ZINZINE_STATE.activeSkins,
    ...(g.activeSkins || {}),
  };

  return {
    waterDrops: typeof g.waterDrops === 'number' ? Math.max(0, g.waterDrops) : 2,
    album: Array.isArray(g.album) ? g.album : [],
    badges: Array.isArray(g.badges) ? g.badges : [],
    badgesResetAt: typeof g.badgesResetAt === 'number' ? g.badgesResetAt : 0,
    albumResetAt: typeof g.albumResetAt === 'number' ? g.albumResetAt : 0,
    harvests: typeof g.harvests === 'number' ? g.harvests : 0,
    noueStage: typeof g.noueStage === 'number' ? Math.max(0, Math.min(4, g.noueStage)) : 0,
    plots,
    constructions,
    watchtowerBalloons: typeof g.watchtowerBalloons === 'number' ? Math.max(0, g.watchtowerBalloons) : 0,
    decorBalloons: Array.isArray(g.decorBalloons) ? g.decorBalloons : [],
    unlockedSkins,
    activeSkins,
    muted: Boolean(g.muted),
  };
}

export function getMinAffordableCost(garden) {
  const costs = [];
  if (garden.noueStage < 4) {
    costs.push(NOUE_STAGES[garden.noueStage].cost);
  }
  // Empty plot or upgradable plot
  garden.plots.forEach((p) => {
    if (!p) {
      costs.push(1);
    } else if (p.stage < 3) {
      const sp = PLANT_SPECIES.find((s) => s.id === p.plantId);
      if (sp) costs.push(sp.stages[p.stage].cost);
    }
  });
  CONSTRUCTIONS_CATALOG.forEach((c) => {
    const cur = garden.constructions[c.id] || 0;
    if (cur < c.stages.length) {
      costs.push(c.stages[cur].cost);
    }
  });
  Object.entries(HOUSE_SKINS_CATALOG).forEach(([groupKey, group]) => {
    const unlocked = garden.unlockedSkins[groupKey] || [];
    group.options.forEach((opt) => {
      if (!unlocked.includes(opt.id) && opt.cost > 0) {
        costs.push(opt.cost);
      }
    });
  });
  return costs.length > 0 ? Math.min(...costs) : Infinity;
}
