import type Phaser from 'phaser';
import type { BossMoveDef } from './bosses';
import type { EnemyKind, Phase } from './types';

const atlases = {
  enemy: { height: 72, bottom: 15 },
  boss: { height: 96, bottom: 22 },
  village: { height: 52, bottom: 13 },
} as const;

type ActorGroup = keyof typeof atlases;
export type ActorPose = 'idle' | 'ready' | 'high' | 'aim' | 'cast' | 'cut' | 'upper' | 'slam' | 'thrust' | 'follow'
  | 'recover' | 'hurt' | 'stagger' | 'walk0' | 'walk1' | 'work0' | 'work1' | 'talk0' | 'talk1';

export function preloadActorMotion(scene: Phaser.Scene, directory: URL) {
  for (const group of Object.keys(atlases)) {
    const key = `${group}-poses`;
    scene.load.atlas(key, new URL(`${key}.webp`, directory).href, new URL(`${key}.json`, directory).href);
  }
}

export function showMotionActor(
  actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, group: ActorGroup, id: string,
  face: -1 | 1, pose: ActorPose, height: number,
) {
  const texture = `${group}-poses`;
  const frame = `${id}:${face}:${pose}`;
  if (actor.texture.key !== texture || actor.frame.name !== frame) actor.setTexture(texture, frame);
  const { height: figureHeight, bottom } = atlases[group];
  return actor.setOrigin(.5, 1 - bottom / actor.height).setScale(height / figureHeight).setFlipX(false).setAngle(0);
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
