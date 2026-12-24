# Uplly

App de course à pied pour iPhone (Expo SDK 58, React Native, TypeScript). Textes de l'app en français, tutoiement.

## Architecture

L'interface se reconstruit en couches. Déjà en place : l'écran Programmes (`src/ui/screens/Programs.tsx`), sur lequel l'app s'ouvre pour l'instant, la création ou modification d'un programme (`ProgramEditor.tsx`), et l'onglet Séance : choix d'une course libre ou d'un programme (`Seance.tsx`), course en cours (`Run.tsx`, tours à la main en course libre) et bilan à enregistrer (`RunSummary.tsx`). La barre du bas (`TabBar`) mène à Accueil, Séance et Programmes ; Accueil est encore vide (`Blank` dans `App.tsx`).

| Dossier | Rôle | Peut importer |
|---|---|---|
| `src/domain/` | Règles de l'app en TypeScript pur : programmes, séances, calendrier, formats, moteur de course (`run.ts`) | rien d'autre que `domain` |
| `src/data/` | Données enregistrées dans SQLite, voir plus bas | `domain` |
| `src/services/` | Le téléphone : `gps.ts`, `voice.ts`, et `tracker.ts` qui relie le moteur au GPS, à la voix et à la sauvegarde | `domain`, `data` |
| `src/ui/` | `App.tsx`, puis `theme.ts`, `components/`, `screens/` | tout |

- Jamais de `react`, `expo` ou SQL dans `src/domain`. L'heure (`now`) et la voix (`say`) y arrivent en paramètre.
- Un écran affiche et appelle ; il ne calcule pas. Un calcul nouveau va dans `src/domain`.
- Les écrans reçoivent leurs données en props. `App.tsx` les relie à `store` et à `tracker`.
- Importer le domaine par `src/domain` (son `index.ts`), pas fichier par fichier.
- `redesign/` est la **maquette** des écrans pas encore construits ; elle importe le thème et les composants déjà déplacés dans `src/ui/`. Pour construire un écran, déplacer (`git mv`) ses fichiers vers `src/ui/`, sans en garder deux copies.
- L'ancienne interface est dans l'historique Git, commit `9feb2e4` (`git show 9feb2e4:src/screens/Run.tsx`).

## Base de données : SQLite (`allure.db`)

| Fichier | Rôle |
|---|---|
| `store.ts` | État affiché par les écrans : écrit en base, **puis** met à jour la mémoire |
| `storage.ts` | Façade : une méthode = une transaction. Seule porte d'entrée (`import { storage } from '../data'`), réservée à `store.ts` et `services/tracker.ts` |
| `repositories/` | SQL et conversion entité ↔ domaine. Seul endroit avec des requêtes métier ; reçoit la connexion en paramètre |
| `entities.ts` | Une entité par table, propriétés = colonnes. Ne sort pas de `src/data` |
| `db/` | Connexion, transactions, migrations. `connection.ts` est le seul fichier qui importe expo-sqlite |

**Règle : pas de JSON en base.** Chaque donnée a sa colonne, chaque liste a sa table fille avec une colonne `position`. Le JSON ne sert qu'au fichier de sauvegarde exporté, dont le format (`Backup`) doit rester relisible.

- `programs` → `program_blocks` → `program_steps`, et `program_exercises`
- `sessions` → `session_steps`, `session_km_splits`, `session_laps` (tours coupés à la main), `session_track_points`
- `active_run` (0 ou 1 ligne) → `active_run_steps`
- `goals`, `settings` : une seule ligne (`id = 1`)

Unités dans le nom des colonnes : `_s` secondes (allures en s/km), `_m` mètres, `_ms` millisecondes ; `_at` = timestamp en ms.

À savoir :

- **Étape en distance** : `distance_m` rempli, et `duration_s` n'est alors qu'une estimation.
- **Course en cours** : sa ligne `sessions` existe dès le départ et se remplit toutes les 15 s. Tant que `active_run` la désigne, elle est exclue de l'historique. Terminer supprime `active_run` ; abandonner supprime la séance.
- **`sessions.program_id` n'est pas une clé étrangère** : l'historique survit à la suppression d'un programme.
- **Trace GPS** : volumineuse, chargée seulement pour l'export et la reprise d'une course (`RecordedSession`, contre `Session` ailleurs).
- **Pas de `INSERT OR REPLACE` sur une table parente** : il déclenche les `ON DELETE`. Utiliser `ON CONFLICT DO UPDATE`.
- **Ne pas appeler `storage` dans une transaction** : la file d'attente se bloquerait. Dans `src/data`, composer les repositories avec le `db` reçu.
- **Erreurs** : ne pas les masquer. Une écriture ratée rejette sa promesse : l'écran le dit et garde la saisie. Une lecture ratée au démarrage met `failed` à vrai.

### Modifier le schéma

1. Ajouter une migration **à la fin** de `MIGRATIONS` (`src/data/db/migrations.ts`). Ne jamais modifier une migration publiée.
2. Mettre à jour l'entité, le repository et, si besoin, le type métier.
3. Ajouter un test dans `tests/storage.test.ts`.

