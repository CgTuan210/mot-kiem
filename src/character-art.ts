import Phaser from 'phaser';
export { placeHeldWeapon, hideHeldWeapon } from './held-weapon';
import { characterFrameHeight, currentCharacterPose, preloadCharacterFrames } from './character-frames';
import { BOSS_LIST } from './bosses';
import { ENEMIES } from './enemies';
import type { BossId, SkinId } from './types';
import { VILLAGE_STOPS } from './village';

const HERO_IDS: SkinId[] = ['knight', 'rogue', 'ironclad'];

export const heroArt = (id: SkinId) => `hero-${id}`;

export const bossArt = (id: BossId) => `boss-${id}`;

export function showActorArt(sprite: Phaser.GameObjects.Sprite, key: string, height: number) {
  if (sprite.texture.key !== key && !currentCharacterPose(sprite, key)) sprite.setTexture(key).setOrigin(0.5, 1);
  return sprite.setScale(height / characterFrameHeight(sprite, key));
}

export function preloadCharacterArt(scene: Phaser.Scene) {
  const art = new URL('art/characters/', document.baseURI);
  preloadCharacterFrames(scene);
  const villagers = VILLAGE_STOPS.map(stop => stop.art).filter(id => id.startsWith('villager-'));
  for (const id of [...HERO_IDS.map(heroArt), ...HERO_IDS.map(id => `rig-${id}`),
    ...['sword', 'greatsword', 'dualblades', 'spear', 'bloodblade'].map(id => `held-${id}`), ...villagers, 'villager-wanderer', ...BOSS_LIST.map(b => bossArt(b.id)), ...Object.keys(ENEMIES).map(id => `enemy-${id}`)]) {
    scene.load.image(id, new URL(`${id}.png`, art).href);
  }
}

export function showHeroArt(sprite: Phaser.GameObjects.Sprite, id: SkinId, height: number, stretch = 1) {
  const key = heroArt(id);
  if (sprite.texture.key !== key) sprite.setTexture(key).setOrigin(0.5, 1);
  const scale = height / sprite.height;
  sprite.setScale(scale, scale * stretch);
}
