import { Block, Program, Step } from '../../domain';
import { SqlExecutor, insertMany } from '../db/executor';
import { ProgramBlockEntity, ProgramEntity, ProgramExerciseEntity, ProgramStepEntity } from '../entities';
import { groupBy } from './groupBy';

const toStep = (e: ProgramStepEntity): Step => ({
  type: 'step',
  kind: e.kind,
  dur: e.duration_s,
  meters: e.distance_m ?? undefined,
  paceMin: e.pace_min_s ?? undefined,
  paceMax: e.pace_max_s ?? undefined,
  note: e.note ?? undefined,
});

export async function listPrograms(db: SqlExecutor): Promise<Program[]> {
  const programs = await db.getAllAsync<ProgramEntity>('SELECT * FROM programs ORDER BY position', []);
  const blocks = groupBy(await db.getAllAsync<ProgramBlockEntity>('SELECT * FROM program_blocks ORDER BY program_id, position', []), (b) => b.program_id);
  const steps = groupBy(await db.getAllAsync<ProgramStepEntity>('SELECT * FROM program_steps ORDER BY block_id, position', []), (s) => s.block_id);
  const exercises = groupBy(await db.getAllAsync<ProgramExerciseEntity>('SELECT * FROM program_exercises ORDER BY program_id, position', []), (x) => x.program_id);

  const toBlock = (b: ProgramBlockEntity): Block => {
    const list = (steps.get(b.id) ?? []).map(toStep);
    return b.type === 'step' ? list[0] : { type: 'repeat', times: b.times, steps: list };
  };
  return programs.map((p) => ({
    id: p.id,
    name: p.name,
    goal: p.goal ?? undefined,
    altId: p.alt_program_id ?? undefined,
    after: exercises.get(p.id)?.map((x) => x.description),
    blocks: (blocks.get(p.id) ?? []).map(toBlock),
  }));
}

// Crée ou met à jour ; un programme existant garde sa position dans la liste.
export async function saveProgram(db: SqlExecutor, p: Program) {
  // Pas de INSERT OR REPLACE : il supprimerait la ligne et déclencherait ON DELETE.
  await db.runAsync(
    `INSERT INTO programs (id, position, name, goal, alt_program_id)
     VALUES (?, (SELECT COALESCE(MAX(position), -1) + 1 FROM programs), ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, goal = excluded.goal, alt_program_id = excluded.alt_program_id`,
    [p.id, p.name, p.goal ?? null, p.altId ?? null],
  );
  await db.runAsync('DELETE FROM program_blocks WHERE program_id = ?', [p.id]);
  await db.runAsync('DELETE FROM program_exercises WHERE program_id = ?', [p.id]);

  for (const [position, b] of p.blocks.entries()) {
    const { lastInsertRowId } = await db.runAsync(
      'INSERT INTO program_blocks (program_id, position, type, times) VALUES (?, ?, ?, ?)',
      [p.id, position, b.type, b.type === 'repeat' ? b.times : 1],
    );
    await insertMany<ProgramStepEntity>(
      db,
      'program_steps',
      ['block_id', 'position', 'kind', 'duration_s', 'distance_m', 'pace_min_s', 'pace_max_s', 'note'],
      (b.type === 'repeat' ? b.steps : [b]).map((s, i) => ({
        block_id: lastInsertRowId,
        position: i,
        kind: s.kind,
        duration_s: s.dur,
        distance_m: s.meters ?? null,
        pace_min_s: s.paceMin ?? null,
        pace_max_s: s.paceMax ?? null,
        note: s.note ?? null,
      })),
    );
  }
  await insertMany<ProgramExerciseEntity>(
    db,
    'program_exercises',
    ['program_id', 'position', 'description'],
    (p.after ?? []).map((description, position) => ({ program_id: p.id, position, description })),
  );
}

export async function deleteProgram(db: SqlExecutor, id: string) {
  await db.runAsync('DELETE FROM programs WHERE id = ?', [id]);
}

export async function replacePrograms(db: SqlExecutor, programs: Program[]) {
  await db.runAsync('DELETE FROM programs', []);
  const ids = new Set(programs.map((p) => p.id));
  // Une ancienne sauvegarde peut citer un programme de remplacement supprimé depuis
  for (const p of programs) await saveProgram(db, { ...p, altId: p.altId && ids.has(p.altId) ? p.altId : undefined });
}
