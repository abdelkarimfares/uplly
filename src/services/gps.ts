// GPS du téléphone, y compris écran verrouillé
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { GpsPoint } from '../domain';

export const TASK = 'allure-location'; // ne pas renommer

/** À appeler au chargement du module, pour qu'iOS puisse livrer les positions en arrière-plan */
export function onGps(handler: (points: GpsPoint[]) => Promise<void> | void) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
    if (error || !data) return;
    await handler(data.locations.map((l) => ({ lat: l.coords.latitude, lon: l.coords.longitude, t: l.timestamp, accuracy: l.coords.accuracy ?? null })));
  });
}

export async function requestPermissions(): Promise<'always' | 'foreground' | 'denied'> {
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return 'denied';
  try {
    const bg = await Location.getBackgroundPermissionsAsync();
    if (bg.granted) return 'always';
    // Android n'a pas de question pour « Toujours » : la demander ouvre les Réglages à chaque départ.
    // L'app le propose alors elle-même (bouton « Ouvrir Réglages »). iOS pose la question une fois.
    if (Platform.OS !== 'ios' || !bg.canAskAgain) return 'foreground';
    return (await Location.requestBackgroundPermissionsAsync()).granted ? 'always' : 'foreground';
  } catch {
    return 'foreground';
  }
}

/** Avant le départ : précision de la position, pour dire si le GPS est prêt. `null` si la position est refusée. */
export async function watchFix(onFix: (accuracy: number | null) => void): Promise<(() => void) | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const sub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 0 },
    (l) => onFix(l.coords.accuracy ?? null),
  );
  return () => sub.remove();
}

export async function startGps() {
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) return;
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 0,
    timeInterval: 1000,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: 'Uplly', notificationBody: 'Course en cours' },
  });
}

export async function stopGps() {
  try { await Location.stopLocationUpdatesAsync(TASK); } catch {}
}
