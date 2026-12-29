import { finishedChapters, newStory, recordStoryClear, sanitizeStory, type StoryProgress } from './story-progress';
import { characterLevelForXp, clampCharacterXp } from './character-progress';
import {
  DEFAULT_HUD_SETTINGS,
} from './controls';
import {
  MATERIAL_LIST,
  RUNES,
  addMaterials,
  canAfford,
  clampWeaponLevel,
  deductCost,
  emptyMaterials,
  getStageRewardMaterials,
  getRegionalMaterial,
  getUpgradeCost,
  getWeaponCraftCost,
  weaponBranchAtLevel,
  type WeaponBranch,
} from './forge';
import { MAX_SKILL_POINTS, SKILLS, canUnlockSkill } from './skills';
import { COSMETIC_SKINS, SKINS, isCosmeticSkinId, type CosmeticSkinId } from './skins';
import {
  ARMOR_ITEMS,
  ARMOR_SLOTS,
  RINGS,
  armorItemId,
  defaultEquippedArmor,
  isArmorItemId,
  isArmorSlot,
  isArmorTier,
  isRingId,
  type ArmorItemId,
  type ArmorSlot,
  type ArmorTier,
  type RingId,
} from './equipment';
import { STAGES, STORY_STAGES, LEGACY_STAGE_IDS, buildBossRushSegments, buildTrainingSegments, findStageIndex } from './stages';
import type {
  BoonId,
  GameMode,
  HudSettings,
  MaterialsBag,
  RunRewards,
  RuneId,
  SkillId,
  SkinId,
  WeaponId,
} from './types';
import { STARTER_WEAPONS, WEAPONS } from './weapons';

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
  mode?: GameMode;
  runBoons?: BoonId[];
}

export interface ChallengeData {
  noHitStages: number[];
  basicWeaponStages: number[];
  bossesCleared: string[];
  achievements: string[];
}

export interface ProgressData {
  version: 7;
  unlockedStage: number;
  records: Record<number, StageRecord>;
  ngPlusUnlocked: boolean;
  bossRushBest: number | null;
  challenges: ChallengeData;
  characterXp: number;
  skillPointsEarned: number;
  unlockedSkills: SkillId[];
  materials: MaterialsBag;
  unlockedWeapons: WeaponId[];
  weaponLevels: Record<WeaponId, number>;
  weaponBranches: Record<WeaponId, WeaponBranch | null>;
  weaponMastery: Record<WeaponId, number>;
  unlockedRunes: RuneId[];
  equippedRunes: Record<WeaponId, RuneId | null>;
  unlockedCosmetics: CosmeticSkinId[];
  equippedCosmetic: CosmeticSkinId | null;
  ownedArmor: ArmorItemId[];
  equippedArmor: Record<ArmorSlot, ArmorTier | null>;
  ownedRings: RingId[];
  equippedRing: RingId | null;
  hudSettings: HudSettings;
  seenTips: string[];
  checkpoint: SavedCheckpoint | null;
  chronicleCheckpoint: SavedCheckpoint | null;
  chronicle: StoryProgress;
  xu: number;
  starterCharacter: SkinId | null;
  unlockedCharacters: SkinId[];
  cloudVersion: number;
}

export const CHARACTER_UNLOCK_XU = 250_000;
export const SCYTHE_PRICE_XU = 200_000;

const PROGRESS_KEY_V7 = 'motkiem_progress_v7';
const PROGRESS_KEY_V6 = 'motkiem_progress_v6';
const PROGRESS_KEY_V5 = 'motkiem_progress_v5';
const PROGRESS_KEY_V4 = 'motkiem_progress_v4';
const MAX_STAGE_INDEX = STAGES.length - 1;

const ALL_WEAPONS: WeaponId[] = ['sword', 'greatsword', 'dualblades', 'spear', 'bloodblade', 'scythe', 'hammer'];
const ALL_RUNES: RuneId[] = ['fire', 'ice', 'lightning', 'blood', 'wind'];
const ALL_BOONS: BoonId[] = [
  'dodge_empower',
  'finisher_wave',
  'parry_cd',
  'posture_splash',
  'air_mastery',
  'guard_thorns',
  'execution_heal',
  'element_amp',
  'speed_flow',
  'blood_pact',
];

const hasOwn = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);
const isValidSkinId = (id: unknown): id is SkinId => typeof id === 'string' && hasOwn(SKINS, id);
const isValidWeaponId = (id: unknown): id is WeaponId => typeof id === 'string' && hasOwn(WEAPONS, id);
const isValidSkillId = (id: unknown): id is SkillId => typeof id === 'string' && hasOwn(SKILLS, id);
const isValidRuneId = (id: unknown): id is RuneId => typeof id === 'string' && hasOwn(RUNES, id);
const isValidBoonId = (id: unknown): id is BoonId =>
  typeof id === 'string' && ALL_BOONS.indexOf(id as BoonId) !== -1;

const defaultWeaponLevels = (): Record<WeaponId, number> => ({
  sword: 0,
  greatsword: 0,
  dualblades: 0,
  spear: 0,
  bloodblade: 0,
  scythe: 0,
  hammer: 0,
});

const defaultWeaponBranches = (): Record<WeaponId, WeaponBranch | null> => ({
  sword: null,
  greatsword: null,
  dualblades: null,
  spear: null,
  bloodblade: null,
  scythe: null,
  hammer: null,
});

