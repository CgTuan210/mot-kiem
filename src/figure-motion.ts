import type { ComboMotion } from './combos';
import type { WeaponId } from './types';

export type Point = readonly [number, number];
export type FigureMotion = ComboMotion | 'idle' | 'walk' | 'guard' | 'jump' | 'dash' | 'ready' | 'hurt';
export type Facing = -1 | 1;

export interface FigureFrame {
  hand: Point;
  tipAngle: number;
  leftFoot: Point;
  rightFoot: Point;
  brace: number;
}

type Key = readonly [at: number, x: number, y: number, angle: number, brace: number];
const STRIKES: Record<ComboMotion, readonly Key[]> = {
  cut:    [[0,-10,-91,-148,0], [.44,38,-74,-16,4], [.68,33,-53,47,7], [1,19,-54,-18,0]],
  rise:   [[0,20,-39,65,5], [.44,35,-75,-38,0], [.7,22,-110,-119,-5], [1,19,-54,-18,0]],
  cleave: [[0,-7,-118,-137,-5], [.44,40,-82,-14,6], [.7,42,-45,66,11], [1,19,-54,-18,0]],
  thrust: [[0,-13,-68,2,6], [.44,50,-66,-4,3], [.64,53,-66,-4,3], [1,22,-62,-5,0]],
  cross:  [[0,-12,-85,-132,2], [.44,40,-80,-13,5], [.66,35,-51,57,7], [1,20,-59,-19,0]],
  sweep:  [[0,-17,-48,-153,7], [.44,42,-57,-7,10], [.72,19,-47,30,10], [1,25,-60,-12,0]],
  drop:   [[0,1,-126,-142,-6], [.44,39,-88,-23,3], [.68,41,-35,72,14], [1,19,-53,-18,0]],
};

const HOLDS: Record<WeaponId, readonly [number, number, number]> = {
  sword: [23,-57,-23], bloodblade: [31,-46,16], greatsword: [14,-73,-61],
  dualblades: [25,-53,26], spear: [14,-64,-4], scythe: [24,-70,-53], hammer: [17,-62,-67],
};

// The active frame is shared with damage feedback and the hand-driven blade trail.
export const CONTACT_PHASE = 0.44;
export const TRAIL_START = 0.34;
export const TRAIL_END = 0.73;

export function supportingGrip(weapon: WeaponId): number | null {
  switch (weapon) {
    case 'greatsword': return -17;
    case 'hammer': return -22;
    case 'scythe': return 22;
    case 'spear': return 26;
    default: return null;
  }
}

function sampleKeys(keys: readonly Key[], phase: number) {
  let index = 1;
  while (index < keys.length - 1 && phase > keys[index][0]) index++;
  const [timeA, xA, yA, angleA, braceA] = keys[index - 1];
  const [timeB, xB, yB, angleB, braceB] = keys[index];
  const weight = (phase - timeA) / (timeB - timeA);
  const mix = (a: number, b: number) => a + (b - a) * weight;
  return { hand: [mix(xA, xB), mix(yA, yB)] as Point, tipAngle: mix(angleA, angleB), brace: mix(braceA, braceB) };
}

export function figureFrame(weapon: WeaponId, motion: FigureMotion, phase: number): FigureFrame {
  const [x, y, angle] = HOLDS[weapon];
  const rightFoot: Point = [-15, 0], leftFoot: Point = [16, 0];
  let frame: FigureFrame = { hand: [x,y], tipAngle: angle, rightFoot, leftFoot, brace: 0 };
  if (motion in STRIKES) {
    const main = sampleKeys(STRIKES[motion as ComboMotion], Math.max(0, Math.min(1, phase)));
    const over = phase > .72 ? Math.min(1, (phase - .72) / .28) : 0;
    const sum = Math.max(0, Math.sin(phase * Math.PI));
    const step = motion === 'thrust' ? 20 : motion === 'drop' ? 13 : 9;
    frame = {
      ...main, hand: [main.hand[0] + (x - main.hand[0]) * over, main.hand[1] + (y - main.hand[1]) * over],
      tipAngle: main.tipAngle + (angle - main.tipAngle) * over,
      rightFoot: [-15 - sum * 5, 0], leftFoot: [16 + sum * step, 0],
    };
  } else if (motion === 'walk') {
    const walk = Math.sin(phase * Math.PI * 2);
    frame = {
      ...frame, rightFoot: [-10 + walk * 20, Math.min(0, walk * 9)],
      leftFoot: [10 - walk * 20, Math.min(0, -walk * 9)],
      hand: [x + walk * (supportingGrip(weapon) === null ? 7 : 3), y - Math.abs(walk) * 2],
    };
  } else if (motion === 'guard') frame = { ...frame, hand: [27, -88], tipAngle: -71, brace: 9 };
  else if (motion === 'jump') frame = { ...frame, rightFoot: [-18, -15], leftFoot: [20, -25], hand: [x - 6, y - 9] };
  else if (motion === 'dash') frame = { ...frame, rightFoot: [-29, -19], leftFoot: [34, -6], brace: 10, hand: [x - 16, y + 9] };
  else if (motion === 'ready') frame = { ...frame, hand: [-8, -102], tipAngle: -124, brace: 4 };
  else if (motion === 'hurt') {
    const recoil = Math.max(0, 1 - phase);
    frame = { ...frame, hand: [x - recoil * 28, y - recoil * 14], tipAngle: angle - recoil * 36,
      brace: recoil * 14, rightFoot: [-15 - recoil * 16, -recoil * 3], leftFoot: [16 + recoil * 8, 0] };
  }
  return frame;
}

export function shoulderPoints(face: Facing, brace: number) {
  // Anatomical right is the near shoulder in the right-facing three-quarter.
  return { right: [-12 * face, -95 + brace] as Point, left: [14 * face, -92 + brace] as Point };
}

export function bendJoint(start: Point, end: Point, lengthA: number, lengthB: number, bend: Facing): Point {
  const dx = end[0] - start[0], dy = end[1] - start[1];
  const distance = Math.max(0.001, Math.hypot(dx, dy));
  const reach = Math.min(distance, lengthA + lengthB - 0.01);
  const along = Math.max(-lengthA, Math.min(lengthA, (lengthA ** 2 - lengthB ** 2 + reach ** 2) / (2 * reach)));
  const out = bend * Math.sqrt(Math.max(0, lengthA ** 2 - along ** 2));
  return [start[0] + (dx * along - dy * out) / distance, start[1] + (dy * along + dx * out) / distance];
}
