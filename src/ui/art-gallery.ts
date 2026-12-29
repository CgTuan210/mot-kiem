import { getSessionToken, isOnlineConfigured } from '../api-client';
import { saveProgress } from '../progress';
import { placeHeldWeapon } from '../character-art';
import Phaser from 'phaser';
import { H, W } from '../logic';
import {
  COSMETIC_SKINS,
  SKIN_LIST,
  type CosmeticSkinId,
} from '../skins';
import {
  ARMOR_ITEMS,
  RINGS,
  armorItemId,
  computeEquipmentBonuses,
  formatEquipmentStats,
  type ArmorItemId,
  type ArmorSlot,
  type ArmorTier,
  type RingId,
} from '../equipment';
import {
  buyArmorAction,
  buyCosmeticSkinAction,
  buyRingAction,
  equipArmorAction,
  equipCosmeticSkinAction,
  equipRingAction,
  type ProgressData,
} from '../progress';
import { WEAPONS } from '../weapons';
import { V5_ARMOR_SLOTS, V5_ARMOR_TIERS, V5_RINGS, V5_SLASHES, V5_SLASH_SIZE, V5_WEAPONS, slashFrame } from '../art-v5-data';
import { GAME_FONT as FONT } from './typeface';

type Tab = 'armor' | 'weapons' | 'slash';
type SelectedItem =
  | { kind: 'armor'; id: ArmorItemId; slot: ArmorSlot; tier: ArmorTier }
  | { kind: 'ring'; id: RingId };

export interface ArtGalleryCallbacks {
  getProgress: () => ProgressData;
  setProgress: (next: ProgressData) => void;
  onBuyCosmetic?: (id: CosmeticSkinId) => Promise<{ ok: boolean; xu?: number } | null>;
  onBuyEquipment?: (kind: 'armor' | 'ring', itemId: string) => Promise<{ ok: boolean; xu?: number } | null>;
  onClose?: () => void;
}

const shortXu = (n: number) => `${Math.round(n / 1000)}k`;

export class ArtGallery {
  readonly container: Phaser.GameObjects.Container;
  private shop = false;
  private purchasePending = false;
  private heading: Phaser.GameObjects.Text;
  private pages: Record<Tab, Phaser.GameObjects.Container>;
  private tabs: { id: Tab; bg: Phaser.GameObjects.Rectangle }[] = [];
  private active: Tab = 'armor';
  private preview: Phaser.GameObjects.Container[] = [];
  private weaponButtons: Phaser.GameObjects.Rectangle[] = [];
  private slashImages: Phaser.GameObjects.Image[] = [];
  private slashT = 0;
  private weaponIndex = 0;
  private readonly previewCooldown = Math.min(...Object.values(WEAPONS).map(w => w.slashCd)) * 0.8 * 0.92;

  private xuTxt: Phaser.GameObjects.Text;
  private selectedItem: SelectedItem = { kind: 'armor', id: 'helm_common', slot: 'helm', tier: 'common' };
  private armorCards: { id: ArmorItemId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text; group: Phaser.GameObjects.Container }[] = [];
  private ringCards: { id: RingId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text; group: Phaser.GameObjects.Container }[] = [];
  private equipDetailTxt: Phaser.GameObjects.Text;
  private equipSummaryTxt: Phaser.GameObjects.Text;
  private equipActionBg: Phaser.GameObjects.Rectangle;
  private equipActionTxt: Phaser.GameObjects.Text;

  private weaponStatusTxt: Phaser.GameObjects.Text;

