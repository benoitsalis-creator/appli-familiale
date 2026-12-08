export const FAMILY_MEMBERS = [
  { id: 'parent1', name: 'Maman', role: 'parent', age: null, emoji: '🌿', color: '#3F6255' },
  { id: 'parent2', name: 'Papa', role: 'parent', age: null, emoji: '🦚', color: '#1F5C66' },
  { id: 'enfant1', name: 'Enfant 1', role: 'enfant', age: null, emoji: '🦕', color: '#C75C30' },
  { id: 'enfant2', name: 'Enfant 2', role: 'enfant', age: null, emoji: '🦊', color: '#E5A938' },
];

export function getFamilyMembers(stateOrList) {
  if (Array.isArray(stateOrList) && stateOrList.length > 0) return stateOrList;
  if (Array.isArray(stateOrList?.familyMembers) && stateOrList.familyMembers.length > 0) {
    return stateOrList.familyMembers;
  }
  return FAMILY_MEMBERS;
}

export function getKidsMembers(members = FAMILY_MEMBERS) {
  return getFamilyMembers(members).filter((m) => m.role === 'enfant');
}

export function getParentsMembers(members = FAMILY_MEMBERS) {
  return getFamilyMembers(members).filter((m) => m.role === 'parent');
}

export function formatMemberLabel(member) {
  if (!member) return '';
  return member.age ? `${member.name} (${member.age} ans)` : member.name;
}

