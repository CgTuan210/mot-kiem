export const MAX_CHARACTER_LEVEL = 30;

const RECOMMENDED_LEVELS = [1, 3, 5, 7, 9, 11, 13, 15, 17, 20, 23, 26];

export function clampCharacterLevel(level: number): number {
  return Number.isFinite(level) ? Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(level))) : 1;
}

export function xpForLevel(level: number): number {
  const levelsEarned = clampCharacterLevel(level) - 1;
  return levelsEarned * (35 + 4 * (levelsEarned - 1));
}

export function clampCharacterXp(xp: unknown): number {
  return typeof xp === 'number' && Number.isFinite(xp)
    ? Math.max(0, Math.min(xpForLevel(MAX_CHARACTER_LEVEL), Math.floor(xp)))
    : 0;
}

export function characterLevelForXp(xp: number): number {
  const total = clampCharacterXp(xp);
  let level = 1;
  while (level < MAX_CHARACTER_LEVEL && total >= xpForLevel(level + 1)) level += 1;
  return level;
}

export function characterTitle(level: number): string {
  if (level >= 25) return 'Kiếm Thánh';
  if (level >= 19) return 'Kiếm Sư';
  if (level >= 13) return 'Kiếm Khách';
  if (level >= 7) return 'Kiếm Sĩ';
  return 'Tân Thủ';
}

export function characterHpBonus(level: number): number {
  return 2 * (clampCharacterLevel(level) - 1);
}

export function recommendedCharacterLevel(stageIndex: number): number {
  return RECOMMENDED_LEVELS[stageIndex] ?? 1;
}

export function enemyKillXp(stageIndex: number, elite: boolean): number {
  return 12 + stageIndex * 2 + (elite ? 8 : 0);
}

export function bossKillXp(stageIndex: number): number {
  return 55 + stageIndex * 7;
}
