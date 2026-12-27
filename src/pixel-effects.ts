import type Phaser from 'phaser';

// Frame sizes and ground pivots from https://github.com/patch-gg/pixelfx.
// The sheets use trimmed playback and ship with public/licenses/pixelfx.txt.
export const PIXEL_EFFECTS = {
  'sword-slash': { width: 118, height: 104, x: 33, y: 92, frames: 15, duration: 0.23 },
  'double-slash': { width: 127, height: 100, x: 15, y: 84, frames: 17, duration: 0.28 },
  'heavy-cleave': { width: 152, height: 101, x: 49, y: 81, frames: 31, duration: 0.45 },
  thrust: { width: 156, height: 72, x: 9, y: 59, frames: 17, duration: 0.24 },
  'dagger-flurry': { width: 109, height: 89, x: 9, y: 71, frames: 24, duration: 0.37 },
  'spin-slash': { width: 187, height: 102, x: 83, y: 82, frames: 19, duration: 0.34 },
  parry: { width: 171, height: 101, x: 85, y: 85, frames: 22, duration: 0.36 },
  'ice-spikes': { width: 249, height: 92, x: 11, y: 76, frames: 22, duration: 0.55 },
  'lobby-rift': { width: 152, height: 116, x: 76, y: 106, frames: 19, duration: 2.4 },
  'rune-zap': { width: 128, height: 104, x: 76, y: 52, frames: 11, duration: 0.34 },
  'rune-ember': { width: 119, height: 72, x: 34, y: 57, frames: 11, duration: 0.26 },
  'ground-slam': { width: 232, height: 147, x: 116, y: 103, frames: 37, duration: 0.62 },
  'uppercut': { width: 107, height: 103, x: 42, y: 103, frames: 13, duration: 0.3 },
  'spear-sweep': { width: 158, height: 68, x: 73, y: 55, frames: 13, duration: 0.33 },
  'courtyard-torch': { width: 70, height: 106, x: 35, y: 82, frames: 16, duration: 2 },
} as const;

export type PixelEffectId = keyof typeof PIXEL_EFFECTS;

export function loadPixelEffects(scene: Phaser.Scene) {
  for (const [key, def] of Object.entries(PIXEL_EFFECTS)) {
    scene.load.spritesheet(key, new URL(`./assets/pixelfx/${key}.webp`, import.meta.url).href, {
      frameWidth: def.width,
      frameHeight: def.height,
      endFrame: def.frames - 1,
    });
  }
}
