import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { V5_IMAGE_IDS, V5_NPCS, V5_SLASHES, V5_WEAPONS, slashFrame, slashPlayback } from '../src/art-v5-data';
import { newStory } from '../src/story-progress';
import { STORY_BEATS } from '../src/story-data';
import { VILLAGE_STOPS, stopAvailable } from '../src/village';

describe('approved v5 visual-only pack', () => {
  it('loads exactly 25 native assets and retains FX credits and all source frames', () => {
    expect(new Set(V5_IMAGE_IDS).size).toBe(25);
    for (const name of V5_IMAGE_IDS) expect(existsSync(`public/art/native_png/${name}.png`)).toBe(true);
    for (const { id } of V5_SLASHES) {
      expect(existsSync(`public/art/fx/${id}/CREDITS.txt`)).toBe(true);
      const meta = JSON.parse(readFileSync(`public/art/fx/${id}/sheet.json`, 'utf8'));
      expect(meta.frames).toHaveLength(24);
      expect(existsSync(`public/art/fx/${id}/sheet.png`)).toBe(true);
      for (let i = 0; i < 24; i++) {
        expect(existsSync(`public/art/fx/${id}/frames/sword-slash_${String(i).padStart(3, '0')}.png`)).toBe(true);
      }
    }
    expect(existsSync('public/art/preview_png')).toBe(false);
  });
  it('trims empty frames and caps playback to the cooldown without extending it', () => {
    for (const { id, last } of V5_SLASHES) {
      const original = slashPlayback(id, 10);
      expect(original.count).toBe(last);
      expect(original.duration).toBeCloseTo(last / 30);
      for (const cd of [0.11, 0.15, 0.27, 0.48]) {
        const clip = slashPlayback(id, cd);
        expect(clip.duration).toBeLessThanOrEqual(cd);
        expect(slashFrame(id, 0, cd)).toBe(1);
        expect(slashFrame(id, clip.duration - 0.00001, cd)).toBe(last);
        expect(slashFrame(id, clip.duration, cd)).toBeNull();
      }
      expect(slashFrame(id, 0, 0)).toBeNull();
    }
  });
  it('assigns all seven characters to chapter-appropriate stops and locks the apparition until chapter five is cleared', () => {
    for (const [id, texture] of Object.entries(V5_NPCS)) {
      expect(VILLAGE_STOPS.find(stop => stop.id === id)?.art).toBe(texture);
    }
    const ghost = VILLAGE_STOPS.find(stop => stop.id === 'nameless')!;
    const den = VILLAGE_STOPS.find(stop => stop.id === 'den')!;
    expect(stopAvailable(ghost, newStory())).toBe(false);
    expect(stopAvailable(den, newStory())).toBe(false);
    expect(stopAvailable(den, { ...newStory(), cleared: STORY_BEATS.slice(0, 6).map(b => b.id) })).toBe(true);
    expect(stopAvailable(ghost, { ...newStory(), cleared: STORY_BEATS.slice(0, 14).map(b => b.id) })).toBe(false);
    expect(stopAvailable(ghost, { ...newStory(), cleared: STORY_BEATS.map(b => b.id) })).toBe(true);
  });
  it('places both weapon pivots inside their native image bounds', () => {
    for (const w of V5_WEAPONS) {
      expect(w.grip[0]).toBeGreaterThan(0); expect(w.grip[0]).toBeLessThan(w.size[0]);
      expect(w.grip[1]).toBeGreaterThan(0); expect(w.grip[1]).toBeLessThan(w.size[1]);
    }
  });
});
