import { BOSSES } from './bosses';
import type {
  ArenaTrap,
  BiomeId,
  BossId,
  ChestRewardKind,
  EnemyKind,
  Platform,
  TrapKind,
} from './types';

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
  isMiniBoss?: boolean;
  name?: string;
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
    bossHp: b.hp,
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
    segments,
  };
}

export const STAGES: StageConfig[] = [
  makeStage(0, 'forest-1', 'forest', 'Rừng Trăng Xám I', 'Bìa Rừng Sương', 'rust_knight', '#a5f3fc', 75, [
    {
      kind: 'wave',
      spawns: [
        { kind: 'grunt', x: 480 },
        { kind: 'grunt', x: 590 },
        { kind: 'dasher', x: 690 },
      ],
      chests: [{ x: 380, rewardType: 'materials', secret: true }],
    },
    {
      kind: 'wave',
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
  ]),
  makeStage(1, 'forest-2', 'forest', 'Rừng Trăng Xám II', 'Nghĩa Địa Cổ', 'sword_spirit', '#8ce99a', 95, [
    {
      kind: 'wave',
      platforms: [{ x: 280, y: 184, w: 150 }, { x: 560, y: 184, w: 150 }],
      spawns: [
        { kind: 'grunt', x: 470 },
        { kind: 'assassin', x: 610 },
        { kind: 'archer', x: 710 },
      ],
    },
    {
      kind: 'wave',
      hasSavepoint: true,
      hasBoon: true,
      optionalChallenge: 'noHit',
      chests: [{ x: 680, rewardType: 'heal', secret: true }],
      spawns: [
        { kind: 'warden', x: 640 },
        { kind: 'shield', x: 500 },
        { kind: 'flyer', x: 590 },
      ],
    },
    {
      kind: 'wave',
      spawns: [
        { kind: 'brute', x: 580, isMiniBoss: true, name: 'Thiết Kỵ Thủ Mộ' },
        { kind: 'archer', x: 715 },
      ],
    },
    { kind: 'boss', bossId: 'sword_spirit', hasSavepoint: true },
  ]),
  makeStage(2, 'temple-1', 'temple', 'Đền Lửa Cổ I', 'Hành Lang Phù Văn', 'red_executioner', '#ff922b', 90, [
    {
      kind: 'wave',
      traps: [{ kind: 'fireVent', x: 410, w: 54, cycle: 3.6, activeDur: 1.1, dmg: 12 }],
      spawns: [
        { kind: 'dasher', x: 490 },
        { kind: 'mage', x: 685 },
        { kind: 'grunt', x: 580 },
      ],
    },
    {
      kind: 'wave',
      hasSavepoint: true,
      hasBoon: true,
      chests: [{ x: 320, rewardType: 'runeShard', secret: true }],
      spawns: [
        { kind: 'warden', x: 660 },
        { kind: 'brute', x: 540 },
        { kind: 'flyer', x: 620 },
      ],
    },
    { kind: 'boss', bossId: 'red_executioner', hasSavepoint: true },
  ]),
  makeStage(3, 'temple-2', 'temple', 'Đền Lửa Cổ II', 'Lò Dung Nham', 'lava_colossus', '#ff6b35', 110, [
    {
      kind: 'wave',
      platforms: [{ x: 410, y: 184, w: 180 }],
      traps: [{ kind: 'fireVent', x: 300, w: 54, cycle: 3.8, activeDur: 1.1, dmg: 14 }],
      spawns: [
        { kind: 'shield', x: 490 },
        { kind: 'mage', x: 695 },
        { kind: 'assassin', x: 610 },
      ],
    },
    {
      kind: 'wave',
      hasSavepoint: true,
      hasBoon: true,
      optionalChallenge: 'fastClear',
      spawns: [
        { kind: 'brute', x: 520, isMiniBoss: true, name: 'Vệ Binh Hỏa Ngục' },
        { kind: 'warden', x: 690 },
      ],
    },
    { kind: 'boss', bossId: 'lava_colossus', hasSavepoint: true, platforms: [{ x: 250, y: 184, w: 140 }, { x: 550, y: 184, w: 140 }] },
  ]),
  makeStage(4, 'citadel-1', 'citadel', 'Thành Hắc Ám I', 'Cổng Xích Sắt', 'shadow_king', '#da77f2', 105, [
    {
      kind: 'wave',
      traps: [{ kind: 'spikes', x: 360, w: 60, cycle: 3.4, activeDur: 1.0, dmg: 14 }],
      spawns: [
        { kind: 'assassin', x: 500 },
        { kind: 'dasher', x: 610 },
        { kind: 'mage', x: 710 },
      ],
    },
    {
      kind: 'wave',
      hasSavepoint: true,
      hasBoon: true,
      chests: [{ x: 410, rewardType: 'runeShard', secret: true }],
      spawns: [
        { kind: 'warden', x: 680 },
        { kind: 'shield', x: 490 },
        { kind: 'flyer', x: 600 },
        { kind: 'assassin', x: 720 },
      ],
    },
    { kind: 'boss', bossId: 'shadow_king', hasSavepoint: true },
  ]),
  makeStage(5, 'citadel-2', 'citadel', 'Thành Hắc Ám II', 'Ngai Trăng Máu', 'dark_lord', '#f783ac', 130, [
    {
      kind: 'wave',
      platforms: [{ x: 290, y: 184, w: 145 }, { x: 540, y: 184, w: 145 }],
      spawns: [
        { kind: 'shield', x: 470 },
        { kind: 'assassin', x: 590 },
        { kind: 'mage', x: 705 },
        { kind: 'flyer', x: 540 },
      ],
    },
    {
      kind: 'wave',
      hasSavepoint: true,
      hasBoon: true,
      spawns: [
        { kind: 'brute', x: 500, isMiniBoss: true, name: 'Đại Tướng Bóng Đêm' },
        { kind: 'warden', x: 660 },
        { kind: 'archer', x: 730 },
      ],
    },
    { kind: 'boss', bossId: 'dark_lord', hasSavepoint: true, platforms: [{ x: 240, y: 186, w: 130 }, { x: 560, y: 186, w: 130 }] },
  ]),
];

export function buildBossRushSegments(): SegmentConfig[] {
  return [
    { kind: 'boss', bossId: 'rust_knight', hasSavepoint: true },
    { kind: 'boss', bossId: 'sword_spirit', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'red_executioner', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'lava_colossus', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'shadow_king', hasSavepoint: true, hasBoon: true },
    { kind: 'boss', bossId: 'dark_lord', hasSavepoint: true, hasBoon: true },
  ];
}

export function buildTrainingSegments(): SegmentConfig[] {
  return [
    {
      kind: 'wave',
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

export function getStageConfig(stageIndex: number): StageConfig {
  const idx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(stageIndex)));
  return STAGES[idx];
}
