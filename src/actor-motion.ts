import type Phaser from 'phaser';
import { applyCharacterFrame, currentCharacterPose } from './character-frames';
import type { BossMoveDef } from './bosses';
import { ENEMIES } from './enemies';
import type { EnemyKind, Phase } from './types';

export type ActorPose = 'idle' | 'ready' | 'high' | 'aim' | 'cast' | 'cut' | 'upper' | 'slam' | 'thrust' | 'follow'
  | 'recover' | 'hurt0' | 'hurt1' | 'hurt2' | 'stagger' | `walk${0 | 1 | 2 | 3 | 4 | 5}` | 'work0' | 'work1' | 'talk0' | 'talk1';

const LEFT_FACING = new Set([
  'enemy-archer', 'enemy-assassin', 'enemy-dasher', 'enemy-frostWolf', 'enemy-grunt', 'enemy-mage', 'enemy-shield',
]);

export function isWalkingActor(actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite) {
  return currentCharacterPose(actor)?.startsWith('walk') ?? false;
}

export function showMotionActor(
  actor: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, id: string,
  face: -1 | 1, pose: ActorPose, height: number,
) {
  const frameHeight = applyCharacterFrame(actor, id, pose);
  if (frameHeight === undefined && actor.texture.key !== id) actor.setTexture(id).setOrigin(.5, 1);
  return actor.setScale(height / (frameHeight ?? actor.height))
    .setFlipX(LEFT_FACING.has(id) ? face > 0 : face < 0).setAngle(0);
}

const WALK: ActorPose[] = ['walk0','walk1','walk2','walk3','walk4','walk5'];
export const walkPose = (time: number): ActorPose => WALK[Math.floor(time * 13) % WALK.length];

interface Timing {
  phase: Phase;
  t: number;
  windupMax: number;
  hitFlash: number;
}

const hurtPose = (flash: number): ActorPose => flash > .103 ? 'hurt0' : flash > .058 ? 'hurt1' : 'hurt2';
const drawReady = ({t, windupMax}: Timing) => t <= windupMax * .73;

export function enemyMotion(e: Timing & { kind: EnemyKind; unblockable: boolean; attackHitDone: boolean }, moving: boolean, time: number): ActorPose {
  if (e.hitFlash > .015) return hurtPose(e.hitFlash);
  if (e.phase === 'stagger') return 'stagger';
  const casting = e.kind === 'archer' || e.kind === 'mage' || e.kind === 'iceSeer' || e.kind === 'warden';
  if (e.phase === 'windup') return drawReady(e) ? casting ? 'aim' : e.unblockable ? 'high' : 'ready' : 'idle';
  if (e.phase === 'attack') {
    if (casting) return 'cast';
    if (e.kind === 'dasher' || e.kind === 'frostWolf') return 'thrust';
    if (e.attackHitDone && e.t < ENEMIES[e.kind].atkDur * .52) return 'follow';
    return e.kind === 'brute' || e.kind === 'flyer' ? 'slam' : e.kind === 'assassin' ? 'upper' : 'cut';
  }
  if (e.phase === 'recover') return 'recover';
  return moving || e.kind === 'flyer' ? walkPose(time) : 'idle';
}

export function bossMotion(b: Timing & { attackHitDone: boolean; comboLeft: number }, move: BossMoveDef, moving: boolean, time: number): ActorPose {
  if (b.hitFlash > .015) return hurtPose(b.hitFlash);
  if (b.phase === 'stagger') return 'stagger';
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
  if (b.phase === 'recover') {
    const melee = move.attackPose !== 'attack_cast' && move.attackPose !== 'special';
    return melee && b.t > move.recover * .64 ? 'follow' : 'recover';
  }
  return moving ? walkPose(time) : 'idle';
}
