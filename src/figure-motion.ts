import type { ComboMotion } from './combos';

export type FigureMotion = ComboMotion | 'idle' | 'walk' | 'guard' | 'jump' | 'dash' | 'ready' | 'hurt';

export const CONTACT_PHASE = .44;
export const TRAIL_START = .30;
export const TRAIL_END = .73;
