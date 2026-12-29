import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newGame, step, tonicHealAmount, TONIC_COOLDOWN, tryUseTonic, type Game, type Input } from '../src/logic';
import { defaultProgress, finishChronicleStage, loadProgress, saveChronicle, saveProgress } from '../src/progress';
import { exchangeTonic, newStory } from '../src/story-progress';

const context = { inBattle: true, blockHeld: false };
const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };
const game = () => {
  const g = newGame({ skin: 'knight', characterLevel: 30, mode: 'chronicle', rng: () => 0.9 });
  g.p.hp = 70;
  return g;
};
const inventory = () => ({ ...newStory(), tonic: 3 });

describe('Thuốc — hồi theo HP tối đa, khóa thao tác và lưu kho', () => {
  it('Hiệp sĩ 158 HP: hồi đúng 21, các mức thấp hơn có sàn 20', () => {
    const g = game();
    const story = inventory();
    expect(g.p.maxHp).toBe(158);
    expect(tonicHealAmount(158)).toBe(21);
    expect(tonicHealAmount(100)).toBe(20);
    const result = tryUseTonic(g, story, context);
    expect(result).toMatchObject({ healed: 21, story: { tonic: 2, coins: story.coins } });
    expect(g.p.hp).toBe(91);
    expect(g.tonicCd).toBe(TONIC_COOLDOWN);
    expect(story.tonic).toBe(3);
  });

  it('HP 150/158 chỉ hồi 8, không vượt max HP', () => {
    const g = game();
    g.p.hp = 150;
    expect(tryUseTonic(g, inventory(), context)?.healed).toBe(8);
    expect(g.p.hp).toBe(158);
  });

  const invalid: [string, (g: Game) => void][] = [
    ['HP 0, không hồi sinh', g => { g.p.hp = 0; }],
    ['HP đầy', g => { g.p.hp = g.p.maxHp; }],
    ['đang chặn', g => { g.p.blocking = true; }],
    ['đang Kỹ 1', g => { g.p.slashKind = 'skill1'; g.p.slashT = 0.1; }],
    ['đang Kỹ 2', g => { g.p.slashKind = 'skill2'; g.p.slashT = 0.1; }],
    ['đang Tuyệt', g => { g.p.ultiT = 0.1; }],
    ['animation Tuyệt chưa hết', g => { g.p.slashKind = 'ulti'; g.p.slashT = 0.1; }],
    ['đang hồi chiêu thuốc', g => { g.tonicCd = 0.01; }],
    ['đang respawn', g => { g.state = 'respawn'; }],
    ['đã thua', g => { g.state = 'lost'; }],
    ['đã thắng', g => { g.state = 'won'; }],
    ['đang chọn boon', g => { g.state = 'boonPick'; }],
    ['tập luyện', g => { g.mode = 'training'; }],
  ];
  it.each(invalid)('%s: không trừ thuốc, không hồi HP', (_, set) => {
    const g = game();
    set(g);
    const before = { hp: g.p.hp, cd: g.tonicCd };
    const story = inventory();
    expect(tryUseTonic(g, story, context)).toBeNull();
    expect(g.p.hp).toBe(before.hp);
    expect(g.tonicCd).toBe(before.cd);
    expect(story.tonic).toBe(3);
  });

  it('Chặn vừa được giữ trước lần cập nhật simulation, sảnh/menu và x0 đều không dùng được', () => {
    const g = game();
    const story = inventory();
    expect(tryUseTonic(g, story, { ...context, blockHeld: true })).toBeNull();
    expect(tryUseTonic(g, story, { ...context, inBattle: false })).toBeNull();
    expect(tryUseTonic(g, { ...story, tonic: 0 }, context)).toBeNull();
    expect(g.p.hp).toBe(70);
    expect(g.tonicCd).toBe(0);
  });

  it('cooldown thật 1.5s giữa hai lần dùng, không dùng chung cooldown hồi máu khác', () => {
    const g = game();
    g.p.healCd = 1;
    g.p.inv = 100;
    const first = tryUseTonic(g, inventory(), context)!;
    expect(first.healed).toBe(21);
    expect(g.p.healCd).toBe(1);
    expect(tryUseTonic(g, first.story, context)).toBeNull();
    for (let i = 0; i < 149; i++) step(g, none, 0.01);
    expect(tryUseTonic(g, first.story, context)).toBeNull();
    step(g, none, 0.01);
    // Avoid a fractional floating point remainder at the exact boundary.
    step(g, none, 0.001);
    expect(tryUseTonic(g, first.story, context)?.story.tonic).toBe(1);
  });

  it('giữ giá 4/2 Xu và tối đa 10 viên', () => {
    const s = { ...newStory(), coins: 100, tonic: 9 };
    const bought = exchangeTonic(s, true);
    expect(bought).toMatchObject({ coins: 96, tonic: 10 });
    expect(exchangeTonic(bought, true)).toBe(bought);
    expect(exchangeTonic(bought, false)).toMatchObject({ coins: 98, tonic: 9 });
  });

  describe('save thật qua API progress', () => {
    let previous: PropertyDescriptor | undefined;
    beforeEach(() => {
      previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
      const store = new Map<string, string>();
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      } });
    });
    afterEach(() => {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    });
    it('uống 3 viên cách đủ cooldown, save lập tức, cuối trận và reload còn đúng 0', () => {
      let progress = { ...defaultProgress(), chronicle: inventory() };
      saveProgress(progress);
      const g = game();
      g.p.inv = 100;
      for (let i = 0; i < 3; i++) {
        const result = tryUseTonic(g, progress.chronicle, context)!;
        expect(result.healed).toBe(21);
        progress = saveChronicle(progress, result.story);
        expect(loadProgress().chronicle.tonic).toBe(2 - i);
        expect(tryUseTonic(g, progress.chronicle, context)).toBeNull();
        for (let frame = 0; frame < 92; frame++) step(g, none, 1 / 60);
      }
      progress = finishChronicleStage(progress, 0, 'sword', {}, false);
      expect(progress.chronicle.tonic).toBe(0);
      expect(loadProgress().chronicle.tonic).toBe(0);
    });
  });
});
