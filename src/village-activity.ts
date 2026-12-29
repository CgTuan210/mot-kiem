import type { ActorPose } from './actor-motion';
import { stopPosition, type VillageStop } from './village';

export function villageActivity(stop: VillageStop, time: number, index: number): { x: number; face?: -1 | 1; pose: ActorPose } {
  const social = time % 12;
  if ((stop.id === 'skills' || stop.id === 'courier') && social > 3.2 && social < 8.7) {
    const mentor = stop.id === 'skills';
    const speaks = mentor ? social < 5.7 : social >= 5.7;
    return { x: mentor ? 427 : 468, face: mentor ? 1 : -1,
      pose: speaks ? Math.floor(time * 3) % 2 ? 'talk0' : 'talk1' : 'idle' };
  }
  if (stop.id === 'forge') {
    const cycle = time % 2.8;
    return { x: stop.x, face: 1, pose: cycle > 2.42 ? 'work0' : cycle < .24 ? 'work1' : 'idle' };
  }
  const cycle = (time + index * 1.3) % 6.5;
  const works = stop.id === 'merchant' || stop.id === 'herbalist' || stop.id === 'shrine' || stop.id === 'man' || stop.id === 'lai';
  if (works && cycle < 3.2) return { x: stop.x, face: 1, pose: Math.floor(cycle * 4) % 2 ? 'work0' : 'work1' };
  return { x: stopPosition(stop, time, index), pose: 'idle' };
}

export function sparringActivity(time: number) {
  const beat = Math.floor(time / 2.6);
  const phase = time % 2.6;
  const poses: [ActorPose, ActorPose] = ['idle', 'idle'];
  const step: [number, number] = [0, 0];
  const attack = beat % 2;
  const defend = 1 - attack;
  if (phase > .45 && phase < 1.5) {
    const contact = phase >= .98;
    poses[attack] = contact ? phase < 1.22 ? 'cut' : 'work1' : 'ready';
    poses[defend] = contact ? 'hurt' : 'ready';
    step[attack] = contact ? 12 : 3;
    step[defend] = contact ? -3 : 7;
  } else if (phase >= 1.5 && phase < 1.95) {
    poses[0] = poses[1] = Math.floor(time * 8) % 2 ? 'walk0' : 'walk1';
  }
  return { poses, step, beat, contact: phase >= .98 && phase < 1.22 };
}
