# Nouvelle interface

Les écrans redessinés, qui servent de maquette. Ceux qui restent ici ne sont pas encore branchés dans `src/ui/App.tsx`. Les calculs sont dans `src/domain/`.

Déjà construit dans `src/ui/` : `screens/Programs.tsx` (liste des programmes), `screens/ProgramEditor.tsx` (créer ou modifier un programme), `screens/Seance.tsx`, `Run.tsx` et `RunSummary.tsx` (onglet Séance, course, bilan), `theme.ts`, `mapStyle.ts`, et les composants `Form`, `StepRow`, `Sheet`, `StepSheet`, `Profile`, `TabBar`, `RunMap` et `RunParts`. La maquette les importe de là.

- `screens/Home.tsx` : accueil (calendrier vertical, résumé de la semaine, dernières séances)
- `screens/Plan.tsx` : planifier, modifier ou supprimer une séance (programme, jour, heure, répétition)
- `components/` : les morceaux de l'écran
- `sample.ts` : données d'exemple
- `previews/` : images des écrans (rendu web, police Inter à la place de celle de l'iPhone). `programme*.png`, `programmes*.png`, `seance*.png` et `course*.png` montrent l'app réelle (la carte y est dessinée à la main : MapLibre ne tourne pas sur le web). Les images de l'accueil (`home*.png`, `vide.png`, `seance-du-jour.png`) montrent encore l'ancienne barre du bas : la bonne est dans `programmes.png`

Pour l'essayer sur un téléphone, remplace dans `index.ts` `import App from './src/ui/App'` par `import App from './redesign/Preview'`, puis lance **Build iOS** sur cette branche et installe `Uplly.ipa`. Expo Go ne suffit pas : les cartes utilisent MapLibre, un module natif.

## Cartes

- Données OpenStreetMap, servies gratuitement et sans clé par OpenFreeMap. La mention des sources sur la carte est obligatoire.
- Il faut du réseau pour charger le fond. Sans réseau, seul le tracé s'affiche.
- OpenFreeMap reçoit la zone affichée, comme pour toute carte en ligne, mais pas le tracé : il est dessiné sur le téléphone.

## À prévoir pour le brancher

- Enregistrer les séances prévues (`Planned` dans `src/domain/planning.ts`) dans la base (nouvelle table, voir `CLAUDE.md`). L'aperçu les garde seulement en mémoire.
- Charger la trace GPS des séances affichées à l'accueil : `useData().sessions` ne la contient pas (`Session`, contre `RecordedSession`).
- L'alerte s'affiche quand on ouvre l'app. Un rappel téléphone verrouillé demande `expo-notifications`.
