import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { DEFAULT_PROGRAMS, Goals, Program, Session, Settings } from '../domain';

type Data = { programs: Program[]; sessions: Session[]; goals: Goals; settings: Settings; ready: boolean };

let data: Data = {
  programs: DEFAULT_PROGRAMS,
  sessions: [],
  goals: { weeklyKm: 20, weeklySessions: 3, thresholdPace: 345 },
  settings: { voice: true, paceAlerts: true },
  ready: false,
};
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

// Ne pas renommer ces clés : les données des utilisateurs y sont
const KEYS = { programs: 'allure.programs', sessions: 'allure.sessions', goals: 'allure.goals', settings: 'allure.settings' } as const;

export async function loadAll() {
  try {
    const vals = await AsyncStorage.multiGet(Object.values(KEYS));
    const m = Object.fromEntries(vals);
    data = {
      programs: m[KEYS.programs] ? JSON.parse(m[KEYS.programs]!) : DEFAULT_PROGRAMS,
      sessions: m[KEYS.sessions] ? JSON.parse(m[KEYS.sessions]!) : [],
      goals: m[KEYS.goals] ? JSON.parse(m[KEYS.goals]!) : data.goals,
      settings: m[KEYS.settings] ? JSON.parse(m[KEYS.settings]!) : data.settings,
      ready: true,
    };
  } catch {
    data = { ...data, ready: true };
  }
  emit();
}

function set<K extends keyof typeof KEYS>(k: K, v: Data[K]) {
  data = { ...data, [k]: v };
  emit();
  AsyncStorage.setItem(KEYS[k], JSON.stringify(v)).catch(() => {});
}

export const getData = () => data;
export const saveProgram = (p: Program) =>
  set('programs', data.programs.some((x) => x.id === p.id) ? data.programs.map((x) => (x.id === p.id ? p : x)) : [...data.programs, p]);
export const deleteProgram = (id: string) => set('programs', data.programs.filter((p) => p.id !== id));
export const addSession = (s: Session) => set('sessions', [s, ...data.sessions].sort((a, b) => b.startedAt - a.startedAt));
export const deleteSession = (id: string) => set('sessions', data.sessions.filter((s) => s.id !== id));
export const setGoals = (g: Goals) => set('goals', g);
export const setSettings = (s: Settings) => set('settings', s);
export const replaceAll = (d: Partial<Pick<Data, 'programs' | 'sessions' | 'goals' | 'settings'>>) => {
  (Object.keys(d) as (keyof typeof KEYS)[]).forEach((k) => d[k] && set(k, d[k] as never));
};

export function useData() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  return data;
}
