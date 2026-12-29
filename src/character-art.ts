import Phaser from 'phaser';
import { BOSS_LIST } from './bosses';
import { ENEMIES } from './enemies';
import type { BossId, SkinId } from './types';
import { VILLAGE_STOPS } from './village';

const HERO_IDS: SkinId[] = ['knight', 'rogue', 'ironclad'];

export const heroArt = (id: SkinId) => `hero-${id}`;

export const bossArt = (id: BossId) => `boss-${id}`;

export function showActorArt(sprite: Phaser.GameObjects.Sprite, key: string, height: number) {
  if (sprite.texture.key !== key) sprite.setTexture(key).setOrigin(0.5, 1);
  return sprite.setScale(height / sprite.height);
}

export function preloadCharacterArt(scene: Phaser.Scene) {
  const art = new URL('art/characters/', document.baseURI);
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

const GRIPS: Record<SkinId, readonly [number, number]> = {
  knight: [83, 103], rogue: [113, 96], ironclad: [68, 104],
};

export function placeHeldWeapon(
  weapon: Phaser.GameObjects.Image,
  body: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  hero: SkinId,
  id: import('./types').WeaponId,
  angle = 0,
  offhandAngle = -angle,
) {
  const native = id === 'scythe' || id === 'hammer';
  const key = native ? `weapon_${id}` : `held-${id}`;
  if (weapon.texture.key !== key) weapon.setTexture(key);
  const grip = id === 'scythe' ? [10 / 60, 45 / 60] : id === 'hammer' ? [11 / 46, 39 / 49]
    : id === 'dualblades' ? [0.27, 0.23] : id === 'spear' ? [0.43, 0.55] : [0.18, 0.72];
  const [gx, gy] = GRIPS[hero];
  const face = body.flipX ? -1 : 1;
  const dx = (gx - body.width * 0.5) * body.scaleX * face;
  const dy = (gy - body.height) * body.scaleY;
  const cos = Math.cos(body.rotation), sin = Math.sin(body.rotation);
  const height = 144 * body.scaleY;
  const size = height * (id === 'spear' ? 1.06 : id === 'dualblades' ? 0.46 : native ? 0.83 : 0.75);
  weapon.setOrigin(grip[0], grip[1]).setFlipX(face === -1)
    .setPosition(body.x + dx * cos - dy * sin, body.y + dx * sin + dy * cos)
    .setAngle(body.angle + face * angle).setScale(size / Math.max(weapon.width, weapon.height))
    .setAlpha(body.alpha).setVisible(body.visible);

  let offhand = weapon.getData('offhand') as Phaser.GameObjects.Image | undefined;
  if (id !== 'dualblades' || !body.visible) {
    offhand?.setVisible(false);
    return;
  }
  if (!offhand) {
    offhand = weapon.scene.add.image(0, 0, 'held-dualblades').setDepth(weapon.depth);
    weapon.parentContainer?.addAt(offhand, weapon.parentContainer.getIndex(weapon));
    weapon.setData('offhand', offhand);
    weapon.once('destroy', () => offhand?.destroy());
  }
  const offX = (gx - (hero === 'rogue' ? 86 : 26) - body.width * 0.5) * body.scaleX * face;
  offhand.cameraFilter = weapon.cameraFilter;
  offhand.setOrigin(1 - grip[0], grip[1]).setFlipX(face === 1)
    .setPosition(body.x + offX * cos - dy * sin, body.y + offX * sin + dy * cos)
    .setAngle(body.angle + face * offhandAngle).setScale(weapon.scale)
    .setAlpha(body.alpha).setVisible(true);
}

export function hideHeldWeapon(weapon: Phaser.GameObjects.Image) {
  weapon.setVisible(false);
  const offhand = weapon.getData('offhand') as Phaser.GameObjects.Image | undefined;
  offhand?.setVisible(false);
}
