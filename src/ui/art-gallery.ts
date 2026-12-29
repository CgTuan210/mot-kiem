import Phaser from 'phaser';
import { H, W } from '../logic';
import { ATLAS_KEY } from '../sprites';
import { SPRITE_DENSITY } from '../pixel-buf';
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
  onBuyCosmetic?: (id: CosmeticSkinId) => void;
  onBuyEquipment?: (kind: 'armor' | 'ring', itemId: string) => void;
  onClose?: () => void;
}

const shortXu = (n: number) => `${Math.round(n / 1000)}k`;

export class ArtGallery {
  readonly container: Phaser.GameObjects.Container;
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
  private armorCards: { id: ArmorItemId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text }[] = [];
  private ringCards: { id: RingId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text }[] = [];
  private equipDetailTxt: Phaser.GameObjects.Text;
  private equipSummaryTxt: Phaser.GameObjects.Text;
  private equipActionBg: Phaser.GameObjects.Rectangle;
  private equipActionTxt: Phaser.GameObjects.Text;

  private weaponStatusTxt: Phaser.GameObjects.Text;

  private selectedSlash: CosmeticSkinId = 'common';
  private slashCards: { id: CosmeticSkinId; bg: Phaser.GameObjects.Rectangle; state: Phaser.GameObjects.Text }[] = [];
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
    this.container.add([dim, panel, text(400, 44, 'KHO ĐỒ', 26, '#f5e3ba'), this.xuTxt]);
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
        this.armorCards.push({ id, bg, state });
        armor.add([bg, icon, nameTxt, state]);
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
      this.ringCards.push({ id: rId, bg: rbg, state: rState });
      armor.add([rbg, rIcon, rName, rState]);
    }

    const barBg = scene.add.rectangle(400, 374, 668, 62, 0x0b1218, 0.96).setStrokeStyle(1.5, 0x4a5d66);
    this.equipDetailTxt = scene.add.text(80, 360, '', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#f5e3ba' }).setOrigin(0, 0.5);
    this.equipSummaryTxt = scene.add.text(80, 386, '', { fontFamily: FONT, fontSize: '12px', color: '#9ebbb0' }).setOrigin(0, 0.5);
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
        const center = 180 + i * 220, x = center - 17, y = 304, scale = 2.4;
        const body = scene.add.image(x, y, ATLAS_KEY, `preview_${skin.id}_grip`)
          .setOrigin(0.5, 0.94).setScale(scale / SPRITE_DENSITY);
        const handX = x + (50 - 40) * scale;
        const handY = y + (30 - 52 * 0.94) * scale;
        const weapon = scene.add.image(handX, handY, def.id)
          .setOrigin(def.grip[0] / def.size[0], def.grip[1] / def.size[1])
          .setScale(def.scale);
        group.add([scene.add.rectangle(center, 251, 205, 193, 0x162128).setStrokeStyle(1, 0x505b59),
          scene.add.ellipse(x, y + 1, 91, 9, 0x080f16), weapon, body,
          text(center, 334, skin.name, 16, '#e3d6b6')]);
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
      this.slashCards.push({ id: tier.id, bg, state });
      slash.add([bg, icon, fx, text(x, 276, tier.label, 14, '#d9c7a4'), state]);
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

  private handleEquipmentAction() {
    if (!this.cb) return;
    const prog = this.cb.getProgress();
    if (this.selectedItem.kind === 'armor') {
      const { id, slot, tier } = this.selectedItem;
      if (!prog.ownedArmor.includes(id)) {
        const next = buyArmorAction(prog, id);
        if (next) {
          this.cb.setProgress(next);
          this.cb.onBuyEquipment?.('armor', id);
        }
      } else {
        const isEq = prog.equippedArmor[slot] === tier;
        this.cb.setProgress(equipArmorAction(prog, slot, isEq ? null : tier));
      }
    } else {
      const { id } = this.selectedItem;
      if (!prog.ownedRings.includes(id)) {
        const next = buyRingAction(prog, id);
        if (next) {
          this.cb.setProgress(next);
          this.cb.onBuyEquipment?.('ring', id);
        }
      } else {
        const isEq = prog.equippedRing === id;
        this.cb.setProgress(equipRingAction(prog, isEq ? null : id));
      }
    }
    this.refresh();
  }

  private handleSlashAction() {
    if (!this.cb) return;
    const prog = this.cb.getProgress();
    const id = this.selectedSlash;
    if (!prog.unlockedCosmetics.includes(id)) {
      const next = buyCosmeticSkinAction(prog, id);
      if (next) {
        this.cb.setProgress(next);
        this.cb.onBuyCosmetic?.(id);
      }
    } else {
      const isEq = prog.equippedCosmetic === id;
      this.cb.setProgress(equipCosmeticSkinAction(prog, isEq ? null : id));
    }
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
      const isSel = this.selectedItem.kind === 'armor' && this.selectedItem.id === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x4c5357);
      c.state.setText(isEq ? '✓ Mặc' : owned ? 'Đã có' : `${shortXu(def.priceXu)} Xu`)
        .setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#ffd43b');
    }

    for (const c of this.ringCards) {
      const def = RINGS[c.id];
      const owned = prog.ownedRings.includes(c.id);
      const isEq = prog.equippedRing === c.id;
      const isSel = this.selectedItem.kind === 'ring' && this.selectedItem.id === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x4c5357);
      c.state.setText(isEq ? '✓ Mặc' : owned ? 'Đã có' : `${shortXu(def.priceXu)} Xu`)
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

    const hasScythe = prog.unlockedWeapons.includes('scythe');
    const hasHammer = prog.unlockedWeapons.includes('hammer');
    this.weaponStatusTxt.setText(
      `Liềm: ${hasScythe ? '✓ Đã sở hữu' : 'Qua Chương 1 · 200.000 Xu'}   •   Búa: ${hasHammer ? '✓ Đã sở hữu' : 'Rèn tại Lò Rèn'}`
    );

    for (const c of this.slashCards) {
      const def = COSMETIC_SKINS[c.id];
      const owned = prog.unlockedCosmetics.includes(c.id);
      const isEq = prog.equippedCosmetic === c.id;
      const isSel = this.selectedSlash === c.id;
      c.bg.setFillStyle(isSel ? 0x243942 : isEq ? 0x1a3028 : 0x1a232a);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x505b59);
      c.state.setText(isEq ? '✓ Đang dùng' : owned ? 'Đã sở hữu' : `${shortXu(def.priceXu)} Xu`)
        .setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#ffd43b');
    }

    const sDef = COSMETIC_SKINS[this.selectedSlash];
    const sOwned = prog.unlockedCosmetics.includes(sDef.id);
    const sEq = prog.equippedCosmetic === sDef.id;
    this.slashDetailTxt.setText(`${sDef.name} (${sDef.tierLabel}) · ${sDef.priceXu.toLocaleString('vi-VN')} Xu · Chỉ đổi hình`);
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
  show() { this.showTab('armor'); this.refresh(); this.container.setVisible(true); }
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
