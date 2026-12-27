import type { SkinId } from './skins';
import type { WeaponId } from './weapons';

export interface StageRecord {
  stars: number; // 1..3
  bestTime: number;
}

export interface SavedCheckpoint {
  stageIndex: number;
  segmentIndex: number;
  x: number;
  weaponId: WeaponId;
  skinId: SkinId;
}

export interface ProgressData {
  unlockedStage: number; // 0..5 highest unlocked index
  records: Record<number, StageRecord>;
  checkpoint: SavedCheckpoint | null;
}

const PROGRESS_KEY = 'motkiem_progress_v4';

const defaultProgress = (): ProgressData => ({
  unlockedStage: 0,
  records: {},
  checkpoint: null,
});

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function computeStars(time: number, parTime: number, deaths: number): number {
  if (deaths === 0 && time <= parTime) return 3;
  if (deaths <= 1 && time <= parTime * 1.45) return 2;
  return 1;
}

export function loadProgress(): ProgressData {
  const store = getStorage();
  if (!store) return defaultProgress();
  try {
    const raw = store.getItem(PROGRESS_KEY);
    if (!raw) return defaultProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressData>;
    return {
      unlockedStage:
        typeof parsed.unlockedStage === 'number' && parsed.unlockedStage >= 0
          ? Math.min(5, Math.floor(parsed.unlockedStage))
          : 0,
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
      checkpoint:
        parsed.checkpoint &&
        typeof parsed.checkpoint.stageIndex === 'number' &&
        typeof parsed.checkpoint.segmentIndex === 'number'
          ? parsed.checkpoint
          : null,
    };
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(data: ProgressData): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(PROGRESS_KEY, JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
}

export function recordStageClear(
  stageIndex: number,
  time: number,
  deaths: number,
  parTime: number,
  maxStageIndex = 5
): ProgressData {
  const data = loadProgress();
  const stars = computeStars(time, parTime, deaths);
  const prev = data.records[stageIndex];
  if (!prev) {
    data.records[stageIndex] = { stars, bestTime: Number(time.toFixed(1)) };
  } else {
    data.records[stageIndex] = {
      stars: Math.max(prev.stars, stars),
      bestTime: Number(Math.min(prev.bestTime, time).toFixed(1)),
    };
  }
  data.unlockedStage = Math.max(data.unlockedStage, Math.min(maxStageIndex, stageIndex + 1));
  if (data.checkpoint && data.checkpoint.stageIndex === stageIndex) {
    data.checkpoint = null;
  }
  saveProgress(data);
  return data;
}

export function saveCheckpointData(cp: SavedCheckpoint): void {
  const data = loadProgress();
  data.checkpoint = cp;
  saveProgress(data);
}

export function clearCheckpointData(): void {
  const data = loadProgress();
  data.checkpoint = null;
  saveProgress(data);
}
