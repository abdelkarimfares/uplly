// GPS du téléphone, y compris écran verrouillé
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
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
    const bg = await Location.requestBackgroundPermissionsAsync();
    return bg.status === 'granted' ? 'always' : 'foreground';
  } catch {
    return 'foreground';
  }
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
