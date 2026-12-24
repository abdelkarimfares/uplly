// Entités : une par table, propriétés = colonnes. Elles ne sortent pas de src/data ;
// les repositories les convertissent vers les types de src/domain.
import { Kind } from '../domain';

export type ProgramEntity = { id: string; position: number; name: string; goal: string | null; alt_program_id: string | null };
export type ProgramBlockEntity = { id: number; program_id: string; position: number; type: 'step' | 'repeat'; times: number };
export type ProgramStepEntity = {
  block_id: number;
  position: number;
  kind: Kind;
  duration_s: number;
  distance_m: number | null; // étape en distance
  pace_min_s: number | null;
  pace_max_s: number | null;
  note: string | null;
};
export type ProgramExerciseEntity = { program_id: string; position: number; description: string };

export type SessionEntity = {
  id: string;
  program_id: string | null;
  program_name: string;
  started_at: number;
  duration_s: number;
  distance_m: number;
};
export type SessionStepEntity = {
  session_id: string;
  position: number;
  kind: Kind;
  rep: number | null;
  rep_count: number | null;
  planned_duration_s: number;
  duration_s: number;
  distance_m: number;
  pace_min_s: number | null;
  pace_max_s: number | null;
};
export type SessionKmSplitEntity = { session_id: string; position: number; pace_s: number };
export type SessionLapEntity = { session_id: string; position: number; duration_s: number; distance_m: number };
export type SessionTrackPointEntity = { session_id: string; position: number; latitude: number; longitude: number };

export type ActiveRunEntity = {
  id: 1;
  session_id: string;
  paused_total_ms: number;
  paused_at: number | null;
  step_index: number;
  step_started_s: number;
  step_started_m: number;
  last_km_s: number;
  last_alert_s: number;
  countdown_said: number;
  last_latitude: number | null;
  last_longitude: number | null;
  last_fix_at: number | null;
  lap_started_s: number;
  lap_started_m: number;
};
export type ActiveRunStepEntity = {
  run_id: 1;
  position: number;
  kind: Kind;
  rep: number | null;
  rep_count: number | null;
  duration_s: number;
  distance_m: number | null; // étape en distance
  pace_min_s: number | null;
  pace_max_s: number | null;
  note: string | null;
};

export type GoalsEntity = { id: 1; weekly_km: number | null; weekly_sessions: number | null; threshold_pace_s: number | null };
export type SettingsEntity = { id: 1; voice: number; pace_alerts: number };
