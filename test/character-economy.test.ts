import { describe, expect, it } from 'vitest';
import {
  CHARACTER_UNLOCK_XU,
  applyServerSyncAction,
  defaultProgress,
  isCharacterUnlocked,
  loadProgress,
  lockStarterCharacterAction,
  unlockCharacterWithXuAction,
} from '../src/progress';

function withStorage(fn: (store: Map<string, string>) => void) {
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  try {
    fn(store);
  } finally {
    (globalThis as { localStorage?: Storage }).localStorage = prev;
  }
}

describe('character starter lock and Xu unlock economy', () => {
  it('migrates legacy chronicle.hero into starterCharacter and unlockedCharacters', () => {
    withStorage((store) => {
      store.set('motkiem_progress_v7', JSON.stringify({
        chronicle: { hero: 'rogue', cleared: [], collected: [], started: [], done: [], lanterns: null, smith: null, endings: [], pendingChapterChoice: null, coins: 8, tonic: 0 },
      }));
      const loaded = loadProgress();
      expect(loaded.starterCharacter).toBe('rogue');
      expect(loaded.unlockedCharacters).toEqual(['rogue']);
      expect(isCharacterUnlocked(loaded, 'rogue')).toBe(true);
      expect(isCharacterUnlocked(loaded, 'knight')).toBe(false);
    });
  });

  it('allows previewing all 3 characters before locking, then locks starter permanently', () => {
    withStorage(() => {
      const base = defaultProgress();
      expect(isCharacterUnlocked(base, 'knight')).toBe(true);
      expect(isCharacterUnlocked(base, 'rogue')).toBe(true);
      expect(isCharacterUnlocked(base, 'ironclad')).toBe(true);

      const locked = lockStarterCharacterAction(base, 'ironclad');
      expect(locked).not.toBeNull();
      expect(locked!.starterCharacter).toBe('ironclad');
      expect(locked!.unlockedCharacters).toEqual(['ironclad']);
      expect(locked!.chronicle.hero).toBe('ironclad');
      expect(isCharacterUnlocked(locked!, 'knight')).toBe(false);

      expect(lockStarterCharacterAction(locked!, 'knight')).toBeNull();
    });
  });

  it('requires starter locked and 250,000 Xu to unlock other characters', () => {
    withStorage(() => {
      const base = defaultProgress();
      expect(unlockCharacterWithXuAction({ ...base, xu: 500_000 }, 'rogue')).toBeNull();

      const locked = lockStarterCharacterAction({ ...base, xu: CHARACTER_UNLOCK_XU - 1 }, 'knight')!;
      expect(unlockCharacterWithXuAction(locked, 'rogue')).toBeNull();

      const rich = { ...locked, xu: CHARACTER_UNLOCK_XU + 1234 };
      const unlocked = unlockCharacterWithXuAction(rich, 'rogue');
      expect(unlocked).not.toBeNull();
      expect(unlocked!.xu).toBe(1234);
      expect(unlocked!.unlockedCharacters).toEqual(['knight', 'rogue']);
      expect(unlockCharacterWithXuAction(unlocked!, 'rogue')).toBeNull();

      const synced = applyServerSyncAction(unlocked!, { xu: 99_000, cloudVersion: 4 });
      expect(synced.xu).toBe(99_000);
      expect(synced.cloudVersion).toBe(4);
      expect(synced.unlockedCharacters).toEqual(['knight', 'rogue']);
    });
  });
});
