import { comboChain, type ComboMotion, type ComboStep } from './combos';
import { EXECUTE_RANGE, FLOOR, getNearestTargetX, type Game } from './logic';
import type { Input, WeaponId } from './types';

interface GroundWindup {
  motion: ComboMotion;
  face: -1 | 1;
  move: Input['move'];
  length: number;
  remaining: number;
}

const pending = new WeakMap<Game, GroundWindup>();

const WINDUP: Record<WeaponId, number> = {
  sword: .068, greatsword: .11, dualblades: .047, spear: .072, bloodblade: .076, scythe: .086, hammer: .12,
};

export function cancelGroundWindup(game: Game) {
  pending.delete(game);
}

export function groundWindupPose(game: Game) {
  const action = pending.get(game);
  if (!action) return;
  return {
    motion: action.motion,
    face: action.face,
    phase: .18 + .165 * (1 - action.remaining / action.length),
  };
}

/** Briefly queue a normal ground attack before passing it to the simulation. */
export function advanceGroundWindup(game: Game, input: Input, dt: number): boolean {
  const { p } = game;
  const existing = pending.get(game);
  const grounded = p.y >= FLOOR - 4 || p.onPlatform;
  const validStage = game.state === 'play' || game.state === 'gate' || game.state === 'stageClear';
  const readySkill = (input.ulti && p.charge >= 3) || (input.skill1 && p.skill1Cd <= dt) || (input.skill2 && p.skill2Cd <= dt);
  const changedAction = input.block || input.dash || input.jump || input.chargeRelease || readySkill;
  const interrupted = !validStage || p.stunT > 0 || !grounded || p.ultiT > 0 || p.dashT > 0 || changedAction;
  if (interrupted) {
    pending.delete(game);
    if (existing && !input.jump && !input.dash && p.riposteT <= 0) input.slash = false;
    return false;
  }

  if (existing) {
    existing.remaining = Math.max(0, existing.remaining - dt);
    if (existing.remaining > 0) {
      input.slash = false;
      return false;
    }
    pending.delete(game);
    input.move = existing.move;
    input.slash = true;
    return true;
  }

  if (!input.slash || p.slashCd > dt || p.riposteT > 0) return false;
  const canExecuteBoss = game.bossActive && game.b.canExecute && game.b.hp > 0 &&
    Math.abs(game.b.x - p.x) <= EXECUTE_RANGE;
  const executeCandidate = canExecuteBoss ||
    game.enemies.some(e => e.canExecute && e.hp > 0 && Math.abs(e.x - p.x) <= EXECUTE_RANGE);
  if (executeCandidate) return false;

  const hasTarget = game.bossActive || game.enemies.some(e => e.hp > 0) || game.totems.some(t => t.hp > 0);
  const face = !hasTarget && input.move ? input.move : getNearestTargetX(game) >= p.x ? 1 : -1;
  const beat = ((p.comboStep % 3) + 1) as ComboStep;
  const route = beat === 1 ? input.move === face ? 'advance' : 'standard' : p.comboRoute;
  const length = WINDUP[game.weaponId] + (beat === 3 ? .018 : 0);
  // A tap inside the combo window keeps its route through the windup.
  if (p.comboStep) p.comboWindowT = Math.max(p.comboWindowT, length + .042);
  const motion = comboChain(game.weaponId, route)[beat - 1].motion;
  pending.set(game, { motion, face, move: input.move, length, remaining: length });
  input.slash = false;
  return false;
}
