import type Phaser from 'phaser';
import { SPRITE_DENSITY } from './pixel-buf';
import type { Projectile } from './types';

export function showProjectileArt(sprite: Phaser.GameObjects.Sprite, pr: Projectile, offsetY = 0) {
  const frame = `proj_${pr.kind}`;
  if (sprite.frame.name !== frame) sprite.setFrame(frame);
  const scale = pr.kind === 'quake' ? 1.9
    : pr.kind === 'moonwave' || pr.kind === 'bloodwave' || pr.kind === 'kiwave' ? 1.85
      : pr.kind === 'purplewave' ? 1.65 : pr.kind === 'bolt' ? 1.35 : 1.5;
  sprite.setVisible(true).setPosition(pr.x, pr.y + offsetY + 2).setFlipX(pr.vx < 0)
    .setScale(scale / SPRITE_DENSITY)
    .setTint(pr.reflected ? 0x5ef2ff : pr.unblockable ? 0xff4d4f : 0xffffff);
}
