import { transaction } from './db/connection';
import { createStorage } from './storage';

export const storage = createStorage(transaction);