export function formatFamilyNames(members = FAMILY_MEMBERS) {
  const names = getFamilyMembers(members).map((m) => m.name).filter(Boolean);
  if (names.length <= 1) return names[0] || 'La famille';
  return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

export function formatKidsNames(members = FAMILY_MEMBERS, { withAge = false } = {}) {
  const kids = getKidsMembers(members);
  const labels = kids.map((k) => (withAge ? formatMemberLabel(k) : k.name)).filter(Boolean);
  if (labels.length === 0) return 'les enfants';
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
}

export function ageTagForMember(memberId, members = FAMILY_MEMBERS) {
  const m = getFamilyMembers(members).find((x) => x.id === memberId);
  if (!m) return 'Famille';
  if (m.role === 'parent') return 'Adultes';
  return m.age ? `${m.age} ans` : 'Enfant';
}

export function createEmptyRatings(members = FAMILY_MEMBERS) {
  const out = {};
  for (const m of getFamilyMembers(members)) {
    out[m.id] = null;
  }
  return out;
}

export const RATING_OPTIONS = [
  { value: 3, emoji: '😍', label: 'Adore' },
  { value: 2, emoji: '🙂', label: 'Aime bien' },
  { value: 1, emoji: '😐', label: 'Bof' },
];

export const RECIPE_ROLES = [
  { id: 'plat', label: 'Plat principal / Base', short: 'Plat', icon: '🍽️' },
  { id: 'accompagnement', label: 'Accompagnement', short: 'Accomp.', icon: '🍚' },
  { id: 'entree', label: 'Entrée', short: 'Entrée', icon: '🥗' },
  { id: 'dessert', label: 'Dessert / Goûter', short: 'Dessert', icon: '🍰' },
];

export const AISLES = [
  { id: 'fruits_legumes', label: 'Fruits & Légumes', icon: '🥕' },
  { id: 'frais', label: 'Frais & Crèmerie', icon: '🧀' },
  { id: 'boucherie_poisson', label: 'Boucherie & Poisson', icon: '🍗' },
  { id: 'epicerie', label: 'Épicerie', icon: '🍝' },
  { id: 'surgeles', label: 'Surgelés', icon: '🧊' },
  { id: 'maison_hygiene', label: 'Maison & Hygiène', icon: '🧼' },
  { id: 'autres', label: 'Autres', icon: '🧺' },
];

export const WEEK_SLOTS_TEMPLATE = [
  { key: 'lun_soir', dayIndex: 1, label: 'Lundi soir', shortDay: 'Lun.', moment: 'soir', rule: 'semaine' },
  { key: 'mar_soir', dayIndex: 2, label: 'Mardi soir', shortDay: 'Mar.', moment: 'soir', rule: 'semaine' },
  { key: 'mer_midi', dayIndex: 3, label: 'Mercredi midi', shortDay: 'Mer. midi', moment: 'midi', rule: 'mercredi' },
  { key: 'mer_soir', dayIndex: 3, label: 'Mercredi soir', shortDay: 'Mer. soir', moment: 'soir', rule: 'semaine' },
  { key: 'jeu_soir', dayIndex: 4, label: 'Jeudi soir', shortDay: 'Jeu.', moment: 'soir', rule: 'semaine' },
  { key: 'ven_soir', dayIndex: 5, label: 'Vendredi soir', shortDay: 'Ven.', moment: 'soir', rule: 'semaine' },
  { key: 'sam_midi', dayIndex: 6, label: 'Samedi midi', shortDay: 'Sam. midi', moment: 'midi', rule: 'weekend' },
  { key: 'sam_soir', dayIndex: 6, label: 'Samedi soir', shortDay: 'Sam. soir', moment: 'soir', rule: 'weekend' },
  { key: 'dim_midi', dayIndex: 0, label: 'Dimanche midi', shortDay: 'Dim. midi', moment: 'midi', rule: 'weekend' },
  { key: 'dim_soir', dayIndex: 0, label: 'Dimanche soir', shortDay: 'Dim. soir', moment: 'soir', rule: 'weekend' },
];

export const DEFAULT_REWARDS_CATALOG = [
  { id: 'rew-crepes', icon: '🥞', title: 'Soirée crêpes ou gaufres maison' },
  { id: 'rew-jeux', icon: '🎲', title: 'Grande soirée jeux de société en famille' },
  { id: 'rew-cine', icon: '🎬', title: 'Cinéma maison avec pop-corn' },
  { id: 'rew-cabane', icon: '🏰', title: 'Construction d’une méga cabane dans le salon' },
  { id: 'rew-glace', icon: '🍦', title: 'Sortie glace ou goûter spécial au parc' },
  { id: 'rew-pizza', icon: '🍕', title: 'Soirée pizza maison (les enfants choisissent tout)' },
  { id: 'rew-brico', icon: '🎨', title: 'Après-midi peinture, bricolage ou pâte à sel' },
  { id: 'rew-tresor', icon: '🔦', title: 'Chasse au trésor ou pique-nique dans le salon' },
  { id: 'rew-histoire', icon: '📖', title: 'Histoire bonus + coucher +15 min le week-end' },
];

export const SUGGESTED_MISSIONS = [
  { title: 'Poser les serviettes & le pain', icon: '🥖', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Débarrasser son assiette et son verre', icon: '🥛', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Ranger ses chaussures dans l’entrée', icon: '👟', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Mettre son linge sale dans le panier', icon: '🧺', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Ranger les jouets / livres du soir', icon: '🧸', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Arroser les plantes avec le petit arrosoir', icon: '🌱', assignee: 'enfant2', ageTag: 'Enfant' },
  { title: 'Mettre le couvert complet', icon: '🍽️', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Passer la balayette sous la table', icon: '🧹', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Aider à débarrasser la table', icon: '🥣', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Vider les couverts du lave-vaisselle', icon: '🥄', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Tirer sa couette le matin', icon: '🛏️', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Préparer ses habits pour demain', icon: '👕', assignee: 'enfant1', ageTag: 'Enfant' },
  { title: 'Préparer le repas du soir', icon: '👩‍🍳', assignee: 'parent1', ageTag: 'Adultes' },
  { title: 'Lave-vaisselle & rangement cuisine', icon: '✨', assignee: 'parent2', ageTag: 'Adultes' },
  { title: 'Préparer les sacs d’école', icon: '🎒', assignee: 'parent1', ageTag: 'Adultes' },
  { title: 'Sortir le compost & les poubelles', icon: '♻️', assignee: 'parent2', ageTag: 'Adultes' },
];

export const DEFAULT_EVENING_STEPS = [
  { id: 'pyjama', icon: '👕', label: 'Mettre le pyjama', sub: 'Tout doux pour la nuit' },
  { id: 'dents', icon: '🪥', label: 'Brossage de dents', sub: 'Chrono dents propres !' },
  { id: 'histoire', icon: '📖', label: 'Histoire du soir', sub: 'Avec Papa ou Maman' },
  { id: 'dodo', icon: '🌙', label: 'Gros câlin & Dodo', sub: 'Fais de beaux rêves' },
];

export const SUGGESTED_EVENING_STEPS = [
  { icon: '🚽', label: 'Passage aux toilettes', sub: 'Pipi avant le dodo' },
  { icon: '🧸', label: 'Ranger les jouets / doudous', sub: 'Chambre toute calme' },
  { icon: '👕', label: 'Préparer les habits de demain', sub: 'Prêts sur la chaise' },
  { icon: '💧', label: 'Boire un petit verre d’eau', sub: 'Hydraté pour la nuit' },
  { icon: '✨', label: 'Raconter son meilleur moment', sub: 'Un joli souvenir du jour' },
  { icon: '💡', label: 'Allumer la veilleuse', sub: 'Lumière toute douce' },
];

export const INITIAL_RESPONSIBILITIES = {
  jarGoal: 12,
  jarReward: 'Soirée crêpes ou gaufres maison',
  jarStars: 4,
  rewardsCatalog: DEFAULT_REWARDS_CATALOG,
  rewardHistory: [],
  eveningTimerSec: 120,
  eveningSteps: DEFAULT_EVENING_STEPS,
  tasks: [
    { id: 't-serviettes', title: 'Poser les serviettes & le pain', icon: '🥖', assignee: 'enfant2', ageTag: 'Enfant', doneToday: false },
    { id: 't-assiette-e2', title: 'Débarrasser son assiette et son verre', icon: '🥛', assignee: 'enfant2', ageTag: 'Enfant', doneToday: false },
    { id: 't-couvert', title: 'Mettre le couvert complet', icon: '🍽️', assignee: 'enfant1', ageTag: 'Enfant', doneToday: false },
    { id: 't-balayette', title: 'Passer la balayette sous la table', icon: '🧹', assignee: 'enfant1', ageTag: 'Enfant', doneToday: false },
    { id: 't-debarrasser', title: 'Aider à débarrasser la table', icon: '🥣', assignee: 'enfant1', ageTag: 'Enfant', doneToday: false },
    { id: 't-cuisine', title: 'Préparer le repas du soir', icon: '👩‍🍳', assignee: 'parent1', ageTag: 'Adultes', doneToday: false },
    { id: 't-vaisselle', title: 'Lave-vaisselle & rangement cuisine', icon: '✨', assignee: 'parent2', ageTag: 'Adultes', doneToday: false },
  ],
};

export const DEFAULT_STAPLES = [
  { name: 'Lait', aisle: 'frais' },
  { name: 'Yaourts', aisle: 'frais' },
  { name: 'Beurre', aisle: 'frais' },
  { name: 'Œufs', aisle: 'frais' },
  { name: 'Pommes / fruits', aisle: 'fruits_legumes' },
  { name: 'Bananes', aisle: 'fruits_legumes' },
  { name: 'Pain', aisle: 'epicerie' },
  { name: 'Compotes / goûters', aisle: 'epicerie' },
  { name: 'Fromage râpé', aisle: 'frais' },
  { name: 'Papier toilette', aisle: 'maison_hygiene' },
];

export const CHANTIER_CATEGORIES = [
  { id: 'gros_oeuvre', label: 'Gros œuvre, extérieur & outillage', icon: '🧱' },
  { id: 'bois_amenagement', label: 'Bois & Aménagement', icon: '🪵' },
  { id: 'plomberie_chauffage', label: 'Plomberie, Chauffage & Carrelage', icon: '🔧' },
  { id: 'electricite_finitions', label: 'Électricité, Peinture & Finitions', icon: '💡' },
];

export const RDV_THEMES = [
  { id: 'medecin', label: 'Médecin & Santé', icon: '🩺' },
  { id: 'famille', label: 'Repas & Famille', icon: '🍽️' },
  { id: 'enfants', label: 'École & Activités', icon: '🎒' },
  { id: 'maison', label: 'Maison & Chantier', icon: '🏡' },
  { id: 'autre', label: 'Autre RDV', icon: '📅' },
];

export const INITIAL_WISHLIST = {
  books: [
    {
      id: 'b-1',
      title: 'Histoires du soir à choisir à la médiathèque',
      author: '',
      recommendedBy: 'Famille',
      forWho: 'Les enfants',
      status: 'a_lire',
      note: 'Ajouter ici vos coups de cœur lecture.',
      updatedAt: 1733400000000,
    },
  ],
  media: [
    {
      id: 'm-1',
      title: 'Le Robot Sauvage',
      type: 'Film',
      audience: 'En famille',
      platform: 'À voir',
      recommendedBy: 'Idée famille',
      status: 'a_voir',
      progress: '',
      updatedAt: 1733400000000,
    },
  ],
  outings: [
    {
      id: 'out-1',
      title: 'Balade en forêt / chasse aux feuilles',
      location: 'Autour de la maison',
      weather: 'Soleil / Sec',
      note: 'Idée de sortie nature en famille',
      done: false,
      updatedAt: 1733400000000,
    },
  ],
  appointments: [],
  chantierShopping: [
    {
      id: 'ch-s-demo-1',
      title: 'Scotch de masquage & consommables',
      category: 'gros_oeuvre',
      detail: 'Ajoutez ici vos achats travaux (ou synchronisez votre dossier Drive privé).',
      done: false,
      updatedAt: 1733400000000,
    },
  ],
  chantierTodos: [
    {
      id: 'ch-t-demo-1',
      title: 'Faire le point sur le stock avant commande',
      detail: 'Ajoutez ici vos vérifications, contacts artisans et recherches chantier.',
      done: false,
      updatedAt: 1733400000000,
    },
  ],
  notes: [
    {
      id: 'n-1',
      title: 'Tailles & pointures enfants',
      content: 'Enfant 1 : \nEnfant 2 : ',
      pinned: true,
      updatedAt: '2026-12-05T14:45:00Z',
    },
  ],
  customFolders: [
    {
      id: 'folder-factures',
      name: 'Factures à payer',
      icon: '💶',
      items: [],
      updatedAt: 1733400000000,
    },
    {
      id: 'folder-ordonnances',
      name: 'Ordonnances & Santé',
      icon: '💊',
      items: [],
      updatedAt: 1733400000000,
    },
    {
      id: 'folder-jardin',
      name: 'Jardin (À faire & Achats)',
      icon: '🌱',
      items: [],
      updatedAt: 1733400000000,
    },
  ],
  medications: [],
  quotes: [],
};

export const MEDIA_TYPES = [
  { id: 'Film', icon: '🎬', group: 'screen', isGame: false },
  { id: 'Série', icon: '📺', group: 'screen', isGame: false },
  { id: 'Documentaire', icon: '🎥', group: 'screen', isGame: false },
  { id: 'Jeu vidéo', icon: '🎮', group: 'video_game', isGame: true },
  { id: 'Jeu de société', icon: '🎲', group: 'board_game', isGame: true },
];

export const SENSATION_STICKERS = [
  { id: 'croquant', emoji: '🥕', label: 'Croquant' },
  { id: 'tout_doux', emoji: '☁️', label: 'Tout doux' },
  { id: 'chaud', emoji: '🔥', label: 'Bien chaud' },
  { id: 'fondant', emoji: '😋', label: 'Fondant' },
  { id: 'rigolo', emoji: '🤪', label: 'Rigolo' },
  { id: 'a_retenter', emoji: '🌱', label: 'À retenter plus grand' },
];

export const ATTITUDE_BADGES = [
  { id: 'detective', emoji: '👃', title: 'Nez de Détective', desc: 'Avoir senti ou deviné un ingrédient caché' },
  { id: 'arc_en_ciel', emoji: '🌈', title: 'Chasseur d’Arc-en-ciel', desc: 'Avoir exploré un aliment vert, orange ou violet' },
  { id: 'coup_de_main', emoji: '🤝', title: 'Coup de Main', desc: 'Avoir aidé à mettre la table, laver un légume ou remuer la sauce' },
  { id: 'super_honnete', emoji: '⭐', title: 'Super Honnête', desc: 'Avoir goûté une nouveauté et donné son avis calmement' },
];

export const GARDEN_STAGES = [
  { min: 0, icon: '🌰', title: 'Petite graine plantée', msg: 'Arrosez ensemble votre potager magique !' },
  { min: 2, icon: '🌱', title: 'Jeune pousse curieuse', msg: 'Deux petites feuilles sortent de terre !' },
  { min: 5, icon: '🌿', title: 'Joli feuillage vert', msg: 'Votre plante adore vos découvertes !' },
  { min: 9, icon: '🌷', title: 'Boutons en fleurs', msg: 'Des couleurs arrivent dans le potager !' },
  { min: 14, icon: '🌻', title: 'Tournesol géant & abeilles', msg: 'Le potager rayonne grâce à votre équipe !' },
  { min: 20, icon: '🧺', title: 'Grande récolte magique !', msg: 'Bravo la fratrie : panier de légumes géants !' },
];

export const INITIAL_KIDS_GARDEN = {
  waterDrops: 1,
  album: [],
  badges: [],
};

export const INITIAL_PERSONAL_MEMOS = {
  parent1: [
    { id: 'pm-p1-perso', name: 'Perso', icon: '✨', privateLocal: false, items: [], updatedAt: 1733400000000 },
    { id: 'pm-p1-travail', name: 'Travail', icon: '💼', privateLocal: true, items: [], updatedAt: 1733400000000 },
  ],
  parent2: [
    { id: 'pm-p2-perso', name: 'Perso', icon: '✨', privateLocal: false, items: [], updatedAt: 1733400000000 },
    { id: 'pm-p2-travail', name: 'Travail', icon: '💼', privateLocal: true, items: [], updatedAt: 1733400000000 },
  ],
};

export const PLANNING_DAYS = [
  { id: 1, label: 'Lundi' },
  { id: 2, label: 'Mardi' },
  { id: 3, label: 'Mercredi' },
  { id: 4, label: 'Jeudi' },
  { id: 5, label: 'Vendredi' },
  { id: 6, label: 'Samedi' },
  { id: 0, label: 'Dimanche' },
];

export const INITIAL_DAILY_BAGS = {
  1: 'Sac de change + cahier de liaison',
  2: 'Sac bibliothèque / école',
  3: 'Sac mercredi (sport / activité / goûter)',
  4: 'Gourde + tenue adaptée météo',
  5: 'Ramener les affaires du week-end (doudou / draps)',
};

export const INITIAL_BABYSITTER_INFO = {
  address: '',
  emergencyContacts: 'Maman : \nPapa : \nMédecin / SAMU : 15',
  bedtimeRoutine: 'Pyjama → Brossage de dents → Histoire → Doudou (vers 20h00).',
  allergiesNotes: 'Aucune allergie connue — préciser ici si besoin.',
};

export const INITIAL_SETTINGS = {
  theme: 'canopee',   // 'canopee' | 'paon' | 'miramar'
  motif: 'scales',    // 'scales' | 'tiles' | 'terrazzo'
  wheelSound: true,
  wheelVoice: true,
  mascotEnabled: true,
  mascotFrequency: 'rigolo', // 'discret' | 'rigolo' | 'clown'
  retailer: 'u',      // 'u' | 'carrefour' | 'leclerc'
  planningDay: 3,     // 3 = Mercredi (anticipation courses), configurable 0..6
  driveFolderId: '',  // Renseigné localement ou chargé depuis family_profile.json sur Drive
  googleClientId: '',
  oauthRedirectUrl: '', // URL de votre PWA (pour redirection Chrome Custom Tab dans l'APK Android)
  geminiApiKey: '',
  autoOcrPhotos: true,
  autoPrefillIngredients: true,
  autoSyncDrive: true,
  calendarName: 'Repas & Maison',
};

export const THEMES_META = {
  canopee: { id: 'canopee', label: '🌿 Canopée & Moutarde', primary: '#3F6255', accent: '#E5A938', brass: '#C5A467', surfaceWarm: '#F2EBE0', highlight: '#7A283B', secondary: '#1F5C66' },
  paon:    { id: 'paon',    label: '🦚 Bleu Paon & Terracotta', primary: '#1F5C66', accent: '#C75C30', brass: '#C5A467', surfaceWarm: '#F0E6DA', highlight: '#7A283B', secondary: '#7A283B' },
  miramar: { id: 'miramar', label: "🌊 Miramar & Vert d'eau", primary: '#52787B', accent: '#D99B38', brass: '#C5A467', surfaceWarm: '#EFEAE1', highlight: '#B86B4B', secondary: '#586974' },
};

export function getMotifBackground(motifId, themeId) {
  const th = THEMES_META[themeId] || THEMES_META.canopee;
  let svg = '';
  if (motifId === 'scales') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='24' viewBox='0 0 40 24'><rect width='40' height='24' fill='${th.primary}' fill-opacity='0.12'/><path d='M0 24 A20 20 0 0 1 40 24' fill='none' stroke='${th.primary}' stroke-opacity='0.34' stroke-width='1.3'/><path d='M-20 12 A20 20 0 0 1 20 12' fill='none' stroke='${th.primary}' stroke-opacity='0.34' stroke-width='1.3'/><path d='M20 12 A20 20 0 0 1 60 12' fill='none' stroke='${th.primary}' stroke-opacity='0.34' stroke-width='1.3'/><circle cx='20' cy='19' r='1.5' fill='${th.brass}' fill-opacity='0.75'/></svg>`;
  } else if (motifId === 'tiles') {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><rect width='40' height='40' fill='${th.surfaceWarm}'/><path d='M0 0 A20 20 0 0 0 20 20 L20 0 Z' fill='${th.primary}' fill-opacity='0.18'/><path d='M40 40 A20 20 0 0 0 20 20 L20 40 Z' fill='${th.accent}' fill-opacity='0.22'/><path d='M40 0 A20 20 0 0 1 20 20' fill='none' stroke='${th.brass}' stroke-width='1' stroke-opacity='0.65'/></svg>`;
  } else {
    svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><rect width='64' height='64' fill='${th.surfaceWarm}'/><polygon points='8,12 16,9 14,18' fill='${th.primary}' fill-opacity='0.35'/><polygon points='36,8 44,13 38,18 32,14' fill='${th.accent}' fill-opacity='0.48'/><polygon points='52,26 59,24 57,33 50,31' fill='${th.highlight}' fill-opacity='0.32'/><polygon points='18,40 28,37 25,47 16,46' fill='${th.brass}' fill-opacity='0.45'/><polygon points='42,48 49,45 51,54 44,55' fill='${th.primary}' fill-opacity='0.28'/><circle cx='28' cy='22' r='2.5' fill='${th.secondary}' fill-opacity='0.35'/></svg>`;
  }
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
