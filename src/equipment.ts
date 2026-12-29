export type ArmorSlot = 'helm' | 'body' | 'boots';
export type ArmorTier = 'common' | 'rare' | 'epic';
export type ArmorItemId = `${ArmorSlot}_${ArmorTier}`;
export type RingId = 'ring_bronze' | 'ring_silver' | 'ring_earth_red';

export interface EquipmentBonuses {
  maxHpBonus: number;
  dmgReduceBonus: number;
  blockBonus: number;
  dmgMultBonus: number;
  parryWindowBonus: number;
  postureMultBonus: number;
}

export const ZERO_EQUIPMENT_BONUSES: EquipmentBonuses = {
  maxHpBonus: 0,
  dmgReduceBonus: 0,
  blockBonus: 0,
  dmgMultBonus: 0,
  parryWindowBonus: 0,
  postureMultBonus: 0,
};

export interface ArmorDef {
  id: ArmorItemId;
  slot: ArmorSlot;
  tier: ArmorTier;
  name: string;
  texture: string;
  priceXu: number;
  bonuses: Partial<EquipmentBonuses>;
}

export interface RingDef {
  id: RingId;
  name: string;
  texture: string;
  priceXu: number;
  bonuses: Partial<EquipmentBonuses>;
}

export const ARMOR_SLOTS: readonly ArmorSlot[] = ['helm', 'body', 'boots'];
export const ARMOR_TIERS: readonly ArmorTier[] = ['common', 'rare', 'epic'];

export const ARMOR_ITEMS: Record<ArmorItemId, ArmorDef> = {
  helm_common: {
    id: 'helm_common',
    slot: 'helm',
    tier: 'common',
    name: 'Mũ Thường',
    texture: 'armor_helm_common',
    priceXu: 8_000,
    bonuses: { maxHpBonus: 6, parryWindowBonus: 0.01 },
  },
  helm_rare: {
    id: 'helm_rare',
    slot: 'helm',
    tier: 'rare',
    name: 'Mũ Hiếm',
    texture: 'armor_helm_rare',
    priceXu: 24_000,
    bonuses: { maxHpBonus: 12, parryWindowBonus: 0.02 },
  },
  helm_epic: {
    id: 'helm_epic',
    slot: 'helm',
    tier: 'epic',
    name: 'Mũ Sử Thi',
    texture: 'armor_helm_epic',
    priceXu: 60_000,
    bonuses: { maxHpBonus: 20, parryWindowBonus: 0.03 },
  },
  body_common: {
    id: 'body_common',
    slot: 'body',
    tier: 'common',
    name: 'Giáp Thân Thường',
    texture: 'armor_body_common',
    priceXu: 10_000,
    bonuses: { maxHpBonus: 10, dmgReduceBonus: 0.04 },
  },
  body_rare: {
    id: 'body_rare',
    slot: 'body',
    tier: 'rare',
    name: 'Giáp Thân Hiếm',
    texture: 'armor_body_rare',
    priceXu: 30_000,
    bonuses: { maxHpBonus: 20, dmgReduceBonus: 0.08 },
  },
  body_epic: {
    id: 'body_epic',
    slot: 'body',
    tier: 'epic',
    name: 'Giáp Thân Sử Thi',
    texture: 'armor_body_epic',
    priceXu: 75_000,
    bonuses: { maxHpBonus: 32, dmgReduceBonus: 0.12 },
  },
  boots_common: {
    id: 'boots_common',
    slot: 'boots',
    tier: 'common',
    name: 'Ủng Thường',
    texture: 'armor_boots_common',
    priceXu: 8_000,
    bonuses: { maxHpBonus: 6, postureMultBonus: 0.03 },
  },
  boots_rare: {
    id: 'boots_rare',
    slot: 'boots',
    tier: 'rare',
    name: 'Ủng Hiếm',
    texture: 'armor_boots_rare',
    priceXu: 24_000,
    bonuses: { maxHpBonus: 12, postureMultBonus: 0.06 },
  },
  boots_epic: {
    id: 'boots_epic',
    slot: 'boots',
    tier: 'epic',
    name: 'Ủng Sử Thi',
    texture: 'armor_boots_epic',
    priceXu: 60_000,
    bonuses: { maxHpBonus: 18, postureMultBonus: 0.1 },
  },
};