const defaultEquippedRunes = (): Record<WeaponId, RuneId | null> => ({
  sword: null,
  greatsword: null,
  dualblades: null,
  spear: null,
  bloodblade: null,
  scythe: null,
  hammer: null,
});

export function defaultProgress(): ProgressData {
  return {
    version: 7,
    unlockedStage: 0,
    records: {},
    ngPlusUnlocked: false,
    bossRushBest: null,
    challenges: {
      noHitStages: [],
      basicWeaponStages: [],
      bossesCleared: [],
      achievements: [],
    },
    characterXp: 0,
    skillPointsEarned: 2, // starter points so players can explore Martial Arts immediately
    unlockedSkills: [],
    materials: { ...emptyMaterials(), ironShard: 4, emberCore: 1, voidEssence: 0, bloodJade: 0 },
    unlockedWeapons: STARTER_WEAPONS.slice(),
    weaponLevels: defaultWeaponLevels(),
    weaponBranches: defaultWeaponBranches(),
    weaponMastery: defaultWeaponLevels(),
    unlockedRunes: [],
    equippedRunes: defaultEquippedRunes(),
    unlockedCosmetics: [],
    equippedCosmetic: null,
    ownedArmor: [],
    equippedArmor: defaultEquippedArmor(),
    ownedRings: [],
    equippedRing: null,
    hudSettings: { ...DEFAULT_HUD_SETTINGS },
    seenTips: [],
    checkpoint: null,
    chronicleCheckpoint: null,
    chronicle: newStory(),
    xu: 0,
    starterCharacter: null,
    unlockedCharacters: [],
    cloudVersion: 1,
  };
}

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
  const mode: GameMode =
    cp.mode === 'bossRush' || cp.mode === 'ngPlus' || cp.mode === 'training' || cp.mode === 'chronicle' ? cp.mode : 'story';
  const stages = mode === 'chronicle' ? STORY_STAGES : STAGES;
  const stageIndex = Math.max(0, Math.min(stages.length - 1, Math.floor(cp.stageIndex)));
  const maxSeg =
    mode === 'bossRush'
      ? buildBossRushSegments().length - 1
      : mode === 'training' ? buildTrainingSegments().length - 1 : stages[stageIndex].segments.length - 1;
  const segmentIndex = Math.max(0, Math.min(maxSeg, Math.floor(cp.segmentIndex)));
  const x = Math.max(26, Math.min(774, cp.x));
  const runBoons = Array.isArray(cp.runBoons) ? cp.runBoons.filter(isValidBoonId) : [];
  return { stageIndex, segmentIndex, x, weaponId: cp.weaponId, skinId: cp.skinId, mode, runBoons };
}

function sanitizeMaterials(raw: unknown): MaterialsBag {
  const base = emptyMaterials();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  for (const k of MATERIAL_LIST) {
    const v = r[k];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) base[k] = Math.floor(v);
  }
  return base;
}

