import type Phaser from 'phaser';
import type { BossMoveDef } from './bosses';
import type { EnemyKind, Phase } from './types';

export type ActorPose = 'idle' | 'ready' | 'high' | 'aim' | 'cast' | 'cut' | 'upper' | 'slam' | 'thrust' | 'follow'
  | 'recover' | 'hurt' | 'stagger' | 'walk0' | 'walk1' | 'work0' | 'work1' | 'talk0' | 'talk1';

const LEANS: Partial<Record<ActorPose, number>> = {
  ready: -5, high: -9, aim: -3, cast: 3, cut: 7, upper: -4, slam: 10, thrust: 9, follow: 6,
  recover: 3, hurt: -12, stagger: -8, walk0: 2, walk1: -2, work0: 3, work1: 7, talk0: 1, talk1: -2,
};

const LEFT_FACING = new Set([
  'enemy-archer', 'enemy-assassin', 'enemy-dasher', 'enemy-frostWolf', 'enemy-grunt', 'enemy-mage', 'enemy-shield',
]);

const poses = new WeakMap<Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, ActorPose>();

export function isWalkingActor(actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite) {
  const pose = poses.get(actor);
  return pose === 'walk0' || pose === 'walk1';
}

export function showMotionActor(
  actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, id: string,
  face: -1 | 1, pose: ActorPose, height: number,
) {
  // Authored sprites are a single silhouette. Keep their pixels together across every pose.
  if (actor.texture.key !== id) actor.setTexture(id);
  poses.set(actor, pose);
  const scale = height / actor.height;
  const stretch = pose === 'stagger' ? .9 : pose === 'slam' || pose === 'work1' ? .95 : 1;
  return actor.setOrigin(.5, 1).setScale(scale, scale * stretch)
    .setFlipX(LEFT_FACING.has(id) ? face > 0 : face < 0).setAngle(face * (LEANS[pose] ?? 0));
}

export const walkPose = (time: number): ActorPose => Math.floor(time * 8) % 2 ? 'walk0' : 'walk1';

interface Timing {
  phase: Phase;
  t: number;
  windupMax: number;
  hitFlash: number;
}

const drawReady = ({t, windupMax}: Timing) => t <= windupMax * .73;

export function enemyMotion(e: Timing & { kind: EnemyKind; unblockable: boolean; attackHitDone: boolean }, moving: boolean, time: number): ActorPose {
  if (e.phase === 'stagger') return 'stagger';
  if (e.hitFlash > .015) return 'hurt';
  const casting = e.kind === 'archer' || e.kind === 'mage' || e.kind === 'iceSeer' || e.kind === 'warden';
  if (e.phase === 'windup') return drawReady(e) ? casting ? 'aim' : e.unblockable ? 'high' : 'ready' : 'idle';
  if (e.phase === 'attack') {
    if (casting) return 'cast';
    if (e.kind === 'dasher' || e.kind === 'frostWolf') return 'thrust';
    if (e.attackHitDone) return 'follow';
    return e.kind === 'brute' || e.kind === 'flyer' ? 'slam' : e.kind === 'assassin' ? 'upper' : 'cut';
  }
  if (e.phase === 'recover') return 'recover';
  return moving || e.kind === 'flyer' ? walkPose(time) : 'idle';
}

export function bossMotion(b: Timing & { attackHitDone: boolean; comboLeft: number }, move: BossMoveDef, moving: boolean, time: number): ActorPose {
  if (b.phase === 'stagger') return 'stagger';
  if (b.hitFlash > .015) return 'hurt';
  if (b.phase === 'windup' || b.phase === 'feint') {
    if (b.phase === 'windup' && !drawReady(b)) return 'idle';
    return move.windupPose === 'windup_high' ? 'high' : move.windupPose === 'windup_cast' ? 'aim' : 'ready';
  }
  if (b.phase === 'attack') {
    if (move.attackPose === 'attack_cast' || move.attackPose === 'special') return 'cast';
    if (move.attackPose === 'attack_dash') return 'thrust';
    if (b.attackHitDone && b.t < move.active * .48) return 'follow';
    return move.attackPose === 'attack_heavy' ? 'slam' : b.comboLeft % 2 ? 'upper' : 'cut';
  }
  if (b.phase === 'recover') return b.t > move.recover * .64 ? 'follow' : 'recover';
  return moving ? walkPose(time) : 'idle';
}
