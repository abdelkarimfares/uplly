# Uplly

App de course à pied pour iPhone (Expo SDK 58, React Native, TypeScript). Textes de l'app en français, tutoiement.

## Architecture

L'interface se reconstruit en couches. Déjà en place : la création de programme (`src/ui/screens/ProgramEditor.tsx`), ouverte par un bouton provisoire dans `App.tsx`. L'éditeur sait aussi modifier et supprimer (`program`, `onDelete`), à brancher avec l'écran Programmes.

| Dossier | Rôle | Peut importer |
|---|---|---|
| `src/domain/` | Règles de l'app en TypeScript pur : programmes, séances, calendrier, formats, moteur de course (`run.ts`) | rien d'autre que `domain` |
| `src/data/` | Données enregistrées (AsyncStorage) : `store.ts`, `activeRun.ts` | `domain` |
| `src/services/` | Le téléphone : `gps.ts`, `voice.ts`, et `tracker.ts` qui relie le moteur au GPS, à la voix et à la sauvegarde | `domain`, `data` |
| `src/ui/` | `App.tsx`, puis `theme.ts`, `components/`, `screens/` | tout |

- Jamais de `react`, `expo` ou AsyncStorage dans `src/domain`. L'heure (`now`) et la voix (`say`) y arrivent en paramètre.
- Un écran affiche et appelle ; il ne calcule pas. Un calcul nouveau va dans `src/domain`.
- Les écrans reçoivent leurs données en props. `App.tsx` les relie à `store` et à `tracker`.
- Importer le domaine par `src/domain` (son `index.ts`), pas fichier par fichier.
- Enregistrer passe par `store.ts` : chaque écriture renvoie `false` si elle échoue, et l'écran doit alors le dire et garder la saisie. Si la lecture échoue au démarrage (`failed`), rien n'est écrit, pour ne pas écraser les données.
- `redesign/` est la **maquette** des écrans pas encore construits ; elle importe le thème et les composants déjà déplacés dans `src/ui/`. Pour construire un écran, déplacer (`git mv`) ses fichiers vers `src/ui/`, sans en garder deux copies.
- L'ancienne interface est dans l'historique Git, commit `9feb2e4` (`git show 9feb2e4:src/screens/Run.tsx`).

## Design à respecter

Référence visuelle : `redesign/previews/`. Regarde ces images avant de dessiner ou modifier un écran.

**Couleurs** : toujours celles de `src/ui/theme.ts` (`T`).
- Fond blanc, sections séparées par une bande `T.band` de 8 px. Pas de cartes à bordure empilées.
- `T.accent` (rouge) : action principale, liens, prochaine séance, élément choisi dans une liste de programmes ou un calendrier. Un seul grand aplat rouge à la fois, en plus du bouton principal.
- `T.ink` (noir) : choix actif dans un groupe d'options (`Choices`). `T.good` (vert) : séance terminée seulement.
- Couleurs des étapes : `KIND_COLOR` dans `src/ui/theme.ts`. L'orange du tracé est réservé aux cartes.

**Texte** : police du système. Titre d'écran 27/800, titre de section 18 à 20/800, texte 15 à 16, rien sous 12 (sauf la mention des cartes, 10). `tabular-nums` pour les chiffres. Pas de majuscules espacées ni d'emoji.

**Mise en page** : marge `GUTTER` (20). Coins 12 à 16. Zones à toucher de 44 px au moins (40 pour les puces). Doit rester lisible à 320 px de large.

**Écrans de saisie** : « Annuler » en haut à gauche, puis le titre. En bas, une barre fixe avec une phrase qui résume le choix ou dit ce qui manque, et un seul bouton rouge.

**Écrans de saisie, sortie** : demander confirmation avant de supprimer, et avant de quitter avec des changements non enregistrés (`sameProgram` pour un programme).

**Composants à réutiliser**, dans `src/ui/components/` :
- `Form` (`Title`, `Choices`, `Input`, `Stepper`), `StepRow` (`Act` pour un lien d'action)
- `Profile` : le dessin d'une séance, à montrer partout où un programme apparaît

Encore dans `redesign/components/` :
- `MonthGrid`, `TabBar`
- `RunMap` : toute carte de course. Tracé orange à bord blanc, départ vert, arrivée à damier ; style dans `mapStyle.ts`. Garder la mention OpenStreetMap.
- `Activity`, `Performance`, `Calendar` : blocs de l'accueil

**Toujours prévoir** : l'état vide, les libellés d'accessibilité, et un message qui dit comment corriger une erreur.

## Règles du produit

- Le nom de l'app est **Uplly**. « Allure » dans les textes veut dire le rythme (min/km) : ne pas le remplacer.
- Ne pas changer `com.allure.running`, les clés `allure.*` ni la tâche `allure-location` : cela ferait perdre les données des utilisateurs.
- Une étape se termine au temps (`dur`) ou à la distance (`meters`). Avec `meters`, `dur` est une estimation : passer par `estimate()` après chaque changement.
- Format des séances en texte : `src/domain/lapText.ts`. Une séance écrite puis relue doit rester identique.
- Les anciens programmes et les anciennes sauvegardes doivent toujours s'ouvrir.
- Le dépôt est public : jamais de vrai tracé GPS ni d'adresse dans les exemples.

## Vérifier

- `npx tsc --noEmit` après chaque changement.
- Pour un écran : faire un rendu à 390 et 320 px, le regarder, puis mettre à jour l'image dans `redesign/previews/`.
- Expo Go ne marche pas (MapLibre est natif). L'app se compile avec l'action GitHub **Build iOS**, lancée à chaque envoi sur `main`.