function sanitizeProgress(raw: unknown, legacyWeaponScale = false): ProgressData {
  const base = defaultProgress();
  if (!raw || typeof raw !== 'object') return base;
  const p = raw as Partial<ProgressData>;

  const unlockedStage =
    typeof p.unlockedStage === 'number' && Number.isFinite(p.unlockedStage) && p.unlockedStage >= 0
      ? Math.min(MAX_STAGE_INDEX, Math.floor(p.unlockedStage))
      : 0;
  const records = sanitizeRecords(p.records);

  const unlockedWeaponsSet: WeaponId[] = STARTER_WEAPONS.slice();
  if (Array.isArray(p.unlockedWeapons)) {
    for (const w of p.unlockedWeapons) {
      if (isValidWeaponId(w) && unlockedWeaponsSet.indexOf(w) === -1) unlockedWeaponsSet.push(w);
    }
  }

  const weaponLevels = defaultWeaponLevels();
  if (p.weaponLevels && typeof p.weaponLevels === 'object') {
    for (const w of ALL_WEAPONS) {
      const lv = (p.weaponLevels as Record<string, unknown>)[w];
      if (typeof lv === 'number' && Number.isFinite(lv)) {
        weaponLevels[w] = clampWeaponLevel(legacyWeaponScale ? Math.floor(lv) * 2 : lv);
      }
    }
  }

  const weaponBranches = defaultWeaponBranches();
  if (!legacyWeaponScale && p.weaponBranches && typeof p.weaponBranches === 'object') {
    for (const w of ALL_WEAPONS) {
      weaponBranches[w] = weaponBranchAtLevel(weaponLevels[w], p.weaponBranches[w]);
    }
  }

  const weaponMastery = defaultWeaponLevels();
  if (p.weaponMastery && typeof p.weaponMastery === 'object') {
    for (const w of ALL_WEAPONS) {
      const xp = (p.weaponMastery as Record<string, unknown>)[w];
      if (typeof xp === 'number' && Number.isFinite(xp) && xp >= 0) weaponMastery[w] = Math.floor(xp);
    }
  }

  const unlockedRunes: RuneId[] = [];
  if (Array.isArray(p.unlockedRunes)) {
    for (const r of p.unlockedRunes) {
      if (isValidRuneId(r) && unlockedRunes.indexOf(r) === -1) unlockedRunes.push(r);
    }
  }

  const equippedRunes = defaultEquippedRunes();
  if (p.equippedRunes && typeof p.equippedRunes === 'object') {
    for (const w of ALL_WEAPONS) {
      const r = (p.equippedRunes as Record<string, unknown>)[w];
      if (isValidRuneId(r) && unlockedRunes.indexOf(r) !== -1) equippedRunes[w] = r;
    }
  }

  const unlockedSkills: SkillId[] = [];
  if (Array.isArray(p.unlockedSkills)) {
    for (const s of p.unlockedSkills) {
      if (isValidSkillId(s) && unlockedSkills.indexOf(s) === -1) unlockedSkills.push(s);
    }
  }

  const rawHud = p.hudSettings;
  const hudSettings: HudSettings = {
    btnScale:
      rawHud && typeof rawHud.btnScale === 'number' && Number.isFinite(rawHud.btnScale)
        ? Math.max(0.8, Math.min(1.2, rawHud.btnScale))
        : DEFAULT_HUD_SETTINGS.btnScale,
    btnAlpha:
      rawHud && typeof rawHud.btnAlpha === 'number' && Number.isFinite(rawHud.btnAlpha)
        ? Math.max(0.4, Math.min(1.0, rawHud.btnAlpha))
        : DEFAULT_HUD_SETTINGS.btnAlpha,
    lowFx: Boolean(rawHud && rawHud.lowFx),
    noShake: Boolean(rawHud && rawHud.noShake),
    noHitstop: Boolean(rawHud && rawHud.noHitstop),
    noFlash: Boolean(rawHud && rawHud.noFlash),
  };

  const rawCh = p.challenges;
  const challenges: ChallengeData = {
    noHitStages:
      rawCh && Array.isArray(rawCh.noHitStages)
        ? rawCh.noHitStages.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= MAX_STAGE_INDEX)
        : [],
    basicWeaponStages:
      rawCh && Array.isArray(rawCh.basicWeaponStages)
        ? rawCh.basicWeaponStages.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= MAX_STAGE_INDEX)
        : [],
    bossesCleared:
      rawCh && Array.isArray(rawCh.bossesCleared)
        ? rawCh.bossesCleared.filter((s): s is string => typeof s === 'string')
        : [],
    achievements:
      rawCh && Array.isArray(rawCh.achievements)
        ? rawCh.achievements.filter((s): s is string => typeof s === 'string')
        : [],
  };

  return {
    version: 7,
    unlockedStage,
    records,
    ngPlusUnlocked: Boolean(p.ngPlusUnlocked || records[MAX_STAGE_INDEX]),
    bossRushBest:
      typeof p.bossRushBest === 'number' && Number.isFinite(p.bossRushBest) && p.bossRushBest >= 0
        ? Number(p.bossRushBest.toFixed(1))
        : null,
    challenges,
    characterXp: legacyWeaponScale ? 0 : clampCharacterXp(p.characterXp),
    skillPointsEarned:
      typeof p.skillPointsEarned === 'number' && Number.isFinite(p.skillPointsEarned) && p.skillPointsEarned >= 0
        ? Math.floor(p.skillPointsEarned)
        : base.skillPointsEarned,
    unlockedSkills,
    materials: p.materials ? sanitizeMaterials(p.materials) : base.materials,
    unlockedWeapons: unlockedWeaponsSet,
    weaponLevels,
    weaponBranches,
    weaponMastery,
    unlockedRunes,
    equippedRunes,
    unlockedCosmetics: (() => {
      const out: CosmeticSkinId[] = [];
      if (Array.isArray(p.unlockedCosmetics)) {
        for (const id of p.unlockedCosmetics) {
          if (isCosmeticSkinId(id) && out.indexOf(id) === -1) out.push(id);
        }
      }
      return out;
    })(),
    equippedCosmetic: (() => {
      if (!isCosmeticSkinId(p.equippedCosmetic)) return null;
      return Array.isArray(p.unlockedCosmetics) && p.unlockedCosmetics.indexOf(p.equippedCosmetic) !== -1
        ? p.equippedCosmetic
        : null;
    })(),
    ownedArmor: (() => {
      const out: ArmorItemId[] = [];
      if (Array.isArray(p.ownedArmor)) {
        for (const id of p.ownedArmor) {
          if (isArmorItemId(id) && out.indexOf(id) === -1) out.push(id);
        }
      }
      return out;
    })(),
    equippedArmor: (() => {
      const out = defaultEquippedArmor();
      const ownedSet = new Set(Array.isArray(p.ownedArmor) ? p.ownedArmor.filter(isArmorItemId) : []);
      if (p.equippedArmor && typeof p.equippedArmor === 'object') {
        for (const slot of ARMOR_SLOTS) {
          const tier = (p.equippedArmor as Record<string, unknown>)[slot];
          if (isArmorTier(tier) && ownedSet.has(armorItemId(slot, tier))) {
            out[slot] = tier;
          }
        }
      }
      return out;
    })(),
    ownedRings: (() => {
      const out: RingId[] = [];
      if (Array.isArray(p.ownedRings)) {
        for (const id of p.ownedRings) {
          if (isRingId(id) && out.indexOf(id) === -1) out.push(id);
        }
      }
      return out;
    })(),
    equippedRing: (() => {
      if (!isRingId(p.equippedRing)) return null;
      return Array.isArray(p.ownedRings) && p.ownedRings.indexOf(p.equippedRing) !== -1
        ? p.equippedRing
        : null;
    })(),
    hudSettings,
    seenTips: Array.isArray(p.seenTips) ? p.seenTips.filter((t): t is string => typeof t === 'string') : [],
    checkpoint: sanitizeCheckpoint(p.checkpoint),
    chronicleCheckpoint: sanitizeCheckpoint(p.chronicleCheckpoint),
    chronicle: sanitizeStory(p.chronicle),
    xu:
      typeof p.xu === 'number' && Number.isFinite(p.xu)
        ? Math.max(0, Math.min(999_999_999, Math.floor(p.xu)))
        : 0,
    starterCharacter: (() => {
      if (isValidSkinId(p.starterCharacter)) return p.starterCharacter;
      const legacyHero = sanitizeStory(p.chronicle).hero;
      return isValidSkinId(legacyHero) ? legacyHero : null;
    })(),
    unlockedCharacters: (() => {
      const starter = isValidSkinId(p.starterCharacter)
        ? p.starterCharacter
        : sanitizeStory(p.chronicle).hero;
      const out = new Set<SkinId>();
      if (starter && isValidSkinId(starter)) out.add(starter);
      if (Array.isArray(p.unlockedCharacters)) {
        for (const id of p.unlockedCharacters) {
          if (isValidSkinId(id)) out.add(id);
        }
      }
      return Array.from(out);
    })(),
    cloudVersion:
      typeof p.cloudVersion === 'number' && Number.isFinite(p.cloudVersion) && p.cloudVersion >= 1
        ? Math.floor(p.cloudVersion)
        : 1,
  };
}

