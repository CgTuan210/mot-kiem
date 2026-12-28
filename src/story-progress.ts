import { ENDINGS, STORY_BEATS, STORY_POINTS, type MemoryItem, type StoryPoint } from './story-data';
import type { SkinId } from './types';

export type StoryEnding = keyof typeof ENDINGS;
export type JourneyQuest = 'guard' | 'courier' | 'herbalist' | 'runeTrade' | 'paintings' | 'relics';
const QUESTS: JourneyQuest[] = ['guard', 'courier', 'herbalist', 'runeTrade', 'paintings', 'relics'];
const SKINS: SkinId[] = ['knight', 'rogue', 'ironclad'];

export interface StoryProgress {
  hero: SkinId | null;
  cleared: string[];
  collected: string[];
  started: JourneyQuest[];
  done: JourneyQuest[];
  lanterns: 'release' | 'keep' | null;
  smith: 'spare' | 'exile' | null;
  lanternCompanion: boolean;
  ancestralSword: boolean;
  herbalistEscorted: boolean;
  phaseThreeWithoutExecution: boolean;
  endings: StoryEnding[];
  pendingChapterChoice: 8 | 11 | 14 | null;
  coins: number;
  tonic: number;
}
export const newStory = (): StoryProgress => ({
  hero: null, cleared: [], collected: [], started: [], done: [], lanterns: null, smith: null,
  lanternCompanion: false, ancestralSword: false, herbalistEscorted: false, phaseThreeWithoutExecution: false,
  endings: [], pendingChapterChoice: null, coins: 8, tonic: 0,
});

export function sanitizeStory(value: unknown): StoryProgress {
  const s = value && typeof value === 'object' ? value as Partial<StoryProgress> : {};
  const filterValues = <T>(input: unknown, list: readonly T[]): T[] => Array.isArray(input)
    ? [...new Set(input.filter((v): v is T => list.includes(v)))] : [];
  const count = (n: unknown, fallback: number, max: number) => typeof n === 'number' && Number.isFinite(n)
    ? Math.max(0, Math.min(max, Math.floor(n))) : fallback;
  return {
    hero: SKINS.includes(s.hero as SkinId) ? s.hero! : null,
    cleared: filterValues(s.cleared, STORY_BEATS.map((beat) => beat.id)),
    collected: filterValues(s.collected, STORY_POINTS.map((p) => p.id)),
    started: filterValues(s.started, QUESTS), done: filterValues(s.done, QUESTS),
    lanterns: s.lanterns === 'release' || s.lanterns === 'keep' ? s.lanterns : null,
    smith: s.smith === 'spare' || s.smith === 'exile' ? s.smith : null,
    lanternCompanion: s.lanternCompanion === true,
    ancestralSword: s.ancestralSword === true,
    herbalistEscorted: s.herbalistEscorted === true,
    phaseThreeWithoutExecution: s.phaseThreeWithoutExecution === true,
    endings: filterValues(s.endings, Object.keys(ENDINGS) as StoryEnding[]),
    pendingChapterChoice: s.pendingChapterChoice === 8 || s.pendingChapterChoice === 11 || s.pendingChapterChoice === 14 ? s.pendingChapterChoice : null,
    coins: count(s.coins, 8, 9999), tonic: count(s.tonic, 0, 10),
  };
}

export const unlockIndex = (s: StoryProgress) => {
  if (s.cleared.includes('den-altar') && !s.lanterns) return 8;
  if (s.cleared.includes('lo-mouth') && !s.smith) return 11;
  const next = STORY_BEATS.findIndex((b) => !s.cleared.includes(b.id));
  return next === -1 ? STORY_BEATS.length - 1 : next;
};

export const finishedChapters = (s: StoryProgress) =>
  STORY_BEATS.filter((beat, i) => i % 3 === 2 && s.cleared.includes(beat.id)).length;

export function recordStoryClear(s: StoryProgress, index: number, phaseThreeWithoutExecution = false) {
  const beat = STORY_BEATS[index];
  if (!beat || index > unlockIndex(s)) return s;
  const cleared = s.cleared.includes(beat.id);
  return {
    ...s, cleared: cleared ? s.cleared : [...s.cleared, beat.id],
    coins: Math.min(9999, s.coins + (cleared ? 1 : 4)),
    pendingChapterChoice: index === 8 || index === 11 || index === 14 ? index : s.pendingChapterChoice,
    phaseThreeWithoutExecution: s.phaseThreeWithoutExecution || (index === 14 && s.hero === 'knight' && phaseThreeWithoutExecution),
  };
}

