import AsyncStorage from '@react-native-async-storage/async-storage';
import { openDatabaseAsync } from 'expo-sqlite';
import { seedFrom } from '../legacyImport';
import { SqlExecutor, createTransactionQueue } from './executor';
import { initialize } from './migrations';

let opened: Promise<SqlExecutor> | null = null;

async function open(): Promise<SqlExecutor> {
  const db = await openDatabaseAsync('allure.db');
  try {
    await initialize(db, seedFrom((key) => AsyncStorage.getItem(key)));
    return db;
  } catch (e) {
    await db.closeAsync().catch(() => {});
    throw e;
  }
}

export const transaction = createTransactionQueue(() => {
  // Après un échec, le prochain appel retente l'ouverture
  opened ??= open().catch((e) => { opened = null; throw e; });
  return opened;
});