### Données d'avant SQLite

`src/data/legacyImport.ts` reprend une seule fois, à la création de la base, l'ancien JSON d'AsyncStorage. C'est le seul usage restant d'AsyncStorage : ne rien y écrire.

## Design à respecter

Référence visuelle : `redesign/previews/`. Regarde ces images avant de dessiner ou modifier un écran.

**Couleurs** : toujours celles de `src/ui/theme.ts` (`T`).
- Fond blanc, sections séparées par une bande `T.band` de 8 px. Pas de cartes à bordure empilées.
- `T.accent` (rouge) : action principale, liens, prochaine séance, élément choisi dans une liste de programmes ou un calendrier. Un seul grand aplat rouge à la fois, en plus du bouton principal.
- `T.ink` (noir) : choix actif dans un groupe d'options (`Choices`). `T.good` (vert) : séance terminée seulement.
- Couleurs des étapes : `KIND_COLOR` dans `src/ui/theme.ts`. L'orange du tracé est réservé aux cartes.

**Texte** : police du système. Titre d'écran 27/800, titre de section 18 à 20/800, texte 15 à 16, rien sous 12 (sauf la mention des cartes, 10). `tabular-nums` pour les chiffres. Pas de majuscules espacées ni d'emoji.

**Mise en page** : marge `GUTTER` (20). Coins 12 à 16. Zones à toucher de 44 px au moins (40 pour les puces). Doit rester lisible à 320 px de large.

**Écrans de saisie** : en haut, le titre à gauche et la croix (`Close`) à droite, sur la même ligne. Pour un programme, le nom à saisir sert de titre. En bas, une barre fixe (`Footer`) avec une phrase qui résume le choix ou dit ce qui manque, et un seul bouton rouge.

**Écrans de saisie, sortie** : demander confirmation avant de supprimer, et avant de quitter avec des changements non enregistrés (`sameProgram` pour un programme).

**Composants à réutiliser**, dans `src/ui/components/` :
- `Form` (`Title`, `Choices`, `Input`, `Stepper`, `Close`, `Footer`)
- `StepRow` (étape sur la ligne verticale, `Rail` pour la ligne, `Act` pour un lien d'action, `RepeatBox` et `RepeatHead` pour une répétition), `Sheet` (panneau qui monte du bas), `StepSheet` (ajouter ou régler une étape)
- `TabBar` : la barre du bas. Elle tient la marge du bas de l'écran ; l'éditeur la recouvre. Icônes plates : tracés Material Symbols Rounded remplis, avec `react-native-svg`
- `Profile` : le dessin d'une séance, pour l'accueil, la planification et l'avancement d'une course (`steps` et `current`). La liste des programmes montre `summary()`, le détail et l'éditeur la ligne verticale
- `RunMap` : toute carte de course. Tracé orange à bord blanc, départ vert, arrivée à damier ; `live` suit le coureur. Style dans `src/ui/mapStyle.ts`. Garder la mention OpenStreetMap.
- `RunParts` : chiffres (`Stat`), boutons ronds (`Round`, `Controls`), précision du GPS, tableau des tours

Encore dans `redesign/components/` :
- `MonthGrid`
- `Activity`, `Performance`, `Calendar` : blocs de l'accueil

**Toujours prévoir** : l'état vide, les libellés d'accessibilité, et un message qui dit comment corriger une erreur.

## Règles du produit

- Le nom de l'app est **Uplly**. « Allure » dans les textes veut dire le rythme (min/km) : ne pas le remplacer.
- Ne pas changer `com.allure.running`, les clés `allure.*`, la base `allure.db` ni la tâche `allure-location` : cela ferait perdre les données des utilisateurs.
- Une étape se termine au temps (`dur`) ou à la distance (`meters`). Avec `meters`, `dur` est une estimation : passer par `estimate()` après chaque changement.
- Format des séances en texte : `src/domain/lapText.ts`. Une séance écrite puis relue doit rester identique.
- Les anciens programmes et les anciennes sauvegardes doivent toujours s'ouvrir.
- Le dépôt est public : jamais de vrai tracé GPS ni d'adresse dans les exemples.

## Vérifier

- `npm run typecheck` après chaque changement.
- `npm test` : la couche de données, sur le SQLite intégré à Node (22.13 ou plus).
- `npx expo export --platform ios --output-dir /tmp/uplly` : le bundle iOS se construit.
- Pour un écran : faire un rendu à 390 et 320 px, le regarder, puis mettre à jour l'image dans `redesign/previews/`.
- Expo Go ne marche pas (MapLibre et expo-sqlite sont natifs). L'app iPhone se compile avec l'action GitHub **Build iOS**, lancée à chaque envoi sur `main`.
- En local, sur Android : `npm run android` (émulateur ou téléphone, `ANDROID_HOME` défini). `android/` et `ios/` sont générés par `expo prebuild` et non versionnés : toute config native passe par `app.json`, jamais par une modification à la main de `android/`.
