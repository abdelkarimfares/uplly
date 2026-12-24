import { SqlExecutor, inTransaction } from './executor';

// Une entrée = une version (PRAGMA user_version). Ne jamais modifier une migration
// déjà publiée : en ajouter une nouvelle à la fin.
const KIND = `TEXT NOT NULL CHECK (kind IN ('wu', 'run', 'stride', 'rec', 'walk', 'cd', 'ez'))`;

export const MIGRATIONS: string[] = [
  `
  CREATE TABLE programs (
    id             TEXT PRIMARY KEY NOT NULL,
    position       INTEGER NOT NULL,
    name           TEXT NOT NULL,
    goal           TEXT,
    alt_program_id TEXT REFERENCES programs(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED
  );
  CREATE INDEX idx_programs_alt ON programs(alt_program_id);

  CREATE TABLE program_blocks (
    id         INTEGER PRIMARY KEY,
    program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    type       TEXT NOT NULL CHECK (type IN ('step', 'repeat')),
    times      INTEGER NOT NULL DEFAULT 1 CHECK (times >= 1),
    UNIQUE (program_id, position)
  );

  CREATE TABLE program_steps (
    block_id   INTEGER NOT NULL REFERENCES program_blocks(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    kind       ${KIND},
    duration_s REAL NOT NULL,
    pace_min_s REAL,
    pace_max_s REAL,
    note       TEXT,
    PRIMARY KEY (block_id, position)
  ) WITHOUT ROWID;

  CREATE TABLE program_exercises (
    program_id  TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    description TEXT NOT NULL,
    PRIMARY KEY (program_id, position)
  ) WITHOUT ROWID;

  -- program_id n'est volontairement pas une clé étrangère : l'historique (et la comparaison
  -- entre séances) survit à la suppression du programme.
  CREATE TABLE sessions (
    id           TEXT PRIMARY KEY NOT NULL,
    program_id   TEXT,
    program_name TEXT NOT NULL,
    started_at   INTEGER NOT NULL,
    duration_s   REAL NOT NULL,
    distance_m   REAL NOT NULL
  );
  CREATE INDEX idx_sessions_started_at ON sessions(started_at);

  CREATE TABLE session_steps (
    session_id         TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position           INTEGER NOT NULL,
    kind               ${KIND},
    rep                INTEGER,
    rep_count          INTEGER,
    planned_duration_s REAL NOT NULL,
    duration_s         REAL NOT NULL,
    distance_m         REAL NOT NULL,
    pace_min_s         REAL,
    pace_max_s         REAL,
    PRIMARY KEY (session_id, position)
  ) WITHOUT ROWID;

  CREATE TABLE session_km_splits (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    pace_s     REAL NOT NULL,
    PRIMARY KEY (session_id, position)
  ) WITHOUT ROWID;

  CREATE TABLE session_track_points (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    latitude   REAL NOT NULL,
    longitude  REAL NOT NULL,
    PRIMARY KEY (session_id, position)
  ) WITHOUT ROWID;

  -- Au plus une ligne : la course en cours. Sa séance existe déjà dans sessions.
  CREATE TABLE active_run (
    id               INTEGER PRIMARY KEY CHECK (id = 1),
    session_id       TEXT NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
    paused_total_ms  INTEGER NOT NULL,
    paused_at        INTEGER,
    step_index       INTEGER NOT NULL,
    step_started_s   REAL NOT NULL,
    step_started_m   REAL NOT NULL,
    last_km_s        REAL NOT NULL,
    last_alert_s     REAL NOT NULL,
    countdown_said   INTEGER NOT NULL CHECK (countdown_said IN (0, 1)),
    last_latitude    REAL,
    last_longitude   REAL,
    last_fix_at      REAL
  );

  CREATE TABLE active_run_steps (
    run_id     INTEGER NOT NULL REFERENCES active_run(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    kind       ${KIND},
    rep        INTEGER,
    rep_count  INTEGER,
    duration_s REAL NOT NULL,
    pace_min_s REAL,
    pace_max_s REAL,
    note       TEXT,
    PRIMARY KEY (run_id, position)
  ) WITHOUT ROWID;

  CREATE TABLE goals (
    id               INTEGER PRIMARY KEY CHECK (id = 1),
    weekly_km        REAL,
    weekly_sessions  INTEGER,
    threshold_pace_s REAL
  );

  CREATE TABLE settings (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    voice       INTEGER NOT NULL CHECK (voice IN (0, 1)),
    pace_alerts INTEGER NOT NULL CHECK (pace_alerts IN (0, 1))
  );
  `,
  // Étapes qui se terminent à une distance. NULL = au temps ; sinon duration_s est une estimation.
  `
  ALTER TABLE program_steps ADD COLUMN distance_m REAL;
  ALTER TABLE active_run_steps ADD COLUMN distance_m REAL;
  `,
  // Tours coupés à la main pendant la course
  `
  CREATE TABLE session_laps (
    session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    duration_s REAL NOT NULL,
    distance_m REAL NOT NULL,
    PRIMARY KEY (session_id, position)
  ) WITHOUT ROWID;
  ALTER TABLE active_run ADD COLUMN lap_started_s REAL NOT NULL DEFAULT 0;
  ALTER TABLE active_run ADD COLUMN lap_started_m REAL NOT NULL DEFAULT 0;
  `,
];

// Migrations et données initiales sont validées ensemble : un arrêt en plein milieu
// ne laisse jamais une base à moitié remplie.
export async function initialize(db: SqlExecutor, seed: (db: SqlExecutor) => Promise<void>) {
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON'); // sans effet dans une transaction
  await inTransaction(db, async () => {
    const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []))!.user_version;
    if (version > MIGRATIONS.length) throw new Error(`Base de données plus récente que l'app (version ${version})`);
    for (const sql of MIGRATIONS.slice(version)) await db.execAsync(sql);
    if (version === 0) await seed(db);
    if (version < MIGRATIONS.length) await db.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
}
