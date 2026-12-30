import { MAX_CHARACTER_LEVEL, characterLevelForXp, characterTitle, clampCharacterXp, xpForLevel } from './character-progress';
import { MATERIALS, MATERIAL_LIST } from './forge';
import type { MaterialsBag } from './types';

export type StageRank = 'S' | 'A' | 'B' | 'C';

export interface StageScoreBreakdown {
  clear: number;
  combo: number;
  parry: number;
  posture: number;
  execute: number;
  time: number;
  noHit: number;
  deathPenalty: number;
}

export interface StageScoreInput {
  stageIndex: number;
  stageTime: number;
  parTime: number;
  maxCombo: number;
  parries: number;
  postureBreaks: number;
  executions: number;
  deaths: number;
  noHit: boolean;
}

export interface StageResultsData {
  title: string;
  stageLabel: string;
  rank: StageRank;
  stars: number;
  stageTime: number;
  parTime: number;
  maxCombo: number;
  parries: number;
  postureBreaks: number;
  executions: number;
  deaths: number;
  noHit: boolean;
  totalScore: number;
  scoreBreakdown: StageScoreBreakdown;
  storyCoinsGained: number;
  storyCoinsTotal: number;
  onlineXuAwarded: number | null;
  onlineXuTotal: number | null;
  materialsText: string;
  badges: string[];
  masteryXpGained: number;
  xpStart: number;
  xpEnd: number;
  xpGained: number;
  levelStart: number;
  levelEnd: number;
  skillPointsGained: number;
  buttonLabel: string;
}

export interface XpBarState {
  level: number;
  title: string;
  curXp: number;
  needXp: number;
  ratio: number;
  isMax: boolean;
}

export function computeStageScore(input: StageScoreInput): { total: number; breakdown: StageScoreBreakdown } {
  const clear = 1000 + Math.max(0, input.stageIndex) * 200;
  const combo = Math.max(0, input.maxCombo) * 60;
  const parry = Math.max(0, input.parries) * 150;
  const posture = Math.max(0, input.postureBreaks) * 120;
  const execute = Math.max(0, input.executions) * 200;
  const timeBonus = input.parTime > input.stageTime ? Math.round((input.parTime - Math.max(0, input.stageTime)) * 15) : 0;
  const noHit = input.noHit && input.deaths === 0 ? 1000 : 0;
  const deathPenalty = Math.max(0, input.deaths) * 250;
  const total = Math.max(100, clear + combo + parry + posture + execute + timeBonus + noHit - deathPenalty);
  return {
    total,
    breakdown: { clear, combo, parry, posture, execute, time: timeBonus, noHit, deathPenalty },
  };
}

export function computeStageRank(stars: number, noHit: boolean, deaths: number, parries: number, maxCombo: number): StageRank {
  if (deaths === 0 && (noHit || (stars >= 3 && (parries >= 2 || maxCombo >= 10)))) return 'S';
  if (stars >= 3 || (deaths === 0 && stars >= 2)) return 'A';
  if (stars >= 2 || deaths <= 1) return 'B';
  return 'C';
}

export function xpBarStateAt(totalXp: number): XpBarState {
  const clamped = clampCharacterXp(totalXp);
  const level = characterLevelForXp(clamped);
  const title = characterTitle(level);
  if (level >= MAX_CHARACTER_LEVEL) {
    return { level, title, curXp: 0, needXp: 0, ratio: 1, isMax: true };
  }
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const needXp = Math.max(1, next - base);
  const curXp = Math.max(0, clamped - base);
  return {
    level,
    title,
    curXp,
    needXp,
    ratio: Math.max(0, Math.min(1, curXp / needXp)),
    isMax: false,
  };
}

export function diffMaterialsText(before: MaterialsBag, after: MaterialsBag, masteryXpGained = 0): string {
  const parts: string[] = [];
  for (const id of MATERIAL_LIST) {
    const delta = (after[id] ?? 0) - (before[id] ?? 0);
    if (delta > 0) parts.push(`+${delta} ${MATERIALS[id].name}`);
  }
  if (masteryXpGained > 0) parts.push(`+${masteryXpGained} Thuần thục`);
  return parts.join(' · ');
}

export function buildStageResults(opts: {
  title: string;
  stageLabel: string;
  stageIndex: number;
  stageTime: number;
  parTime: number;
  stars: number;
  maxCombo: number;
  parries: number;
  postureBreaks: number;
  executions: number;
  deaths: number;
  noHit: boolean;
  storyCoinsGained: number;
  storyCoinsTotal: number;
  materialsBefore: MaterialsBag;
  materialsAfter: MaterialsBag;
  masteryXpGained: number;
  badges?: string[];
  xpStart: number;
  xpEnd: number;
  skillPointsGained: number;
  buttonLabel: string;
}): StageResultsData {
  const cleanNoHit = opts.noHit && opts.deaths === 0;
  const { total, breakdown } = computeStageScore({
    stageIndex: opts.stageIndex,
    stageTime: opts.stageTime,
    parTime: opts.parTime,
    maxCombo: opts.maxCombo,
    parries: opts.parries,
    postureBreaks: opts.postureBreaks,
    executions: opts.executions,
    deaths: opts.deaths,
    noHit: cleanNoHit,
  });
  const rank = computeStageRank(opts.stars, cleanNoHit, opts.deaths, opts.parries, opts.maxCombo);
  const xpStart = clampCharacterXp(opts.xpStart);
  const xpEnd = Math.max(xpStart, clampCharacterXp(opts.xpEnd));
  return {
    title: opts.title,
    stageLabel: opts.stageLabel,
    rank,
    stars: Math.max(0, Math.min(3, Math.floor(opts.stars))),
    stageTime: Math.max(0, opts.stageTime),
    parTime: Math.max(0, opts.parTime),
    maxCombo: Math.max(0, opts.maxCombo),
    parries: Math.max(0, opts.parries),
    postureBreaks: Math.max(0, opts.postureBreaks),
    executions: Math.max(0, opts.executions),
    deaths: Math.max(0, opts.deaths),
    noHit: cleanNoHit,
    totalScore: total,
    scoreBreakdown: breakdown,
    storyCoinsGained: Math.max(0, opts.storyCoinsGained),
    storyCoinsTotal: Math.max(0, opts.storyCoinsTotal),
    onlineXuAwarded: null,
    onlineXuTotal: null,
    materialsText: diffMaterialsText(opts.materialsBefore, opts.materialsAfter, opts.masteryXpGained),
    badges: opts.badges ?? [],
    masteryXpGained: Math.max(0, opts.masteryXpGained),
    xpStart,
    xpEnd,
    xpGained: xpEnd - xpStart,
    levelStart: characterLevelForXp(xpStart),
    levelEnd: characterLevelForXp(xpEnd),
    skillPointsGained: Math.max(0, opts.skillPointsGained),
    buttonLabel: opts.buttonLabel,
  };
}
