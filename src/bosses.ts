import type { PixelEffectId } from './pixel-effects';
import type {
  Attack,
  BiomeId,
  BossClone,
  BossId,
  BossPoseId,
  BossState,
  BossTelegraph,
  Enemy,
  GameEvent,
  HazardZone,
  Projectile,
} from './types';

export const BOSS_HP_MULT = 1.5;

export interface BossMoveDef {
  id: string;
  name: string;
  attackKind: Attack; // maps to melee hit rect logic
  minDist: number;
  maxDist: number;
  phases: (1 | 2 | 3)[];
  windup: number;
  active: number;
  recover: number;
  dmg: number;
  postureDmg: number;
  unblockable?: boolean;
  rangedOnly?: boolean;
  cooldown: number;
  weight: number;
  comboHits?: number;
  windupPose: BossPoseId;
  attackPose: BossPoseId;
  telegraph: BossTelegraph;
  feint?: { fakeTime: number; delayAfter: number; stepX?: number };
  chainTo?: string;
  chainPhases?: (1 | 2 | 3)[];
  chainChance?: number;
  fxId?: PixelEffectId;
}

export interface BossConfig {
  id: BossId;
  name: string;
  title: string;
  biome: BiomeId;
  hp: number;
  maxPosture: number;
  armorMax: number;
  hitW: number;
  hitH: number;
  chargeHitH: number;
  scale: number;
  phaseThresholds: number[]; // e.g., [0.55] for 2 phases, [0.67, 0.34] for 3 phases
  reflectDmg: number;
  dossierDesc: string;
  dossierTip: string;
  moves: BossMoveDef[];
}

