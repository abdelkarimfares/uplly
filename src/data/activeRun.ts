// Sauvegarde de la course en cours, pour la reprendre si l'app se ferme
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Run } from '../domain';

const KEY = 'allure.activeRun'; // ne pas renommer

export const saveActiveRun = (r: Run) => { AsyncStorage.setItem(KEY, JSON.stringify(r)).catch(() => {}); };
export const clearActiveRun = () => AsyncStorage.removeItem(KEY).catch(() => {});
export async function loadActiveRun(): Promise<Run | null> {
  try {
    const s = await AsyncStorage.getItem(KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}