  private selectedSlash: CosmeticSkinId = 'common';
  private slashCards: { id: CosmeticSkinId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text; group: Phaser.GameObjects.Container }[] = [];
  private slashDetailTxt: Phaser.GameObjects.Text;
  private slashActionBg: Phaser.GameObjects.Rectangle;
  private slashActionTxt: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, private cb?: ArtGalleryCallbacks) {
    this.container = scene.add.container(0, 0).setDepth(89).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x080a11, 0.88).setInteractive();
    const panel = scene.add.rectangle(W / 2, H / 2, 718, 404, 0x101820).setStrokeStyle(2, 0xc29b65);
    const text = (x: number, y: number, value: string, size = 18, color = '#eee2cc') =>
      scene.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);
    const button = (group: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, click: () => void) => {
      const bg = scene.add.rectangle(x, y, w, 30, 0x27343b).setStrokeStyle(1, 0xb69b77)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => { p.event.stopPropagation(); click(); });
      group.add([bg, text(x, y, label, 16)]);
      return bg;
    };

    this.xuTxt = scene.add
      .text(64, 44, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffe066' })
      .setOrigin(0, 0.5);
    this.heading = text(400, 44, 'KHO ĐỒ', 26, '#f5e3ba');
    this.container.add([dim, panel, this.heading, this.xuTxt]);
    button(this.container, 706, 44, 80, 'Đóng', () => {
      this.hide();
      this.cb?.onClose?.();
    });

    this.pages = { armor: scene.add.container(0, 0), weapons: scene.add.container(0, 0), slash: scene.add.container(0, 0) };
    for (const [i, [id, label]] of ([['armor', 'GIÁP & NHẪN'], ['weapons', 'THỬ VŨ KHÍ'], ['slash', 'VỆT CHÉM']] as const).entries()) {
      this.tabs.push({ id, bg: button(this.container, 225 + i * 175, 82, 165, label, () => this.showTab(id)) });
    }

    // Tab 1: Interactive Armor (3x3) & Rings (3)
    const armor = this.pages.armor;
    armor.add(text(400, 110, 'Giáp 3 slot × 3 bậc & Nhẫn chỉ số riêng · Phù văn chỉ gắn vũ khí (Lò Rèn)', 13, '#b7c4bd'));
    armor.add(text(646, 125, 'NHẪN', 12, '#d9c7a4'));

    for (const [row, tier] of V5_ARMOR_TIERS.entries()) {
      const y = 158 + row * 66;
      armor.add(text(106, y, tier.label, 16, tier.color));
      for (const [col, slot] of V5_ARMOR_SLOTS.entries()) {
        const x = 224 + col * 136;
        const id = armorItemId(slot.id, tier.id);
        const bg = scene.add.rectangle(x, y, 126, 58, 0x1a232a).setStrokeStyle(1.5, 0x4c5357)
          .setInteractive({ useHandCursor: true });
        bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
          p.event.stopPropagation();
          this.selectedItem = { kind: 'armor', id, slot: slot.id, tier: tier.id };
          this.refresh();
        });
        const icon = scene.add.image(x - 32, y, `armor_${slot.id}_${tier.id}`);
        icon.setScale(36 / Math.max(icon.width, icon.height));
        const nameTxt = scene.add.text(x + 14, y - 9, slot.label, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#eee2cc' }).setOrigin(0.5);
        const state = scene.add.text(x + 14, y + 10, '', { fontFamily: FONT, fontSize: '11px', color: '#a5f3fc' }).setOrigin(0.5);
        const group = scene.add.container(0, 0, [bg, icon, nameTxt, state]);
        this.armorCards.push({ id, bg, state, group });
        armor.add(group);
      }

      const ring = V5_RINGS[row];
      const rId = ring.id as RingId;
      const rbg = scene.add.rectangle(646, y, 124, 58, 0x1a232a).setStrokeStyle(1.5, 0x4c5357)
        .setInteractive({ useHandCursor: true });
      rbg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.selectedItem = { kind: 'ring', id: rId };
        this.refresh();
      });
      const rIcon = scene.add.image(612, y, ring.id);
      rIcon.setScale(34 / Math.max(rIcon.width, rIcon.height));
      const rName = scene.add.text(660, y - 9, ring.label.replace('Nhẫn ', ''), { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe066' }).setOrigin(0.5);
      const rState = scene.add.text(660, y + 10, '', { fontFamily: FONT, fontSize: '11px', color: '#a5f3fc' }).setOrigin(0.5);
      const group = scene.add.container(0, 0, [rbg, rIcon, rName, rState]);
      this.ringCards.push({ id: rId, bg: rbg, state: rState, group });
      armor.add(group);
    }

    const barBg = scene.add.rectangle(400, 374, 668, 62, 0x0b1218, 0.96).setStrokeStyle(1.5, 0x4a5d66);
    this.equipDetailTxt = scene.add.text(80, 360, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#f5e3ba', wordWrap: { width: 465 } }).setOrigin(0, 0.5);
    this.equipSummaryTxt = scene.add.text(80, 386, '', { fontFamily: FONT, fontSize: '12px', color: '#9ebbb0', wordWrap: { width: 465 } }).setOrigin(0, 0.5);
    this.equipActionBg = scene.add.rectangle(644, 374, 156, 38, 0x1b5e43, 0.98).setStrokeStyle(1.5, 0x8ce99a)
      .setInteractive({ useHandCursor: true });
    this.equipActionTxt = scene.add.text(644, 374, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.equipActionBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.handleEquipmentAction();
    });
    armor.add([barBg, this.equipDetailTxt, this.equipSummaryTxt, this.equipActionBg, this.equipActionTxt]);

    // Tab 2: Weapon Grip Preview
    const weapons = this.pages.weapons;
    for (const [idx, def] of V5_WEAPONS.entries()) {
      this.weaponButtons.push(button(weapons, 300 + idx * 200, 125, 192, def.label, () => this.showWeapon(idx)));
      const group = scene.add.container(0, 0);
      for (const [i, skin] of SKIN_LIST.entries()) {
        const center = 180 + i * 220, x = center - 17, y = 304;
        const body = scene.add.image(x, y, `core-${skin.id}`).setOrigin(0.5, 1);
        body.setScale(108 / body.height);
        const weapon = scene.add.image(x, y, def.id);
        group.add([scene.add.rectangle(center, 251, 205, 193, 0x162128).setStrokeStyle(1, 0x505b59),
          scene.add.ellipse(x, y + 1, 91, 9, 0x080f16), body, weapon,
          text(center, 334, skin.name, 16, '#e3d6b6')]);
        placeHeldWeapon(weapon, body, skin.id, def.id === 'weapon_scythe' ? 'scythe' : 'hammer');
      }
      weapons.add(group);
      this.preview.push(group);
    }
    this.weaponStatusTxt = text(400, 386, '', 14, '#b7c4bd');
    weapons.add(this.weaponStatusTxt);

    // Tab 3: Interactive Cosmetic Slash Skins (zero stats!)
    const slash = this.pages.slash;
    slash.add(text(400, 114, 'Skin trang trí · Không đổi chỉ số', 15, '#b7c4bd'));
    for (const [i, tier] of V5_SLASHES.entries()) {
      const x = 145 + i * 170;
      const bg = scene.add.rectangle(x, 224, 157, 178, 0x1a232a).setStrokeStyle(1.5, 0x505b59)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.selectedSlash = tier.id;
        this.refresh();
      });
      const icon = scene.add.image(x, 210, `skin_slash_${tier.id}`).setScale(1.0);
      const fx = scene.add.image(x - 20, 264, `v5-slash-${tier.id}`, 1)
        .setOrigin(V5_SLASH_SIZE.x / V5_SLASH_SIZE.width, V5_SLASH_SIZE.y / V5_SLASH_SIZE.height)
        .setScale(1.0).setVisible(false);
      this.slashImages.push(fx);
      const state = scene.add.text(x, 298, '', { fontFamily: FONT, fontSize: '12px', color: '#a5f3fc' }).setOrigin(0.5);
      const group = scene.add.container(0, 0, [bg, icon, fx, text(x, 276, tier.label, 14, '#d9c7a4'), state]);
      this.slashCards.push({ id: tier.id, bg, state, group });
      slash.add(group);
      fx.setData('still', icon);
    }

    const sBar = scene.add.rectangle(400, 370, 668, 56, 0x0b1218, 0.96).setStrokeStyle(1.5, 0x4a5d66);
    this.slashDetailTxt = scene.add.text(80, 370, '', { fontFamily: FONT, fontSize: '14px', color: '#f5e3ba' }).setOrigin(0, 0.5);
    this.slashActionBg = scene.add.rectangle(644, 370, 156, 36, 0x1b5e43, 0.98).setStrokeStyle(1.5, 0x8ce99a)
      .setInteractive({ useHandCursor: true });
    this.slashActionTxt = scene.add.text(644, 370, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    this.slashActionBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.handleSlashAction();
    });
    slash.add([sBar, this.slashDetailTxt, this.slashActionBg, this.slashActionTxt]);

    this.container.add(Object.values(this.pages));
    this.showTab('armor');
    this.showWeapon(0);
  }

  private async purchase(
    local: (progress: ProgressData) => ProgressData | null,
    online: () => Promise<{ ok: boolean; xu?: number } | null> | undefined,
    grant: (progress: ProgressData) => ProgressData,
  ) {
    if (!this.cb || !this.shop || this.purchasePending) return;
    if (!isOnlineConfigured() || !getSessionToken()) {
      const next = local(this.cb.getProgress());
      if (next) this.cb.setProgress(next);
      this.refresh();
      return;
    }
    this.purchasePending = true;
    this.xuTxt.setText('Đang xác nhận giao dịch…');
    try {
      const result = await online();
      if (result?.ok && typeof result.xu === 'number') {
        const next = grant({ ...this.cb.getProgress(), xu: result.xu });
        saveProgress(next);
        this.cb.setProgress(next);
        this.refresh();
      } else this.xuTxt.setText('Chưa xác nhận được giao dịch');
    } finally {
      this.purchasePending = false;
    }
  }

  private handleEquipmentAction() {
    if (!this.cb) return;
    const prog = this.cb.getProgress();
    if (this.selectedItem.kind === 'armor') {
      const { id, slot, tier } = this.selectedItem;
      if (!prog.ownedArmor.includes(id)) {
        void this.purchase(p => buyArmorAction(p, id), () => this.cb?.onBuyEquipment?.('armor', id),
          p => ({ ...p, ownedArmor: Array.from(new Set([...p.ownedArmor, id])) }));
        return;
      }
      if (this.shop) return;
      this.cb.setProgress(equipArmorAction(prog, slot, prog.equippedArmor[slot] === tier ? null : tier));
    } else {
      const { id } = this.selectedItem;
      if (!prog.ownedRings.includes(id)) {
        void this.purchase(p => buyRingAction(p, id), () => this.cb?.onBuyEquipment?.('ring', id),
          p => ({ ...p, ownedRings: Array.from(new Set([...p.ownedRings, id])) }));
        return;
      }
      if (this.shop) return;
      this.cb.setProgress(equipRingAction(prog, prog.equippedRing === id ? null : id));
    }
    this.refresh();
  }

  private handleSlashAction() {
    if (!this.cb) return;
    const prog = this.cb.getProgress();
    const id = this.selectedSlash;
    if (!prog.unlockedCosmetics.includes(id)) {
      void this.purchase(p => buyCosmeticSkinAction(p, id), () => this.cb?.onBuyCosmetic?.(id),
        p => ({ ...p, unlockedCosmetics: Array.from(new Set([...p.unlockedCosmetics, id])) }));
      return;
    }
    if (this.shop) return;
    this.cb.setProgress(equipCosmeticSkinAction(prog, prog.equippedCosmetic === id ? null : id));
    this.refresh();
  }

  refresh() {
    const prog = this.cb?.getProgress();
    this.xuTxt.setText(prog ? `Xu: ${prog.xu.toLocaleString('vi-VN')}` : '');

    if (!prog) {
      this.equipDetailTxt.setText('Xem trước vật phẩm');
      this.equipSummaryTxt.setText('');
      this.equipActionBg.setVisible(false);
      this.equipActionTxt.setVisible(false);
      this.slashActionBg.setVisible(false);
      this.slashActionTxt.setVisible(false);
      return;
    }

    this.equipActionBg.setVisible(true);
    this.equipActionTxt.setVisible(true);
    this.slashActionBg.setVisible(true);
    this.slashActionTxt.setVisible(true);

    for (const c of this.armorCards) {
      const def = ARMOR_ITEMS[c.id];
      const owned = prog.ownedArmor.includes(c.id);
      const isEq = prog.equippedArmor[def.slot] === def.tier;
      c.group.setVisible(this.shop || owned);
      const isSel = this.selectedItem.kind === 'armor' && this.selectedItem.id === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x4c5357);
      c.state.setText(isEq ? '✓ Mặc' : owned ? 'Đã có' : `${this.shop ? shortXu(def.priceXu) + ' Xu' : 'Chưa có'}`)
        .setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#ffd43b');
    }

    for (const c of this.ringCards) {
      const def = RINGS[c.id];
      const owned = prog.ownedRings.includes(c.id);
      const isEq = prog.equippedRing === c.id;
      c.group.setVisible(this.shop || owned);
      const isSel = this.selectedItem.kind === 'ring' && this.selectedItem.id === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x4c5357);
      c.state.setText(isEq ? '✓ Mặc' : owned ? 'Đã có' : `${this.shop ? shortXu(def.priceXu) + ' Xu' : 'Chưa có'}`)
        .setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#ffd43b');
    }

    const total = computeEquipmentBonuses(prog.equippedArmor, prog.equippedRing);
    this.equipSummaryTxt.setText(`Đang mặc: ${formatEquipmentStats(total)}`);
    if (this.selectedItem.kind === 'armor') {
      const def = ARMOR_ITEMS[this.selectedItem.id];
      const owned = prog.ownedArmor.includes(def.id);
      const isEq = prog.equippedArmor[def.slot] === def.tier;
      this.equipDetailTxt.setText(`${def.name}: ${formatEquipmentStats(def.bonuses)}`);
      if (!owned) {
        const ok = prog.xu >= def.priceXu;
        this.equipActionBg.setFillStyle(ok ? 0x8a4f1c : 0x2c303a).setStrokeStyle(1.5, ok ? 0xffe066 : 0x5c6670);
        this.equipActionTxt.setText(ok ? `MUA ${shortXu(def.priceXu)} XU` : `THIẾU (${shortXu(def.priceXu)})`).setColor(ok ? '#fff9db' : '#9aa5b1');
      } else {
        this.equipActionBg.setFillStyle(isEq ? 0x5c242b : 0x1b5e43).setStrokeStyle(1.5, isEq ? 0xff8787 : 0x8ce99a);
        this.equipActionTxt.setText(isEq ? 'GỠ BỎ' : 'TRANG BỊ').setColor('#ffffff');
      }
    } else {
      const def = RINGS[this.selectedItem.id];
      const owned = prog.ownedRings.includes(def.id);
      const isEq = prog.equippedRing === def.id;
      this.equipDetailTxt.setText(`${def.name}: ${formatEquipmentStats(def.bonuses)}`);
      if (!owned) {
        const ok = prog.xu >= def.priceXu;
        this.equipActionBg.setFillStyle(ok ? 0x8a4f1c : 0x2c303a).setStrokeStyle(1.5, ok ? 0xffe066 : 0x5c6670);
        this.equipActionTxt.setText(ok ? `MUA ${shortXu(def.priceXu)} XU` : `THIẾU (${shortXu(def.priceXu)})`).setColor(ok ? '#fff9db' : '#9aa5b1');
      } else {
        this.equipActionBg.setFillStyle(isEq ? 0x5c242b : 0x1b5e43).setStrokeStyle(1.5, isEq ? 0xff8787 : 0x8ce99a);
        this.equipActionTxt.setText(isEq ? 'GỠ BỎ' : 'TRANG BỊ').setColor('#ffffff');
      }
    }

    {
      const owned = this.selectedItem.kind === 'armor'
        ? prog.ownedArmor.includes(this.selectedItem.id) : prog.ownedRings.includes(this.selectedItem.id);
      this.equipActionBg.setVisible(this.shop !== owned);
      this.equipActionTxt.setVisible(this.shop !== owned);
      if (!this.shop && !owned) this.equipDetailTxt.setText('Chưa sở hữu · Xem hàng tại Thương nhân');
    }
    const hasScythe = prog.unlockedWeapons.includes('scythe');
    const hasHammer = prog.unlockedWeapons.includes('hammer');
    this.weaponStatusTxt.setText(
      `Liềm: ${hasScythe ? '✓ Đã sở hữu' : 'Qua Chương 1 · 200.000 Xu'}   •   Búa: ${hasHammer ? '✓ Đã sở hữu' : 'Rèn tại Lò Rèn'}`
    );

    for (const c of this.slashCards) {
      const def = COSMETIC_SKINS[c.id];
      const owned = prog.unlockedCosmetics.includes(c.id);
      const isEq = prog.equippedCosmetic === c.id;
      c.group.setVisible(this.shop || owned);
      const isSel = this.selectedSlash === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x505b59);
      c.state.setText(isEq ? '✓ Đang dùng' : owned ? 'Đã sở hữu' : `${this.shop ? shortXu(def.priceXu) + ' Xu' : 'Chưa có'}`)
        .setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#ffd43b');
    }

    const sDef = COSMETIC_SKINS[this.selectedSlash];
    const sOwned = prog.unlockedCosmetics.includes(sDef.id);
    const sEq = prog.equippedCosmetic === sDef.id;
    this.slashActionBg.setVisible(this.shop !== sOwned);
    this.slashActionTxt.setVisible(this.shop !== sOwned);
    this.slashDetailTxt.setText(`${sDef.name} (${sDef.tierLabel}) · ${this.shop ? sDef.priceXu.toLocaleString('vi-VN') + ' Xu · ' : ''}Chỉ đổi hình`);
    if (!sOwned) {
      const ok = prog.xu >= sDef.priceXu;
      this.slashActionBg.setFillStyle(ok ? 0x8a4f1c : 0x2c303a).setStrokeStyle(1.5, ok ? 0xffe066 : 0x5c6670);
      this.slashActionTxt.setText(ok ? `MUA ${shortXu(sDef.priceXu)} XU` : 'THIẾU XU').setColor(ok ? '#fff9db' : '#9aa5b1');
    } else {
      this.slashActionBg.setFillStyle(sEq ? 0x5c242b : 0x1b5e43).setStrokeStyle(1.5, sEq ? 0xff8787 : 0x8ce99a);
      this.slashActionTxt.setText(sEq ? 'GỠ SKIN' : 'DÙNG SKIN').setColor('#ffffff');
    }
  }

  get visible() { return this.container.visible; }
  show(shop = false) {
    this.shop = shop;
    this.heading.setText(shop ? 'CỬA HÀNG' : 'KHO ĐỒ');
    this.xuTxt.setVisible(shop);
    const prog = this.cb?.getProgress();
    if (!shop && prog) {
      const armor = prog.ownedArmor[0];
      const ring = prog.ownedRings[0];
      if (armor) {
        const { slot, tier } = ARMOR_ITEMS[armor];
        this.selectedItem = { kind: 'armor', id: armor, slot, tier };
      } else if (ring) this.selectedItem = { kind: 'ring', id: ring };
      if (prog.unlockedCosmetics[0]) this.selectedSlash = prog.unlockedCosmetics[0];
    }
    this.showTab('armor');
    this.refresh();
    this.container.setVisible(true);
  }
  hide() { this.container.setVisible(false); }
  showTab(id: Tab) {
    this.active = id;
    for (const [key, page] of Object.entries(this.pages)) page.setVisible(key === id);
    for (const tab of this.tabs) tab.bg.setFillStyle(tab.id === id ? 0x536053 : 0x27343b);
    this.slashT = 0;
  }
  showWeapon(index: number) {
    this.weaponIndex = index;
    for (const [i, group] of this.preview.entries()) group.setVisible(i === this.weaponIndex);
    for (const [i, btn] of this.weaponButtons.entries()) btn.setFillStyle(i === this.weaponIndex ? 0x536053 : 0x27343b);
  }
  update(dt: number) {
    if (!this.visible || this.active !== 'slash') return;
    this.slashT = (this.slashT + dt) % 0.95;
    for (const [i, tier] of V5_SLASHES.entries()) {
      const frame = slashFrame(tier.id, this.slashT, this.previewCooldown);
      const fx = this.slashImages[i];
      fx.setVisible(frame !== null);
      if (frame !== null && Number(fx.frame.name) !== frame) fx.setFrame(frame);
      (fx.getData('still') as Phaser.GameObjects.Image).setVisible(frame === null);
    }
  }
}
