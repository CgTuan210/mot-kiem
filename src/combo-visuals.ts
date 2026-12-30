import { CONTACT_PHASE } from './figure-motion';
import { comboChain, groundComboStep, type ComboMotion, type ComboRoute } from './combos';
import type { EnemyKind, GameEvent, SlashKind, WeaponId } from './types';
import { WEAPONS } from './weapons';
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
  cut:    { effect: 'sword-slash',  windup: 'windup_low',  angle: 5,  scale: 1.18, lean: 2, crouch: 0, handX: 7,  handY: 5,  bladeAngle: 0.24, offHandAngle: -2.9, stride: 6 },
  rise:   { effect: 'uppercut',     windup: 'windup_low',  angle: 0,  scale: 0.92, lean: 1, crouch: -2, handX: 6, handY: 1,  bladeAngle: -0.9, offHandAngle: 2.45, stride: 6 },
  cleave: { effect: 'heavy-cleave', windup: 'windup_high', angle: 0,  scale: 1.08, lean: 5, crouch: 2, handX: 8,  handY: 5,  bladeAngle: 0.72, offHandAngle: 1.9, stride: 9 },
  thrust: { effect: 'thrust',       windup: 'windup_low',  angle: 0,  scale: 0.99, lean: 4, crouch: 1, handX: 10, handY: 4,  bladeAngle: -0.06, offHandAngle: -2.9, stride: 10 },
  cross:  { effect: 'double-slash', windup: 'windup_low',  angle: 0,  scale: 1.16, lean: 2, crouch: 1, handX: 7,  handY: 4,  bladeAngle: 0.48, offHandAngle: -0.65, stride: 7 },
  sweep:  { effect: 'spear-sweep',  windup: 'windup_low',  angle: 0,  scale: 0.94, lean: 2, crouch: 3, handX: 8,  handY: 10, bladeAngle: 0.05, offHandAngle: 2.82, stride: 9 },
  drop:   { effect: 'ground-slam',  windup: 'windup_high', angle: 0,  scale: 0.62, lean: 3, crouch: 4, handX: 8,  handY: 1,  bladeAngle: 1.16, offHandAngle: 2.9, stride: 8 },
};


export function resolveWeaponSkillFx(
  weapon: WeaponId,
  kind: SlashKind,
  route: ComboRoute = 'standard'
): PixelEffectId {
  const step = groundComboStep(kind);
  if (step) return COMBO_ART[comboChain(weapon, route)[step - 1].motion].effect;
  switch (kind) {
    case 'air':
    case 'air2':
      return 'air-crescent';
    case 'airPlunge':
      return 'ground-slam';
    case 'dashThrust':
      return 'thrust';
    case 'execute':
      return 'hero-execute';
    case 'parryCounter':
      if (weapon === 'greatsword' || weapon === 'hammer') return 'heavy-cleave';
      if (weapon === 'dualblades' || weapon === 'scythe') return 'double-slash';
      return 'thrust';
    case 'charge':
      if (weapon === 'spear') return 'skill-dragon-lance';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-armor-break';
      if (weapon === 'dualblades') return 'double-slash';
      if (weapon === 'scythe') return 'skill-scythe-reap';
      return 'heavy-cleave';
    case 'skill1':
      if (weapon === 'sword') return 'skill-moon-wave';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-armor-break';
      if (weapon === 'dualblades') return 'skill-phantom-dash';
      if (weapon === 'spear') return 'skill-spear-flurry';
      if (weapon === 'bloodblade') return 'skill-blood-ritual';
      return 'skill-scythe-reap';
    case 'skill2':
      if (weapon === 'sword') return 'skill-sword-combo';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-quake';
      if (weapon === 'dualblades') return 'skill-shadow-detonate';
      if (weapon === 'spear') return 'spin-slash';
      if (weapon === 'bloodblade') return 'skill-blood-drain';
      return 'spin-slash';
    case 'ulti':
      if (weapon === 'sword') return 'skill-sky-slash';
      if (weapon === 'greatsword') return 'skill-cataclysm-slam';
      if (weapon === 'hammer') return 'skill-thunder-slam';
      if (weapon === 'dualblades') return 'skill-death-moon';
      if (weapon === 'spear') return 'skill-dragon-lance';
      if (weapon === 'bloodblade') return 'skill-blood-moon';
      return 'skill-death-moon';
    default:
      return weapon === 'spear' ? 'thrust' : 'sword-slash';
  }
}

export function slashArt(weapon: WeaponId, kind: SlashKind, route: ComboRoute, dir: number) {
    let scale = 1.24 * WEAPONS[weapon].slashScale;
    const effect = resolveWeaponSkillFx(weapon, kind, route);
    let angle = kind === 'air' ? 18 * dir : kind === 'air2' ? -22 * dir : 0;
    const step = groundComboStep(kind);

    if (step) {
      const art = COMBO_ART[comboChain(weapon, route)[step - 1].motion];
      scale *= art.scale * (step === 3 ? 1.08 : 1);
      angle = art.angle * dir;
    } else if (kind === 'airPlunge') {
      scale = 1.08;
      angle = 0;
    } else if (kind === 'execute') {
      scale = 1.28 * WEAPONS[weapon].slashScale;
      angle = 0;
    } else if (kind === 'parryCounter') {
      scale *= 1.32;
      angle = 0;
    } else if (kind === 'dashThrust') {
      scale *= 1.22;
      angle = 0;
    } else if (kind === 'charge') {
      scale *= effect.startsWith('skill-') ? 0.96 : 1.25;
      angle = 0;
    } else if (kind === 'skill1') {
      scale *= effect === 'skill-shadow-detonate' ? 0.84 : effect.startsWith('skill-') ? 1.04 : 1.24;
      angle = 0;
    } else if (kind === 'skill2') {
      scale *= effect === 'skill-shadow-detonate' ? 0.9 : effect.startsWith('skill-') ? 1.08 : 1.24;
      angle = 0;
    } else if (kind === 'ulti') {
      scale *= effect === 'skill-thunder-slam' || effect === 'skill-quake' || effect === 'skill-cataclysm-slam' ? 1.08 : effect.startsWith('skill-') ? 1.2 : 1.38;
      angle = 0;
    }

    return { effect, scale, angle, step };
}

