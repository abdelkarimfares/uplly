import { KINDS, Lap, LatLon, RecordedSession, Session, StepResult } from '../../domain';
import { SqlExecutor, insertMany } from '../db/executor';
import { SessionEntity, SessionKmSplitEntity, SessionLapEntity, SessionStepEntity, SessionTrackPointEntity } from '../entities';
import { groupBy } from './groupBy';

const toStepResult = (e: SessionStepEntity): StepResult => ({
  label: KINDS[e.kind].label,
  kind: e.kind,
  rep: e.rep ?? undefined,
  of: e.rep_count ?? undefined,
  plannedDur: e.planned_duration_s,
  time: e.duration_s,
  dist: e.distance_m,
  paceMin: e.pace_min_s ?? undefined,
  paceMax: e.pace_max_s ?? undefined,
});
const toLap = (e: SessionLapEntity): Lap => ({ time: e.duration_s, dist: e.distance_m });
const toLatLon = (e: SessionTrackPointEntity): LatLon => [e.latitude, e.longitude];

// Séances terminées, de la plus récente à la plus ancienne, sans leur trace GPS.
export async function listSessions(db: SqlExecutor): Promise<Session[]> {
  const sessions = await db.getAllAsync<SessionEntity>(
    'SELECT * FROM sessions WHERE id NOT IN (SELECT session_id FROM active_run) ORDER BY started_at DESC',
    [],
  );
  const steps = groupBy(await db.getAllAsync<SessionStepEntity>('SELECT * FROM session_steps ORDER BY session_id, position', []), (x) => x.session_id);
  const splits = groupBy(await db.getAllAsync<SessionKmSplitEntity>('SELECT * FROM session_km_splits ORDER BY session_id, position', []), (x) => x.session_id);
  const laps = groupBy(await db.getAllAsync<SessionLapEntity>('SELECT * FROM session_laps ORDER BY session_id, position', []), (x) => x.session_id);
  return sessions.map((s) => ({
    id: s.id,
    programId: s.program_id ?? undefined,
    programName: s.program_name,
    startedAt: s.started_at,
    time: s.duration_s,
    dist: s.distance_m,
    steps: (steps.get(s.id) ?? []).map(toStepResult),
    kmSplits: (splits.get(s.id) ?? []).map((x) => x.pace_s),
    laps: (laps.get(s.id) ?? []).map(toLap),
  }));
}

export async function listRecordedSessions(db: SqlExecutor): Promise<RecordedSession[]> {
  const sessions = await listSessions(db);
  const points = groupBy(await db.getAllAsync<SessionTrackPointEntity>('SELECT * FROM session_track_points ORDER BY session_id, position', []), (x) => x.session_id);
  return sessions.map((s) => ({ ...s, track: (points.get(s.id) ?? []).map(toLatLon) }));
}

// `laps` manque dans les séances d'avant les tours (anciennes sauvegardes)
export type SessionDetails = { steps: StepResult[]; kmSplits: number[]; laps?: Lap[]; track: LatLon[] };

export async function getSessionDetails(db: SqlExecutor, id: string): Promise<Required<SessionDetails>> {
  const steps = await db.getAllAsync<SessionStepEntity>('SELECT * FROM session_steps WHERE session_id = ? ORDER BY position', [id]);
  const splits = await db.getAllAsync<SessionKmSplitEntity>('SELECT * FROM session_km_splits WHERE session_id = ? ORDER BY position', [id]);
  const laps = await db.getAllAsync<SessionLapEntity>('SELECT * FROM session_laps WHERE session_id = ? ORDER BY position', [id]);
  const points = await db.getAllAsync<SessionTrackPointEntity>('SELECT * FROM session_track_points WHERE session_id = ? ORDER BY position', [id]);
  return { steps: steps.map(toStepResult), kmSplits: splits.map((x) => x.pace_s), laps: laps.map(toLap), track: points.map(toLatLon) };
}

// Ces listes ne font que s'allonger pendant une course : seules les nouvelles lignes sont écrites.
export async function appendSessionDetails(db: SqlExecutor, id: string, d: SessionDetails) {
  const count = async (table: string) =>
    (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE session_id = ?`, [id]))!.n;
  const [steps, splits, laps, points] = [await count('session_steps'), await count('session_km_splits'), await count('session_laps'), await count('session_track_points')];

  await insertMany<SessionStepEntity>(
    db,
    'session_steps',
    ['session_id', 'position', 'kind', 'rep', 'rep_count', 'planned_duration_s', 'duration_s', 'distance_m', 'pace_min_s', 'pace_max_s'],
    d.steps.slice(steps).map((r, i) => ({
      session_id: id,
      position: steps + i,
      kind: r.kind,
      rep: r.rep ?? null,
      rep_count: r.of ?? null,
      planned_duration_s: r.plannedDur,
      duration_s: r.time,
      distance_m: r.dist,
      pace_min_s: r.paceMin ?? null,
      pace_max_s: r.paceMax ?? null,
    })),
  );
  await insertMany<SessionKmSplitEntity>(
    db,
    'session_km_splits',
    ['session_id', 'position', 'pace_s'],
    d.kmSplits.slice(splits).map((pace_s, i) => ({ session_id: id, position: splits + i, pace_s })),
  );
  await insertMany<SessionLapEntity>(
    db,
    'session_laps',
    ['session_id', 'position', 'duration_s', 'distance_m'],
    (d.laps ?? []).slice(laps).map((l, i) => ({ session_id: id, position: laps + i, duration_s: l.time, distance_m: l.dist })),
  );
  await insertMany<SessionTrackPointEntity>(
    db,
    'session_track_points',
    ['session_id', 'position', 'latitude', 'longitude'],
    d.track.slice(points).map(([latitude, longitude], i) => ({ session_id: id, position: points + i, latitude, longitude })),
  );
}

export type SessionHeader = Omit<Session, 'steps' | 'kmSplits' | 'laps'>;

export async function saveSessionHeader(db: SqlExecutor, s: SessionHeader) {
  await db.runAsync(
    `INSERT INTO sessions (id, program_id, program_name, started_at, duration_s, distance_m) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET duration_s = excluded.duration_s, distance_m = excluded.distance_m`,
    [s.id, s.programId ?? null, s.programName, s.startedAt, s.time, s.dist],
  );
}

export async function saveSession(db: SqlExecutor, s: RecordedSession) {
  await saveSessionHeader(db, s);
  await appendSessionDetails(db, s.id, s);
}

export async function deleteSession(db: SqlExecutor, id: string) {
  await db.runAsync('DELETE FROM sessions WHERE id = ?', [id]);
}

export async function replaceSessions(db: SqlExecutor, sessions: RecordedSession[]) {
  await db.runAsync('DELETE FROM sessions', []);
  for (const s of sessions) await saveSession(db, s);
}
