import type { Kind } from '../domain';

// Couleurs et styles de la nouvelle interface
export const T = {
  bg: '#FFFFFF',
  band: '#EEF0F1', // séparation entre les sections
  ink: '#15171A',
  mut: '#5D646B',
  line: '#DFE2E4',
  rail: '#CDD2D5', // ligne verticale d'une séance
  hint: '#8A9198', // texte d'attente d'un grand titre (27 px) seulement
  accent: '#C4321F',
  accentSoft: '#EBB9B1',
  good: '#22766B',
};

export const GUTTER = 20;

/** Couleur de chaque type d'étape */
export const KIND_COLOR: Record<Kind, string> = { wu: '#D98419', ez: '#2F8A7E', run: '#C4321F', stride: '#D23A24', rec: '#2B6CB0', walk: '#2B6CB0', cd: '#5F6E79' };
