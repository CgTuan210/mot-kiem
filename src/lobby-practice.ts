import type { ComboRoute } from './combos';
import type { SlashKind } from './types';

const KINDS: readonly SlashKind[] = [
  'combo1', 'combo2', 'combo3', 'charge', 'air', 'air2', 'airPlunge',
  'dashThrust', 'skill1', 'skill2', 'ulti', 'parryCounter', 'execute',
];
export const PRACTICE_SEQUENCE_SIZE = 36 ** 3;
export const PRACTICE_POSE_BATCH = 3;

export interface PracticeAttackCue {
  kind: SlashKind;
  route: ComboRoute;
  face: -1 | 1;
}

// Up to three casts fit in the existing 24-character movement pose field.
export function encodePracticeAttack(sequence: number, cue: PracticeAttackCue) {
  const flags = (cue.route === 'advance' ? 1 : 0) + (cue.face < 0 ? 2 : 0);
  return `a${sequence.toString(36)}.${KINDS.indexOf(cue.kind).toString(36)}${flags}`;
}

export function decodePracticeAttacks(pose: string): PracticeAttackCue[] {
  if (!/^a[0-9a-z]{1,3}\.[0-9a-c][0-3](~a[0-9a-z]{1,3}\.[0-9a-c][0-3]){0,2}$/.test(pose)) return [];
  return pose.split('~').map(packet => {
    const kind = KINDS[parseInt(packet.charAt(packet.length - 2), 36)];
    const flags = Number(packet.charAt(packet.length - 1));
    return { kind, face: flags & 2 ? -1 : 1, route: flags & 1 ? 'advance' : 'standard' };
  });
}
