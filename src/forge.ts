import { getStageConfig } from './stages';
import type { BiomeId, MaterialId, MaterialsBag, RuneId, WeaponId } from './types';
import { WEAPONS } from './weapons';

export interface MaterialDef {
  id: MaterialId;
  name: string;
  color: string;
  hex: number;
}

export const MATERIALS: Record<MaterialId, MaterialDef> = {
  ironShard: { id: 'ironShard', name: 'Mảnh Thiết Tinh', color: '#a5b4cf', hex: 0xa5b4cf },
  emberCore: { id: 'emberCore', name: 'Hỏa Tinh Thạch', color: '#ff922b', hex: 0xff922b },
  iceCrystal: { id: 'iceCrystal', name: 'Băng Tinh', color: '#a4e9ff', hex: 0xa4e9ff },
  voidEssence: { id: 'voidEssence', name: 'U Ảnh Tinh Hoa', color: '#da77f2', hex: 0xda77f2 },
  bloodJade: { id: 'bloodJade', name: 'Huyết Ngọc Cổ', color: '#ff6b6b', hex: 0xff6b6b },
};

export const MATERIAL_LIST: MaterialId[] = ['ironShard', 'emberCore', 'iceCrystal', 'voidEssence', 'bloodJade'];

export const emptyMaterials = (): MaterialsBag => ({
  ironShard: 0,
  emberCore: 0,
  iceCrystal: 0,
  voidEssence: 0,
  bloodJade: 0,
});

export interface RuneDef {
  id: RuneId;
  name: string;
  shortDesc: string;
  ruleDesc: string;
  color: string;
  hex: number;
  cost: Partial<MaterialsBag>;
}

export const RUNES: Record<RuneId, RuneDef> = {
  fire: {
    id: 'fire',
    name: 'Phù Văn Hỏa',
    shortDesc: 'Thiêu đốt tối đa 3 tầng',
    ruleDesc: 'Đòn đánh tích 1 tầng Cháy (tối đa 3), gây 0.35 dmg/tầng mỗi 0.6s trong 3s',
    color: '#ff922b',
    hex: 0xff922b,
    cost: { ironShard: 3, emberCore: 2 },
  },
  ice: {
    id: 'ice',
    name: 'Phù Văn Băng',
    shortDesc: 'Làm chậm & +phá thế',
    ruleDesc: 'Đòn nặng/kỹ năng gây Hàn Băng 2.5s (chậm 28%, +20% phá thế, hồi 6s)',
    color: '#66d9e8',
    hex: 0x66d9e8,
    cost: { ironShard: 3, emberCore: 1 },
  },
  lightning: {
    id: 'lightning',
    name: 'Phù Văn Lôi',
    shortDesc: 'Kích sét sau 3 đòn/Parry',
    ruleDesc: 'Đòn thứ 3 liên tiếp hoặc Phản Kiếm giật sét +1.4 dmg & +10 phá thế (ICD 1.8s)',
    color: '#ffe066',
    hex: 0xffe066,
    cost: { ironShard: 4, voidEssence: 1 },
  },
  blood: {
    id: 'blood',
    name: 'Phù Văn Huyết',
    shortDesc: 'Hồi máu có giới hạn',
    ruleDesc: 'Hạ địch hoặc Kết Liễu hồi 5 HP (ICD 4s, tính chung trần hồi máu phân đoạn)',
    color: '#ff6b6b',
    hex: 0xff6b6b,
    cost: { ironShard: 3, bloodJade: 1 },
  },
  wind: {
    id: 'wind',
    name: 'Phù Văn Phong',
    shortDesc: 'Lướt mượt & phản nhanh',
    ruleDesc: 'Giảm 12% hồi chiêu lướt; đòn đầu sau lướt +20% tốc đánh & +10% dmg',
    color: '#8ce99a',
    hex: 0x8ce99a,
    cost: { ironShard: 3, emberCore: 1 },
  },
};

export const RUNE_LIST: RuneDef[] = [
  RUNES.fire,
  RUNES.ice,
  RUNES.lightning,
  RUNES.blood,
  RUNES.wind,
];

export const MAX_WEAPON_LEVEL = 10;
export const WEAPON_BRANCH_LEVEL = 5;
export const ATTACK_BRANCH_BONUS = 0.08;
export const DEFENSE_BRANCH_GUARD_MULT = 0.8;
export type WeaponBranch = 'attack' | 'defense';

export function clampWeaponLevel(level: number): number {
  return Number.isFinite(level) ? Math.max(0, Math.min(MAX_WEAPON_LEVEL, Math.floor(level))) : 0;
}

