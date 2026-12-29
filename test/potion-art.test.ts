import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { POTION_ART, POTION_IDS, V5_FIGHT_ART_SCALE, potionAnimKey, potionFxKey, potionHudState, potionIconKey } from '../src/potion-art-data';

describe('potion art integration', () => {
  it('ships only the approved PNG files and FX credits, at their native sizes', () => {
    expect(readdirSync('public/art/potions').sort()).toEqual(POTION_IDS.map(id => potionIconKey(id) + '.png').sort());
    expect(readdirSync('public/art/fx/potions').sort()).toEqual(['CREDITS.txt', ...POTION_IDS.map(id => potionFxKey(id) + '.png')].sort());
    for (const id of POTION_IDS) {
      for (const [path, w, h] of [
        ['public/art/potions/' + potionIconKey(id) + '.png', 32, 32],
        ['public/art/fx/potions/' + potionFxKey(id) + '.png', 512, 64],
      ] as const) {
        const png = readFileSync(path);
        expect(png.readUInt32BE(16)).toBe(w);
        expect(png.readUInt32BE(20)).toBe(h);
        expect(png[25]).toBe(6); // RGBA
      }
    }
  });
  it('keeps unique one-shot animations at 12 fps with centered 64px frame and shared scale', () => {
    expect(new Set(POTION_IDS.map(potionAnimKey)).size).toBe(3);
    expect(POTION_ART).toMatchObject({ frameWidth: 64, frameHeight: 64, frameCount: 8, fps: 12, repeat: 0, pivot: [32, 32], scale: V5_FIGHT_ART_SCALE });
  });
  it('shows heal inventory and cooldown without borrowing it for unsupported potion types', () => {
    expect(potionHudState('heal', 3, 0, false)).toMatchObject({ label: 'x3', icon: 'potion_heal', dimmed: false });
    expect(potionHudState('heal', 0, 0, false)).toMatchObject({ label: 'x0', dimmed: true });
    expect(potionHudState('heal', 0, 0, true)).toMatchObject({ label: '∞', dimmed: false });
    expect(potionHudState('energy', 0, 0, true)).toMatchObject({ label: 'x0', dimmed: true });
    for (const id of ['energy', 'buff_dmg'] as const) {
      expect(potionHudState(id, 3, 0, false)).toMatchObject({ label: 'x0', icon: potionIconKey(id), dimmed: true });
    }
  });
});
