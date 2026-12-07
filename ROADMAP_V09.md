# Feuille de route v0.9.0 — Retours REX (Famille)

## 1. Nombre de convives par recette (`servings`)
- Champ `servings` (ex. `4` par défaut) sur chaque fiche recette, visible en Mode Lecture (à côté de Préparation / Cuisson) et éditable.
- Sélecteur `− / +` en Mode Lecture/Cuisine (et au planning pour un soir avec invités) qui **recalcule automatiquement les quantités d'ingrédients** proportionnellement (ainsi que les quantités envoyées à la liste de courses).

## 2. Rôles complets (Entrée, Plat, Accompagnement, Dessert/Goûter) + Accompagnements privilégiés & Vue fusionnée
- **4 rôles distincts** dans le catalogue et les filtres d'**Idées** :
  - `🥗 Entrée` (crudités, salades…)
  - `🍽️ Plat principal / Base` (seuls tirés au sort pour les 10 repas de la semaine)
  - `🍚 Accompagnement` (riz, galettes, pâtes, purée, légumes…)
  - `🍰 Dessert / Goûter` (gâteaux, crêpes sucrées, compotes, goûters Petit Chef — affichables au planning sans polluer le tirage des plats salés !)
- **Accompagnements privilégiés liés à chaque recette (`preferredSideIds`)** :
  - Exemple : **Fondue de poireaux** → accompagnements privilégiés : `⭐ Riz`, `⭐ Galettes de sarrasin`, `⭐ Pâtes`.
  - Lors de l'ajout d'un titre composite (*« Fondue de poireaux et riz »*), l'appli propose de dissocier la base + l'accompagnement privilégié.
  - Au **Planning**, les accompagnements privilégiés du plat apparaissent en tête en 1 tap (tout en permettant d'en choisir un autre).
- **Vue cuisine fusionnée le soir** : ouvrir le repas du soir combine automatiquement **Plat (+ variante choisie) + Accompagnement (+ entrée/dessert éventuel)** sur un seul écran (ingrédients regroupés, temps de prépa/cuisson clairs, étapes réunies) et dans la liste de courses !

## 3. Outil « Doublons ? » avec arbitrage côte à côte (zéro fusion à l'aveugle)
- Détection des titres proches/similaires dans **Idées** (badge discret si doublons potentiels).
- Vue de comparaison côte à côte (ingrédients, photos, avis des 4 membres, étapes) avec **3 choix explicites** :
  1. **🔀 Vrai doublon → Fusionner** (conserve tous les ingrédients uniques, photos, avis, et met à jour les créneaux du planning).
  2. **✨ Variante d'une même recette** (rattache la 2e comme variante/garniture de la 1re).
  3. **✅ 2 recettes différentes → Ignorer** (mémorisé pour ne plus la proposer).

## 4. Organisation simple des plats à variantes (Galettes, Pizzas, Pâtes, Quiches…) ✅ Validé
- Modèle **« 1 Recette Base + Variantes / Garnitures cliquables »** :
  - Une seule carte dans le catalogue (ex. *Galettes de sarrasin*, *Pizza maison*, *Pâtes rapides*) contenant les ingrédients de base.
  - Des **variantes / garnitures possibles** attachées (chacune avec ses ingrédients additionnels, ou reliée à une base existante comme *Fondue de poireaux*).
  - **Différenciation 🦕🦊 Enfants / 🌿🦚 Parents** au Planning : possibilité de choisir une variante pour toute la famille **ou** une variante dédiée aux parents + une variante dédiée aux enfants le même soir (ex. *Galettes : Enfants = Complète, Parents = Fondue de poireaux* ; *Pizza : Enfants = Reine, Parents = Chèvre-miel / Légumes*) → la **liste de courses** fusionne automatiquement Base + les 2 variantes (avec quantités ajustées) et la **vue du soir** affiche clairement les 2 versions côte à côte !

## 5. Wrapper Android natif (`.apk` Capacitor) + Widget écran d'accueil
- Vrai widget écran d'accueil Android (*Repas du soir + bouton micro Capture Express*) dès que le REX est stabilisé.
