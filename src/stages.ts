import { STORY_BEATS, storyChapter } from './story-data';
import { BOSSES, getBossMaxHp } from './bosses';
import type {
  ArenaTrap,
  BiomeId,
  BossId,
  ChestRewardKind,
  EliteAffix,
  EnemyKind,
  Platform,
  TrapKind,
  WaveObjective,
} from './types';

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  isMiniBoss?: boolean;
  name?: string;
  eliteAffix?: EliteAffix;
}

export interface TotemSpawn {
  x: number;
  hp: number;
  summonInterval?: number;
}

export interface ReinforcementSquad {
  spawns: EnemySpawn[];
}

export interface ChestSpawn {
  x: number;
  rewardType: ChestRewardKind;
  secret?: boolean;
}

export interface TrapSpawn {
  kind: TrapKind;
  x: number;
  w: number;
  cycle: number;
  activeDur: number;
  dmg: number;
}

export type SegmentConfig =
  | {
      kind: 'wave';
      spawns: EnemySpawn[];
      reinforcementWaves?: number;
      objective?: WaveObjective;
      objectiveDuration?: number;
      totems?: TotemSpawn[];
      hasSavepoint?: boolean;
      hasBoon?: boolean;
      optionalChallenge?: 'fastClear' | 'noHit';
      platforms?: Platform[];
      traps?: TrapSpawn[];
      chests?: ChestSpawn[];
    }
  | {
      kind: 'boss';
      bossId: BossId;
      hasSavepoint?: boolean;
      hasBoon?: boolean;
      platforms?: Platform[];
    };

export interface StageConfig {
  id: string;
  index: number;
  biome: BiomeId;
  name: string;
  subtitle: string;
  bossId: BossId;
  bossName: string;
  bossHp: number;
  bossHitW: number;
  bossHitH: number;
  chargeHitH: number;
  bossScale: number;
  rageThreshold: number;
  speedMult: number;
  atkDmg: { swipe: number; charge: number; slam: number; proj: number };
  reflectDmg: number;
  waveSpeed: number;
  slamHeight: number;
  themeColor: string;
  parTime: number;
  reinforcementPool: ReinforcementSquad[];
  segments: SegmentConfig[];
}

function makeStage(
  index: number,
  id: string,
  biome: BiomeId,
  name: string,
  subtitle: string,
  bossId: BossId,
  themeColor: string,
  parTime: number,
  reinforcementPool: ReinforcementSquad[],
  segments: SegmentConfig[]
): StageConfig {
  const b = BOSSES[bossId];
  return {
    id,
    index,
    biome,
    name,
    subtitle,
    bossId,
    bossName: b.name,
    bossHp: getBossMaxHp(bossId, false),
    bossHitW: b.hitW,
    bossHitH: b.hitH,
    chargeHitH: b.chargeHitH,
    bossScale: b.scale,
    rageThreshold: b.phaseThresholds[0] ?? 0.55,
    speedMult: 0.96 + index * 0.05,
    atkDmg: {
      swipe: 16 + index * 2,
      charge: 20 + index * 2,
      slam: 22 + index * 2,
      proj: 13 + index * 1.5,
    },
    reflectDmg: b.reflectDmg,
    waveSpeed: 310 + index * 18,
    slamHeight: Math.min(148, 120 + index * 5),
    themeColor,
    parTime,
    reinforcementPool,
    segments,
  };
}

