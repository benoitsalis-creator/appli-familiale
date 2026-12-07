# 🏡 L'Appli Familiale

Application familiale **100 % open source et gratuite** conçue sur-mesure pour **toute la famille (2 adultes et 2 enfants)** sur **smartphones Android & tablettes** (et impression A4).

## ✨ Fonctionnalités incluses

- **🏠 Aujourd'hui** : repas du soir en carte arche cerclée de laiton, badge *Petit Chef*, **notation individuelle des 4 membres** (😍 / 🙂 / 😐 par membre), rappel de préparation la veille, missions du jour + bocal d'équipe familial, dictée vocale rapide et **SOS Soir pressé**.
- **🎡 Planning (10 repas/semaine)** :
  - Tirage au sort intelligent qui **équilibre les familles de plats** (anti-doublons Pâtes / Soupes…) et **équilibre les goûts de chacun des 4 membres** (pas seulement la moyenne !).
  - **La Grande Roue des Repas** (avec tintement doux & annonce vocale française pour les plus jeunes) + **Le Choix Guidé** (3 cartes arches validées par les parents).
  - **Case « ✨ Découverte »** optionnelle (adoptable en 1 clic), verrouillage, échange, accompagnements (*Carottes râpées*, *Betteraves*), responsabilités enfants avec rotation, **Impression A4 Paysage « Spécial Frigo »**, et **Sync Google Agenda** (ou export `.ics` hors-ligne en 1 clic).
- **🛒 Courses** : génération automatique depuis les 10 repas, tri par rayons, check *« Déjà au placard »*, *Nos indispensables*, et **Mode « Commande Drive »** pensé pour l'écran scindé Android (**Courses U / Carrefour / E.Leclerc**) avec liens produits habituels mémorisés.
- **🍲 Boîte à idées** : vos **25 premières idées** pré-chargées par familles, **Dictée en rafale**, **Rafale Photo Livre de recettes** (compression automatique), **Mode Cuisine** (anti-veille), **Mode « J'ai ça dans mon frigo »** et **Catalogue Découverte** (16 plats familiaux).
- **📌 Pense-bête & Envies** : Livres conseillés, Films & Séries (*En couple* / *En famille* + tirage **« On regarde quoi ce soir ? »**) et Notes maison épinglables.
- **🤡 Personnages Clown (34 bêtises inattendues)** : apparitions rigolotes en solo ou en duo (crêpe au plafond, peau de banane, coucou tête en bas, danse de la victoire…), théâtre pour tester les gags et **bouton 😴 Chut / Désactiver en 1 clic**.
- **🎨 Ambiances douces** : 3 ambiances commutables (*Canopée & Moutarde*, *Bleu Paon & Terracotta*, *Miramar & Vert d'eau*) et 3 motifs discrets (*Écailles*, *Carreaux doux*, *Terrazzo*).
- **🔒 Respect de la vie privée** : aucun prénom, âge ni identifiant de dossier Drive n'est stocké dans le code source ; le profil familial est stocké uniquement en privé dans votre dossier Google Drive (`Maison/family_profile.json`) et sur vos appareils.

---

## 🚀 Installation gratuite sur smartphones Android (GitHub Pages / Cloudflare Pages)

### 1. Développement local
```bash
npm install
npm run dev
```

### 2. Build de production (PWA)
```bash
npm run build
```
Déployez simplement le dossier `dist/` sur **GitHub Pages** ou **Cloudflare Pages** (gratuit), puis ouvrez l'URL dans Chrome sur vos smartphones → menu `⋮` → **« Installer l'application »**.

### 3. Activer la synchronisation Google Drive (`Maison/`) & Google Agenda
L'application fonctionne déjà **100 % hors-ligne** dès l'ouverture (avec Export/Import `recipes.json` et export agenda `.ics`).  
Pour la synchro automatique temps réel entre vos téléphones via votre dossier partagé **`Maison/`** :
1. Sur [Google Cloud Console](https://console.cloud.google.com/) (gratuit), créez un projet personnel et activez **Google Drive API** + **Google Calendar API**.
2. Créez un **ID client OAuth 2.0 (Application Web)** en ajoutant l'URL de votre app (ex. `https://<votre-compte>.github.io`) dans *Origines JavaScript autorisées*.
3. Collez ce Client ID et l'ID de votre dossier `Maison/` dans **⚙️ Réglages → Stockage Google Drive (`Maison/`)** de l'application : vous n'aurez plus qu'à cliquer sur **Connexion Google** (vos prénoms et âges seront chargés automatiquement depuis `Maison/family_profile.json`).

### 4. Migration future vers Raspberry Pi
Toute la persistance passe par `src/storage/StorageAdapter.js`. Pour migrer vers un Raspberry Pi (PocketBase + Tailscale), il suffira d'importer les fichiers JSON de `Maison/` et de brancher l'adaptateur correspondant.
