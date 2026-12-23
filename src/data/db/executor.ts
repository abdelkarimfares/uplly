// Le strict nécessaire de l'API expo-sqlite. Les repositories ne dépendent que de ce type,
// ce qui permet de les tester avec node:sqlite.
export type SqlValue = string | number | null;

export type SqlExecutor = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
};

export type Transaction = <T>(work: (db: SqlExecutor) => Promise<T>) => Promise<T>;

export async function inTransaction<T>(db: SqlExecutor, work: (db: SqlExecutor) => Promise<T>): Promise<T> {
  await db.execAsync('BEGIN IMMEDIATE');
  try {
    const result = await work(db);
    await db.execAsync('COMMIT');
    return result;
  } catch (e) {
    await db.execAsync('ROLLBACK').catch(() => {}); // garder l'erreur d'origine
    throw e;
  }
}

// La connexion est partagée : sans file d'attente, deux transactions simultanées se mélangeraient.
export function createTransactionQueue(open: () => Promise<SqlExecutor>): Transaction {
  let tail: Promise<unknown> = Promise.resolve();
  return (work) => {
    const job = tail.then(async () => inTransaction(await open(), work));
    tail = job.catch(() => {});
    return job;
  };
}

const MAX_PARAMS = 900; // sous la limite historique de SQLite (999)

// Insertion par lots typée : les colonnes sont les clés de l'entité.
export async function insertMany<Row extends Record<string, SqlValue>>(
  db: SqlExecutor,
  table: string,
  columns: readonly (keyof Row & string)[],
  rows: Row[],
) {
  const size = Math.floor(MAX_PARAMS / columns.length);
  const tuple = `(${columns.map(() => '?').join(', ')})`;
  for (let i = 0; i < rows.length; i += size) {
    const chunk = rows.slice(i, i + size);
    await db.runAsync(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => tuple).join(', ')}`,
      chunk.flatMap((r) => columns.map((c) => r[c])),
    );
  }
}
