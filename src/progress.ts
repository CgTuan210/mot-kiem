import { SKINS, type SkinId } from './skins';
import { STAGES } from './stages';
import { WEAPONS, type WeaponId } from './weapons';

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
const MAX_STAGE_INDEX = STAGES.length - 1;

const defaultProgress = (): ProgressData => ({
  unlockedStage: 0,
  records: {},
  checkpoint: null,
});

const isValidSkinId = (id: unknown): id is SkinId =>
  typeof id === 'string' && Object.prototype.hasOwnProperty.call(SKINS, id);

const isValidWeaponId = (id: unknown): id is WeaponId =>
  typeof id === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, id);

function sanitizeRecords(raw: unknown): Record<number, StageRecord> {
  const out: Record<number, StageRecord> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || idx > MAX_STAGE_INDEX) continue;
    if (!val || typeof val !== 'object') continue;
    const rec = val as Partial<StageRecord>;
    if (
      typeof rec.stars !== 'number' ||
      !Number.isFinite(rec.stars) ||
      typeof rec.bestTime !== 'number' ||
      !Number.isFinite(rec.bestTime) ||
      rec.bestTime < 0
    ) {
      continue;
    }
    out[idx] = {
      stars: Math.max(1, Math.min(3, Math.floor(rec.stars))),
      bestTime: Number(rec.bestTime.toFixed(1)),
    };
  }
  return out;
}

function sanitizeCheckpoint(raw: unknown): SavedCheckpoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const cp = raw as Partial<SavedCheckpoint>;
  if (
    typeof cp.stageIndex !== 'number' ||
    !Number.isFinite(cp.stageIndex) ||
    typeof cp.segmentIndex !== 'number' ||
    !Number.isFinite(cp.segmentIndex) ||
    typeof cp.x !== 'number' ||
    !Number.isFinite(cp.x) ||
    !isValidWeaponId(cp.weaponId) ||
    !isValidSkinId(cp.skinId)
  ) {
    return null;
  }
  const stageIndex = Math.max(0, Math.min(MAX_STAGE_INDEX, Math.floor(cp.stageIndex)));
  const maxSeg = STAGES[stageIndex].segments.length - 1;
  const segmentIndex = Math.max(0, Math.min(maxSeg, Math.floor(cp.segmentIndex)));
  const x = Math.max(26, Math.min(774, cp.x));
  return {
    stageIndex,
    segmentIndex,
    x,
    weaponId: cp.weaponId,
    skinId: cp.skinId,
  };
}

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
        typeof parsed.unlockedStage === 'number' &&
        Number.isFinite(parsed.unlockedStage) &&
        parsed.unlockedStage >= 0
          ? Math.min(MAX_STAGE_INDEX, Math.floor(parsed.unlockedStage))
          : 0,
      records: sanitizeRecords(parsed.records),
      checkpoint: sanitizeCheckpoint(parsed.checkpoint),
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
  maxStageIndex = MAX_STAGE_INDEX
): ProgressData {
  const data = loadProgress();
  const safeTime = Number.isFinite(time) && time >= 0 ? time : parTime;
  const stars = computeStars(safeTime, parTime, deaths);
  const prev = data.records[stageIndex];
  if (!prev) {
    data.records[stageIndex] = { stars, bestTime: Number(safeTime.toFixed(1)) };
  } else {
    data.records[stageIndex] = {
      stars: Math.max(prev.stars, stars),
      bestTime: Number(Math.min(prev.bestTime, safeTime).toFixed(1)),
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
