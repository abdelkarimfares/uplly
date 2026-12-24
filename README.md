# Uplly : ton app de course (iPhone)

Uplly suit tes programmes d'entraînement au GPS, même téléphone verrouillé. Elle t'annonce les étapes et ton allure à la voix, puis garde l'historique avec des rapports détaillés et tes objectifs.

> **En reconstruction.** L'interface est refaite sur une nouvelle architecture : pour l'instant l'app n'affiche que son nom. La liste ci-dessous décrit ce qu'elle fera à nouveau.

## Ce que fait l'app

- **Programmes** : tes 3 séances (fractionné 10 × 1 min, foulée et gainage, seuil 3 × 8 min) plus « 30 min faciles », déjà chargées. Tu peux créer ou modifier tes programmes : étapes en temps ou en distance, répétitions, allures cibles, exercices d'après-course.
- **Suivi en course** : GPS en arrière-plan, compte à rebours par étape, allure actuelle avec verdict (« dans la cible », « trop rapide », « trop lent »), distance et temps. La voix annonce chaque étape, prévient 10 s avant la fin et donne ton allure chaque minute.
- **Rapports** : détail par étape avec la cible respectée ou non, allure par kilomètre, comparaison étape par étape avec la séance précédente du même programme, courbe de progression.
- **Objectifs** : km par semaine, séances par semaine, allure seuil visée.
- **Sauvegarde** : export et restauration de tes données en JSON.

## Installer sans Mac (gratuit)

Il te faut un compte GitHub gratuit, un PC Windows (pour la première installation de SideStore) et ton identifiant Apple.

### 1. Mettre le projet sur GitHub

1. Crée un compte sur github.com, puis un nouveau dépôt (bouton **New**), par exemple `uplly`.
   - **Public** : compilations illimitées.
   - **Privé** : environ 10 compilations par mois gratuites (les minutes macOS comptent ×10).
2. Dans le dépôt, clique sur **uploading an existing file** et glisse tout le contenu du dossier `uplly`, y compris le dossier caché `.github`. Le plus simple est d'utiliser **GitHub Desktop** sur ton PC, qui envoie aussi les dossiers cachés.
3. Valide (**Commit**) sur la branche `main`.

### 2. Compiler l'app

1. Onglet **Actions**, puis **Build iOS**, puis **Run workflow**. La compilation se lance aussi à chaque envoi sur `main`.
2. Attends 15 à 25 min, jusqu'à la coche verte.
3. Onglet **Releases** : télécharge **Uplly.ipa** depuis ton iPhone. Il arrive dans l'app Fichiers.

### 3. Installer avec SideStore

1. Installe SideStore en suivant le guide officiel : https://docs.sidestore.io. La première fois, il faut le PC et un câble.
2. Dans SideStore, onglet **My Apps**, appuie sur **+** et choisis `Uplly.ipa`.
3. Si iOS le demande : **Réglages › Général › VPN et gestion de l'appareil** pour faire confiance à ton identifiant, et **Réglages › Confidentialité › Mode développeur** pour l'activer.

### 4. Premier lancement

- Au premier départ, autorise la position, puis choisis **Toujours** quand iOS le propose. C'est indispensable pour le suivi écran verrouillé. Tu peux aussi le régler dans **Réglages › Uplly › Position › Toujours**, avec **Position exacte** activée.
- Une flèche bleue dans la barre d'état indique que le GPS tourne.

### Tous les 7 jours

Avec un identifiant Apple gratuit, l'app expire au bout de 7 jours. Ouvre SideStore et fais **Refresh All** avant l'expiration. Tes données sont conservées. Si l'app expire quand même, elle ne s'ouvre plus jusqu'au refresh : pense à exporter tes données de temps en temps (onglet Objectifs › Exporter).

## Conseils GPS

- Attends 1 ou 2 points de signal (« GPS ●●○ » ou mieux) avant de partir.
- Désactive le mode économie d'énergie pendant la course : il peut freiner le GPS.
- Les premières sorties sont des tests : compare la distance avec ton app habituelle et dis-moi s'il y a des écarts.

## Modifier l'app

Le code est en React Native (Expo SDK 58) :

- `src/domain/` : règles et calculs, sans dépendance au téléphone
- `src/data/` : base de données SQLite (tables, requêtes, migrations)
- `src/services/` : GPS, voix, course en cours
- `src/ui/` : l'interface
- `redesign/` : la maquette des nouveaux écrans

L'architecture et les règles de la base sont décrites dans `CLAUDE.md`.

Chaque modification envoyée sur `main` recompile l'app.

### Lancer l'app sur Android (en local)

L'iPhone reste compilé par l'action GitHub **Build iOS**. Pour développer sur ton PC, Android suffit. Il te faut Node 22, Android Studio (SDK et un émulateur, ou un téléphone en débogage USB) et le JDK 17.

1. Une fois : indique où est le SDK, par exemple dans `~/.bashrc` :
   ```bash
   export ANDROID_HOME="$HOME/Android/Sdk"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```
2. `npm ci`
3. `npm run android` : génère le dossier `android/`, compile, installe l'app sur l'émulateur ou le téléphone et lance Metro. Les modifications du code s'affichent tout de suite.

Pour passer par Android Studio : `npm run android:prebuild`, ouvre le dossier `android/` dans Android Studio, puis lance `npx expo start` dans un terminal et appuie sur **Run**.

Le dossier `android/` est généré depuis `app.json` et n'est pas versionné. Après un changement dans `app.json` ou un nouveau module natif, régénère-le : `npx expo prebuild --platform android --clean`.
