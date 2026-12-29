// Presentation only. Never changes potion inventory, cooldown, damage or energy.
import { tonicHudState } from './controls';

export const POTION_IDS = ['heal', 'energy', 'buff_dmg'] as const;
export type PotionId = typeof POTION_IDS[number];

// Match the existing combat-art multiplier (logical native pixels).
// HUD and potion FX share this base factor; camera zoom is applied by Phaser.
export const V5_FIGHT_ART_SCALE = 1.13;
export const POTION_ART = {
  iconSize: 32, frameWidth: 64, frameHeight: 64, frameCount: 8,
  fps: 12, repeat: 0, pivot: [32, 32], scale: V5_FIGHT_ART_SCALE,
} as const;

export const potionIconKey = (id: PotionId) => `potion_${id}`;
export const potionFxKey = (id: PotionId) => `fx_potion_${id}`;
export const potionAnimKey = (id: PotionId) => `${potionFxKey(id)}-once`;

// This checkout only has the legacy tonic inventory. It is the heal count.
// The other two types must not borrow or consume the heal inventory.
export function potionHudState(id: PotionId, tonic: number, cooldown: number, training: boolean) {
  const count = id === 'heal' ? tonic : 0;
  const state = tonicHudState(count, id === 'heal' ? cooldown : 0, training);
  return { ...state, label: `x${count}`, icon: potionIconKey(id) };
}
