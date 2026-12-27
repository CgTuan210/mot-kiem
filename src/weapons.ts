import type { MaterialsBag, WeaponId } from './types';

export interface ActiveSkillDef {
  name: string;
  desc: string;
  cd: number;
  dmg: number;
  posture: number;
}

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortDesc: string;
  strengths: string;
  weaknesses: string;
  comboDmg: [number, number, number];
  postureDmg: [number, number, number];
  slashCd: number;
  whiffRecovery: number;
  range: number;
  sweetSpotMin?: number;
  sweetSpotBonus?: number;
  closePenalty?: number;
  hitstop: number;
  moveSpeed: number;
  dashCd: number;
  dashSpeed: number;
  dashDur: number;
  parryWindowBonus: number;
  hit3HyperArmor: number; // incoming dmg reduction (0..1) while swinging hit 3
  hit3Double: boolean;
  chargeTime: number;
  chargeDmg: number;
  chargePosture: number;
  chargeName: string;
  skill1: ActiveSkillDef;
  skill2: ActiveSkillDef;
  ulti: { name: string; desc: string; dmg: number; posture: number };
  // Backwards-compatible aliases
  ultiName: string;
  ultiDmg: number;
  parryCounterName: string;
  parryCounterDmg: number;
  parryCounterCharge: number;
  parryCounterStagger: number;
  airSlashDmg: number;
  dashThrustDmg: number;
  passiveName: string;
  passiveDesc: string;
  craftCost?: Partial<MaterialsBag>;
  slashScale: number;
  accentHex: string;
  accentNum: number;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  sword: {
    id: 'sword',
    name: 'Trường Kiếm',
    shortDesc: 'Cân bằng • Phản Kiếm',
    strengths: 'Ổn định, phản đòn tốt, tầm trung an toàn',
    weaknesses: 'Phá giáp chậm hơn Đại Đao, ít dồn sát thương',
    comboDmg: [1, 1, 2],
    postureDmg: [8, 9, 16],
    slashCd: 0.27,
    whiffRecovery: 0.14,
    range: 72,
    hitstop: 0.05,
    moveSpeed: 260,
    dashCd: 0.45,
    dashSpeed: 700,
    dashDur: 0.18,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: false,
    chargeTime: 0.42,
    chargeDmg: 3.2,
    chargePosture: 26,
    chargeName: 'Kiếm Tụ Lực',
    skill1: {
      name: 'Trảm Nguyệt',
      desc: 'Phóng sóng kiếm khí xuyên ngang tầm xa',
      cd: 4.0,
      dmg: 5,
      posture: 20,
    },
    skill2: {
      name: 'Liên Trảm',
      desc: 'Lướt chém 3 nhịp liên tiếp về phía trước',
      cd: 5.5,
      dmg: 4.5,
      posture: 22,
    },
    ulti: {
      name: 'Thiên Nguyệt Kiếm Trận',
      desc: 'Phóng 3 đạo kiếm khí liên hoàn quét sạch đấu trường',
      dmg: 9,
      posture: 36,
    },
    ultiName: 'Trảm Nguyệt',
    ultiDmg: 9,
    parryCounterName: 'Phản Kiếm',
    parryCounterDmg: 3,
    parryCounterCharge: 0,
    parryCounterStagger: 0.55,
    airSlashDmg: 1.2,
    dashThrustDmg: 1.6,
    passiveName: 'Kiếm Tâm Minh Kính',
    passiveDesc: 'Phản Kiếm sau Parry gây thêm +25% phá thế',
    slashScale: 1.0,
    accentHex: '#74c0fc',
    accentNum: 0x74c0fc,
  },
  greatsword: {
    id: 'greatsword',
    name: 'Đại Đao',
    shortDesc: 'Phá giáp • Địa Chấn',
    strengths: 'Sát thương & phá thế rất cao, hyper-armor nhát 3',
    weaknesses: 'Chậm, lướt ngắn, đánh hụt bị lộ sơ hở lâu',
    comboDmg: [2, 2, 4],
    postureDmg: [15, 16, 30],
    slashCd: 0.48,
    whiffRecovery: 0.28,
    range: 98,
    hitstop: 0.11,
    moveSpeed: 210,
    dashCd: 0.65,
    dashSpeed: 560,
    dashDur: 0.15,
    parryWindowBonus: 0.06,
    hit3HyperArmor: 0.35,
    hit3Double: false,
    chargeTime: 0.48,
    chargeDmg: 6.0,
    chargePosture: 48,
    chargeName: 'Trọng Phá Trảm',
    skill1: {
      name: 'Chém Phá Giáp',
      desc: 'Đòn bổ cực nặng vỡ khiên & bào giáp boss',
      cd: 4.5,
      dmg: 5.5,
      posture: 38,
    },
    skill2: {
      name: 'Địa Chấn',
      desc: 'Bổ xuống đất nổ 2 cột sóng đá sang hai bên',
      cd: 6.0,
      dmg: 8,
      posture: 34,
    },
    ulti: {
      name: 'Liệt Địa Trọng Trảm',
      desc: 'Nhảy giáng đại đao tạo dư chấn rộng phá thế cực mạnh',
      dmg: 12,
      posture: 54,
    },
    ultiName: 'Địa Chấn',
    ultiDmg: 12,
    parryCounterName: 'Bổ Sập',
    parryCounterDmg: 5,
    parryCounterCharge: 0,
    parryCounterStagger: 1.05,
    airSlashDmg: 2.5,
    dashThrustDmg: 3,
    passiveName: 'Bá Thể Bất Động',
    passiveDesc: 'Đòn thường & tụ lực tự động phá khiên và bào giáp mạnh',
    slashScale: 1.38,
    accentHex: '#ffa94d',
    accentNum: 0xffa94d,
  },
  dualblades: {
    id: 'dualblades',
    name: 'Song Đao',
    shortDesc: 'Liên kích • Hắc Ấn',
    strengths: 'Tốc độ & cơ động đỉnh, tích/kích nổ Hắc Ấn bùng nổ',
    weaknesses: 'Tầm ngắn, sát thương mỗi nhát thấp nếu thiếu ấn',
    comboDmg: [0.6, 0.6, 1.2],
    postureDmg: [4, 4, 9],
    slashCd: 0.15,
    whiffRecovery: 0.08,
    range: 54,
    hitstop: 0.025,
    moveSpeed: 305,
    dashCd: 0.3,
    dashSpeed: 820,
    dashDur: 0.2,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: true,
    chargeTime: 0.36,
    chargeDmg: 2.2,
    chargePosture: 16,
    chargeName: 'Song Ảnh Xé',
    skill1: {
      name: 'Xuyên Ảnh',
      desc: 'Lướt xuyên mục tiêu (vô địch ngắn), gắn 2 Hắc Ấn',
      cd: 4.2,
      dmg: 3.2,
      posture: 12,
    },
    skill2: {
      name: 'Kích Bạo Ấn',
      desc: 'Kích nổ toàn bộ Hắc Ấn (tối đa 5) trên kẻ địch gần',
      cd: 5.0,
      dmg: 2.5,
      posture: 14,
    },
    ulti: {
      name: 'Ảo Ảnh Trảm',
      desc: 'Phân thân lướt xuyên chém 4 nhát cực nhanh & vô địch',
      dmg: 6.0,
      posture: 24,
    },
    ultiName: 'Ảo Ảnh Trảm',
    ultiDmg: 6.0,
    parryCounterName: 'Xoáy Đôi',
    parryCounterDmg: 2.5,
    parryCounterCharge: 1,
    parryCounterStagger: 0.45,
    airSlashDmg: 0.85,
    dashThrustDmg: 1.25,
    passiveName: 'Dấu Ấn Bóng Đêm',
    passiveDesc: 'Combo tích Hắc Ấn (tối đa 5); nhát 3 kích nổ nhẹ lấy thưởng',
    slashScale: 0.88,
    accentHex: '#d0bfff',
    accentNum: 0xd0bfff,
  },
  spear: {
    id: 'spear',
    name: 'Trường Thương',
    shortDesc: 'Tầm xa • Giữ cự ly',
    strengths: 'Tầm đánh dài nhất, mũi thương gây +25% sát thương',
    weaknesses: 'Yếu (-25%) khi bị địch áp sát quá gần',
    comboDmg: [1.1, 1.2, 2.1],
    postureDmg: [9, 10, 18],
    slashCd: 0.29,
    whiffRecovery: 0.16,
    range: 108,
    sweetSpotMin: 58,
    sweetSpotBonus: 0.25,
    closePenalty: 0.25,
    hitstop: 0.055,
    moveSpeed: 268,
    dashCd: 0.42,
    dashSpeed: 740,
    dashDur: 0.19,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: false,
    chargeTime: 0.42,
    chargeDmg: 3.8,
    chargePosture: 28,
    chargeName: 'Xuyên Vân Thứ',
    skill1: {
      name: 'Liên Hoàn Thứ',
      desc: 'Đâm liên hoàn 4 mũi thương giữ khoảng cách an toàn',
      cd: 4.2,
      dmg: 4.8,
      posture: 20,
    },
    skill2: {
      name: 'Hoành Tảo',
      desc: 'Quét ngang đẩy lùi toàn bộ quái vây hai phía',
      cd: 5.2,
      dmg: 3.6,
      posture: 22,
    },
    ulti: {
      name: 'Long Thương Phá Trận',
      desc: 'Phóng kình thương xuyên thấu cả đường thẳng kèm đẩy lùi',
      dmg: 10,
      posture: 38,
    },
    ultiName: 'Long Thương',
    ultiDmg: 10,
    parryCounterName: 'Hồi Thương',
    parryCounterDmg: 3.4,
    parryCounterCharge: 0,
    parryCounterStagger: 0.6,
    airSlashDmg: 1.4,
    dashThrustDmg: 2.2,
    passiveName: 'Đỉnh Thương Đoạt Mệnh',
    passiveDesc: 'Đâm trúng ở đầu thương (>= 58px) tăng +25% sát thương',
    craftCost: { ironShard: 6, emberCore: 2 },
    slashScale: 1.15,
    accentHex: '#63e6be',
    accentNum: 0x63e6be,
  },
  bloodblade: {
    id: 'bloodblade',
    name: 'Huyết Kiếm',
    shortDesc: 'Rủi ro cao • Huyết Ấn',
    strengths: 'Tăng sát thương dữ dội khi hiến máu & tích Huyết Ấn',
    weaknesses: 'Tiêu hao HP khi cường hóa, hồi máu có giới hạn cứng',
    comboDmg: [1.3, 1.4, 2.6],
    postureDmg: [10, 11, 22],
    slashCd: 0.26,
    whiffRecovery: 0.14,
    range: 76,
    hitstop: 0.06,
    moveSpeed: 274,
    dashCd: 0.42,
    dashSpeed: 710,
    dashDur: 0.18,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: false,
    chargeTime: 0.42,
    chargeDmg: 4.5,
    chargePosture: 30,
    chargeName: 'Huyết Nhận Trảm',
    skill1: {
      name: 'Huyết Tế',
      desc: 'Hiến 12% HP (còn >=1) đổi +35% dmg 5s & 2 Huyết Ấn',
      cd: 6.5,
      dmg: 0,
      posture: 0,
    },
    skill2: {
      name: 'Hấp Huyết Trảm',
      desc: 'Tiêu thụ Huyết Ấn hồi tối đa 15 HP (hồi chiêu 6s)',
      cd: 6.0,
      dmg: 3.4,
      posture: 18,
    },
    ulti: {
      name: 'Huyết Nguyệt Đoạn Hồn',
      desc: 'Chém sóng huyết nguyệt rộng & tích đầy 2 Huyết Ấn',
      dmg: 11.5,
      posture: 42,
    },
    ultiName: 'Huyết Nguyệt',
    ultiDmg: 11.5,
    parryCounterName: 'Huyết Phản',
    parryCounterDmg: 3.8,
    parryCounterCharge: 0,
    parryCounterStagger: 0.65,
    airSlashDmg: 1.5,
    dashThrustDmg: 2.0,
    passiveName: 'Khát Huyết Chiến Ý',
    passiveDesc: 'Dưới 50% HP được +18% sát thương & nhanh tích Huyết Ấn',
    craftCost: { ironShard: 6, emberCore: 3, voidEssence: 2, bloodJade: 1 },
    slashScale: 1.12,
    accentHex: '#ff6b6b',
    accentNum: 0xff6b6b,
  },
};

export const WEAPON_LIST: WeaponConfig[] = [
  WEAPONS.sword,
  WEAPONS.greatsword,
  WEAPONS.dualblades,
  WEAPONS.spear,
  WEAPONS.bloodblade,
];

export const STARTER_WEAPONS: WeaponId[] = ['sword', 'greatsword', 'dualblades'];
