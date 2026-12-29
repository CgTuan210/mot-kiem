import { afterEach, describe, expect, it, vi } from 'vitest';
import { chronicleDuelMoves } from '../src/bosses';
import { GATE_TRIGGER_X, newGame, step } from '../src/logic';
import { finishChronicleStage, loadProgress, saveCheckpointData } from '../src/progress';
import { STORY_BEATS, STORY_POINTS } from '../src/story-data';
import {
  canChooseHidden, collectPoint, completeQuest, exchangeTonic, forgeAncestralSword, memoryStatus,
  newStory, recordEnding, recordStoryClear, reunionUnlocked, sanitizeStory,
  setLanternChoice, setSmithChoice, unlockIndex, type StoryProgress,
} from '../src/story-progress';
import { STAGES, STORY_STAGES } from '../src/stages';
import { distanceVolume, stopAvailable, targetVillageCamera, VILLAGE_STOPS, villagePosition, villageWindowCount } from '../src/village';

afterEach(() => vi.unstubAllGlobals());

const rest = { move: 0, jump: false, dash: 0, slash: false, block: false } as const;
const completeJournal = () => sanitizeStory({
  ...newStory(), hero: 'knight', cleared: STORY_BEATS.map((beat) => beat.id),
  collected: STORY_POINTS.map((point) => point.id), lanternCompanion: true,
  done: ['guard', 'runeTrade', 'paintings', 'relics'], lanterns: 'release', smith: 'spare',
});

