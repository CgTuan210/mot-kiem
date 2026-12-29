import Phaser from 'phaser';
import { preloadActorMotion } from './actor-motion';
export { drawArmedFigure as placeHeldWeapon, hideArmedFigure as hideHeldWeapon } from './articulated-figure';
import { BOSS_LIST } from './bosses';
import { ENEMIES } from './enemies';
import type { BossId, SkinId } from './types';
import { VILLAGE_STOPS } from './village';

const HERO_IDS: SkinId[] = ['knight', 'rogue', 'ironclad'];

export const heroArt = (id: SkinId) => `hero-${id}`;

export const bossArt = (id: BossId) => `boss-${id}`;

export function showActorArt(sprite: Phaser.GameObjects.Sprite, key: string, height: number) {
  const texture = key.startsWith('rig-') ? `core-${key.slice(4)}` : key;
  if (sprite.texture.key !== texture) sprite.setTexture(texture).setOrigin(0.5, 1);
  return sprite.setScale(height / sprite.height);
}

export function preloadCharacterArt(scene: Phaser.Scene) {
  const art = new URL('art/characters/', document.baseURI);
  const motion = new URL('art/motion/', document.baseURI);
  preloadActorMotion(scene, motion);
  for (const id of HERO_IDS) scene.load.image(`core-${id}`, new URL(`core-${id}.png`, motion).href);
  const villagers = VILLAGE_STOPS.map(stop => stop.art).filter(id => id.startsWith('villager-'));
  for (const id of [...HERO_IDS.map(heroArt),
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
