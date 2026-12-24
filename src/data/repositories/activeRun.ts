import { KINDS, RecordedSession, Run } from '../../domain';
import { SqlExecutor, insertMany } from '../db/executor';
import { ActiveRunEntity, ActiveRunStepEntity, SessionEntity } from '../entities';
import { appendSessionDetails, deleteSession, getSessionDetails, saveSession, saveSessionHeader } from './sessions';

const COLUMNS = [
  'id', 'session_id', 'paused_total_ms', 'paused_at', 'step_index', 'step_started_s', 'step_started_m',
  'last_km_s', 'last_alert_s', 'countdown_said', 'last_latitude', 'last_longitude', 'last_fix_at', 'lap_started_s', 'lap_started_m',
] as const satisfies readonly (keyof ActiveRunEntity)[];

const toEntity = (r: Run): ActiveRunEntity => ({
  id: 1,
  session_id: r.sessionId,
  paused_total_ms: r.pauseAcc,
  paused_at: r.pausedAt,
  step_index: r.stepIdx,
  step_started_s: r.stepStartSec,
  step_started_m: r.stepStartDist,
  last_km_s: r.lastKmSec,
  last_alert_s: r.lastAlertSec,
  countdown_said: r.said10 ? 1 : 0,
  last_latitude: r.last?.lat ?? null,
  last_longitude: r.last?.lon ?? null,
  last_fix_at: r.last?.t ?? null,
  lap_started_s: r.lapStartSec,
  lap_started_m: r.lapStartDist,
});

const writeProgress = async (db: SqlExecutor, r: Run, elapsedSec: number) => {
  await saveSessionHeader(db, {
    id: r.sessionId, programId: r.programId, programName: r.programName, startedAt: r.startedAt, time: elapsedSec, dist: r.dist,
  });
  await appendSessionDetails(db, r.sessionId, { steps: r.results, kmSplits: r.kmSplits, laps: r.laps, track: r.track });
};

export async function beginRun(db: SqlExecutor, r: Run, elapsedSec: number) {
  await writeProgress(db, r, elapsedSec);
  await insertMany<ActiveRunEntity>(db, 'active_run', COLUMNS, [toEntity(r)]);
  await insertMany<ActiveRunStepEntity>(
    db,
    'active_run_steps',
    ['run_id', 'position', 'kind', 'rep', 'rep_count', 'duration_s', 'distance_m', 'pace_min_s', 'pace_max_s', 'note'],
    r.steps.map((s, position) => ({
      run_id: 1,
      position,
      kind: s.kind,
      rep: s.rep ?? null,
      rep_count: s.of ?? null,
      duration_s: s.dur,
      distance_m: s.meters ?? null,
      pace_min_s: s.paceMin ?? null,
      pace_max_s: s.paceMax ?? null,
      note: s.note ?? null,
    })),
  );
}

export async function saveRunProgress(db: SqlExecutor, r: Run, elapsedSec: number) {
  const e = toEntity(r);
  const { changes } = await db.runAsync(
    `UPDATE active_run SET ${COLUMNS.map((c) => `${c} = ?`).join(', ')} WHERE session_id = ?`,
    [...COLUMNS.map((c) => e[c]), r.sessionId],
  );
  // Une sauvegarde arrivée après la fin de la course ne doit pas toucher à la séance
  if (changes) await writeProgress(db, r, elapsedSec);
}

export async function loadRun(db: SqlExecutor): Promise<Run | null> {
  const e = await db.getFirstAsync<ActiveRunEntity>('SELECT * FROM active_run', []);
  if (!e) return null;
  const session = (await db.getFirstAsync<SessionEntity>('SELECT * FROM sessions WHERE id = ?', [e.session_id]))!;
  const steps = await db.getAllAsync<ActiveRunStepEntity>('SELECT * FROM active_run_steps ORDER BY position', []);
  const details = await getSessionDetails(db, e.session_id);
  return {
    sessionId: e.session_id,
    programId: session.program_id ?? undefined,
    programName: session.program_name,
    startedAt: session.started_at,
    dist: session.distance_m,
    steps: steps.map((s) => ({
      type: 'step',
      label: KINDS[s.kind].label,
      kind: s.kind,
      rep: s.rep ?? undefined,
      of: s.rep_count ?? undefined,
      dur: s.duration_s,
      meters: s.distance_m ?? undefined,
      paceMin: s.pace_min_s ?? undefined,
      paceMax: s.pace_max_s ?? undefined,
      note: s.note ?? undefined,
    })),
    pauseAcc: e.paused_total_ms,
    pausedAt: e.paused_at,
    stepIdx: e.step_index,
    stepStartSec: e.step_started_s,
    stepStartDist: e.step_started_m,
    lastKmSec: e.last_km_s,
    lastAlertSec: e.last_alert_s,
    said10: e.countdown_said === 1,
    last: e.last_latitude != null && e.last_longitude != null && e.last_fix_at != null
      ? { lat: e.last_latitude, lon: e.last_longitude, t: e.last_fix_at }
      : null,
    results: details.steps,
    kmSplits: details.kmSplits,
    laps: details.laps,
    lapStartSec: e.lap_started_s,
    lapStartDist: e.lap_started_m,
    track: details.track,
    recent: [],
    accuracy: null,
  };
}

export async function completeRun(db: SqlExecutor, s: RecordedSession) {
  await saveSession(db, s);
  await db.runAsync('DELETE FROM active_run WHERE session_id = ?', [s.id]);
}

// La suppression de la séance entraîne celle de active_run (ON DELETE CASCADE)
export const discardRun = deleteSession;
