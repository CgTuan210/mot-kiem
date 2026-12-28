import Phaser from 'phaser';
import { V5_IMAGE_IDS, V5_SLASHES, V5_SLASH_SIZE } from './art-v5-data';
export function preloadV5(scene: Phaser.Scene) {
  const art = new URL('art/', document.baseURI);
  for (const id of V5_IMAGE_IDS) scene.load.image(id, new URL(`native_png/${id}.png`, art).href);
  for (const tier of V5_SLASHES) {
    scene.load.spritesheet(`v5-slash-${tier.id}`, new URL(`fx/${tier.id}/sheet.png`, art).href, {
      frameWidth: V5_SLASH_SIZE.width, frameHeight: V5_SLASH_SIZE.height, endFrame: 23,
    });
  }
}
export function filterV5(scene: Phaser.Scene) {
  for (const id of [...V5_IMAGE_IDS, ...V5_SLASHES.map(tier => `v5-slash-${tier.id}`)]) {
    scene.textures.get(id).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}