describe('Năm chương', () => {
  it('có 15 mã ổn định, đúng thứ tự vùng, sáu boss và ít nhất hai đợt cho mỗi màn', () => {
    expect(new Set(STORY_STAGES.map((stage) => stage.id)).size).toBe(15);
    expect(STORY_STAGES.map((stage) => stage.biome)).toEqual(
      ['forest', 'marsh', 'temple', 'forge', 'citadel'].flatMap((biome) => Array(3).fill(biome)),
    );
    expect(STORY_STAGES.flatMap((stage, index) => stage.segments.some((s) => s.kind === 'boss') ? [index + 1] : []))
      .toEqual([3, 6, 9, 12, 14, 15]);
    expect(STORY_STAGES.every((stage) => stage.segments.filter((s) => s.kind === 'wave').length >= 2)).toBe(true);
  });

  it('giữ các đòn riêng của Chúa Tể theo đúng ba pha truyện', () => {
    expect(chronicleDuelMoves(1).every((move) => move.attackKind !== 'slam' && !move.unblockable)).toBe(true);
    expect(chronicleDuelMoves(2).map((move) => move.id)).toContain('aerial_dive');
    expect(chronicleDuelMoves(3).map((move) => move.id)).not.toContain('aerial_dive');
    expect(chronicleDuelMoves(3).map((move) => move.id)).toContain('eclipse_feint');
  });

  it('cho đánh Người Không Tên trong NG+ riêng mà không đổi mười lăm màn chính', () => {
    const game = newGame({ mode: 'chronicleNgPlus', skin: 'rogue', weapon: 'dualblades' });
    expect(game.bossActive).toBe(true);
    expect(game.b.ngPlus).toBe(true);
    game.b.hp = 0;
    expect(step(game, rest, 1 / 60).some((event) => event.type === 'won')).toBe(true);
    expect(game.state).toBe('won');
    expect(STORY_STAGES).toHaveLength(15);
  });

  it('để người chơi tìm ký ức sau đợt cuối và chỉ hoàn thành khi qua cổng', () => {
    const game = newGame({ weapon: 'sword', skin: 'knight', mode: 'chronicle', stageIndex: 0,
      checkpoint: { weaponId: 'sword', skinId: 'knight', stageIndex: 0, segmentIndex: 1, x: 110, mode: 'chronicle' } });
    game.reinforcementsLeft = 0;
    game.enemies.forEach((enemy) => { enemy.hp = 0; });
    const events = step(game, rest, 1 / 60);
    expect(game.state).toBe('gate');
    expect(events.some((event) => event.type === 'stageComplete')).toBe(false);
    game.p.x = GATE_TRIGGER_X + 2;
    expect(step(game, rest, 1 / 60).map((event) => event.type)).toEqual(['stageComplete', 'won']);
  });

  it('vẫn chém, nối combo và tung kỹ năng sau khi dọn đợt cuối', () => {
    const game = newGame({ mode: 'chronicle', weapon: 'sword', segmentIndex: 1 });
    game.reinforcementsLeft = 0;
    game.enemies.forEach(enemy => { enemy.hp = 0; });
    expect(step(game, rest, 1 / 60).some(event => event.type === 'gateOpen')).toBe(true);

    const attack = (input: Partial<Parameters<typeof step>[1]>) => step(game, { ...rest, ...input }, 1 / 60);
    expect(attack({ slash: true }).find(event => event.type === 'slash')?.comboBeat).toBe(1);
    while (game.p.slashCd > 0) attack({});
    expect(attack({ slash: true }).find(event => event.type === 'slash')?.comboBeat).toBe(2);

    while (game.p.skill1Cd > 0 || game.p.slashT > 0) attack({});
    expect(attack({ skill1: true }).some(event => event.type === 'skill1')).toBe(true);
    expect(game.projs.some(projectile => projectile.owner === 'player')).toBe(true);
    expect(game.state).toBe('gate');
  });

  it('cho chém khi đi qua cổng sau boss, kể cả khi cờ kết liễu còn sót', () => {
    const game = newGame({ mode: 'story', segmentIndex: STAGES[0].segments.length - 1 });
    game.p.x = 375;
    game.b.x = 390;
    game.b.hp = 0;
    game.b.canExecute = true;
    expect(step(game, rest, 1 / 60).some(event => event.type === 'stageComplete')).toBe(true);
    expect(game.state).toBe('stageClear');
    const events = step(game, { ...rest, slash: true }, 1 / 60);
    expect(events.some(event => event.type === 'slash')).toBe(true);
    expect(events.some(event => event.type === 'execute' || event.type === 'stageComplete')).toBe(false);
  });

  it('giữ điểm lưu cũ, tiến trình và điểm lưu mới theo hai mã màn riêng', () => {
    const storage = new Map([['motkiem_progress_v7', JSON.stringify({
      unlockedStageId: 'citadel-1', records: { 'forest-1': { stars: 3, bestTime: 26 } },
      checkpoint: { stageId: 'citadel-1', segmentIndex: 1, x: 200, weaponId: 'sword', skinId: 'knight' },
    })]]);
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key), setItem: (key: string, value: string) => storage.set(key, value) });
    const old = loadProgress();
    expect(old.chronicle).toEqual(newStory());
    saveCheckpointData({ stageIndex: 0, segmentIndex: 1, x: 150, weaponId: 'sword', skinId: 'knight', mode: 'chronicle' });
    const both = loadProgress();
    expect(both.checkpoint).toEqual(old.checkpoint);
    expect(both.records).toEqual(old.records);
    expect(both.chronicleCheckpoint).toMatchObject({ stageIndex: 0, mode: 'chronicle' });
    expect(JSON.parse(storage.get('motkiem_progress_v7')!).chronicleCheckpoint.stageId).toBe('rum-road');
    finishChronicleStage(both, 0, 'sword', {}, false);
    expect(loadProgress().checkpoint).toEqual(old.checkpoint);
    expect(loadProgress().chronicleCheckpoint).toBeNull();
    expect(loadProgress().chronicle.cleared).toEqual(['rum-road']);
  });

  it('giữ điểm lưu ở màn đang đi khi lưu hoặc hoàn thành một màn cũ', () => {
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key), setItem: (key: string, value: string) => storage.set(key, value) });
    finishChronicleStage(loadProgress(), 0, 'sword', {}, false);
    const base = { segmentIndex: 1, weaponId: 'sword', skinId: 'knight', mode: 'chronicle' } as const;
    saveCheckpointData({ ...base, stageIndex: 1, x: 150 });
    saveCheckpointData({ ...base, stageIndex: 0, x: 210 });
    expect(loadProgress().chronicleCheckpoint).toMatchObject({ stageIndex: 1, x: 150 });
    finishChronicleStage(loadProgress(), 0, 'sword', {}, false);
    expect(loadProgress().chronicleCheckpoint).toMatchObject({ stageIndex: 1, x: 150 });
    finishChronicleStage(loadProgress(), 1, 'sword', {}, false);
    expect(loadProgress().chronicleCheckpoint).toBeNull();
  });
});

