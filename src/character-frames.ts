import type Phaser from 'phaser';
import data from './character-motion-data.json';
import type { FigureMotion } from './figure-motion';
import type { SkinId, WeaponId } from './types';

type Image = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
type Socket = readonly [number, number];
type Frame = string | readonly [page: string, main: Socket, off: Socket, angle: number, offAngle: number];

export const weaponPoseProfiles: Record<WeaponId, 'single' | 'dual' | 'heavy' | 'pole'> = {
  sword: 'single', bloodblade: 'single', dualblades: 'dual', greatsword: 'heavy', hammer: 'heavy',
  spear: 'pole', scythe: 'pole',
};
type Actor = { height: number; width: number; floor: number; frames: Record<string, Frame> };

const actors = data.actors as unknown as Record<string, Actor>;
const active = new WeakMap<Image, { id: string; pose: string }>();
const keyFor = (page: string) => `character-motion-${page}`;
const STRIKES = new Set<FigureMotion>(['cut','rise','cleave','thrust','cross','sweep','drop']);

export function preloadCharacterFrames(scene: Phaser.Scene) {
  const root = new URL('art/character-motion/', document.baseURI);
  scene.load.atlas('forged-weapons', new URL('weapons.webp', root).href, new URL('weapons.json', root).href);
  for (const page of data.pages) {
    scene.load.atlas(keyFor(page), new URL(`${page}.webp`, root).href, new URL(`${page}.json`, root).href);
  }
}

export function currentCharacterPose(image: Image, id?: string) {
  const current = active.get(image);
  return id && current?.id !== id ? undefined : current?.pose;
}

export function characterFrameHeight(image: Image, id: string) {
  return currentCharacterPose(image, id) ? actors[id].height : image.height;
}

export function applyCharacterFrame(image: Image, id: string, pose: string) {
  const asset = actors[id];
  const frame = asset?.frames[pose];
  if (!frame) return;
  const texture = keyFor(typeof frame === 'string' ? frame : frame[0]);
  const name = `${id}/${pose}`;
  if (image.texture.key !== texture || image.frame.name !== name) {
    image.setTexture(texture, name).setOrigin(.5, asset.floor / image.height);
  }
  active.set(image, { id, pose });
  return asset.height;
}

function strikeFrame(phase: number) {
  const keys = data.strikePhases;
  let ix = 0;
  while (ix + 1 < keys.length && phase >= (keys[ix] + keys[ix + 1]) * .5) ix++;
  return ix;
}

export function heroFrame(skin: SkinId, weapon: WeaponId, face: -1 | 1, motion: FigureMotion, phase: number) {
  const id = `rig-${skin}`;
  const profile = weaponPoseProfiles[weapon];
  const pose = motion === 'walk' ? `${weapon}/walk${Math.min(5, Math.max(0, Math.floor(phase * 6)))}`
    : motion === 'idle' ? `${weapon}/idle`
      : STRIKES.has(motion) ? `${profile}/${motion}/${strikeFrame(phase)}`
        : motion === 'hurt' ? `${profile}/hurt${phase < .28 ? 0 : phase < .68 ? 1 : 2}`
          : `${profile}/${motion}`;
  const key = `${face}/${pose}`;
  const [, main, off, angle, offAngle] = actors[id].frames[key] as Exclude<Frame, string>;
  return { id, key, main, off, angle, offAngle, height: actors[id].height };
}
