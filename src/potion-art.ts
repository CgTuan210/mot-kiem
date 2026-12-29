import Phaser from 'phaser';
import { POTION_ART, POTION_IDS, potionAnimKey, potionFxKey, potionIconKey } from './potion-art-data';

export function preloadPotions(scene: Phaser.Scene) {
  const art = new URL('art/', document.baseURI);
  for (const id of POTION_IDS) {
    scene.load.image(potionIconKey(id), new URL(`potions/${potionIconKey(id)}.png`, art).href);
    scene.load.spritesheet(potionFxKey(id), new URL(`fx/potions/${potionFxKey(id)}.png`, art).href, {
      frameWidth: POTION_ART.frameWidth, frameHeight: POTION_ART.frameHeight, endFrame: POTION_ART.frameCount - 1,
    });
  }
}

export function registerPotionArt(scene: Phaser.Scene) {
  for (const id of POTION_IDS) {
    for (const key of [potionIconKey(id), potionFxKey(id)]) {
      scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const key = potionAnimKey(id);
    if (!scene.anims.exists(key)) scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(potionFxKey(id), { start: 0, end: POTION_ART.frameCount - 1 }),
      frameRate: POTION_ART.fps,
      repeat: POTION_ART.repeat,
    });
  }
}
