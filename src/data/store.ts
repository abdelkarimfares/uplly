// État en mémoire affiché par les écrans. Chaque modification est d'abord écrite en base,
// puis publiée : si l'écriture échoue, la promesse est rejetée et l'écran garde l'ancien état.
import { useEffect, useState } from 'react';
import { storage } from '.';
import { Backup, DEFAULT_GOALS, DEFAULT_SETTINGS, Goals, Program, Session, Settings } from '../domain';

type Data = {
  programs: Program[]; sessions: Session[]; goals: Goals; settings: Settings;
  ready: boolean;
  failed: boolean; // lecture impossible : l'app le dit au lieu d'afficher des données vides
};

let data: Data = { programs: [], sessions: [], goals: DEFAULT_GOALS, settings: DEFAULT_SETTINGS, ready: false, failed: false };
const subs = new Set<() => void>();
const update = (patch: Partial<Data>) => {
  data = { ...data, ...patch };
  subs.forEach((f) => f());
};

export const getData = () => data;

export async function loadAll() {
  try {
    update({ ...(await storage.loadAll()), ready: true, failed: false });
  } catch (e) {
    console.warn('Données non lues', e);
    update({ ready: true, failed: true });
  }
}

export async function saveProgram(p: Program) {
  await storage.saveProgram(p);
  update({ programs: data.programs.some((x) => x.id === p.id) ? data.programs.map((x) => (x.id === p.id ? p : x)) : [...data.programs, p] });
}
export async function deleteProgram(id: string) {
  await storage.deleteProgram(id);
  // Même effet que ON DELETE SET NULL en base
  update({ programs: data.programs.filter((p) => p.id !== id).map((p) => (p.altId === id ? { ...p, altId: undefined } : p)) });
}
/** La séance est déjà en base (voir finish dans services/tracker.ts) */
export const publishSession = (s: Session) =>
  update({ sessions: [s, ...data.sessions.filter((x) => x.id !== s.id)].sort((a, b) => b.startedAt - a.startedAt) });
export async function deleteSession(id: string) {
  await storage.deleteSession(id);
  update({ sessions: data.sessions.filter((s) => s.id !== id) });
}
export async function setGoals(goals: Goals) {
  await storage.saveGoals(goals);
  update({ goals });
}
export async function setSettings(settings: Settings) {
  await storage.saveSettings(settings);
  update({ settings });
}

export const exportBackup = () => storage.exportBackup();
export async function restoreBackup(b: Pick<Backup, 'programs' | 'sessions'> & Partial<Backup>) {
  await storage.restoreBackup(b);
  await loadAll();
}

export function useData() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  return data;
}
