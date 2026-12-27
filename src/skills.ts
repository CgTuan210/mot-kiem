import type { SkillBranch, SkillId } from './types';

export interface SkillNode {
  id: SkillId;
  branch: SkillBranch;
  branchName: string;
  tier: 1 | 2 | 3 | 4;
  name: string;
  desc: string;
  cost: number;
  prereq?: SkillId;
}

export const SKILLS: Record<SkillId, SkillNode> = {
  // Kiếm Đạo — Offense & Posture Break
  kd_finisher: {
    id: 'kd_finisher',
    branch: 'kiem',
    branchName: 'Kiếm Đạo',
    tier: 1,
    name: 'Phá Phong Kết Thức',
    desc: 'Nhát 3 combo gây thêm +30% phá thế & phóng tia chấn động nhỏ',
    cost: 1,
  },
  kd_charge: {
    id: 'kd_charge',
    branch: 'kiem',
    branchName: 'Kiếm Đạo',
    tier: 2,
    name: 'Ngưng Lực Thần Tốc',
    desc: 'Giảm thời gian tụ lực còn 0.28s & tăng +20% sát thương tụ lực',
    cost: 1,
    prereq: 'kd_finisher',
  },
  kd_wave: {
    id: 'kd_wave',
    branch: 'kiem',
    branchName: 'Kiếm Đạo',
    tier: 3,
    name: 'Kiếm Khí Dư Ba',
    desc: 'Đòn tụ lực đầy phát kèm một sóng kiếm khí tầm trung',
    cost: 2,
    prereq: 'kd_charge',
  },
  kd_ulti: {
    id: 'kd_ulti',
    branch: 'kiem',
    branchName: 'Kiếm Đạo',
    tier: 4,
    name: 'Tuyệt Thế Thức',
    desc: 'Tuyệt kỹ giảm 25% hồi chiêu kỹ năng 1 & 2, +25% phá thế',
    cost: 2,
    prereq: 'kd_wave',
  },

  // Thủ Đạo — Defense, Guard & Parry
  td_guard: {
    id: 'td_guard',
    branch: 'thu',
    branchName: 'Thủ Đạo',
    tier: 1,
    name: 'Thiết Bích Hồi Khí',
    desc: 'Tốc độ hồi thế thủ +40% & giảm 20% thế thủ mất khi đỡ thường',
    cost: 1,
  },
  td_parry_focus: {
    id: 'td_parry_focus',
    branch: 'thu',
    branchName: 'Thủ Đạo',
    tier: 2,
    name: 'Minh Kính Phản Chấn',
    desc: 'Parry thành công phá thêm +35% thế thủ địch & hồi 18 thế thủ',
    cost: 1,
    prereq: 'td_guard',
  },
  td_riposte: {
    id: 'td_riposte',
    branch: 'thu',
    branchName: 'Thủ Đạo',
    tier: 3,
    name: 'Phản Kích Chí Mạng',
    desc: 'Mở rộng thời gian Phản Kiếm lên 1.2s & tăng +30% sát thương',
    cost: 2,
    prereq: 'td_parry_focus',
  },
  td_execute: {
    id: 'td_execute',
    branch: 'thu',
    branchName: 'Thủ Đạo',
    tier: 4,
    name: 'Đoạt Hồn Kết Liễu',
    desc: 'Kết liễu địch mất thế gây thêm +35% sát thương & nạp +1 năng lượng',
    cost: 2,
    prereq: 'td_riposte',
  },

  // Ảnh Đạo — Mobility, Dodge & Aerial
  ad_dash: {
    id: 'ad_dash',
    branch: 'anh',
    branchName: 'Ảnh Đạo',
    tier: 1,
    name: 'Lướt Ảnh Vô Ngân',
    desc: 'Giảm 16% hồi chiêu lướt & cho phép hủy hồi phục đòn để lướt',
    cost: 1,
  },
  ad_pdodge: {
    id: 'ad_pdodge',
    branch: 'anh',
    branchName: 'Ảnh Đạo',
    tier: 2,
    name: 'Tàn Ảnh Cường Kích',
    desc: 'Sau Né Hoàn Hảo, đòn đánh tiếp theo trong 1.8s gây +40% sát thương',
    cost: 1,
    prereq: 'ad_dash',
  },
  ad_air: {
    id: 'ad_air',
    branch: 'anh',
    branchName: 'Ảnh Đạo',
    tier: 3,
    name: 'Phi Không Nhị Trảm',
    desc: 'Mở khóa chém trên không nhịp 2 (hất nhẹ) & bổ xuống (Air Plunge)',
    cost: 2,
    prereq: 'ad_pdodge',
  },
  ad_step: {
    id: 'ad_step',
    branch: 'anh',
    branchName: 'Ảnh Đạo',
    tier: 4,
    name: 'Bát Phương Bộ',
    desc: 'Lướt xuyên sau lưng địch không bị va chạm & giảm 15% cd kỹ năng',
    cost: 2,
    prereq: 'ad_air',
  },
};