const legacyStages: StageConfig[] = [
  makeStage(
    0,
    'forest-1',
    'forest',
    'Rừng Trăng Xám I',
    'Bìa Rừng Sương',
    'rust_knight',
    '#a5f3fc',
    95,
    [
      { spawns: [{ kind: 'grunt', x: 520, eliteAffix: 'frenzy' }, { kind: 'dasher', x: 660 }] },
      { spawns: [{ kind: 'shield', x: 580, eliteAffix: 'armored' }, { kind: 'archer', x: 700 }] },
      { spawns: [{ kind: 'grunt', x: 240 }, { kind: 'flyer', x: 610 }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        traps: [{ kind: 'spikes', x: 365, w: 50, cycle: 4.6, activeDur: 0.8, dmg: 8 }],
        spawns: [
          { kind: 'grunt', x: 480 },
          { kind: 'grunt', x: 590 },
          { kind: 'dasher', x: 690 },
        ],
        chests: [{ x: 380, rewardType: 'materials', secret: true }],
      },
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        platforms: [{ x: 400, y: 184, w: 170 }],
        spawns: [
          { kind: 'shield', x: 490 },
          { kind: 'archer', x: 660 },
          { kind: 'flyer', x: 600 },
        ],
      },
      { kind: 'boss', bossId: 'rust_knight', hasSavepoint: true },
    ]
  ),
  makeStage(
    1,
    'forest-2',
    'forest',
    'Rừng Trăng Xám II',
    'Nghĩa Địa Cổ',
    'sword_spirit',
    '#8ce99a',
    120,
    [
      { spawns: [{ kind: 'assassin', x: 600, eliteAffix: 'leech' }, { kind: 'grunt', x: 460 }] },
      { spawns: [{ kind: 'shield', x: 540, eliteAffix: 'armored' }, { kind: 'archer', x: 700 }] },
      { spawns: [{ kind: 'dasher', x: 660, eliteAffix: 'explosive' }, { kind: 'flyer', x: 320 }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        platforms: [{ x: 280, y: 184, w: 150 }, { x: 560, y: 184, w: 150 }],
        traps: [{ kind: 'spikes', x: 527, w: 72, cycle: 4.2, activeDur: 0.9, dmg: 10 }],
        spawns: [
          { kind: 'grunt', x: 470 },
          { kind: 'assassin', x: 610, eliteAffix: 'leech' },
          { kind: 'archer', x: 710 },
        ],
      },
      {
        kind: 'wave',
        objective: 'destroyTotem',
        totems: [{ x: 640, hp: 28, summonInterval: 6.5 }],
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        optionalChallenge: 'noHit',
        chests: [{ x: 680, rewardType: 'heal', secret: true }],
        spawns: [
          { kind: 'shield', x: 500, eliteAffix: 'armored' },
          { kind: 'flyer', x: 590 },
        ],
      },
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        spawns: [
          { kind: 'brute', x: 580, isMiniBoss: true, name: 'Thiết Kỵ Thủ Mộ', eliteAffix: 'armored' },
          { kind: 'archer', x: 715 },
        ],
      },
      { kind: 'boss', bossId: 'sword_spirit', hasSavepoint: true },
    ]
  ),
  makeStage(
    2,
    'temple-1',
    'temple',
    'Đền Lửa Cổ I',
    'Hành Lang Phù Văn',
    'red_executioner',
    '#ff922b',
    115,
    [
      { spawns: [{ kind: 'dasher', x: 620, eliteAffix: 'explosive' }, { kind: 'mage', x: 700 }] },
      { spawns: [{ kind: 'grunt', x: 500, eliteAffix: 'frenzy' }, { kind: 'shield', x: 630 }] },
      { spawns: [{ kind: 'assassin', x: 260, eliteAffix: 'leech' }, { kind: 'flyer', x: 650 }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        traps: [{ kind: 'fireVent', x: 410, w: 54, cycle: 3.6, activeDur: 1.1, dmg: 12 }],
        spawns: [
          { kind: 'dasher', x: 490, eliteAffix: 'explosive' },
          { kind: 'mage', x: 685 },
          { kind: 'grunt', x: 580 },
        ],
      },
      {
        kind: 'wave',
        objective: 'survive',
        objectiveDuration: 30,
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        chests: [{ x: 320, rewardType: 'runeShard', secret: true }],
        spawns: [
          { kind: 'warden', x: 660 },
          { kind: 'brute', x: 540, eliteAffix: 'frenzy' },
          { kind: 'flyer', x: 620 },
        ],
      },
      { kind: 'boss', bossId: 'red_executioner', hasSavepoint: true },
    ]
  ),
  makeStage(
    3,
    'temple-2',
    'temple',
    'Đền Lửa Cổ II',
    'Lò Dung Nham',
    'lava_colossus',
    '#ff6b35',
    130,
    [
      { spawns: [{ kind: 'shield', x: 520, eliteAffix: 'armored' }, { kind: 'mage', x: 690 }] },
      { spawns: [{ kind: 'dasher', x: 280, eliteAffix: 'explosive' }, { kind: 'assassin', x: 640 }] },
      { spawns: [{ kind: 'grunt', x: 560, eliteAffix: 'frenzy' }, { kind: 'warden', x: 700 }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'destroyTotem',
        totems: [
          { x: 310, hp: 24, summonInterval: 6.5 },
          { x: 670, hp: 24, summonInterval: 7.2 },
        ],
        reinforcementWaves: 2,
        platforms: [{ x: 410, y: 184, w: 180 }],
        traps: [{ kind: 'fireVent', x: 300, w: 54, cycle: 3.8, activeDur: 1.1, dmg: 14 }],
        spawns: [
          { kind: 'shield', x: 490 },
          { kind: 'mage', x: 695 },
        ],
      },
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        optionalChallenge: 'fastClear',
        spawns: [
          { kind: 'brute', x: 520, isMiniBoss: true, name: 'Vệ Binh Hỏa Ngục', eliteAffix: 'explosive' },
          { kind: 'warden', x: 690 },
        ],
      },
      {
        kind: 'boss',
        bossId: 'lava_colossus',
        hasSavepoint: true,
        platforms: [{ x: 250, y: 184, w: 140 }, { x: 550, y: 184, w: 140 }],
      },
    ]
  ),
  makeStage(
    4,
    'citadel-1',
    'citadel',
    'Thành Hắc Ám I',
    'Cổng Xích Sắt',
    'shadow_king',
    '#da77f2',
    130,
    [
      { spawns: [{ kind: 'assassin', x: 560, eliteAffix: 'frenzy' }, { kind: 'mage', x: 700 }] },
      { spawns: [{ kind: 'dasher', x: 280, eliteAffix: 'explosive' }, { kind: 'shield', x: 640, eliteAffix: 'armored' }] },
      { spawns: [{ kind: 'warden', x: 680 }, { kind: 'flyer', x: 520, eliteAffix: 'leech' }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        traps: [{ kind: 'spikes', x: 360, w: 60, cycle: 3.4, activeDur: 1.0, dmg: 14 }],
        spawns: [
          { kind: 'assassin', x: 500, eliteAffix: 'frenzy' },
          { kind: 'dasher', x: 610, eliteAffix: 'explosive' },
          { kind: 'mage', x: 710 },
        ],
      },
      {
        kind: 'wave',
        objective: 'survive',
        objectiveDuration: 30,
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        chests: [{ x: 410, rewardType: 'runeShard', secret: true }],
        spawns: [
          { kind: 'warden', x: 680 },
          { kind: 'shield', x: 490, eliteAffix: 'armored' },
          { kind: 'assassin', x: 720, eliteAffix: 'leech' },
        ],
      },
      { kind: 'boss', bossId: 'shadow_king', hasSavepoint: true },
    ]
  ),
  makeStage(
    5,
    'citadel-2',
    'citadel',
    'Thành Hắc Ám II',
    'Ngai Trăng Máu',
    'dark_lord',
    '#f783ac',
    155,
    [
      { spawns: [{ kind: 'assassin', x: 540, eliteAffix: 'leech' }, { kind: 'mage', x: 700, eliteAffix: 'explosive' }] },
      { spawns: [{ kind: 'shield', x: 480, eliteAffix: 'armored' }, { kind: 'dasher', x: 680, eliteAffix: 'frenzy' }] },
      { spawns: [{ kind: 'brute', x: 560, eliteAffix: 'armored' }, { kind: 'flyer', x: 320 }] },
    ],
    [
      {
        kind: 'wave',
        objective: 'destroyTotem',
        traps: [{ kind: 'spikes', x: 410, w: 102, cycle: 3.6, activeDur: 1, dmg: 18 }],
        totems: [
          { x: 260, hp: 30, summonInterval: 6.2 },
          { x: 680, hp: 30, summonInterval: 6.8 },
        ],
        reinforcementWaves: 2,
        platforms: [{ x: 290, y: 184, w: 145 }, { x: 540, y: 184, w: 145 }],
        spawns: [
          { kind: 'shield', x: 470, eliteAffix: 'armored' },
          { kind: 'mage', x: 705 },
        ],
      },
      {
        kind: 'wave',
        objective: 'eliminate',
        reinforcementWaves: 2,
        hasSavepoint: true,
        hasBoon: true,
        spawns: [
          { kind: 'brute', x: 500, isMiniBoss: true, name: 'Đại Tướng Bóng Đêm', eliteAffix: 'leech' },
          { kind: 'warden', x: 660 },
          { kind: 'archer', x: 730 },
        ],
      },
      {
        kind: 'boss',
        bossId: 'dark_lord',
        hasSavepoint: true,
        platforms: [{ x: 240, y: 186, w: 130 }, { x: 560, y: 186, w: 130 }],
      },
    ]
  ),
];

type WaveConfig = Extract<SegmentConfig, { kind: 'wave' }>;

function squad(...spawns: EnemySpawn[]): ReinforcementSquad {
  return { spawns };
}

function trap(kind: TrapKind, x: number, w: number, cycle: number, dmg: number): TrapSpawn {
  return { kind, x, w, cycle, activeDur: kind === 'iceVent' ? 0.85 : 1, dmg };
}

function chapterWaves(first: WaveConfig, second: WaveConfig, bossId: BossId, platforms: Platform[]): SegmentConfig[] {
  return [
    first,
    { ...second, hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId, platforms, hasSavepoint: true },
  ];
}

// Legacy chapters keep their segment order so old checkpoints land in the same battle.
const addedStages = [
  makeStage(2, 'forest-3', 'forest', 'Rừng Trăng Xám III', 'Cầu Rễ Cổ', 'rust_knight', '#a3cb86', 124, [
    squad({ kind: 'flyer', x: 690 }, { kind: 'grunt', x: 252, eliteAffix: 'explosive' }),
    squad({ kind: 'warden', x: 710 }, { kind: 'dasher', x: 564, eliteAffix: 'frenzy' }),
  ], chapterWaves(
    { kind: 'wave', objective: 'survive', objectiveDuration: 30, spawns: [{ kind: 'flyer', x: 520 }, { kind: 'archer', x: 724 }], platforms: [{ x: 370, y: 197, w: 208 }], traps: [trap('spikes', 352, 84, 3.9, 11)] },
    { kind: 'wave', objective: 'destroyTotem', totems: [{ x: 635, hp: 32 }], spawns: [{ kind: 'brute', x: 480, eliteAffix: 'armored' }, { kind: 'warden', x: 668 }], platforms: [{ x: 285, y: 185, w: 157 }] },
    'rust_knight', [{ x: 288, y: 196, w: 165 }]
  )),
  makeStage(5, 'temple-3', 'temple', 'Đền Lửa Cổ III', 'Cầu Tro Than', 'red_executioner', '#ffa36c', 148, [
    squad({ kind: 'brute', x: 592, eliteAffix: 'explosive' }, { kind: 'mage', x: 731 }),
    squad({ kind: 'archer', x: 466 }, { kind: 'assassin', x: 620, eliteAffix: 'leech' }),
  ], chapterWaves(
    { kind: 'wave', objective: 'destroyTotem', totems: [{ x: 240, hp: 26 }, { x: 641, hp: 33 }], spawns: [{ kind: 'warden', x: 517 }, { kind: 'dasher', x: 692, eliteAffix: 'explosive' }], traps: [trap('fireVent', 382, 72, 4.1, 16), trap('fireVent', 785, 20, 5.1, 16)], platforms: [{ x: 400, y: 192, w: 190 }] },
    { kind: 'wave', objective: 'survive', objectiveDuration: 30, spawns: [{ kind: 'flyer', x: 535, eliteAffix: 'frenzy' }, { kind: 'brute', x: 602 }, { kind: 'mage', x: 745 }] },
    'red_executioner', [{ x: 522, y: 194, w: 135 }]
  )),
  makeStage(6, 'snow-1', 'snow', 'Tuyết Sơn I', 'Đèo Gió Trắng', 'sword_spirit', '#9de4f8', 137, [
    squad({ kind: 'frostWolf', x: 499, eliteAffix: 'frenzy' }, { kind: 'flyer', x: 705 }),
    squad({ kind: 'iceSeer', x: 740 }, { kind: 'frostWolf', x: 282 }),
  ], chapterWaves(
    { kind: 'wave', spawns: [{ kind: 'frostWolf', x: 403 }, { kind: 'frostWolf', x: 564 }, { kind: 'iceSeer', x: 688 }], platforms: [{ x: 394, y: 188, w: 142 }], traps: [trap('iceVent', 455, 70, 3.7, 14)] },
    { kind: 'wave', objective: 'survive', objectiveDuration: 30, spawns: [{ kind: 'frostWolf', x: 637, eliteAffix: 'frenzy' }, { kind: 'archer', x: 706 }], platforms: [{ x: 535, y: 194, w: 180 }], chests: [{ x: 350, rewardType: 'materials', secret: true }] },
    'sword_spirit', [{ x: 234, y: 185, w: 104 }]
  )),
  makeStage(7, 'snow-2', 'snow', 'Tuyết Sơn II', 'Hồ Băng Nứt', 'lava_colossus', '#b9e4ff', 150, [
    squad({ kind: 'frostWolf', x: 240 }, { kind: 'iceSeer', x: 680, eliteAffix: 'leech' }),
    squad({ kind: 'shield', x: 498, eliteAffix: 'armored' }, { kind: 'frostWolf', x: 605 }),
  ], chapterWaves(
    { kind: 'wave', objective: 'destroyTotem', totems: [{ x: 300, hp: 30 }, { x: 722, hp: 31 }], spawns: [{ kind: 'iceSeer', x: 670 }, { kind: 'shield', x: 497, eliteAffix: 'armored' }], platforms: [{ x: 280, y: 190, w: 112 }, { x: 620, y: 166, w: 132 }], traps: [trap('iceVent', 277, 82, 4.3, 15), trap('iceVent', 626, 88, 3.4, 15)] },
    { kind: 'wave', spawns: [{ kind: 'frostWolf', x: 530, eliteAffix: 'explosive' }, { kind: 'warden', x: 702 }] },
    'lava_colossus', [{ x: 379, y: 173, w: 207 }]
  )),
  makeStage(8, 'snow-3', 'snow', 'Tuyết Sơn III', 'Điện Hàn Vương', 'frost_regent', '#c8f3ff', 158, [
    squad({ kind: 'iceSeer', x: 554, eliteAffix: 'explosive' }, { kind: 'iceSeer', x: 716 }),
    squad({ kind: 'frostWolf', x: 209, eliteAffix: 'leech' }, { kind: 'warden', x: 732 }),
  ], chapterWaves(
    { kind: 'wave', objective: 'survive', objectiveDuration: 30, spawns: [{ kind: 'iceSeer', x: 455 }, { kind: 'frostWolf', x: 580 }, { kind: 'iceSeer', x: 737, eliteAffix: 'armored' }], platforms: [{ x: 379, y: 171, w: 184 }], traps: [trap('iceVent', 518, 124, 4.8, 18)] },
    { kind: 'wave', objective: 'destroyTotem', totems: [{ x: 595, hp: 40 }], spawns: [{ kind: 'frostWolf', x: 472, eliteAffix: 'frenzy' }, { kind: 'shield', x: 628 }, { kind: 'iceSeer', x: 724 }], platforms: [{ x: 297, y: 166, w: 115 }, { x: 490, y: 200, w: 133 }] },
    'frost_regent', [{ x: 188, y: 199, w: 110 }, { x: 643, y: 179, w: 140 }]
  )),
  makeStage(10, 'citadel-vault', 'citadel', 'Thành Hắc Ám II', 'Mật Thất U Ảnh', 'shadow_king', '#e684db', 170, [
    squad({ kind: 'assassin', x: 224, eliteAffix: 'leech' }, { kind: 'brute', x: 676, eliteAffix: 'frenzy' }),
    squad({ kind: 'mage', x: 720 }, { kind: 'warden', x: 647 }, { kind: 'flyer', x: 553 }),
  ], chapterWaves(
    { kind: 'wave', objective: 'destroyTotem', totems: [{ x: 195, hp: 37 }, { x: 699, hp: 37 }], spawns: [{ kind: 'assassin', x: 441, eliteAffix: 'explosive' }, { kind: 'warden', x: 742 }], traps: [trap('spikes', 265, 92, 3.3, 17), trap('spikes', 569, 68, 4.2, 19)], platforms: [{ x: 222, y: 189, w: 109 }, { x: 569, y: 173, w: 118 }] },
    { kind: 'wave', spawns: [{ kind: 'mage', x: 610, eliteAffix: 'armored' }, { kind: 'shield', x: 472 }, { kind: 'assassin', x: 728 }], optionalChallenge: 'noHit' },
    'shadow_king', [{ x: 437, y: 169, w: 146 }]
  )),
];

export const STAGES: StageConfig[] = [
  legacyStages[0], legacyStages[1], addedStages[0],
  legacyStages[2], legacyStages[3], addedStages[1],
  addedStages[2], addedStages[3], addedStages[4],
  legacyStages[4], addedStages[5], { ...legacyStages[5], name: 'Thành Hắc Ám III' },
].map((stage, index) => ({ ...stage, index }));

const STORY_TEMPLATES = [0, 1, 2, 2, 1, 0, 3, 5, 4, 4, 5, 3, 9, 10, 11];

export const STORY_STAGES: StageConfig[] = STORY_BEATS.map((beat, index) => {
  const chapter = storyChapter(index);
  const template = STAGES[STORY_TEMPLATES[index]];
  const sourceWaves = template.segments.filter((s) => s.kind === 'wave');
  const waves: SegmentConfig[] = sourceWaves.map((wave, segment) => ({
    ...wave,
    spawns: wave.spawns.map((spawn, slot) => ({
      ...spawn, x: Math.max(120, Math.min(752, spawn.x + ((index * 17 + slot * 13) % 49) - 24)),
    })),
    traps: wave.traps?.map((entry) => ({ ...entry, x: Math.max(90, Math.min(760, entry.x + index % 3 * 13 - 13)) })),
    hasSavepoint: segment > 0,
    hasBoon: segment === 0,
  }));
  if (beat.boss) waves.push({ kind: 'boss', bossId: beat.boss, hasSavepoint: true });
  return {
    ...makeStage(index, beat.id, chapter.id, beat.name, chapter.name, beat.boss ?? template.bossId,
      chapter.tint, template.parTime, template.reinforcementPool, waves),
    bossName: beat.bossName ?? '',
  };
});

const NAMELESS_STAGE: StageConfig = {
  ...makeStage(0, 'chronicle-ng-plus', 'citadel', 'Vực Quên', 'New Game+', 'shadow_king', '#c6aaf1', 140, [],
    [{ kind: 'boss', bossId: 'shadow_king', platforms: [{ x: 400, y: 184, w: 148 }] }]),
  bossName: 'Người Không Tên',
};

export function getCampaignStage(index: number, mode?: string): StageConfig {
  if (mode === 'chronicleNgPlus') return NAMELESS_STAGE;
  if (mode !== 'chronicle') return getStageConfig(index);
  return STORY_STAGES[Math.max(0, Math.min(STORY_STAGES.length - 1, Math.floor(index)))] ?? STORY_STAGES[0];
}

export const LEGACY_STAGE_IDS = ['forest-1', 'forest-2', 'temple-1', 'temple-2', 'citadel-1', 'citadel-2'] as const;

export function findStageIndex(id: string): number {
  return STAGES.findIndex(stage => stage.id === id);
}

export function buildBossRushSegments(): SegmentConfig[] {
  return [
    { kind: 'boss', bossId: 'rust_knight', hasSavepoint: true },
    { kind: 'boss', bossId: 'sword_spirit', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'red_executioner', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'lava_colossus', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'shadow_king', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'frost_regent', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'dark_lord', hasSavepoint: true, hasBoon: true },
  ];
}

export function buildTrainingSegments(): SegmentConfig[] {
  return [
    {
      kind: 'wave',
      objective: 'eliminate',
      reinforcementWaves: 0,
      spawns: [{ kind: 'brute', x: 520, name: 'Hình Nộm Luyện Tập' }],
    },
  ];
}

export function createArenaTraps(spawns?: TrapSpawn[]): ArenaTrap[] {
  if (!spawns) return [];
  return spawns.map((s) => ({
    kind: s.kind,
    x: s.x,
    w: s.w,
    cycle: s.cycle,
    activeDur: s.activeDur,
    phaseT: 0,
    active: false,
    dmg: s.dmg,
  }));
}

export function trapWarning(trap: ArenaTrap): boolean {
  const activation = Math.max(0.2, trap.cycle) - trap.activeDur;
  return !trap.active && trap.phaseT >= Math.max(0, activation - 0.55);
}

export function getStageConfig(stageIndex: number): StageConfig {
  const idx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(stageIndex)));
  return STAGES[idx];
}
