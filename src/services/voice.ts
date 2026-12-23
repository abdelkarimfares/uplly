// Annonces vocales, si elles sont activées dans les réglages
import * as Speech from 'expo-speech';
import { getData } from '../data/store';

export function say(text: string) {
  if (!getData().settings.voice) return;
  try {
    Speech.speak(text, { language: 'fr-FR', rate: 1.0 });
  } catch {}
}
export const hush = () => { Speech.stop().catch(() => {}); };