export const SKILL_LIST: SkillNode[] = [
  SKILLS.kd_finisher,
  SKILLS.kd_charge,
  SKILLS.kd_wave,
  SKILLS.kd_ulti,
  SKILLS.td_guard,
  SKILLS.td_parry_focus,
  SKILLS.td_riposte,
  SKILLS.td_execute,
  SKILLS.ad_dash,
  SKILLS.ad_pdodge,
  SKILLS.ad_air,
  SKILLS.ad_step,
];

export const MAX_SKILL_POINTS = 10;

export function canUnlockSkill(
  id: SkillId,
  unlocked: SkillId[],
  availablePoints: number
): boolean {
  const node = SKILLS[id];
  if (!node) return false;
  if (unlocked.indexOf(id) !== -1) return false;
  if (node.prereq && unlocked.indexOf(node.prereq) === -1) return false;
  return availablePoints >= node.cost;
}

export interface SkillModifiers {
  finisherPostureMult: number;
  finisherShockwave: boolean;
  chargeTimeOverride: number | null;
  chargeDmgMult: number;
  chargeWave: boolean;
  ultiPostureMult: number;
  ultiCdRefundFrac: number;
  guardRegenMult: number;
  blockGuardLossMult: number;
  parryPostureMult: number;
  parryGuardGain: number;
  riposteWindow: number;
  riposteDmgMult: number;
  executeDmgMult: number;
  executeChargeGain: number;
  dashCdMult: number;
  earlyDashCancel: boolean;
  perfectDodgeEmpowerMult: number;
  doubleAirCombo: boolean;
  skillCdMult: number;
}

export function computeSkillModifiers(unlocked: SkillId[]): SkillModifiers {
  const has = (id: SkillId) => unlocked.indexOf(id) !== -1;
  return {
    finisherPostureMult: has('kd_finisher') ? 1.3 : 1.0,
    finisherShockwave: has('kd_finisher'),
    chargeTimeOverride: has('kd_charge') ? 0.28 : null,
    chargeDmgMult: has('kd_charge') ? 1.2 : 1.0,
    chargeWave: has('kd_wave'),
    ultiPostureMult: has('kd_ulti') ? 1.25 : 1.0,
    ultiCdRefundFrac: has('kd_ulti') ? 0.25 : 0,
    guardRegenMult: has('td_guard') ? 1.4 : 1.0,
    blockGuardLossMult: has('td_guard') ? 0.8 : 1.0,
    parryPostureMult: has('td_parry_focus') ? 1.35 : 1.0,
    parryGuardGain: has('td_parry_focus') ? 43 : 25,
    riposteWindow: has('td_riposte') ? 1.2 : 0.85,
    riposteDmgMult: has('td_riposte') ? 1.3 : 1.0,
    executeDmgMult: has('td_execute') ? 1.35 : 1.0,
    executeChargeGain: has('td_execute') ? 1 : 0,
    dashCdMult: has('ad_dash') ? 0.84 : 1.0,
    earlyDashCancel: has('ad_dash'),
    perfectDodgeEmpowerMult: has('ad_pdodge') ? 1.4 : 1.0,
    doubleAirCombo: has('ad_air'),
    skillCdMult: has('ad_step') ? 0.85 : 1.0,
  };
}