export const countItems = (s: StoryProgress, kind: MemoryItem) =>
  STORY_POINTS.filter((p) => p.kind === kind && s.collected.includes(p.id)).length;

export function collectPoint(s: StoryProgress, point: StoryPoint) {
  if (!STORY_POINTS.some((p) => p.id === point.id) || point.stage > unlockIndex(s) || s.collected.includes(point.id)) return s;
  return { ...s, collected: [...s.collected, point.id] };
}

export function setLanternChoice(s: StoryProgress, lanterns: NonNullable<StoryProgress['lanterns']>) {
  return s.cleared.includes('den-altar') ? { ...s, lanterns, pendingChapterChoice: s.pendingChapterChoice === 8 ? null : s.pendingChapterChoice } : s;
}
export function setSmithChoice(s: StoryProgress, smith: NonNullable<StoryProgress['smith']>) {
  return s.cleared.includes('lo-mouth') ? { ...s, smith, pendingChapterChoice: s.pendingChapterChoice === 11 ? null : s.pendingChapterChoice } : s;
}

export const memoryStatus = (s: StoryProgress) => [
  { name: 'Cái Tên', complete: countItems(s, 'burial') === 10, hint: `Giúp Quạ an táng đội tuần (${countItems(s, 'burial')}/10).` },
  { name: 'Sư Tỷ', complete: s.done.includes('runeTrade'), hint: 'Ông Lái nhận một cường hóa trong lượt.' },
  { name: 'Em Gái', complete: s.lanternCompanion && countItems(s, 'lantern') === 7 && s.cleared.includes('den-altar'),
    hint: `Giữ Bé Đèn qua Đền Đèn và thắp đủ đèn (${countItems(s, 'lantern')}/7).` },
  { name: 'Khuôn Mặt', complete: s.done.includes('paintings'), hint: `Mang mảnh tranh về Lão Mực (${countItems(s, 'painting')}/6).` },
  { name: 'Lời Hứa', complete: s.done.includes('relics'), hint: `Trả di vật cho Kiều (${countItems(s, 'relic')}/3).` },
];

export function canChooseHidden(s: StoryProgress) {
  if (!s.hero || !s.cleared.includes('thanh-throne') || s.lanterns !== 'release' || s.smith !== 'spare' ||
      !memoryStatus(s).every((memory) => memory.complete)) return false;
  if (s.hero === 'knight') return s.phaseThreeWithoutExecution;
  if (s.hero === 'rogue') return s.done.includes('runeTrade');
  return s.ancestralSword;
}

export const reunionUnlocked = (s: StoryProgress) =>
  SKINS.every((skin) => s.endings.includes(`hidden-${skin}`));

export function recordEnding(s: StoryProgress, key: StoryEnding) {
  if (!s.cleared.includes('thanh-throne')) return s;
  if (key === 'reunion' && !reunionUnlocked(s)) return s;
  if (key.startsWith('hidden-') && (!canChooseHidden(s) || key !== `hidden-${s.hero}`)) return s;
  if (s.endings.includes(key) && s.pendingChapterChoice !== 14) return s;
  return { ...s, endings: s.endings.includes(key) ? s.endings : [...s.endings, key],
    pendingChapterChoice: s.pendingChapterChoice === 14 ? null : s.pendingChapterChoice };
}

export function forgeAncestralSword(s: StoryProgress) {
  if (s.hero !== 'ironclad' || s.smith !== 'spare' || !countItems(s, 'ore') || s.ancestralSword) return s;
  return { ...s, ancestralSword: true };
}

export function exchangeTonic(s: StoryProgress, buy: boolean) {
  if (buy && s.coins >= 4 && s.tonic < 10) return { ...s, coins: s.coins - 4, tonic: s.tonic + 1 };
  if (!buy && s.tonic > 0) return { ...s, coins: Math.min(9999, s.coins + 2), tonic: s.tonic - 1 };
  return s;
}

export function completeQuest(s: StoryProgress, quest: JourneyQuest) {
  if (!s.started.includes(quest) || s.done.includes(quest)) return s;
  const requirements: Partial<Record<JourneyQuest, [MemoryItem, number]>> = {
    guard: ['burial', 10], courier: ['letter', 5], herbalist: ['herb', 3], paintings: ['painting', 6], relics: ['relic', 3],
  };
  const needed = requirements[quest];
  if (quest === 'herbalist' && !s.herbalistEscorted) return s;
  if (needed && countItems(s, needed[0]) < needed[1]) return s;
  return { ...s, done: [...s.done, quest], coins: Math.min(9999, s.coins + 3) };
}
