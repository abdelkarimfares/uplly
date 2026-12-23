# Nouvelle interface

Les écrans redessinés, à côté de l'app actuelle. Rien ici n'est encore branché dans `App.tsx`.

- `screens/Home.tsx` : accueil (calendrier vertical, résumé de la semaine, dernières séances)
- `components/` : les morceaux de l'écran et la barre du bas
- `theme.ts` : couleurs ; `lib.ts` : calculs ; `sample.ts` : données d'exemple
- `previews/` : images des écrans (rendu web, police Inter à la place de celle de l'iPhone)

Pour l'essayer sur un téléphone, remplace dans `index.ts` `import App from './App'` par `import App from './redesign/Preview'`, puis `npx expo start`.

## À prévoir pour le brancher

- Enregistrer les séances prévues (`Planned` dans `lib.ts`) dans `src/store.ts`, et un écran « Planifier une séance ».
- L'alerte s'affiche quand on ouvre l'app. Un rappel téléphone verrouillé demande `expo-notifications`.
