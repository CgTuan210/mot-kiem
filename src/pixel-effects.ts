import type Phaser from 'phaser';

// Frame sizes and ground pivots from https://github.com/patch-gg/pixelfx.
// The sheets use trimmed playback and ship with public/licenses/pixelfx.txt.
export const PIXEL_EFFECTS = {
  'sword-slash': { width: 136, height: 104, x: 44, y: 92, frames: 15, duration: 0.23 },
  'double-slash': { width: 164, height: 108, x: 44, y: 92, frames: 17, duration: 0.28 },
  'heavy-cleave': { width: 208, height: 116, x: 68, y: 96, frames: 31, duration: 0.45 },
  thrust: { width: 196, height: 76, x: 34, y: 62, frames: 17, duration: 0.24 },
  'dagger-flurry': { width: 148, height: 104, x: 36, y: 86, frames: 24, duration: 0.37 },
  'spin-slash': { width: 208, height: 104, x: 104, y: 84, frames: 19, duration: 0.34 },
  parry: { width: 200, height: 112, x: 100, y: 96, frames: 22, duration: 0.36 },
  'ice-spikes': { width: 264, height: 112, x: 24, y: 96, frames: 22, duration: 0.55 },
  'ground-slam': { width: 288, height: 208, x: 144, y: 164, frames: 37, duration: 0.62 },
} as const;

export type PixelEffectId = keyof typeof PIXEL_EFFECTS;

export function loadPixelEffects(scene: Phaser.Scene) {
  for (const [key, def] of Object.entries(PIXEL_EFFECTS)) {
    scene.load.spritesheet(key, new URL(`./assets/pixelfx/${key}.png`, import.meta.url).href, {
      frameWidth: def.width,
      frameHeight: def.height,
      endFrame: def.frames - 1,
    });
  }
}
