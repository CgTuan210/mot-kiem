import type Phaser from 'phaser';

export interface PixelEffectDef {
  width: number;
  height: number;
  x: number;
  y: number;
  frames: number;
  duration: number;
  loop?: boolean;
}

// Frame sizes and ground pivots rendered from https://github.com/patch-gg/pixelfx
// and custom Mot Kiem V5 recipes (scripts/pixelfx-recipes/).
// Sheets ship as lossless WebP with MIT credits in public/licenses/pixelfx.txt.
export const PIXEL_EFFECTS = {
  'heel-scuff': { width: 35, height: 12, x: 9, y: 10, frames: 10, duration: .30 },
  'contact-heavy': { width: 119, height: 72, x: 45, y: 38, frames: 12, duration: 0.37 },
  'contact-edge': { width: 104, height: 53, x: 30, y: 27, frames: 12, duration: 0.28 },
  'portal-open': { width: 74, height: 103, x: 37, y: 93, frames: 14, duration: 0.56 },
  'portal-loop': { width: 68, height: 111, x: 34, y: 97, frames: 20, duration: 2.0, loop: true },
  'portal-enter': { width: 97, height: 120, x: 47, y: 108, frames: 10, duration: 0.34 },
  'spawn-rift': { width: 183, height: 132, x: 93, y: 104, frames: 18, duration: 0.85 },
  'sword-slash': { width: 129, height: 102, x: 44, y: 91, frames: 15, duration: 0.26 },
  uppercut: { width: 107, height: 106, x: 40, y: 104, frames: 14, duration: 0.29 },
  'heavy-cleave': { width: 156, height: 101, x: 51, y: 81, frames: 18, duration: 0.44 },
  thrust: { width: 149, height: 73, x: 9, y: 59, frames: 15, duration: 0.24 },
  'double-slash': { width: 127, height: 100, x: 15, y: 84, frames: 16, duration: 0.28 },
  'spear-sweep': { width: 183, height: 70, x: 79, y: 56, frames: 15, duration: 0.32 },
  'ground-slam': { width: 167, height: 99, x: 65, y: 79, frames: 18, duration: 0.52 },
  'combo-finisher': { width: 174, height: 133, x: 77, y: 103, frames: 14, duration: 0.32 },
  'air-crescent': { width: 167, height: 102, x: 76, y: 82, frames: 14, duration: 0.26 },
  'hero-dash': { width: 85, height: 51, x: 69, y: 49, frames: 9, duration: 0.24 },
  'hero-guard': { width: 109, height: 80, x: 19, y: 65, frames: 14, duration: 0.32 },
  'hero-execute': { width: 142, height: 94, x: 71, y: 77, frames: 12, duration: 0.36 },
  parry: { width: 174, height: 102, x: 85, y: 86, frames: 16, duration: 0.34 },
  'skill-moon-wave': { width: 132, height: 74, x: 5, y: 71, frames: 14, duration: 0.42 },
  'dagger-flurry': { width: 108, height: 87, x: 9, y: 70, frames: 16, duration: 0.36 },
  'spin-slash': { width: 180, height: 102, x: 76, y: 82, frames: 15, duration: 0.32 },
  'skill-quake': { width: 251, height: 82, x: 131, y: 66, frames: 16, duration: 0.58 },
  'skill-armor-break': { width: 246, height: 137, x: 115, y: 119, frames: 16, duration: 0.54 },
  'skill-thunder-slam': { width: 262, height: 266, x: 14, y: 231, frames: 16, duration: 0.56 },
  'skill-shadow-detonate': { width: 242, height: 238, x: 121, y: 197, frames: 16, duration: 0.56 },
  'skill-dragon-lance': { width: 236, height: 91, x: 15, y: 75, frames: 12, duration: 0.38 },
  'skill-blood-ritual': { width: 195, height: 97, x: 37, y: 95, frames: 14, duration: 0.52 },
  'skill-scythe-reap': { width: 131, height: 73, x: 60, y: 63, frames: 16, duration: 0.46 },
  'skill-sword-combo': { width: 174, height: 106, x: 36, y: 86, frames: 16, duration: 0.44 },
  'skill-sky-slash': { width: 110, height: 110, x: 55, y: 55, frames: 16, duration: 0.54 },
  'skill-cataclysm-slam': { width: 273, height: 137, x: 46, y: 123, frames: 16, duration: 0.58 },
  'skill-phantom-dash': { width: 271, height: 125, x: 1, y: 105, frames: 14, duration: 0.36 },
  'skill-death-moon': { width: 151, height: 137, x: 78, y: 67, frames: 16, duration: 0.58 },
  'skill-spear-flurry': { width: 144, height: 50, x: 130, y: 25, frames: 14, duration: 0.38 },
  'skill-blood-drain': { width: 169, height: 70, x: 26, y: 63, frames: 14, duration: 0.48 },
  'skill-blood-moon': { width: 212, height: 123, x: 106, y: 87, frames: 16, duration: 0.54 },
  'proj-fireball': { width: 119, height: 56, x: 95, y: 28, frames: 12, duration: 0.40, loop: true },
  'proj-void-orb': { width: 132, height: 142, x: 66, y: 132, frames: 12, duration: 0.42, loop: true },
  'proj-arrow': { width: 89, height: 17, x: 82, y: 9, frames: 10, duration: 0.30, loop: true },
  'elite-frenzy': { width: 94, height: 98, x: 47, y: 88, frames: 16, duration: 1.4, loop: true },
  'elite-armored': { width: 74, height: 78, x: 37, y: 63, frames: 16, duration: 1.6, loop: true },
  'elite-bomb': { width: 210, height: 217, x: 99, y: 173, frames: 16, duration: 0.62 },
  'elite-leech': { width: 195, height: 97, x: 37, y: 95, frames: 14, duration: 0.48 },
  'enemy-cast': { width: 164, height: 128, x: 82, y: 112, frames: 16, duration: 0.58 },
  'enemy-claw': { width: 74, height: 62, x: 4, y: 50, frames: 14, duration: 0.28 },
  'boss-fissure': { width: 246, height: 137, x: 115, y: 119, frames: 16, duration: 0.58 },
  'boss-flame-pillar': { width: 170, height: 240, x: 85, y: 216, frames: 16, duration: 0.66 },
  'boss-frost-nova': { width: 257, height: 142, x: 127, y: 100, frames: 16, duration: 0.62 },
  'boss-spirit-blink': { width: 167, height: 170, x: 87, y: 87, frames: 16, duration: 0.42 },
  'boss-void-pillar': { width: 143, height: 109, x: 69, y: 85, frames: 16, duration: 0.62 },
  'boss-phase-burst': { width: 209, height: 192, x: 110, y: 96, frames: 16, duration: 0.52 },
  'ice-spikes': { width: 259, height: 98, x: 21, y: 82, frames: 16, duration: 0.55 },
  'rune-zap': { width: 128, height: 104, x: 76, y: 52, frames: 11, duration: 0.34 },
  'rune-ember': { width: 119, height: 72, x: 34, y: 57, frames: 11, duration: 0.26 },
  'courtyard-torch': { width: 70, height: 106, x: 35, y: 82, frames: 16, duration: 2, loop: true },
} as const satisfies Record<string, PixelEffectDef>;