describe('Ký ức và ngôi làng', () => {
  it('giới hạn điều kiện kết ẩn chung và riêng, hỗ trợ chơi lại lựa chọn', () => {
    const knight = completeJournal();
    expect(memoryStatus(knight).every((memory) => memory.complete)).toBe(true);
    expect(canChooseHidden(knight)).toBe(false);
    const clean = recordStoryClear(knight, 14, true);
    expect(canChooseHidden(clean)).toBe(true);
    expect(recordEnding(clean, 'hidden-rogue')).toBe(clean);
    expect(canChooseHidden(setLanternChoice(clean, 'keep'))).toBe(false);
    expect(canChooseHidden(setSmithChoice(clean, 'exile'))).toBe(false);
    const rogue = { ...recordEnding(clean, 'hidden-knight'), hero: 'rogue' } satisfies StoryProgress;
    expect(canChooseHidden({ ...rogue, done: rogue.done.filter((quest) => quest !== 'runeTrade') })).toBe(false);
    const ironclad = { ...recordEnding(rogue, 'hidden-rogue'), hero: 'ironclad' } satisfies StoryProgress;
    expect(canChooseHidden(ironclad)).toBe(false);
    const last = recordEnding(forgeAncestralSword(ironclad), 'hidden-ironclad');
    expect(reunionUnlocked(last)).toBe(true);
    expect(recordEnding(last, 'reunion').endings).toContain('reunion');
  });

  it('không mở chương kế tiếp khi lựa chọn chưa lưu và không đếm ký ức trùng lặp', () => {
    const story = sanitizeStory({ cleared: STORY_BEATS.slice(0, 9).map((beat) => beat.id) });
    expect(unlockIndex(story)).toBe(8);
    expect(unlockIndex(setLanternChoice(story, 'release'))).toBe(9);
    const cleared = recordStoryClear(story, 8);
    expect(sanitizeStory(cleared).pendingChapterChoice).toBe(8);
    expect(setLanternChoice(cleared, 'keep').pendingChapterChoice).toBeNull();
    const loot = collectPoint(story, STORY_POINTS[0]);
    expect(collectPoint(loot, STORY_POINTS[0])).toBe(loot);
    expect(memoryStatus({ ...completeJournal(), lanternCompanion: false })[2].complete).toBe(false);
    expect(collectPoint(newStory(), STORY_POINTS.find((point) => point.stage === 13)!)).toEqual(newStory());
  });

  it('nhận và trả nhiệm vụ thật, thuốc có giá mua và bán, làng có biên và âm thanh theo khoảng cách', () => {
    const start = newStory();
    expect(exchangeTonic(start, true)).toMatchObject({ coins: 4, tonic: 1 });
    expect(exchangeTonic(exchangeTonic(start, true), false)).toMatchObject({ coins: 6, tonic: 0 });
    const tale = { ...completeJournal(), done: [], started: ['herbalist'] } satisfies StoryProgress;
    expect(completeQuest(tale, 'herbalist')).toBe(tale);
    expect(completeQuest({ ...tale, herbalistEscorted: true }, 'herbalist').done).toContain('herbalist');
    const forge = VILLAGE_STOPS.find((stop) => stop.id === 'forge')!;
    expect(stopAvailable(forge, setSmithChoice(tale, 'exile'))).toBe(false);
    expect(villageWindowCount(tale)).toBeGreaterThan(villageWindowCount(start));
    expect(villagePosition(32, -1, true, 1 / 30)).toBe(30);
    expect(villagePosition(100, 1, true, 1 / 30)).toBeGreaterThan(villagePosition(100, 1, false, 1 / 30));
    expect(targetVillageCamera(1550, 800, 0)).toBe(800);
    expect(distanceVolume(12, 12, 100)).toBe(1);
    expect(distanceVolume(112, 12, 100)).toBe(0);
  });
});
