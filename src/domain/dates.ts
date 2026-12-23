// Jours et semaines, en heure locale
export function weekStart(t: number) {
  const d = new Date(t);
  const day = (d.getDay() + 6) % 7; // lundi = 0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

export const addDays = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n); // reste juste aux changements d'heure
  return d.getTime();
};
export const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
export const sameDay = (a: number, b: number) => dayStart(a) === dayStart(b);

const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
export const longDate = (t: number) => cap(new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));
export const shortDay = (t: number) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '');
export const hour = (t: number) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export const dayMonth = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** « aujourd'hui », « demain », sinon « samedi » ou « samedi 9 janvier » au-delà d'une semaine */
export function relDay(t: number, now: number) {
  if (sameDay(t, now)) return 'aujourd’hui';
  if (sameDay(t, addDays(now, 1))) return 'demain';
  if (sameDay(t, addDays(now, -1))) return 'hier';
  const near = t > now && dayStart(t) < addDays(dayStart(now), 7);
  return new Date(t).toLocaleDateString('fr-FR', near ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
}
