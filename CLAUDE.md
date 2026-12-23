# Uplly

App de course à pied pour iPhone (Expo SDK 58, React Native, TypeScript). Textes de l'app en français, tutoiement.

## Où est quoi

- `src/` : l'app actuelle. `App.tsx` n'utilise que ce dossier pour l'instant.
- `redesign/` : la nouvelle interface, pas encore branchée. **Tout nouvel écran se fait ici**, dans `redesign/screens/`.
- `src/model.ts` : types, calculs et formats, partagés par les deux. Ne pas les recopier.
- `src/tracker.ts` : suivi GPS et passage d'une étape à l'autre.

## Design à respecter

Référence visuelle : `redesign/previews/`. Regarde ces images avant de dessiner ou modifier un écran.

**Couleurs** : toujours celles de `redesign/theme.ts` (`T`), jamais `C` de `src/ui.tsx`, qui est l'ancien style.
- Fond blanc, sections séparées par une bande `T.band` de 8 px. Pas de cartes à bordure empilées.
- `T.accent` (rouge) : action principale, liens, prochaine séance, élément choisi dans une liste de programmes ou un calendrier. Un seul grand aplat rouge à la fois, en plus du bouton principal.
- `T.ink` (noir) : choix actif dans un groupe d'options (`Choices`). `T.good` (vert) : séance terminée seulement.
- Couleurs des étapes : `KINDS` dans `src/model.ts`. L'orange du tracé est réservé aux cartes.

**Texte** : police du système. Titre d'écran 27/800, titre de section 18 à 20/800, texte 15 à 16, rien sous 12 (sauf la mention des cartes, 10). `tabular-nums` pour les chiffres. Pas de majuscules espacées ni d'emoji.

**Mise en page** : marge `GUTTER` (20). Coins 12 à 16. Zones à toucher de 44 px au moins (40 pour les puces). Doit rester lisible à 320 px de large.

**Écrans de saisie** : « Annuler » en haut à gauche, puis le titre. En bas, une barre fixe avec une phrase qui résume le choix ou dit ce qui manque, et un seul bouton rouge.

**Composants à réutiliser** (`redesign/components/`) :
- `Form` (`Title`, `Choices`, `Input`, `Stepper`), `StepRow` (`Act` pour un lien d'action), `MonthGrid`, `TabBar`
- `Profile` : le dessin d'une séance, à montrer partout où un programme apparaît
- `RunMap` : toute carte de course. Tracé orange à bord blanc, départ vert, arrivée à damier ; style dans `mapStyle.ts`. Garder la mention OpenStreetMap.
- `Activity`, `Performance`, `Calendar` : blocs de l'accueil

**Toujours prévoir** : l'état vide, les libellés d'accessibilité, et un message qui dit comment corriger une erreur.

## Règles du produit

- Le nom de l'app est **Uplly**. « Allure » dans les textes veut dire le rythme (min/km) : ne pas le remplacer.
- Ne pas changer `com.allure.running`, les clés `allure.*` ni la tâche `allure-location` : cela ferait perdre les données des utilisateurs.
- Une étape se termine au temps (`dur`) ou à la distance (`meters`). Avec `meters`, `dur` est une estimation : passer par `estimate()` après chaque changement.
- Format des séances en texte : `redesign/lapText.ts`. Une séance écrite puis relue doit rester identique.
- Les anciens programmes et les anciennes sauvegardes doivent toujours s'ouvrir.
- Le dépôt est public : jamais de vrai tracé GPS ni d'adresse dans les exemples.

## Vérifier

- `npx tsc --noEmit` après chaque changement.
- Pour un écran : faire un rendu à 390 et 320 px, le regarder, puis mettre à jour l'image dans `redesign/previews/`.
- Expo Go ne marche pas (MapLibre est natif). L'app se compile avec l'action GitHub **Build iOS**, lancée à chaque envoi sur `main`.