export const RINGS: Record<RingId, RingDef> = {
  ring_bronze: {
    id: 'ring_bronze',
    name: 'Nhẫn Đồng',
    texture: 'ring_bronze',
    priceXu: 15_000,
    bonuses: { maxHpBonus: 10, blockBonus: 0.05 },
  },
  ring_silver: {
    id: 'ring_silver',
    name: 'Nhẫn Bạc',
    texture: 'ring_silver',
    priceXu: 45_000,
    bonuses: { dmgMultBonus: 0.1, parryWindowBonus: 0.02 },
  },
  ring_earth_red: {
    id: 'ring_earth_red',
    name: 'Nhẫn Đỏ Đất',
    texture: 'ring_earth_red',
    priceXu: 90_000,
    bonuses: { maxHpBonus: 18, dmgReduceBonus: 0.06, postureMultBonus: 0.08 },
  },
};

export const ARMOR_ITEM_LIST: ArmorDef[] = ARMOR_TIERS.flatMap((tier) =>
  ARMOR_SLOTS.map((slot) => ARMOR_ITEMS[armorItemId(slot, tier)])
);

export const RING_LIST: RingDef[] = [RINGS.ring_bronze, RINGS.ring_silver, RINGS.ring_earth_red];

export function armorItemId(slot: ArmorSlot, tier: ArmorTier): ArmorItemId {
  return `${slot}_${tier}`;
}

export function isArmorSlot(v: unknown): v is ArmorSlot {
  return v === 'helm' || v === 'body' || v === 'boots';
}

export function isArmorTier(v: unknown): v is ArmorTier {
  return v === 'common' || v === 'rare' || v === 'epic';
}

export function isArmorItemId(v: unknown): v is ArmorItemId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(ARMOR_ITEMS, v);
}

export function isRingId(v: unknown): v is RingId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(RINGS, v);
}

export function defaultEquippedArmor(): Record<ArmorSlot, ArmorTier | null> {
  return { helm: null, body: null, boots: null };
}

export function computeEquipmentBonuses(
  equippedArmor: Partial<Record<ArmorSlot, ArmorTier | null>> | null | undefined,
  equippedRing: RingId | null | undefined
): EquipmentBonuses {
  const out: EquipmentBonuses = { ...ZERO_EQUIPMENT_BONUSES };
  const add = (b: Partial<EquipmentBonuses>) => {
    out.maxHpBonus += b.maxHpBonus ?? 0;
    out.dmgReduceBonus += b.dmgReduceBonus ?? 0;
    out.blockBonus += b.blockBonus ?? 0;
    out.dmgMultBonus += b.dmgMultBonus ?? 0;
    out.parryWindowBonus += b.parryWindowBonus ?? 0;
    out.postureMultBonus += b.postureMultBonus ?? 0;
  };
  if (equippedArmor) {
    for (const slot of ARMOR_SLOTS) {
      const tier = equippedArmor[slot];
      if (tier && isArmorTier(tier)) {
        add(ARMOR_ITEMS[armorItemId(slot, tier)].bonuses);
      }
    }
  }
  if (equippedRing && isRingId(equippedRing)) {
    add(RINGS[equippedRing].bonuses);
  }
  return {
    maxHpBonus: Math.max(0, Math.round(out.maxHpBonus)),
    dmgReduceBonus: Math.min(0.35, Math.max(0, Math.round(out.dmgReduceBonus * 1000) / 1000)),
    blockBonus: Math.min(0.15, Math.max(0, Math.round(out.blockBonus * 1000) / 1000)),
    dmgMultBonus: Math.max(0, Math.round(out.dmgMultBonus * 1000) / 1000),
    parryWindowBonus: Math.min(0.08, Math.max(0, Math.round(out.parryWindowBonus * 1000) / 1000)),
    postureMultBonus: Math.max(0, Math.round(out.postureMultBonus * 1000) / 1000),
  };
}

export function formatEquipmentStats(b: Partial<EquipmentBonuses>): string {
  const parts: string[] = [];
  if (b.maxHpBonus) parts.push(`+${b.maxHpBonus} HP`);
  if (b.dmgReduceBonus) parts.push(`-${Math.round(b.dmgReduceBonus * 100)}% sát thương`);
  if (b.blockBonus) parts.push(`+${Math.round(b.blockBonus * 100)}% chặn`);
  if (b.dmgMultBonus) parts.push(`+${Math.round(b.dmgMultBonus * 100)}% công`);
  if (b.parryWindowBonus) parts.push(`+${Math.round(b.parryWindowBonus * 1000)}ms parry`);
  if (b.postureMultBonus) parts.push(`+${Math.round(b.postureMultBonus * 100)}% phá thế`);
  return parts.length ? parts.join(' • ') : 'Chưa có chỉ số';
}
