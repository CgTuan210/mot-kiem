import type Phaser from 'phaser';
import { PIXEL_EFFECTS, type PixelEffectId } from './pixel-effects';
import type { Projectile, ProjectileKind } from './types';

interface ProjFxCfg {
  fx: PixelEffectId;
  scale: number;
  tint: number;
  loopSlice?: readonly [number, number];
}

const PROJ_FX: Record<ProjectileKind, ProjFxCfg> = {
  moonwave:   { fx: 'skill-moon-wave',    scale: 1.05, tint: 0x74c0fc, loopSlice: [0.22, 0.72] },
  kiwave:     { fx: 'skill-dragon-lance', scale: 0.78, tint: 0x63e6be, loopSlice: [0.20, 0.72] },
  bloodwave:  { fx: 'skill-moon-wave',    scale: 1.18, tint: 0xff5a5f, loopSlice: [0.22, 0.72] },
  ironwave:   { fx: 'skill-moon-wave',    scale: 1.05, tint: 0xdce4eb, loopSlice: [0.22, 0.72] },
  purplewave: { fx: 'skill-moon-wave',    scale: 1.12, tint: 0xc084fc, loopSlice: [0.22, 0.72] },
  quake:      { fx: 'skill-quake',        scale: 0.65, tint: 0xffa94d, loopSlice: [0.20, 0.75] },
  lavawave:   { fx: 'proj-fireball',      scale: 1.15, tint: 0xff922b },
  ember:      { fx: 'proj-fireball',      scale: 0.85, tint: 0xffa94d },
  darkorb:    { fx: 'proj-void-orb',      scale: 0.95, tint: 0xda77f2 },
  shadowdart: { fx: 'proj-void-orb',      scale: 0.75, tint: 0xb197fc },
  bolt:       { fx: 'proj-arrow',         scale: 0.95, tint: 0xffe066 },
};

export function showProjectileArt(sprite: Phaser.GameObjects.Sprite, pr: Projectile, offsetY = 0, time = 0) {
  const cfg = PROJ_FX[pr.kind];
  const def = PIXEL_EFFECTS[cfg.fx];
  let frame: number;
  if (cfg.loopSlice) {
    const lo = Math.floor(def.frames * cfg.loopSlice[0]);
    const hi = Math.max(lo + 1, Math.floor(def.frames * cfg.loopSlice[1]));
    const span = hi - lo;
    frame = lo + (Math.floor((time * 14 + pr.id * 1.7)) % span);
  } else {
    frame = Math.floor((time * 16 + pr.id * 1.3)) % def.frames;
  }
  if (sprite.texture.key !== cfg.fx) {
    sprite.setTexture(cfg.fx, frame).setOrigin(def.x / def.width, def.y / def.height);
  } else if (Number(sprite.frame.name) !== frame) {
    sprite.setFrame(frame);
  }
  const dir = pr.vx < 0 ? -1 : 1;
  sprite
    .setVisible(true)
    .setPosition(pr.x, pr.y + offsetY + 2)
    .setFlipX(false)
    .setScale(dir * cfg.scale, cfg.scale)
    .setTint(pr.reflected ? 0x5ef2ff : pr.unblockable ? 0xff4d4f : cfg.tint);
}

