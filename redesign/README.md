# Nouvelle interface

Les écrans redessinés, qui servent de maquette. Rien ici n'est encore branché dans `src/ui/App.tsx`. Les calculs sont dans `src/domain/`.

- `screens/Home.tsx` : accueil (calendrier vertical, résumé de la semaine, dernières séances)
- `screens/Plan.tsx` : planifier, modifier ou supprimer une séance (programme, jour, heure, répétition)
- `screens/ProgramEditor.tsx` : créer ou modifier un programme, étape par étape ou en texte (`src/domain/lapText.ts` lit et écrit ce texte)
- `components/` : les morceaux de l'écran et la barre du bas
- `mapStyle.ts` : couleurs des cartes et du tracé
- `theme.ts` : couleurs ; `sample.ts` : données d'exemple
- `previews/` : images des écrans (rendu web, police Inter à la place de celle de l'iPhone)

Pour l'essayer sur un téléphone, remplace dans `index.ts` `import App from './src/ui/App'` par `import App from './redesign/Preview'`, puis lance **Build iOS** sur cette branche et installe `Uplly.ipa`. Expo Go ne suffit pas : les cartes utilisent MapLibre, un module natif.

## Cartes

- Données OpenStreetMap, servies gratuitement et sans clé par OpenFreeMap. La mention des sources sur la carte est obligatoire.
- Il faut du réseau pour charger le fond. Sans réseau, seul le tracé s'affiche.
- OpenFreeMap reçoit la zone affichée, comme pour toute carte en ligne, mais pas le tracé : il est dessiné sur le téléphone.

## À prévoir pour le brancher

- Enregistrer les séances prévues (`Planned` dans `src/domain/planning.ts`) dans `src/data/store.ts`. L'aperçu les garde seulement en mémoire.
- L'alerte s'affiche quand on ouvre l'app. Un rappel téléphone verrouillé demande `expo-notifications`.