/** Migrate v4 save schema seamlessly without losing unlocked stages, records, or checkpoint. */
export function migrateV4Progress(v4Raw: unknown): ProgressData {
  const base = defaultProgress();
  if (!v4Raw || typeof v4Raw !== 'object') return base;
  const old = decodeStageReferences(v4Raw as Record<string, unknown>, true);
  const unlockedStage =
    typeof old.unlockedStage === 'number' && Number.isFinite(old.unlockedStage) && old.unlockedStage >= 0
      ? Math.min(MAX_STAGE_INDEX, Math.floor(old.unlockedStage))
      : 0;
  const records = sanitizeRecords(old.records);
  const clearedCount = Object.keys(records).length;
  const starsTotal = Object.values(records).reduce((s, r) => s + r.stars, 0);
  const migratedPoints = Math.min(MAX_SKILL_POINTS, 2 + clearedCount + Math.floor(starsTotal / 6));
  const bossesCleared: string[] = [];
  for (const key of Object.keys(records)) {
    const idx = Number(key);
    if (STAGES[idx]) bossesCleared.push(STAGES[idx].bossId);
  }
  return {
    ...base,
    unlockedStage,
    records,
    ngPlusUnlocked: Boolean(records[MAX_STAGE_INDEX]),
    challenges: {
      noHitStages: [],
      basicWeaponStages: [],
      bossesCleared,
      achievements: clearedCount >= 1 ? ['first_clear'] : [],
    },
    skillPointsEarned: migratedPoints,
    weaponLevels: sanitizeProgress(old, true).weaponLevels,
    materials: {
      ...emptyMaterials(),
      ironShard: 4 + clearedCount * 3,
      emberCore: 1 + Math.floor(clearedCount * 1.2),
      voidEssence: clearedCount >= 3 ? clearedCount - 2 : 0,
      bloodJade: clearedCount >= 4 ? 1 : 0,
    },
    checkpoint: sanitizeCheckpoint(old.checkpoint),
    chronicleCheckpoint: null,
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

export function getSpentSkillPoints(unlocked: SkillId[]): number {
  return unlocked.reduce((sum, id) => sum + (SKILLS[id]?.cost ?? 0), 0);
}

export function getAvailableSkillPoints(data: ProgressData): number {
  return Math.max(0, data.skillPointsEarned - getSpentSkillPoints(data.unlockedSkills));
}

// Keep numeric indices in the game and use stable identities at the storage boundary.
function decodeStageReferences(raw: Record<string, unknown>, legacy: boolean): Record<string, unknown> {
  const indexOf = (value: unknown, clampLegacy = false) => {
    if (!legacy) return typeof value === 'string' ? findStageIndex(value) : -1;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return -1;
    const index = clampLegacy ? Math.min(LEGACY_STAGE_IDS.length - 1, Math.floor(value)) : value;
    return findStageIndex(LEGACY_STAGE_IDS[index] ?? '');
  };
  const remapList = (value: unknown) => Array.isArray(value)
    ? [...new Set(value.map(item => indexOf(item)).filter(idx => idx >= 0))]
    : [];
  const records: Record<number, unknown> = {};
  if (raw.records && typeof raw.records === 'object') {
    for (const [key, value] of Object.entries(raw.records)) {
      const idx = indexOf(legacy ? Number(key) : key);
      if (idx >= 0) records[idx] = value;
    }
  }
  const oldCp = raw.checkpoint && typeof raw.checkpoint === 'object'
    ? raw.checkpoint as Record<string, unknown>
    : null;
  const idx = oldCp?.mode === 'chronicle' && !legacy
    ? STORY_STAGES.findIndex((s) => s.id === oldCp.stageId)
    : oldCp ? indexOf(legacy ? oldCp.stageIndex : oldCp.stageId, true) : -1;
  const checkpoint = oldCp && idx >= 0 ? { ...oldCp, stageIndex: idx } as Record<string, unknown> : null;
  if (checkpoint?.mode === 'bossRush') {
    const order = buildBossRushSegments();
    const previous = ['rust_knight', 'sword_spirit', 'red_executioner', 'lava_colossus', 'shadow_king', 'dark_lord'];
    const boss = legacy && typeof checkpoint.segmentIndex === 'number'
      ? previous[checkpoint.segmentIndex]
      : checkpoint.bossId;
    const segment = order.findIndex(s => s.kind === 'boss' && s.bossId === boss);
    if (segment >= 0) checkpoint.segmentIndex = segment;
  }
  const canonical = raw.chronicleCheckpoint && typeof raw.chronicleCheckpoint === 'object'
    ? raw.chronicleCheckpoint as Record<string, unknown>
    : checkpoint?.mode === 'chronicle' ? checkpoint : null;
  const canonicalIndex = canonical ? STORY_STAGES.findIndex((stage) => stage.id === canonical.stageId) : -1;
  const challenges = raw.challenges as Record<string, unknown> | undefined;
  return {
    ...raw,
    unlockedStage: Math.max(0, indexOf(legacy ? raw.unlockedStage : raw.unlockedStageId, true)),
    records,
    checkpoint: checkpoint?.mode === 'chronicle' ? null : checkpoint,
    chronicleCheckpoint: canonical && canonicalIndex >= 0 ? { ...canonical, mode: 'chronicle', stageIndex: canonicalIndex } : null,
    challenges: {
      ...challenges,
      noHitStages: remapList(challenges?.noHitStages),
      basicWeaponStages: remapList(challenges?.basicWeaponStages),
    },
  };
}

export function loadProgress(): ProgressData {
  const store = getStorage();
  if (!store) return defaultProgress();
  const versions = [PROGRESS_KEY_V7, PROGRESS_KEY_V6, PROGRESS_KEY_V5, PROGRESS_KEY_V4];
  for (const key of versions) {
    try {
      const raw = store.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
      if (key === PROGRESS_KEY_V7) return sanitizeProgress(decodeStageReferences(parsed, false));
      const migrated = key === PROGRESS_KEY_V4
        ? migrateV4Progress(parsed)
        : sanitizeProgress(decodeStageReferences(parsed, key === PROGRESS_KEY_V5), true);
      saveProgress(migrated);
      return migrated;
    } catch {
      // An unreadable snapshot does not prevent recovery from an older copy.
    }
  }
  return defaultProgress();
}

export function saveProgress(data: ProgressData): void {
  const store = getStorage();
  if (!store) return;
  const { unlockedStage, records, checkpoint, chronicleCheckpoint, challenges, ...rest } = data;
  const stageId = (i: number) => STAGES[i]?.id;
  const asIds = (indices: number[]) => indices.map(stageId).filter(Boolean);
  const savedRecords = Object.fromEntries(
    Object.entries(records).flatMap(([key, rec]) => {
      const id = stageId(Number(key));
      return id ? [[id, rec]] : [];
    })
  );
  const encodeCheckpoint = (checkpoint: SavedCheckpoint | null) => {
    if (!checkpoint) return null;
    const { stageIndex, ...details } = checkpoint;
    const segment = checkpoint.mode === 'bossRush' ? buildBossRushSegments()[checkpoint.segmentIndex] : null;
    const id = checkpoint.mode === 'chronicle' ? STORY_STAGES[stageIndex]?.id : stageId(stageIndex);
    return id ? { ...details, stageId: id, bossId: segment?.kind === 'boss' ? segment.bossId : undefined } : null;
  };
  try {
    store.setItem(PROGRESS_KEY_V7, JSON.stringify({
      ...rest,
      unlockedStageId: stageId(unlockedStage) ?? STAGES[0].id,
      records: savedRecords,
      checkpoint: encodeCheckpoint(checkpoint),
      chronicleCheckpoint: encodeCheckpoint(chronicleCheckpoint),
      challenges: {
        ...challenges,
        noHitStages: asIds(challenges.noHitStages),
        basicWeaponStages: asIds(challenges.basicWeaponStages),
      },
    }));
  } catch {
    /* ignore quota errors */
  }
}

export function saveChronicle(data: ProgressData, chronicle: StoryProgress, checkpoint?: SavedCheckpoint | null): ProgressData {
  const current = data.chronicleCheckpoint;
  // A replay can use its own in-memory checkpoint without replacing the saved frontier.
  const chronicleCheckpoint = checkpoint && (!current || checkpoint.stageIndex >= current.stageIndex)
    ? checkpoint : current;
  if (chronicle === data.chronicle && chronicleCheckpoint === current) return data;
  const next = { ...data, chronicle, chronicleCheckpoint };
  saveProgress(next);
  return next;
}

export function finishChronicleStage(data: ProgressData, index: number, weapon: WeaponId, bonus: Partial<MaterialsBag>, cleanFinal: boolean) {
  const stage = STORY_STAGES[index];
  if (!stage) return data;
  const chronicle = recordStoryClear(data.chronicle, index, cleanFinal);
  if (chronicle === data.chronicle) return data;
  const material = getRegionalMaterial(stage.biome);
  const clearedBoss = stage.segments.find((part) => part.kind === 'boss')?.bossId;
  const achievements = ['first_clear', ...(index === STORY_STAGES.length - 1 ? ['dark_lord_slayer'] : [])];
  const next: ProgressData = {
    ...data,
    chronicle,
    materials: addMaterials(addMaterials(data.materials, bonus), { [material]: 4 }),
    weaponMastery: { ...data.weaponMastery, [weapon]: data.weaponMastery[weapon] + 2 },
    challenges: {
      ...data.challenges,
      bossesCleared: clearedBoss ? [...new Set([...data.challenges.bossesCleared, clearedBoss])] : data.challenges.bossesCleared,
      achievements: [...new Set([...data.challenges.achievements, ...achievements])],
    },
    ngPlusUnlocked: data.ngPlusUnlocked || index === STORY_STAGES.length - 1,
    chronicleCheckpoint: data.chronicleCheckpoint?.stageIndex === index ? null : data.chronicleCheckpoint,
  };
  saveProgress(next);
  return next;
}

export function recordStageClear(
  stageIndex: number,
  time: number,
  deaths: number,
  parTime: number,
  maxStageIndex = MAX_STAGE_INDEX,
  extra?: {
    weaponId?: WeaponId;
    noHit?: boolean;
    ngPlus?: boolean;
    bonusMaterials?: Partial<MaterialsBag>;
  }
): { data: ProgressData; rewards: RunRewards } {
  const data = loadProgress();
  const safeTime = Number.isFinite(time) && time >= 0 ? time : parTime;
  const stars = computeStars(safeTime, parTime, deaths);
  const prev = data.records[stageIndex];
  const isFirstClear = !prev;
  if (!prev) {
    data.records[stageIndex] = { stars, bestTime: Number(safeTime.toFixed(1)) };
  } else {
    data.records[stageIndex] = {
      stars: Math.max(prev.stars, stars),
      bestTime: Number(Math.min(prev.bestTime, safeTime).toFixed(1)),
    };
  }
  data.unlockedStage = Math.max(data.unlockedStage, Math.min(maxStageIndex, stageIndex + 1));
  if (stageIndex >= MAX_STAGE_INDEX) data.ngPlusUnlocked = true;

  const bossId = STAGES[stageIndex]?.bossId;
  if (bossId && data.challenges.bossesCleared.indexOf(bossId) === -1) {
    data.challenges.bossesCleared.push(bossId);
  }

  const newAchievements: string[] = [];
  const pushAch = (id: string) => {
    if (data.challenges.achievements.indexOf(id) === -1) {
      data.challenges.achievements.push(id);
      newAchievements.push(id);
    }
  };
  pushAch('first_clear');

  const noHit = Boolean(extra?.noHit);
  if (noHit && data.challenges.noHitStages.indexOf(stageIndex) === -1) {
    data.challenges.noHitStages.push(stageIndex);
    pushAch('untouchable');
  }

  const usedWeapon = extra?.weaponId ?? 'sword';
  const basicWeaponClear =
    usedWeapon === 'sword' && (data.weaponLevels.sword ?? 0) === 0;
  if (basicWeaponClear && data.challenges.basicWeaponStages.indexOf(stageIndex) === -1) {
    data.challenges.basicWeaponStages.push(stageIndex);
    pushAch('purist_blade');
  }
  if (stars === 3) pushAch('speed_master');
  if (stageIndex >= MAX_STAGE_INDEX) pushAch('dark_lord_slayer');
  if (extra?.ngPlus && stageIndex >= MAX_STAGE_INDEX) pushAch('ng_plus_conqueror');

  const baseMat = getStageRewardMaterials(stageIndex, isFirstClear, Boolean(extra?.ngPlus));
  const totalMat = extra?.bonusMaterials ? addMaterials(baseMat, extra.bonusMaterials) : baseMat;
  data.materials = addMaterials(data.materials, totalMat);

  const masteryXp = isFirstClear ? 3 : 2;
  data.weaponMastery[usedWeapon] = (data.weaponMastery[usedWeapon] ?? 0) + masteryXp;

  if (data.checkpoint && data.checkpoint.stageIndex === stageIndex) {
    data.checkpoint = null;
  }
  saveProgress(data);
  return {
    data,
    rewards: {
      materials: totalMat,
      masteryXp,
      newAchievements,
      noHit,
      basicWeaponClear,
    },
  };
}

export function recordBossRushClear(time: number, weaponId: WeaponId): ProgressData {
  const data = loadProgress();
  const safeTime = Number.isFinite(time) && time >= 0 ? Number(time.toFixed(1)) : 999;
  if (data.bossRushBest === null || safeTime < data.bossRushBest) {
    data.bossRushBest = safeTime;
  }
  if (data.challenges.achievements.indexOf('boss_rush_clear') === -1) {
    data.challenges.achievements.push('boss_rush_clear');
  }
  data.materials = addMaterials(data.materials, {
    ironShard: 8,
    emberCore: 4,
    voidEssence: 3,
    bloodJade: 2,
  });
  data.weaponMastery[weaponId] = (data.weaponMastery[weaponId] ?? 0) + 4;
  saveProgress(data);
  return data;
}

export function craftWeaponAction(data: ProgressData, id: WeaponId): ProgressData | null {
  if (data.unlockedWeapons.indexOf(id) !== -1) return null;
  const cost = getWeaponCraftCost(id);
  if (!cost || !canAfford(data.materials, cost)) return null;
  const next: ProgressData = {
    ...data,
    materials: deductCost(data.materials, cost),
    unlockedWeapons: data.unlockedWeapons.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function upgradeWeaponAction(data: ProgressData, id: WeaponId): ProgressData | null {
  if (data.unlockedWeapons.indexOf(id) === -1) return null;
  const curLv = data.weaponLevels[id] ?? 0;
  const cost = getUpgradeCost(curLv);
  if (!cost || !canAfford(data.materials, cost)) return null;
  const next: ProgressData = {
    ...data,
    materials: deductCost(data.materials, cost),
    weaponLevels: { ...data.weaponLevels, [id]: curLv + 1 },
  };
  saveProgress(next);
  return next;
}

export function setWeaponBranchAction(data: ProgressData, id: WeaponId, branch: WeaponBranch): ProgressData | null {
  if (!data.unlockedWeapons.includes(id) || !weaponBranchAtLevel(data.weaponLevels[id], branch)) return null;
  if (data.weaponBranches[id] === branch) return data;
  const next = { ...data, weaponBranches: { ...data.weaponBranches, [id]: branch } };
  saveProgress(next);
  return next;
}

export function awardCharacterXp(data: ProgressData, xp: number): ProgressData {
  const characterXp = clampCharacterXp(data.characterXp + clampCharacterXp(xp));
  if (characterXp === data.characterXp) return data;
  const oldLevel = characterLevelForXp(data.characterXp);
  const newLevel = characterLevelForXp(characterXp);
  const newPoints = Math.floor(newLevel / 2) - Math.floor(oldLevel / 2);
  const next = { ...data, characterXp, skillPointsEarned: data.skillPointsEarned + newPoints };
  saveProgress(next);
  return next;
}

export function craftRuneAction(data: ProgressData, id: RuneId): ProgressData | null {
  if (data.unlockedRunes.indexOf(id) !== -1) return null;
  const cost = RUNES[id].cost;
  if (!canAfford(data.materials, cost)) return null;
  const next: ProgressData = {
    ...data,
    materials: deductCost(data.materials, cost),
    unlockedRunes: data.unlockedRunes.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function equipRuneAction(data: ProgressData, weaponId: WeaponId, runeId: RuneId | null): ProgressData {
  if (runeId !== null && data.unlockedRunes.indexOf(runeId) === -1) return data;
  const next: ProgressData = {
    ...data,
    equippedRunes: { ...data.equippedRunes, [weaponId]: runeId },
  };
  saveProgress(next);
  return next;
}

export function unlockSkillAction(data: ProgressData, id: SkillId): ProgressData | null {
  if (!canUnlockSkill(id, data.unlockedSkills, getAvailableSkillPoints(data))) return null;
  const next: ProgressData = {
    ...data,
    unlockedSkills: data.unlockedSkills.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function resetSkillsAction(data: ProgressData): ProgressData {
  const next: ProgressData = { ...data, unlockedSkills: [] };
  saveProgress(next);
  return next;
}

export function updateHudSettingsAction(data: ProgressData, patch: Partial<HudSettings>): ProgressData {
  const next: ProgressData = {
    ...data,
    hudSettings: {
      btnScale:
        patch.btnScale !== undefined
          ? Math.max(0.8, Math.min(1.2, patch.btnScale))
          : data.hudSettings.btnScale,
      btnAlpha:
        patch.btnAlpha !== undefined
          ? Math.max(0.4, Math.min(1.0, patch.btnAlpha))
          : data.hudSettings.btnAlpha,
      lowFx: patch.lowFx !== undefined ? patch.lowFx : data.hudSettings.lowFx,
      noShake: patch.noShake !== undefined ? patch.noShake : data.hudSettings.noShake,
      noHitstop: patch.noHitstop !== undefined ? patch.noHitstop : data.hudSettings.noHitstop,
      noFlash: patch.noFlash !== undefined ? patch.noFlash : data.hudSettings.noFlash,
    },
  };
  saveProgress(next);
  return next;
}

export function markTipSeenAction(data: ProgressData, tipId: string): ProgressData {
  if (data.seenTips.indexOf(tipId) !== -1) return data;
  const next: ProgressData = { ...data, seenTips: data.seenTips.concat([tipId]) };
  saveProgress(next);
  return next;
}

export function saveCheckpointData(cp: SavedCheckpoint): void {
  const data = loadProgress();
  if (cp.mode === 'chronicle') {
    saveChronicle(data, data.chronicle, cp);
  } else {
    saveProgress({ ...data, checkpoint: cp });
  }
}

export function clearCheckpointData(): void {
  const data = loadProgress();
  data.checkpoint = null;
  saveProgress(data);
}

export function isCharacterUnlocked(data: ProgressData, id: SkinId): boolean {
  if (!data.starterCharacter) return true;
  return data.unlockedCharacters.indexOf(id) !== -1;
}

export function lockStarterCharacterAction(data: ProgressData, id: SkinId): ProgressData | null {
  if (data.starterCharacter || !isValidSkinId(id)) return null;
  const next: ProgressData = {
    ...data,
    starterCharacter: id,
    unlockedCharacters: [id],
    chronicle: { ...data.chronicle, hero: id },
  };
  saveProgress(next);
  return next;
}

export function unlockCharacterWithXuAction(data: ProgressData, id: SkinId): ProgressData | null {
  if (!data.starterCharacter || !isValidSkinId(id)) return null;
  if (data.unlockedCharacters.indexOf(id) !== -1) return null;
  if (data.xu < CHARACTER_UNLOCK_XU) return null;
  const next: ProgressData = {
    ...data,
    xu: data.xu - CHARACTER_UNLOCK_XU,
    unlockedCharacters: [...data.unlockedCharacters, id],
  };
  saveProgress(next);
  return next;
}

export function applyServerSyncAction(
  data: ProgressData,
  sync: { xu?: number; starterCharacter?: SkinId | null; unlockedCharacters?: SkinId[]; cloudVersion?: number; inventory?: { kind: string; id: string }[] }
): ProgressData {
  const starter = sync.starterCharacter !== undefined ? sync.starterCharacter : data.starterCharacter;
  const unlocked = sync.unlockedCharacters !== undefined
    ? Array.from(new Set([...(starter ? [starter] : []), ...sync.unlockedCharacters.filter(isValidSkinId)]))
    : data.unlockedCharacters;
  const next: ProgressData = {
    ...data,
    xu: typeof sync.xu === 'number' && Number.isFinite(sync.xu) ? Math.max(0, Math.floor(sync.xu)) : data.xu,
    starterCharacter: starter && isValidSkinId(starter) ? starter : null,
    unlockedCharacters: unlocked,
    cloudVersion: typeof sync.cloudVersion === 'number' && sync.cloudVersion >= 1 ? Math.floor(sync.cloudVersion) : data.cloudVersion,
    chronicle: starter && !data.chronicle.hero ? { ...data.chronicle, hero: starter } : data.chronicle,
  };
  for (const { kind, id } of sync.inventory ?? []) {
    if (kind === 'weapon' && id === 'scythe') next.unlockedWeapons = [...new Set<WeaponId>([...next.unlockedWeapons, id])];
    if (kind === 'armor' && isArmorItemId(id)) next.ownedArmor = [...new Set([...next.ownedArmor, id])];
    if (kind === 'ring' && isRingId(id)) next.ownedRings = [...new Set([...next.ownedRings, id])];
    if (kind === 'cosmetic' && isCosmeticSkinId(id)) next.unlockedCosmetics = [...new Set([...next.unlockedCosmetics, id])];
  }
  saveProgress(next);
  return next;
}

export function canBuyScythe(data: ProgressData): boolean {
  if (data.unlockedWeapons.indexOf('scythe') !== -1) return false;
  return (
    finishedChapters(data.chronicle) >= 1 ||
    (Boolean(data.records[0]) && Boolean(data.records[1]) && Boolean(data.records[2]))
  );
}

export function buyScytheAction(data: ProgressData): ProgressData | null {
  if (!canBuyScythe(data) || data.xu < SCYTHE_PRICE_XU) return null;
  const next: ProgressData = {
    ...data,
    xu: data.xu - SCYTHE_PRICE_XU,
    unlockedWeapons: data.unlockedWeapons.concat(['scythe']),
  };
  saveProgress(next);
  return next;
}

export function buyCosmeticSkinAction(data: ProgressData, id: CosmeticSkinId): ProgressData | null {
  if (!isCosmeticSkinId(id)) return null;
  if (data.unlockedCosmetics.indexOf(id) !== -1) return null;
  const price = COSMETIC_SKINS[id].priceXu;
  if (data.xu < price) return null;
  const next: ProgressData = {
    ...data,
    xu: data.xu - price,
    unlockedCosmetics: data.unlockedCosmetics.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function equipCosmeticSkinAction(data: ProgressData, id: CosmeticSkinId | null): ProgressData {
  if (id !== null && data.unlockedCosmetics.indexOf(id) === -1) return data;
  const next: ProgressData = {
    ...data,
    equippedCosmetic: id,
  };
  saveProgress(next);
  return next;
}

export function buyArmorAction(data: ProgressData, id: ArmorItemId): ProgressData | null {
  if (!isArmorItemId(id)) return null;
  if (data.ownedArmor.indexOf(id) !== -1) return null;
  const price = ARMOR_ITEMS[id].priceXu;
  if (data.xu < price) return null;
  const next: ProgressData = {
    ...data,
    xu: data.xu - price,
    ownedArmor: data.ownedArmor.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function equipArmorAction(data: ProgressData, slot: ArmorSlot, tier: ArmorTier | null): ProgressData {
  if (!isArmorSlot(slot)) return data;
  if (tier !== null) {
    if (!isArmorTier(tier)) return data;
    if (data.ownedArmor.indexOf(armorItemId(slot, tier)) === -1) return data;
  }
  const next: ProgressData = {
    ...data,
    equippedArmor: { ...data.equippedArmor, [slot]: tier },
  };
  saveProgress(next);
  return next;
}

export function buyRingAction(data: ProgressData, id: RingId): ProgressData | null {
  if (!isRingId(id)) return null;
  if (data.ownedRings.indexOf(id) !== -1) return null;
  const price = RINGS[id].priceXu;
  if (data.xu < price) return null;
  const next: ProgressData = {
    ...data,
    xu: data.xu - price,
    ownedRings: data.ownedRings.concat([id]),
  };
  saveProgress(next);
  return next;
}

export function equipRingAction(data: ProgressData, id: RingId | null): ProgressData {
  if (id !== null) {
    if (!isRingId(id) || data.ownedRings.indexOf(id) === -1) return data;
  }
  const next: ProgressData = {
    ...data,
    equippedRing: id,
  };
  saveProgress(next);
  return next;
}

export const ALL_RUNE_IDS = ALL_RUNES;
export { ALL_WEAPONS };