export function weaponBranchAtLevel(level: number, branch: unknown): WeaponBranch | null {
  return level >= WEAPON_BRANCH_LEVEL && (branch === 'attack' || branch === 'defense') ? branch : null;
}
export const MASTERY_THRESHOLDS = [0, 3, 8, 16]; // clears / score needed for Lv 0, 1, 2, 3

const UPGRADE_COSTS: Partial<MaterialsBag>[] = [
  { ironShard: 3 },
  { ironShard: 5 },
  { ironShard: 7 },
  { ironShard: 7, emberCore: 2 },
  { ironShard: 8, emberCore: 4 },
  { ironShard: 9, emberCore: 4, iceCrystal: 2 },
  { ironShard: 10, emberCore: 5, iceCrystal: 4 },
  { ironShard: 10, iceCrystal: 5, voidEssence: 2 },
  { ironShard: 11, iceCrystal: 6, voidEssence: 4, bloodJade: 1 },
  { ironShard: 12, iceCrystal: 8, voidEssence: 5, bloodJade: 3 },
];

export function getUpgradeCost(currentLevel: number): Partial<MaterialsBag> | null {
  return UPGRADE_COSTS[clampWeaponLevel(currentLevel)] ?? null;
}

export function getWeaponDamageMult(level: number, masteryXp = 0, branch: WeaponBranch | null = null): number {
  const safeLv = clampWeaponLevel(level);
  const branchBonus = weaponBranchAtLevel(safeLv, branch) === 'attack' ? ATTACK_BRANCH_BONUS : 0;
  return 1 + safeLv * 0.05 + getMasteryLevel(masteryXp) * 0.04 + branchBonus;
}

export function getWeaponVisualTier(level: number): 0 | 1 | 2 | 3 {
  if (level >= 10) return 3;
  if (level >= 6) return 2;
  if (level >= 3) return 1;
  return 0;
}

export function getMasteryLevel(xp: number): 0 | 1 | 2 | 3 {
  if (xp >= MASTERY_THRESHOLDS[3]) return 3;
  if (xp >= MASTERY_THRESHOLDS[2]) return 2;
  if (xp >= MASTERY_THRESHOLDS[1]) return 1;
  return 0;
}

export function canAfford(bag: MaterialsBag, cost: Partial<MaterialsBag>): boolean {
  for (const key of MATERIAL_LIST) {
    const need = cost[key] ?? 0;
    if ((bag[key] ?? 0) < need) return false;
  }
  return true;
}

export function deductCost(bag: MaterialsBag, cost: Partial<MaterialsBag>): MaterialsBag {
  return {
    ironShard: Math.max(0, bag.ironShard - (cost.ironShard ?? 0)),
    emberCore: Math.max(0, bag.emberCore - (cost.emberCore ?? 0)),
    iceCrystal: Math.max(0, bag.iceCrystal - (cost.iceCrystal ?? 0)),
    voidEssence: Math.max(0, bag.voidEssence - (cost.voidEssence ?? 0)),
    bloodJade: Math.max(0, bag.bloodJade - (cost.bloodJade ?? 0)),
  };
}

export function addMaterials(bag: MaterialsBag, gain: Partial<MaterialsBag>): MaterialsBag {
  return {
    ironShard: bag.ironShard + (gain.ironShard ?? 0),
    emberCore: bag.emberCore + (gain.emberCore ?? 0),
    iceCrystal: bag.iceCrystal + (gain.iceCrystal ?? 0),
    voidEssence: bag.voidEssence + (gain.voidEssence ?? 0),
    bloodJade: bag.bloodJade + (gain.bloodJade ?? 0),
  };
}

export function getWeaponCraftCost(id: WeaponId): Partial<MaterialsBag> | null {
  return WEAPONS[id].craftCost ?? null;
}

export function getRegionalMaterial(biome: BiomeId, alternate = false): MaterialId {
  switch (biome) {
    case 'forest': return 'ironShard';
    case 'temple':
    case 'forge': return 'emberCore';
    case 'marsh': return 'iceCrystal';
    case 'snow': return 'iceCrystal';
    case 'citadel': return alternate ? 'bloodJade' : 'voidEssence';
  }
}

export function getStageRewardMaterials(stageIndex: number, isFirstClear: boolean, isNgPlus: boolean): MaterialsBag {
  const stage = getStageConfig(stageIndex);
  const bag = emptyMaterials();
  bag[getRegionalMaterial(stage.biome)] = (isFirstClear ? 5 : 3) + (isNgPlus ? 2 : 0);
  if (stage.biome === 'citadel') bag.bloodJade = isFirstClear || isNgPlus ? 2 : 1;
  return bag;
}