export type PixelEffectId = keyof typeof PIXEL_EFFECTS;
export const PIXEL_EFFECT_IDS = Object.keys(PIXEL_EFFECTS) as PixelEffectId[];

export function loadPixelEffects(scene: Phaser.Scene) {
  for (const [key, def] of Object.entries(PIXEL_EFFECTS)) {
    scene.load.spritesheet(key, new URL(`./assets/pixelfx/${key}.webp`, import.meta.url).href, {
      frameWidth: def.width,
      frameHeight: def.height,
      endFrame: def.frames - 1,
    });
  }
}

/** Fixed-size playback pool. The factory places sprites in the caller's render layer. */
export class PixelEffectPool {
  private cursor = 0;
  private readonly slots: {
    image: Phaser.GameObjects.Image;
    id: PixelEffectId;
    elapsed: number;
    duration: number;
  }[];

  constructor(size: number, makeImage: () => Phaser.GameObjects.Image) {
    this.slots = Array.from({ length: size }, () => ({
      image: makeImage().setVisible(false), id: 'sword-slash', elapsed: 0, duration: 0,
    }));
  }

  play(id: PixelEffectId, x: number, y: number, dir: number, scale: number, angle = 0, tint?: number, duration?: number) {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % this.slots.length;
    const def = PIXEL_EFFECTS[id];
    slot.id = id;
    slot.elapsed = 0;
    slot.duration = duration === undefined ? def.duration : Math.min(def.duration, Math.max(0, duration));
    slot.image.setTexture(id, 0).setOrigin(def.x / def.width, def.y / def.height)
      .setPosition(x, y).setScale(dir * scale, scale).setAngle(angle).setAlpha(1).setVisible(true);
    if (tint === undefined) slot.image.clearTint();
    else slot.image.setTint(tint);
  }

  update(dt: number) {
    for (const slot of this.slots) {
      if (!slot.image.visible) continue;
      slot.elapsed += dt;
      if (slot.elapsed >= slot.duration) {
        slot.image.setVisible(false);
        continue;
      }
      const phase = slot.elapsed / slot.duration;
      const frame = Math.floor(phase * PIXEL_EFFECTS[slot.id].frames);
      if (Number(slot.image.frame.name) !== frame) slot.image.setFrame(frame);
      slot.image.setAlpha(Math.min(1, (1 - phase) / 0.24));
    }
  }

  clear() {
    for (const slot of this.slots) slot.image.setVisible(false);
  }
}
