# Allure

App de course iPhone (React Native, Expo SDK 58), hors ligne, sans compte ni serveur. Code, commentaires et textes en français.

## Commandes

- `npm run typecheck` : TypeScript
- `npm test` : couche de données, sur le SQLite intégré à Node (≥ 22.13)
- `npx expo export --platform ios --output-dir /tmp/allure` : vérifie que le bundle iOS se construit

expo-sqlite est un module natif : l'app se teste sur iPhone via l'IPA du workflow **Build iOS**. Un push sur `main` compile et publie une release.

## Architecture

Les dépendances vont dans un seul sens : `écrans → store / tracker → data → domain`.

| Dossier | Rôle | Règle |
| --- | --- | --- |
| `src/domain/model.ts` | Types métier, calculs, formats | N'importe rien |
| `src/data/entities.ts` | Une entité par table, propriétés = colonnes | Ne sort pas de `src/data` |
| `src/data/repositories/` | SQL et conversion entité ↔ domaine | Seul endroit avec des requêtes métier ; reçoit la connexion en paramètre |
| `src/data/db/` | Connexion, transactions, migrations | `connection.ts` est le seul fichier qui importe expo-sqlite |
| `src/data/storage.ts` | Façade : une méthode = une transaction | Seule porte d'entrée, via `import { storage } from './data'` |
| `src/store.ts` | État affiché par les écrans | Écrit en base **puis** met à jour la mémoire |
| `src/tracker.ts` | GPS en arrière-plan et course en cours | |
| `src/screens/`, `src/ui.tsx` | Interface | Passent par `store` ou `tracker`, jamais par `data` |

## Base de données : SQLite (`allure.db`)

**Règle : pas de JSON en base.** Chaque donnée a sa colonne, chaque liste a sa table fille avec une colonne `position`. Le JSON ne sert qu'au fichier de sauvegarde exporté par l'utilisateur, dont le format (`Backup`) doit rester relisible.

- `programs` → `program_blocks` → `program_steps`, et `program_exercises`
- `sessions` → `session_steps`, `session_km_splits`, `session_track_points`
- `active_run` (0 ou 1 ligne) → `active_run_steps`
- `goals`, `settings` : une seule ligne (`id = 1`)

Unités dans le nom des colonnes : `_s` secondes (allures en s/km), `_m` mètres, `_ms` millisecondes ; `_at` = timestamp en ms.

À savoir :

- **Course en cours** : sa ligne `sessions` existe dès le départ et se remplit toutes les 15 s. Tant que `active_run` la désigne, elle est exclue de l'historique. Terminer supprime `active_run` ; abandonner supprime la séance.
- **`sessions.program_id` n'est pas une clé étrangère** : l'historique survit à la suppression d'un programme.
- **Trace GPS** : volumineuse, chargée seulement pour l'export et la reprise d'une course (`RecordedSession`, contre `Session` ailleurs).
- **Pas de `INSERT OR REPLACE` sur une table parente** : il déclenche les `ON DELETE`. Utiliser `ON CONFLICT DO UPDATE`.
- **Ne pas appeler `storage` dans une transaction** : la file d'attente se bloquerait. Dans `src/data`, composer les repositories avec le `db` reçu.
- **Erreurs** : ne pas les masquer. Dans les écrans, entourer les écritures avec `attempt()` (`src/ui.tsx`).

### Modifier le schéma

1. Ajouter une migration **à la fin** de `MIGRATIONS` (`src/data/db/migrations.ts`). Ne jamais modifier une migration publiée.
2. Mettre à jour l'entité, le repository et, si besoin, le type métier.
3. Ajouter un test dans `tests/storage.test.ts`.

### Données d'avant SQLite

`src/data/legacyImport.ts` reprend une seule fois, à la création de la base, l'ancien JSON d'AsyncStorage. C'est le seul usage restant d'AsyncStorage : ne rien y écrire.