export const BOSSES: Record<BossId, BossConfig> = {
  rust_knight: {
    id: 'rust_knight',
    name: 'Kỵ Sĩ Rỉ Sét',
    title: 'Người Gác Rừng Trăng',
    biome: 'forest',
    hp: 34,
    maxPosture: 90,
    armorMax: 0,
    hitW: 58,
    hitH: 74,
    chargeHitH: 64,
    scale: 2.02,
    phaseThresholds: [0.55],
    reflectDmg: 2.2,
    dossierDesc: 'Hiệp sĩ cổ xưa mang đại kiếm nứt và khiên sắt. Biết đánh giả nhịp, nối đòn và chấn nứt mặt đất.',
    dossierTip: 'Đỡ đúng lúc khi mắt lóe vàng để Parry. Đừng bấm sớm khi thấy vòng tím-vàng của Hư Kiếm!',
    moves: [
      { id: 'horizontal_slash', name: 'Hoành Trảm', attackKind: 'swipe', minDist: 0, maxDist: 145, phases: [1, 2], windup: 0.5, active: 0.2, recover: 0.56, dmg: 16, postureDmg: 22, cooldown: 0.9, weight: 3, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'sword-slash', chainTo: 'pommel_feint', chainPhases: [2], chainChance: 0.65 },
      { id: 'heavy_cleave', name: 'Trọng Phá', attackKind: 'swipe', minDist: 0, maxDist: 160, phases: [1, 2], windup: 0.68, active: 0.24, recover: 0.72, dmg: 22, postureDmg: 32, cooldown: 2.4, weight: 2, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'overhead', fxId: 'heavy-cleave' },
      { id: 'shield_stance', name: 'Thủ Khiên', attackKind: 'swipe', minDist: 40, maxDist: 320, phases: [1, 2], windup: 0.25, active: 1.4, recover: 0.35, dmg: 0, postureDmg: 0, rangedOnly: true, cooldown: 6.5, weight: 1.4, windupPose: 'windup_cast', attackPose: 'special', telegraph: 'guard', fxId: 'hero-guard' },
      { id: 'shield_charge', name: 'Khiên Xung', attackKind: 'charge', minDist: 110, maxDist: 700, phases: [1, 2], windup: 0.62, active: 1.4, recover: 0.72, dmg: 20, postureDmg: 28, cooldown: 3.8, weight: 2.2, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'lane', fxId: 'thrust', chainTo: 'heavy_cleave', chainPhases: [1, 2], chainChance: 0.7 },
      { id: 'double_cross', name: 'Song Thập Kiếm', attackKind: 'swipe', minDist: 0, maxDist: 220, phases: [2], windup: 0.44, active: 0.22, recover: 0.62, dmg: 18, postureDmg: 24, cooldown: 3.2, weight: 2.8, comboHits: 2, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'double-slash' },
      { id: 'pommel_feint', name: 'Hư Kiếm Phá Nhịp', attackKind: 'swipe', minDist: 0, maxDist: 200, phases: [1, 2], windup: 0.42, active: 0.22, recover: 0.62, dmg: 20, postureDmg: 28, cooldown: 4.5, weight: 2.0, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'feint', fxId: 'heavy-cleave', feint: { fakeTime: 0.34, delayAfter: 0.42, stepX: 48 } },
      { id: 'iron_fissure', name: 'Liệt Thiết Trận', attackKind: 'swipe', minDist: 40, maxDist: 700, phases: [1, 2], windup: 0.6, active: 0.28, recover: 0.72, dmg: 18, postureDmg: 20, rangedOnly: true, cooldown: 5.5, weight: 1.9, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-fissure' },
    ],
  },
  sword_spirit: {
    id: 'sword_spirit',
    name: 'Kiếm Hồn',
    title: 'Tàn Ảnh Nghĩa Địa',
    biome: 'forest',
    hp: 42,
    maxPosture: 96,
    armorMax: 0,
    hitW: 52,
    hitH: 76,
    chargeHitH: 64,
    scale: 2.05,
    phaseThresholds: [0.55],
    reflectDmg: 2.5,
    dossierDesc: 'Kiếm linh cổ xưa dịch chuyển tức thời, tạo phân thân ảo ảnh, gọi mưa kiếm và nối chiêu biến hóa.',
    dossierTip: 'Phân thân giả mờ hơn và tan biến khi đánh trúng. Quan sát nhịp thứ hai của Hư Chiêu Đâm để Parry.',
    moves: [
      { id: 'blink_slash', name: 'Thuấn Trảm', attackKind: 'swipe', minDist: 90, maxDist: 700, phases: [1, 2], windup: 0.56, active: 0.22, recover: 0.54, dmg: 18, postureDmg: 20, cooldown: 2.6, weight: 2.6, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'clone', fxId: 'boss-spirit-blink', chainTo: 'fan_waves', chainPhases: [1, 2], chainChance: 0.65 },
      { id: 'phantom_clone', name: 'Ảo Ảnh Kiếm', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.52, active: 0.2, recover: 0.62, dmg: 14, postureDmg: 16, rangedOnly: true, cooldown: 6.2, weight: 1.7, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'clone', fxId: 'boss-spirit-blink' },
      { id: 'fan_waves', name: 'Tam Kiếm Khí', attackKind: 'swipe', minDist: 100, maxDist: 700, phases: [1, 2], windup: 0.62, active: 0.2, recover: 0.68, dmg: 15, postureDmg: 18, rangedOnly: true, cooldown: 3.6, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'radial', fxId: 'skill-moon-wave' },
      { id: 'feint_thrust', name: 'Hư Chiêu Đâm', attackKind: 'charge', minDist: 0, maxDist: 380, phases: [1, 2], windup: 0.52, active: 0.5, recover: 0.58, dmg: 20, postureDmg: 26, cooldown: 4.0, weight: 2.0, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'feint', fxId: 'thrust', feint: { fakeTime: 0.34, delayAfter: 0.38, stepX: -60 }, chainTo: 'spirit_flurry', chainPhases: [2], chainChance: 0.75 },
      { id: 'spirit_flurry', name: 'Vô Ảnh Liên Kiếm', attackKind: 'swipe', minDist: 0, maxDist: 180, phases: [2], windup: 0.44, active: 0.2, recover: 0.64, dmg: 16, postureDmg: 18, cooldown: 3.5, weight: 2.8, comboHits: 3, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'dagger-flurry' },
      { id: 'sword_rain', name: 'Vạn Kiếm Trận', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.58, active: 0.24, recover: 0.68, dmg: 18, postureDmg: 18, rangedOnly: true, cooldown: 5.4, weight: 2.0, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-spirit-blink' },
    ],
  },
  red_executioner: {
    id: 'red_executioner',
    name: 'Đao Phủ Đỏ',
    title: 'Cai Ngục Đền Lửa',
    biome: 'temple',
    hp: 52,
    maxPosture: 112,
    armorMax: 0,
    hitW: 64,
    hitH: 78,
    chargeHitH: 66,
    scale: 2.15,
    phaseThresholds: [0.55],
    reflectDmg: 2.8,
    dossierDesc: 'Đao phủ khổng lồ sử dụng đại rìu lửa, vùng cháy kép, giả đòn quét và đòn tụ lực đỏ không thể đỡ.',
    dossierTip: 'Khi hiện dấu hiệu ✕ đỏ rực là đòn không thể đỡ — hãy lướt né (K / LƯỚT) hoặc nhảy tránh.',
    moves: [
      { id: 'axe_combo', name: 'Liên Rìu Lửa', attackKind: 'swipe', minDist: 0, maxDist: 165, phases: [1, 2], windup: 0.48, active: 0.2, recover: 0.6, dmg: 20, postureDmg: 26, cooldown: 1.5, weight: 2.8, comboHits: 2, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'double-slash', chainTo: 'fire_wave', chainPhases: [2], chainChance: 0.75 },
      { id: 'flame_zone', name: 'Hỏa Ngục Địa', attackKind: 'slam', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.58, active: 0.48, recover: 0.72, dmg: 22, postureDmg: 24, cooldown: 5.8, weight: 1.9, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-flame-pillar' },
      { id: 'unblockable_cleave', name: 'Đoạn Hồn Phủ', attackKind: 'swipe', minDist: 0, maxDist: 195, phases: [1, 2], windup: 0.74, active: 0.24, recover: 0.85, dmg: 30, postureDmg: 40, unblockable: true, cooldown: 4.8, weight: 2.0, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'overhead', fxId: 'heavy-cleave' },
      { id: 'fire_wave', name: 'Sóng Hỏa Diệm', attackKind: 'swipe', minDist: 100, maxDist: 700, phases: [1, 2], windup: 0.54, active: 0.2, recover: 0.62, dmg: 17, postureDmg: 18, rangedOnly: true, cooldown: 3.0, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'radial', fxId: 'boss-flame-pillar' },
      { id: 'raging_rush', name: 'Cuồng Bạo Xung Kích', attackKind: 'charge', minDist: 80, maxDist: 700, phases: [2], windup: 0.52, active: 1.3, recover: 0.78, dmg: 26, postureDmg: 34, cooldown: 3.8, weight: 2.8, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'lane', fxId: 'thrust', chainTo: 'unblockable_cleave', chainPhases: [2], chainChance: 0.7 },
      { id: 'ember_feint', name: 'Hư Phủ Hỏa Quét', attackKind: 'swipe', minDist: 0, maxDist: 205, phases: [1, 2], windup: 0.4, active: 0.22, recover: 0.62, dmg: 22, postureDmg: 28, cooldown: 4.4, weight: 2.0, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'feint', fxId: 'heavy-cleave', feint: { fakeTime: 0.36, delayAfter: 0.38, stepX: 54 } },
    ],
  },
  lava_colossus: {
    id: 'lava_colossus',
    name: 'Cự Thần Dung Nham',
    title: 'Trái Tim Lò Lửa',
    biome: 'temple',
    hp: 62,
    maxPosture: 128,
    armorMax: 24,
    hitW: 72,
    hitH: 82,
    chargeHitH: 68,
    scale: 2.22,
    phaseThresholds: [0.55],
    reflectDmg: 3.0,
    dossierDesc: 'Khổng lồ đá dung nham có lớp giáp đá dày. Biết nối trọng chấn với cột lửa và giả đập đất lừa né.',
    dossierTip: 'Dùng Đại Đao, đòn tụ lực hoặc Kỹ 1 để bào nhanh lớp giáp. Né cột lửa và vũng dung nham dưới chân.',
    moves: [
      { id: 'colossus_slam', name: 'Trọng Chấn', attackKind: 'slam', minDist: 0, maxDist: 380, phases: [1, 2], windup: 0.64, active: 0.56, recover: 0.86, dmg: 26, postureDmg: 36, cooldown: 2.4, weight: 2.8, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-fissure', chainTo: 'magma_pillars', chainPhases: [2], chainChance: 0.7 },
      { id: 'magma_pillars', name: 'Cột Lửa Nổ', attackKind: 'swipe', minDist: 60, maxDist: 700, phases: [1, 2], windup: 0.62, active: 0.28, recover: 0.78, dmg: 20, postureDmg: 22, unblockable: true, rangedOnly: true, cooldown: 4.8, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-flame-pillar' },
      { id: 'lava_pool', name: 'Biển Dung Nham', attackKind: 'slam', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.66, active: 0.48, recover: 0.9, dmg: 18, postureDmg: 18, cooldown: 6.2, weight: 1.8, windupPose: 'windup_cast', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-fissure' },
      { id: 'unblockable_crush', name: 'Thiên Nham Áp Đỉnh', attackKind: 'slam', minDist: 0, maxDist: 520, phases: [1, 2], windup: 0.84, active: 0.6, recover: 1.25, dmg: 32, postureDmg: 48, unblockable: true, cooldown: 5.5, weight: 2.0, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'overhead', fxId: 'boss-fissure' },
      { id: 'molten_barrage', name: 'Mưa Hỏa Thạch', attackKind: 'swipe', minDist: 80, maxDist: 700, phases: [2], windup: 0.56, active: 0.25, recover: 0.75, dmg: 19, postureDmg: 20, rangedOnly: true, cooldown: 3.6, weight: 2.6, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'radial', fxId: 'boss-flame-pillar' },
      { id: 'tremor_feint', name: 'Giả Chấn Nham Thạch', attackKind: 'swipe', minDist: 0, maxDist: 230, phases: [1, 2], windup: 0.44, active: 0.24, recover: 0.76, dmg: 24, postureDmg: 34, cooldown: 4.8, weight: 2.0, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'feint', fxId: 'skill-armor-break', feint: { fakeTime: 0.38, delayAfter: 0.44, stepX: 36 }, chainTo: 'lava_pool', chainPhases: [2], chainChance: 0.6 },
    ],
  },
  shadow_king: {
    id: 'shadow_king',
    name: 'Ảnh Vương',
    title: 'Vua Của Bóng Tối',
    biome: 'citadel',
    hp: 68,
    maxPosture: 120,
    armorMax: 0,
    hitW: 56,
    hitH: 78,
    chargeHitH: 64,
    scale: 2.18,
    phaseThresholds: [0.55],
    reflectDmg: 3.2,
    dossierDesc: 'Bậc thầy tốc độ với phân thân đồng bộ, Ám Lao Trận khóa hai biên sân và thế Phản Kích trừng phạt spam đòn.',
    dossierTip: 'Khi Ảnh Vương thủ thế tím, dừng chém thường — hãy dùng tụ lực phá thế hoặc né đòn phản công rồi Parry lại.',
    moves: [
      { id: 'shadow_ambush', name: 'Ám Tập', attackKind: 'swipe', minDist: 90, maxDist: 700, phases: [1, 2], windup: 0.54, active: 0.2, recover: 0.52, dmg: 22, postureDmg: 24, cooldown: 2.8, weight: 2.6, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'clone', fxId: 'boss-spirit-blink' },
      { id: 'twin_mirage', name: 'Song Ảnh Đồng Kích', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.54, active: 0.22, recover: 0.62, dmg: 18, postureDmg: 20, rangedOnly: true, cooldown: 5.8, weight: 2.0, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'clone', fxId: 'boss-spirit-blink' },
      { id: 'counter_stance', name: 'Hư Không Phản Thế', attackKind: 'swipe', minDist: 0, maxDist: 220, phases: [1, 2], windup: 0.22, active: 0.9, recover: 0.5, dmg: 24, postureDmg: 28, rangedOnly: true, cooldown: 5.2, weight: 1.5, windupPose: 'windup_cast', attackPose: 'special', telegraph: 'guard', fxId: 'boss-phase-burst' },
      { id: 'tempo_step', name: 'Ảnh Bộ Phi Tiêu', attackKind: 'charge', minDist: 0, maxDist: 380, phases: [1, 2], windup: 0.46, active: 0.55, recover: 0.56, dmg: 18, postureDmg: 20, cooldown: 3.4, weight: 2.3, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'lane', fxId: 'thrust', chainTo: 'shadow_ambush', chainPhases: [1, 2], chainChance: 0.72 },
      { id: 'unblockable_eclipse', name: 'Nguyệt Thực Đoạt Ảnh', attackKind: 'swipe', minDist: 0, maxDist: 230, phases: [2], windup: 0.68, active: 0.24, recover: 0.78, dmg: 34, postureDmg: 42, unblockable: true, cooldown: 4.8, weight: 2.5, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'overhead', fxId: 'skill-scythe-reap' },
      { id: 'shadow_feint', name: 'Đoạn Ảnh Hư Bộ', attackKind: 'charge', minDist: 0, maxDist: 380, phases: [1, 2], windup: 0.36, active: 0.46, recover: 0.56, dmg: 22, postureDmg: 24, cooldown: 4.2, weight: 2.2, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'feint', fxId: 'thrust', feint: { fakeTime: 0.3, delayAfter: 0.36, stepX: -72 }, chainTo: 'unblockable_eclipse', chainPhases: [2], chainChance: 0.65 },
      { id: 'shadow_cage', name: 'Ám Lao Trận', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [1, 2], windup: 0.52, active: 0.22, recover: 0.6, dmg: 16, postureDmg: 16, rangedOnly: true, cooldown: 5.8, weight: 1.9, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-spirit-blink' },
    ],
  },
  frost_regent: {
    id: 'frost_regent', name: 'Băng Vương', title: 'Người Giữ Đỉnh Tuyết', biome: 'snow',
    hp: 72, maxPosture: 126, armorMax: 0, hitW: 62, hitH: 81, chargeHitH: 62, scale: 2.18,
    phaseThresholds: [0.55], reflectDmg: 3.25,
    dossierDesc: 'Băng Vương quét trường thương và dựng cột băng theo vị trí người chơi.',
    dossierTip: 'Rời vùng báo xanh trước khi cột băng trồi lên. Đợi qua nhịp giả rồi mới đỡ đòn đâm.',
    moves: [
      { id: 'frost_sweep', name: 'Tảo Tuyết', attackKind: 'swipe', minDist: 0, maxDist: 168, phases: [1, 2], windup: 0.53, active: 0.21, recover: 0.63, dmg: 23, postureDmg: 28, cooldown: 1.2, weight: 3.2, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'spear-sweep', chainTo: 'frost_spires', chainPhases: [2], chainChance: 0.7 },
      { id: 'frost_spires', name: 'Tam Trụ Băng', attackKind: 'swipe', minDist: 0, maxDist: 780, phases: [1, 2], windup: 0.62, active: 0.24, recover: 0.76, dmg: 20, postureDmg: 22, rangedOnly: true, cooldown: 5, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-frost-nova' },
      { id: 'frost_lance', name: 'Hàn Thương', attackKind: 'charge', minDist: 75, maxDist: 780, phases: [1, 2], windup: 0.64, active: 0.52, recover: 0.66, dmg: 25, postureDmg: 31, cooldown: 3.1, weight: 2.6, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'lane', fxId: 'ice-spikes' },
      { id: 'frost_feint', name: 'Hư Thương', attackKind: 'charge', minDist: 0, maxDist: 480, phases: [1, 2], windup: 0.39, active: 0.46, recover: 0.6, dmg: 25, postureDmg: 29, cooldown: 4.5, weight: 2.1, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'feint', fxId: 'ice-spikes', feint: { fakeTime: 0.32, delayAfter: 0.42, stepX: -55 } },
      { id: 'avalanche', name: 'Tuyết Băng', attackKind: 'slam', minDist: 0, maxDist: 540, phases: [2], windup: 0.8, active: 0.56, recover: 1, dmg: 32, postureDmg: 36, unblockable: true, cooldown: 5.9, weight: 2.5, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-frost-nova' },
    ],
  },
  dark_lord: {
    id: 'dark_lord',
    name: 'Chúa Tể Hắc Ám',
    title: 'Đế Vương Trăng Máu',
    biome: 'citadel',
    hp: 86,
    maxPosture: 145,
    armorMax: 0,
    hitW: 64,
    hitH: 82,
    chargeHitH: 68,
    scale: 2.3,
    phaseThresholds: [0.67, 0.34],
    reflectDmg: 3.5,
    dossierDesc: 'Trùm cuối 3 giai đoạn: đấu kiếm trực diện, triệu hồi bóng tối kiểm soát sân, và đại kiếp Trăng Máu.',
    dossierTip: 'Mỗi lần đổi giai đoạn boss sẽ bùng nổ năng lượng. Giữ bình tĩnh phân biệt đòn Parry được và đòn ✕ đỏ.',
    moves: [
      // Phase 1: Duel
      { id: 'reaper_combo', name: 'Liềm Hắc Ám', attackKind: 'swipe', minDist: 0, maxDist: 185, phases: [1, 2, 3], windup: 0.46, active: 0.2, recover: 0.54, dmg: 22, postureDmg: 26, cooldown: 1.4, weight: 3.0, comboHits: 2, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'skill-scythe-reap', chainTo: 'crescent_wave', chainPhases: [2, 3], chainChance: 0.7 },
      { id: 'dark_thrust', name: 'Ám Xuyên', attackKind: 'charge', minDist: 100, maxDist: 700, phases: [1, 2, 3], windup: 0.52, active: 1.25, recover: 0.66, dmg: 26, postureDmg: 32, cooldown: 3.4, weight: 2.3, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'lane', fxId: 'thrust', chainTo: 'reaper_combo', chainPhases: [1, 2, 3], chainChance: 0.6 },
      { id: 'crescent_wave', name: 'Trăng Đen Sóng', attackKind: 'swipe', minDist: 90, maxDist: 700, phases: [1, 2, 3], windup: 0.5, active: 0.2, recover: 0.58, dmg: 19, postureDmg: 20, rangedOnly: true, cooldown: 2.8, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'radial', fxId: 'skill-moon-wave' },
      { id: 'reposition_slash', name: 'Hoán Ảnh Trảm', attackKind: 'swipe', minDist: 0, maxDist: 280, phases: [1, 2], windup: 0.48, active: 0.2, recover: 0.55, dmg: 20, postureDmg: 22, cooldown: 3.8, weight: 1.8, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'clone', fxId: 'boss-spirit-blink', chainTo: 'void_pillars', chainPhases: [2], chainChance: 0.65 },
      // Phase 2: Dark Dominion
      { id: 'summon_wisp', name: 'Triệu Hồi Ma Linh', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [2, 3], windup: 0.56, active: 0.22, recover: 0.68, dmg: 16, postureDmg: 16, rangedOnly: true, cooldown: 8.0, weight: 1.7, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'clone', fxId: 'boss-spirit-blink' },
      { id: 'void_pillars', name: 'Hư Không Quang Trụ', attackKind: 'swipe', minDist: 0, maxDist: 700, phases: [2, 3], windup: 0.6, active: 0.26, recover: 0.72, dmg: 24, postureDmg: 24, unblockable: true, rangedOnly: true, cooldown: 5.0, weight: 2.2, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'pillars', fxId: 'boss-void-pillar' },
      { id: 'aerial_dive', name: 'Thiên Ám Giáng', attackKind: 'slam', minDist: 0, maxDist: 560, phases: [2, 3], windup: 0.56, active: 0.62, recover: 0.74, dmg: 28, postureDmg: 38, cooldown: 3.6, weight: 2.4, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-fissure' },
      { id: 'unblockable_rend', name: 'Xé Không Gian', attackKind: 'swipe', minDist: 0, maxDist: 230, phases: [2], windup: 0.7, active: 0.24, recover: 0.8, dmg: 34, postureDmg: 42, unblockable: true, cooldown: 4.8, weight: 2.1, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'overhead', fxId: 'boss-void-pillar' },
      // Phase 3: Blood Moon Cataclysm
      { id: 'cataclysm_combo', name: 'Tam Tuyệt Diệt Thế', attackKind: 'swipe', minDist: 0, maxDist: 240, phases: [3], windup: 0.42, active: 0.2, recover: 0.66, dmg: 26, postureDmg: 28, cooldown: 3.0, weight: 3.2, comboHits: 3, windupPose: 'windup_low', attackPose: 'attack_slash', telegraph: 'arc', fxId: 'dagger-flurry' },
      { id: 'blood_waves', name: 'Huyết Nguyệt Liên Ba', attackKind: 'swipe', minDist: 60, maxDist: 700, phases: [3], windup: 0.52, active: 0.22, recover: 0.64, dmg: 22, postureDmg: 24, rangedOnly: true, cooldown: 3.5, weight: 2.6, windupPose: 'windup_cast', attackPose: 'attack_cast', telegraph: 'radial', fxId: 'boss-void-pillar' },
      { id: 'unblockable_cataclysm', name: 'Huyết Thực Thiên Tru', attackKind: 'slam', minDist: 0, maxDist: 700, phases: [3], windup: 0.76, active: 0.66, recover: 0.96, dmg: 38, postureDmg: 50, unblockable: true, cooldown: 5.8, weight: 2.5, windupPose: 'windup_high', attackPose: 'attack_heavy', telegraph: 'ring', fxId: 'boss-void-pillar' },
      { id: 'eclipse_feint', name: 'Hắc Nguyệt Hư Ảnh', attackKind: 'charge', minDist: 0, maxDist: 700, phases: [3], windup: 0.64, active: 0.8, recover: 0.66, dmg: 28, postureDmg: 30, cooldown: 4.2, weight: 2.2, windupPose: 'windup_low', attackPose: 'attack_dash', telegraph: 'feint', fxId: 'thrust', feint: { fakeTime: 0.32, delayAfter: 0.36, stepX: -64 }, chainTo: 'cataclysm_combo', chainPhases: [3], chainChance: 0.75 },
    ],
  },
};

export const BOSS_LIST: BossConfig[] = [
  BOSSES.rust_knight,
  BOSSES.sword_spirit,
  BOSSES.red_executioner,
  BOSSES.lava_colossus,
  BOSSES.frost_regent,
  BOSSES.shadow_king,
  BOSSES.dark_lord,
];

export function getBossConfig(id: BossId): BossConfig {
  return BOSSES[id] ?? BOSSES.rust_knight;
}

export function getBossMaxHp(id: BossId, ngPlus = false): number {
  return Math.round(getBossConfig(id).hp * BOSS_HP_MULT * (ngPlus ? 1.28 : 1.0));
}

/** Máu boss càng thấp nghỉ càng ít: 1.0 ở 100% HP giảm dần về 0.45 ở 0% HP (NG+ giảm thêm 10%). */
export function computeBossRestScale(hp: number, maxHp: number, ngPlus = false): number {
  const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const scale = 0.45 + 0.55 * ratio;
  return ngPlus ? scale * 0.9 : scale;
}

export function getBossMove(id: BossId, moveId: string): BossMoveDef {
  const moves = getBossConfig(id).moves;
  for (let i = 0; i < moves.length; i++) {
    if (moves[i].id === moveId) return moves[i];
  }
  return moves[0];
}

export interface BossAIContext {
  b: BossState;
  playerX: number;
  playerFace: -1 | 1;
  floor: number;
  arenaW: number;
  rng: () => number;
  stageIndex: number;
  chronicleDuel?: boolean;
  spawnProj: (p: Omit<Projectile, 'id' | 'hit' | 'reflected' | 'hitTargetIds'>) => void;
  spawnHazard: (h: Omit<HazardZone, 'id'>) => void;
  spawnClone: (c: Omit<BossClone, 'id'>) => void;
  clearClones: () => void;
  spawnWisp: (x: number, y: number) => void;
  ev: GameEvent[];
  enemies: Enemy[];
}

const clampArena = (x: number, pad: number, arenaW: number) =>
  Math.max(pad, Math.min(arenaW - pad, x));

function enterMove(
  ctx: BossAIContext,
  move: BossMoveDef,
  speedFactor: number,
  edge: number,
  isChain: boolean
) {
  const { b, playerX, arenaW, stageIndex, ev } = ctx;
  const hpRatio = b.maxHp > 0 ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 0;
  b.moveId = move.id;
  b.lastMoveId = move.id;
  b.attack = move.attackKind;
  b.unblockable = Boolean(move.unblockable);
  if (!isChain) {
    b.chainDepth = 0;
    b.moveCds[move.id] = (move.cooldown * (0.65 + 0.35 * hpRatio)) / (b.ngPlus ? 1.12 : 1);
  }
  b.feintDone = false;
  b.toX = clampArena(playerX, edge, arenaW);
  b.fromX = b.x;
  b.glareEmitted = false;
  b.attackHitDone = false;
  b.comboLeft = (move.comboHits ?? 1) - 1;
  if (move.id === 'axe_combo' && b.phaseIdx >= 2) b.comboLeft = b.ngPlus ? 3 : 2;
  if (move.id === 'double_cross' && b.ngPlus) b.comboLeft = 2;

  if (move.feint) {
    b.phase = 'feint';
    b.t = Math.max(0.2, move.feint.fakeTime / speedFactor);
    b.windupMax = b.t;
    ev.push({
      type: 'bossFeint',
      x: b.x,
      y: b.y - b.h * 0.65,
      dir: b.dir,
      bossId: b.id,
      moveId: move.id,
      telegraph: 'feint',
      stageIndex,
    });
    return;
  }

  b.phase = 'windup';
  b.t = Math.max(0.3, (isChain ? move.windup * 0.82 : move.windup) / speedFactor);
  b.windupMax = b.t;

  if (b.unblockable) {
    ev.push({
      type: 'unblockableWarn',
      x: b.x,
      y: b.y - b.h - 14,
      dir: b.dir,
      bossId: b.id,
      moveId: move.id,
      telegraph: move.telegraph,
      stageIndex,
    });
  }
}

const CHRONICLE_DUEL_MOVES = {
  1: ['reaper_combo', 'dark_thrust', 'crescent_wave'],
  2: ['reaper_combo', 'aerial_dive', 'unblockable_rend'],
  3: ['dark_thrust', 'cataclysm_combo', 'blood_waves', 'eclipse_feint'],
} as const;

export function chronicleDuelMoves(phase: 1 | 2 | 3) {
  const ids: readonly string[] = CHRONICLE_DUEL_MOVES[phase];
  return BOSSES.dark_lord.moves.filter((move) => ids.includes(move.id));
}

export function stepBossAI(ctx: BossAIContext, dt: number) {
  const { b, playerX, floor, arenaW, rng, stageIndex, ev } = ctx;
  const cfg = getBossConfig(b.id);
  const edge = Math.max(42, Math.round(b.w * 0.5));

  // Cooldown ticks
  for (const k of Object.keys(b.moveCds)) {
    b.moveCds[k] = Math.max(0, b.moveCds[k] - dt);
  }
  b.shieldStanceT = Math.max(0, b.shieldStanceT - dt);
  b.counterStanceT = Math.max(0, b.counterStanceT - dt);
  b.armorExposedT = Math.max(0, b.armorExposedT - dt);
  if (b.playerSpamResetT > 0) {
    b.playerSpamResetT -= dt;
    if (b.playerSpamResetT <= 0) b.playerSpamCount = 0;
  }

  // Phase transitions (intentional, dramatic, never skipped silently)
  const hpRatio = b.maxHp > 0 ? Math.max(0, Math.min(1, b.hp / b.maxHp)) : 0;
  const restScale = computeBossRestScale(b.hp, b.maxHp, b.ngPlus);
  let targetPhase: 1 | 2 | 3 = 1;
  for (let i = 0; i < cfg.phaseThresholds.length; i++) {
    if (hpRatio <= cfg.phaseThresholds[i]) targetPhase = (i + 2) as 2 | 3;
  }
  if (targetPhase > b.phaseIdx && b.hp > 0) {
    b.phaseIdx = targetPhase;
    b.shieldStanceT = 0;
    b.counterStanceT = 0;
    b.armorExposedT = Math.max(b.armorExposedT, 0.8);
    ctx.clearClones();
    ev.push({
      type: 'bossPhaseChange',
      x: b.x,
      y: b.y - b.h * 0.6,
      phaseIdx: b.phaseIdx,
      bossId: b.id,
      stageIndex,
    });
    if (b.phase !== 'stagger') {
      b.phase = 'recover';
      b.t = 0.55;
      b.y = floor;
    }
  }

  const feral = ctx.chronicleDuel && b.phaseIdx === 2;
  const speedFactor = (feral ? 1.12 : 1) *
    (b.ngPlus ? 1.14 : 1.0) * (b.phaseIdx === 3 ? 1.2 : b.phaseIdx === 2 ? 1.1 : 1.0) * (b.chillT > 0 ? 0.72 : 1.0);

  // Recoil physics
  b.x = clampArena(b.x + b.recoilVx * dt, edge, arenaW);
  b.recoilVx *= Math.pow(0.0005, dt);
  if (Math.abs(b.recoilVx) < 4) b.recoilVx = 0;

  b.t -= dt;
  const dist = Math.abs(playerX - b.x);

  if (b.phase === 'idle') {
    b.dir = playerX >= b.x ? 1 : -1;
    const walkSpd = (b.id === 'lava_colossus' ? 48 : b.id === 'shadow_king' ? 92 : 68) * speedFactor;
    if (dist > b.w * 0.5 + 52) {
      b.x = clampArena(b.x + b.dir * walkSpd * dt, edge, arenaW);
    }

    if (b.t <= 0) {
      const moves = ctx.chronicleDuel ? chronicleDuelMoves(b.phaseIdx) : cfg.moves;
      const candidates = moves.filter(
        (m) =>
          m.phases.indexOf(b.phaseIdx) !== -1 &&
          (b.moveCds[m.id] ?? 0) <= 0 &&
          dist >= m.minDist &&
          dist <= m.maxDist &&
          m.id !== b.lastMoveId
      );
      const fallback = moves.filter(
        (m) => m.phases.indexOf(b.phaseIdx) !== -1 && m.id !== b.lastMoveId
      );
      const pool = candidates.length > 0 ? candidates : fallback.length > 0 ? fallback : moves;

      let totalW = 0;
      const weights: number[] = [];
      for (const m of pool) {
        let w = m.weight;
        if (m.id === 'counter_stance' && b.playerSpamCount >= 4) w *= 3.5;
        if (m.id === 'phantom_clone' && b.phaseIdx === 2) w *= 1.4;
        if (b.ngPlus && m.unblockable) w *= 1.25;
        weights.push(w);
        totalW += w;
      }
      let roll = rng() * Math.max(0.001, totalW);
      let chosen = pool[0];
      for (let i = 0; i < pool.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          chosen = pool[i];
          break;
        }
      }

      enterMove(ctx, chosen, speedFactor, edge, false);
    }
    return;
  }

  const move = getBossMove(b.id, b.moveId);

  if (b.phase === 'feint') {
    if (b.t <= 0) {
      if (move.feint?.stepX) {
        b.x = clampArena(b.x + b.dir * move.feint.stepX, edge, arenaW);
      }
      b.dir = playerX >= b.x ? 1 : -1;
      b.toX = clampArena(playerX, edge, arenaW);
      b.fromX = b.x;
      b.feintDone = true;
      b.phase = 'windup';
      b.t = Math.max(0.28, (move.feint?.delayAfter ?? move.windup) / speedFactor);
      b.windupMax = b.t;
      b.glareEmitted = false;
      if (b.unblockable) {
        ev.push({
          type: 'unblockableWarn',
          x: b.x,
          y: b.y - b.h - 14,
          dir: b.dir,
          bossId: b.id,
          moveId: move.id,
          telegraph: move.telegraph,
          stageIndex,
        });
      }
    }
    return;
  }

  if (b.phase === 'windup') {
    // Emit crisp telegraph glint before active frames
    if (!b.glareEmitted && b.t <= Math.min(0.24, b.windupMax * 0.55)) {
      b.glareEmitted = true;
      ev.push({
        type: 'bossWindup',
        x: b.x,
        y: b.y - b.h * 0.68,
        dir: b.dir,
        source: b.attack,
        unblockable: b.unblockable,
        stageIndex,
        bossId: b.id,
        moveId: move.id,
        telegraph: move.telegraph,
      });
    }
    if (b.t <= 0) {
      b.phase = 'attack';
      b.fromX = b.x;
      b.attackHitDone = false;
      b.t = move.active;
      ev.push({
        type: 'bossAttack',
        x: b.x,
        y: b.y - b.h * 0.5,
        dir: b.dir,
        bossId: b.id,
        moveId: move.id,
        telegraph: move.telegraph,
        stageIndex,
      });

      // Move-specific start effects
      switch (b.moveId) {
        case 'shield_stance':
          b.shieldStanceT = move.active;
          break;
        case 'counter_stance':
          b.counterStanceT = move.active;
          break;
        case 'iron_fissure': {
          const offsets = b.phaseIdx >= 2 ? [-95, 0, 95] : [-80, 80];
          for (const off of offsets) {
            ctx.spawnHazard({
              kind: 'pillar',
              owner: 'boss',
              x: clampArena(playerX + off, 52, arenaW - 52),
              y: floor,
              w: 44,
              h: 96,
              life: 0.95,
              maxLife: 0.95,
              delay: 0.55 + Math.abs(off) * 0.001,
              dmg: move.dmg,
              tickCd: 0,
              unblockable: false,
            });
          }
          break;
        }
        case 'frost_spires':
        case 'sword_rain': {
          for (let i = -1; i <= 1; i++) {
            ctx.spawnHazard({
              kind: 'pillar',
              owner: 'boss',
              x: clampArena(playerX + i * 96, 48, arenaW - 48),
              y: floor,
              w: b.moveId === 'frost_spires' ? 54 : 38,
              h: b.moveId === 'frost_spires' ? 96 : 132,
              life: 0.95,
              maxLife: 0.95,
              delay: 0.52 + (i + 1) * 0.1,
              dmg: move.dmg,
              tickCd: 0,
              unblockable: false,
            });
          }
          break;
        }
        case 'shadow_cage': {
          for (const sx of [Math.max(76, playerX - 160), Math.min(arenaW - 76, playerX + 160)]) {
            ctx.spawnHazard({
              kind: 'curse',
              owner: 'boss',
              x: sx,
              y: floor,
              w: 112,
              h: 36,
              life: 4.0,
              maxLife: 4.0,
              delay: 0.5,
              dmg: move.dmg,
              tickCd: 0,
              unblockable: false,
            });
          }
          break;
        }
        case 'blink_slash':
        case 'shadow_ambush': {
          const dest = clampArena(playerX + (playerX > arenaW / 2 ? -96 : 96), edge, arenaW);
          b.x = dest;
          b.dir = playerX >= b.x ? 1 : -1;
          break;
        }
        case 'reposition_slash': {
          const dest = clampArena(playerX - ctx.playerFace * 92, edge, arenaW);
          b.x = dest;
          b.dir = playerX >= b.x ? 1 : -1;
          break;
        }
        case 'phantom_clone': {
          ctx.clearClones();
          const decoyX = clampArena(playerX > arenaW / 2 ? playerX - 180 : playerX + 180, edge, arenaW);
          ctx.spawnClone({
            x: decoyX,
            y: floor,
            hp: 1,
            isReal: false,
            dir: playerX >= decoyX ? 1 : -1,
            phase: 'windup',
            t: 0.45,
            hitFlash: 0,
            attack: 'slash',
            alpha: 0.48,
          });
          if (b.phaseIdx >= 2) {
            const decoy2 = clampArena(arenaW - decoyX, edge, arenaW);
            ctx.spawnClone({
              x: decoy2,
              y: floor,
              hp: 1,
              isReal: false,
              dir: playerX >= decoy2 ? 1 : -1,
              phase: 'windup',
              t: 0.65,
              hitFlash: 0,
              attack: 'wave',
              alpha: 0.46,
            });
          }
          break;
        }
        case 'twin_mirage': {
          ctx.clearClones();
          const mx = clampArena(arenaW - b.x, edge, arenaW);
          ctx.spawnClone({
            x: mx,
            y: floor,
            hp: 1,
            isReal: false,
            dir: playerX >= mx ? 1 : -1,
            phase: 'windup',
            t: 0.35,
            hitFlash: 0,
            attack: 'dash',
            alpha: 0.56,
          });
          break;
        }
        case 'fan_waves': {
          const spd = b.ngPlus ? 360 : 320;
          ctx.spawnProj({ owner: 'boss', kind: 'kiwave', x: b.x + b.dir * 26, y: floor - 4, vx: b.dir * spd, vy: 0, w: 30, h: 40, dmg: move.dmg, postureDmg: move.postureDmg, life: 2.0 });
          ctx.spawnProj({ owner: 'boss', kind: 'kiwave', x: b.x + b.dir * 20, y: floor - 56, vx: b.dir * (spd - 40), vy: 0, w: 28, h: 32, dmg: Math.round(move.dmg * 0.8), life: 2.0 });
          if (b.phaseIdx >= 2) {
            ctx.spawnProj({ owner: 'boss', kind: 'kiwave', x: b.x + b.dir * 12, y: floor - 104, vx: b.dir * (spd + 40), vy: 0, w: 26, h: 28, dmg: Math.round(move.dmg * 0.75), life: 2.0 });
          }
          break;
        }
        case 'fire_wave':
          ctx.spawnProj({ owner: 'boss', kind: 'lavawave', x: b.x + b.dir * 32, y: floor, vx: b.dir * 360, vy: 0, w: 32, h: 34, dmg: move.dmg, postureDmg: move.postureDmg, life: 2.1 });
          if (b.phaseIdx >= 2) {
            ctx.spawnProj({ owner: 'boss', kind: 'ember', x: b.x + b.dir * 28, y: floor - 34, vx: b.dir * 290, vy: -140, w: 22, h: 22, dmg: Math.round(move.dmg * 0.85), life: 1.6 });
          }
          break;
        case 'flame_zone':
          ctx.spawnHazard({ kind: 'fire', owner: 'boss', x: clampArena(playerX, 70, arenaW - 70), y: floor, w: 120, h: 28, life: 4.5, maxLife: 4.5, delay: 0.45, dmg: 10, tickCd: 0, unblockable: false });
          if (b.phaseIdx >= 2) {
            const secondX = clampArena(playerX > arenaW / 2 ? playerX - 180 : playerX + 180, 70, arenaW - 70);
            ctx.spawnHazard({ kind: 'fire', owner: 'boss', x: secondX, y: floor, w: 104, h: 28, life: 4.0, maxLife: 4.0, delay: 0.6, dmg: 10, tickCd: 0, unblockable: false });
          }
          break;
        case 'lava_pool':
          ctx.spawnHazard({ kind: 'lava', owner: 'boss', x: clampArena(playerX, 80, arenaW - 80), y: floor, w: 150, h: 24, life: 5.0, maxLife: 5.0, delay: 0.5, dmg: 12, tickCd: 0, unblockable: true });
          break;
        case 'magma_pillars':
          for (const offset of [-110, 0, 110]) {
            ctx.spawnHazard({
              kind: 'pillar',
              owner: 'boss',
              x: clampArena(playerX + offset, 48, arenaW - 48),
              y: floor,
              w: 44,
              h: 138,
              life: 1.1,
              maxLife: 1.1,
              delay: 0.55 + Math.abs(offset) * 0.001,
              dmg: move.dmg,
              tickCd: 0,
              unblockable: true,
            });
          }
          break;
        case 'molten_barrage':
          for (const vx of [-280, -140, 140, 280]) {
            ctx.spawnProj({ owner: 'boss', kind: 'ember', x: b.x, y: floor - 64, vx, vy: -240, w: 20, h: 20, dmg: move.dmg, life: 1.8 });
          }
          break;
        case 'tempo_step':
          b.x = clampArena(b.x - b.dir * 120, edge, arenaW);
          b.dir = playerX >= b.x ? 1 : -1;
          ctx.spawnProj({ owner: 'boss', kind: 'shadowdart', x: b.x + b.dir * 24, y: floor - 28, vx: b.dir * 450, vy: 0, w: 22, h: 10, dmg: move.dmg, life: 1.6 });
          break;
        case 'crescent_wave':
          ctx.spawnProj({ owner: 'boss', kind: 'purplewave', x: b.x + b.dir * 32, y: floor, vx: b.dir * 390, vy: 0, w: 30, h: 46, dmg: move.dmg, postureDmg: move.postureDmg, life: 2.2 });
          break;
        case 'blood_waves':
          ctx.spawnProj({ owner: 'boss', kind: 'bloodwave', x: b.x + b.dir * 30, y: floor, vx: b.dir * 410, vy: 0, w: 34, h: 48, dmg: move.dmg, life: 2.2 });
          ctx.spawnProj({ owner: 'boss', kind: 'bloodwave', x: b.x - b.dir * 30, y: floor, vx: -b.dir * 360, vy: 0, w: 34, h: 48, dmg: move.dmg, life: 2.2 });
          break;
        case 'void_pillars':
          for (const offset of [-130, 0, 130]) {
            ctx.spawnHazard({
              kind: 'pillar',
              owner: 'boss',
              x: clampArena(playerX + offset, 48, arenaW - 48),
              y: floor,
              w: 48,
              h: 150,
              life: 1.05,
              maxLife: 1.05,
              delay: 0.52 + (offset === 0 ? 0 : 0.14),
              dmg: move.dmg,
              tickCd: 0,
              unblockable: true,
            });
          }
          break;
        case 'summon_wisp':
          if (ctx.enemies.length < 2) {
            ctx.spawnWisp(clampArena(b.x - 110, 48, arenaW - 48), floor - 86);
            if (b.phaseIdx === 3) ctx.spawnWisp(clampArena(b.x + 110, 48, arenaW - 48), floor - 86);
          }
          break;
      }
    }
    return;
  }

  if (b.phase === 'attack') {
    let done = false;
    if (b.attack === 'charge') {
      const spd =
        b.id === 'dark_lord' ? 680 : b.id === 'shadow_king' ? 720 : b.id === 'red_executioner' ? 600 : 540;
      b.x += b.dir * spd * dt;
      if ((b.dir < 0 && b.x <= edge) || (b.dir > 0 && b.x >= arenaW - edge)) {
        b.x = clampArena(b.x, edge, arenaW);
        done = true;
      } else if (b.t <= 0) done = true;
    } else if (b.attack === 'slam') {
      const dur = Math.max(0.1, move.active);
      const f = Math.min(1, 1 - b.t / dur);
      const slamH = b.id === 'dark_lord' ? 148 : b.id === 'lava_colossus' ? 128 : 132;
      b.x = b.fromX + (b.toX - b.fromX) * f;
      b.y = floor - Math.sin(Math.PI * f) * slamH;
      if (f >= 1) {
        b.y = floor;
        const wk = b.id === 'dark_lord' ? 'purplewave' : b.id === 'lava_colossus' || b.id === 'red_executioner' ? 'lavawave' : 'ironwave';
        const wSpd = b.id === 'dark_lord' ? 400 : 340;
        ctx.spawnProj({ owner: 'boss', kind: wk, x: b.x - 18, y: floor, vx: -wSpd, vy: 0, w: 28, h: 36, dmg: Math.round(move.dmg * 0.72), life: 2.0 });
        ctx.spawnProj({ owner: 'boss', kind: wk, x: b.x + 18, y: floor, vx: wSpd, vy: 0, w: 28, h: 36, dmg: Math.round(move.dmg * 0.72), life: 2.0 });
        if (b.moveId === 'unblockable_crush') {
          b.armorExposedT = 2.6;
        }
        if (b.moveId === 'unblockable_cataclysm') {
          ctx.spawnHazard({
            kind: 'curse',
            owner: 'boss',
            x: b.x,
            y: floor,
            w: 170,
            h: 30,
            life: 2.8,
            maxLife: 2.8,
            delay: 0.35,
            dmg: 14,
            tickCd: 0,
            unblockable: true,
          });
        }
        ev.push({ type: 'slam', x: b.x, y: floor, stageIndex, bossId: b.id });
        done = true;
      }
    } else {
      if (b.moveId === 'axe_combo' || b.moveId === 'double_cross' || b.moveId === 'spirit_flurry' || b.moveId === 'cataclysm_combo') {
        b.x = clampArena(b.x + b.dir * 120 * dt, edge, arenaW);
      }
      done = b.t <= 0;
    }

    if (done) {
      if (b.moveId === 'double_cross' && b.comboLeft === 0) {
        ctx.spawnProj({ owner: 'boss', kind: 'ironwave', x: b.x + b.dir * 24, y: floor, vx: b.dir * 350, vy: 0, w: 28, h: 34, dmg: 14, life: 1.8 });
      }
      if (b.comboLeft > 0) {
        b.comboLeft -= 1;
        b.dir = playerX >= b.x ? 1 : -1;
        b.phase = 'windup';
        b.t = 0.28 / speedFactor;
        b.windupMax = b.t;
        b.glareEmitted = false;
        b.attackHitDone = false;
      } else {
        // Chain attack into follow-up move directly without recovery gap
        if (
          move.chainTo &&
          b.chainDepth < 2 &&
          (!move.chainPhases || move.chainPhases.indexOf(b.phaseIdx) !== -1)
        ) {
          const chance = Math.min(1, (move.chainChance ?? 0.65) + (1 - hpRatio) * 0.25 + (b.ngPlus ? 0.15 : 0));
          if (rng() < chance) {
            const moves = ctx.chronicleDuel ? chronicleDuelMoves(b.phaseIdx) : cfg.moves;
            const nextMove = moves.find((m) => m.id === move.chainTo);
            if (nextMove) {
              b.chainDepth += 1;
              b.dir = playerX >= b.x ? 1 : -1;
              enterMove(ctx, nextMove, speedFactor, edge, true);
              return;
            }
          }
        }
        b.phase = 'recover';
        b.t = Math.max(0.28, (move.recover * restScale) / speedFactor);
        b.unblockable = false;
      }
    }
    return;
  }

  if (b.phase === 'stagger') {
    b.y = floor;
    b.shieldStanceT = 0;
    b.counterStanceT = 0;
    b.unblockable = false;
    if (b.t <= 0) {
      b.canExecute = false;
      b.phase = 'idle';
      b.t = Math.max(0.18, (0.42 * restScale) / speedFactor);
    }
    return;
  }

  // recover
  if (b.t <= 0) {
    b.phase = 'idle';
    const baseIdle = b.id === 'shadow_king' ? 0.36 : 0.48;
    b.t = Math.max(0.18, (baseIdle * restScale) / speedFactor);
  }
}