export function attackKind(event: GameEvent): SlashKind | undefined {
  switch (event.type) {
    case 'slash': return event.slashKind ?? 'combo1';
    case 'skill1': case 'skill2': case 'ulti': case 'execute': return event.type;
  }
}

export interface AttackAnimation {
  motion: ComboMotion;
  kind: SlashKind;
  repeats: number;
  face: -1 | 1;
  startedAt: number;
  duration: number;
}

const MOTION_KEYS: Record<ComboMotion, readonly [number, number, number]> = {
  cut: [-64, 58, 8],
  rise: [40, -104, -16],
  cleave: [-115, 88, 18],
  thrust: [-17, 7, 5],
  cross: [-80, 76, -25],
  sweep: [-42, 103, 14],
  drop: [-132, 108, 26],
};

export function startAttack(weapon: WeaponId, kind: SlashKind, route: ComboRoute, face: -1 | 1, time: number, actionTime: number, contact = false): AttackAnimation {
  const beat = groundComboStep(kind);
  const effect = beat ? undefined : slashArt(weapon, kind, route, 1).effect;
  const thrust = effect === 'thrust' || effect === 'skill-dragon-lance' || effect === 'skill-spear-flurry' || (weapon === 'spear' && kind === 'skill1');
  const drop = effect === 'ground-slam' || effect === 'skill-quake' || effect === 'skill-thunder-slam' || effect === 'skill-cataclysm-slam';
  const motion: ComboMotion = beat ? comboChain(weapon, route)[beat - 1].motion
    : thrust ? 'thrust' : drop ? 'drop'
      : effect === 'heavy-cleave' || effect === 'skill-armor-break' ? 'cleave'
        : effect === 'double-slash' || effect === 'dagger-flurry' || effect === 'skill-phantom-dash' || effect === 'skill-death-moon' ? 'cross'
          : effect === 'spin-slash' || effect === 'skill-scythe-reap' ? 'sweep' : kind === 'air2' ? 'rise' : 'cut';
  const repeats = kind === 'skill1' && weapon === 'spear' ? 4
    : kind === 'skill2' && weapon === 'sword' ? 3
      : kind === 'ulti' && (weapon === 'dualblades' || weapon === 'scythe') ? 4 : 1;
  const duration = Math.max(.18, actionTime + .06, repeats * .085);
  // Cast projectiles spawn in the activation tick and the casting hand leads their release.
  const release = contact || (kind === 'skill1' && weapon === 'sword') || (drop && kind !== 'airPlunge') ||
    (kind === 'ulti' && weapon !== 'dualblades');
  return { motion, kind, repeats, face, startedAt: time - duration / repeats * (release ? CONTACT_PHASE : .11), duration };
}

export function attackPhase(attack: AttackAnimation, now: number) {
  const elapsed = Math.max(0, (now - attack.startedAt) / attack.duration);
  return elapsed >= 1 ? 1 : (elapsed * attack.repeats) % 1;
}

export function attackMotion(attack: AttackAnimation, now: number): ComboMotion {
  if (attack.motion === 'cross' && attack.repeats > 1 &&
      Math.floor((now - attack.startedAt) * attack.repeats / attack.duration) % 2 === 1) return 'rise';
  return attack.motion;
}

export function attackPose(attack: AttackAnimation, now: number) {
  const phase = attackPhase(attack, now);
  const motion = attackMotion(attack, now);
  const [wind, strike, follow] = MOTION_KEYS[motion];
  // Fast impact, with a distinct windup and a longer recovery.
  const swing = phase < 0.19 ? wind * (phase / 0.19)
    : phase < 0.47 ? wind + (strike - wind) * (1 - (1 - (phase - 0.19) / 0.28) ** 2)
      : phase < 0.7 ? strike + (follow - strike) * (phase - 0.47) / 0.23
        : follow * (1 - phase) / 0.3;
  const impact = Math.sin(Math.PI * phase);
  return {
    blade: swing,
    offhand: motion === 'cross' ? -swing * 1.15 : -swing * 0.74,
    lean: swing * 0.16 + (motion === 'thrust' ? 15 * impact : 0),
    stretch: 1 - impact * (motion === 'drop' || motion === 'sweep' ? 0.13 : 0.07),
  };
}

export const ENEMY_ATTACK_ART: Record<EnemyKind, readonly [PixelEffectId, number]> = {
  grunt: ['sword-slash', 0.64],
  archer: ['thrust', 0.46],
  shield: ['spear-sweep', 0.6],
  dasher: ['thrust', 0.69],
  brute: ['heavy-cleave', 0.79],
  mage: ['rune-zap', 0.62],
  assassin: ['dagger-flurry', 0.66],
  warden: ['rune-ember', 0.6],
  frostWolf: ['double-slash', 0.47],
  iceSeer: ['ice-spikes', 0.35],
  flyer: ['uppercut', 0.43],
};
