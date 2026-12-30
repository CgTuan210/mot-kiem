import type { ComboMotion } from './combos';
import type { WeaponId } from './types';

export type FigureMotion = ComboMotion | 'idle' | 'walk' | 'guard' | 'jump' | 'dash' | 'ready' | 'hurt';

export const CONTACT_PHASE = .44;
export const TRAIL_START = .34;
export const TRAIL_END = .73;

const HOLDS: Record<WeaponId, number> = {
  sword: -23, bloodblade: 16, greatsword: -61, dualblades: 26, spear: -4, scythe: -53, hammer: -67,
};

// Windup, contact, and follow-through angles share a timeline with the trail.
const STRIKES: Record<ComboMotion, readonly [number, number, number]> = {
  cut: [-132, -16, 47], rise: [65, -38, -119], cleave: [-137, -14, 66],
  thrust: [2, -4, -4], cross: [-132, -13, 57], sweep: [-147, -7, 30], drop: [-142, -23, 72],
};

export function weaponAngle(weapon: WeaponId, motion: FigureMotion, phase: number): number {
  const hold = HOLDS[weapon];
  const keys = STRIKES[motion as ComboMotion];
  if (keys) {
    const [windup, contact, follow] = keys;
    const lerp = (from: number, to: number, progress: number) => from + (to - from) * progress;
    if (phase < CONTACT_PHASE) return lerp(windup, contact, Math.max(0, phase) / CONTACT_PHASE);
    if (phase < TRAIL_END) return lerp(contact, follow, (phase - CONTACT_PHASE) / (TRAIL_END - CONTACT_PHASE));
    return lerp(follow, hold, (Math.min(1, phase) - TRAIL_END) / (1 - TRAIL_END));
  }

  switch (motion) {
    case 'guard': return -71;
    case 'ready': return -124;
    case 'hurt': return hold - 32 * Math.max(0, 1 - phase);
    case 'dash': return hold + 13;
    default: return hold;
  }
}
