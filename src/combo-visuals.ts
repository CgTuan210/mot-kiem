import type { ComboMotion } from './combos';
import type { PixelEffectId } from './pixel-effects';

export const COMBO_MOTIONS = ['cut', 'rise', 'cleave', 'thrust', 'cross', 'sweep', 'drop'] as const;

interface MotionArt {
  effect: PixelEffectId;
  windup: 'windup_high' | 'windup_low';
  angle: number;
  scale: number;
  lean: number;
  crouch: number;
  handX: number;
  handY: number;
  bladeAngle: number;
  offHandAngle: number;
  stride: number;
}

export const COMBO_ART: Record<ComboMotion, MotionArt> = {
  cut:    { effect: 'sword-slash',  windup: 'windup_low',  angle: 5,  scale: 1.08, lean: 2, crouch: 0, handX: 7,  handY: 5,  bladeAngle: 0.24, offHandAngle: -2.9, stride: 6 },
  rise:   { effect: 'uppercut',     windup: 'windup_low',  angle: 0,  scale: 0.92, lean: 1, crouch: -2, handX: 6, handY: 1,  bladeAngle: -0.9, offHandAngle: 2.45, stride: 6 },
  cleave: { effect: 'heavy-cleave', windup: 'windup_high', angle: 0,  scale: 0.92, lean: 5, crouch: 2, handX: 8,  handY: 5,  bladeAngle: 0.72, offHandAngle: 1.9, stride: 9 },
  thrust: { effect: 'thrust',       windup: 'windup_low',  angle: 0,  scale: 0.99, lean: 4, crouch: 1, handX: 10, handY: 4,  bladeAngle: -0.06, offHandAngle: -2.9, stride: 10 },
  cross:  { effect: 'double-slash', windup: 'windup_low',  angle: 0,  scale: 0.95, lean: 2, crouch: 1, handX: 7,  handY: 4,  bladeAngle: 0.48, offHandAngle: -0.65, stride: 7 },
  sweep:  { effect: 'spear-sweep',  windup: 'windup_low',  angle: 0,  scale: 0.94, lean: 2, crouch: 3, handX: 8,  handY: 10, bladeAngle: 0.05, offHandAngle: 2.82, stride: 9 },
  drop:   { effect: 'ground-slam',  windup: 'windup_high', angle: 0,  scale: 0.62, lean: 3, crouch: 4, handX: 8,  handY: 1,  bladeAngle: 1.16, offHandAngle: 2.9, stride: 8 },
};
