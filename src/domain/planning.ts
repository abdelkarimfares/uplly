// Séances prévues dans le calendrier
import { dayStart, sameDay } from './dates';
import { Session } from './session';

/** Séance prévue dans le calendrier. Pas encore enregistrée par data/store.ts. */
export type Planned = { id: string; programId: string; at: number };

/** Séances à faire, à partir d'aujourd'hui. Une séance du jour déjà courue disparaît. */
export const upcoming = (planned: Planned[], sessions: Session[], now: number) =>
  planned
    .filter((p) => p.at >= dayStart(now) && !sessions.some((x) => x.programId === p.programId && sameDay(x.startedAt, p.at)))
    .sort((a, b) => a.at - b.at);
