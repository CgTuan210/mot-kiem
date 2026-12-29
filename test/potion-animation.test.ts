import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: { Textures: { FilterMode: { NEAREST: 1 } }, Animations: { Events: { ANIMATION_COMPLETE: 'animationcomplete' } }, GameObjects: { Events: { DESTROY: 'destroy' } } } }));
import { registerPotionArt } from '../src/potion-art';
import { VfxManager } from '../src/vfx';

describe('potion animation lifecycle (mocked Phaser)', () => {
  it('sets NEAREST for all six textures and registers three finite animations', () => {
    const setFilter = vi.fn();
    const create = vi.fn();
    const generateFrameNumbers = vi.fn((_key, range) => range);
    const scene = { textures: { get: vi.fn(() => ({ setFilter })) }, anims: { exists: vi.fn(() => false), create, generateFrameNumbers } };
    registerPotionArt(scene as any);
    expect(setFilter.mock.calls).toEqual(Array.from({ length: 6 }, () => [1]));
    expect(create).toHaveBeenCalledTimes(3);
    expect(generateFrameNumbers.mock.calls).toEqual(['heal','energy','buff_dmg'].map(id => ['fx_potion_' + id, { start: 0, end: 7 }]));
    for (const [config] of create.mock.calls) expect(config).toMatchObject({ frameRate: 12, repeat: 0 });
  });
  it('overlaps two independent sprites, destroying only the completed effect', () => {
    const mkSprite = () => {
      const callbacks = new Map<string, () => void>();
      const sprite = { setOrigin: vi.fn(), setScale: vi.fn(), setDepth: vi.fn(), once: vi.fn(), play: vi.fn(), destroy: vi.fn(), complete: () => callbacks.get('animationcomplete')?.() };
      sprite.setOrigin.mockReturnValue(sprite); sprite.setScale.mockReturnValue(sprite); sprite.setDepth.mockReturnValue(sprite);
      sprite.once.mockImplementation((event, fn) => { callbacks.set(event, fn); return sprite; });
      sprite.destroy.mockImplementation(() => callbacks.get('destroy')?.());
      return sprite;
    };
    const manager = Object.create(VfxManager.prototype);
    const sprite = vi.fn(mkSprite);
    Object.assign(manager, { backdrop: { scene: { add: { sprite } } }, uiCamera: { ignore: vi.fn() }, potionEffects: new Set() });
    const a = manager.spawnPotionFx('heal', 10, 20);
    const b = manager.spawnPotionFx('energy', 10, 20);
    expect(a).not.toBe(b);
    expect(manager.potionEffects.size).toBe(2);
    expect(a.setOrigin).toHaveBeenCalledWith(0.5, 0.5);
    expect(a.setScale).toHaveBeenCalledWith(1.13);
    expect(a.play).toHaveBeenCalledWith('fx_potion_heal-once');
    expect(b.play).toHaveBeenCalledWith('fx_potion_energy-once');
    a.complete();
    expect(manager.potionEffects.has(a)).toBe(false);
    expect(manager.potionEffects.has(b)).toBe(true);
    expect(b.destroy).not.toHaveBeenCalled();
    b.complete();
    expect(manager.potionEffects.size).toBe(0);
  });
});
