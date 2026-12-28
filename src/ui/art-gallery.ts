import Phaser from 'phaser';
import { H, W } from '../logic';
import { ATLAS_KEY } from '../sprites';
import { SPRITE_DENSITY } from '../pixel-buf';
import { SKIN_LIST } from '../skins';
import { WEAPONS } from '../weapons';
import { V5_ARMOR_SLOTS, V5_ARMOR_TIERS, V5_RINGS, V5_SLASHES, V5_SLASH_SIZE, V5_WEAPONS, slashFrame } from '../art-v5-data';
import { GAME_FONT as FONT } from './typeface';

type Tab = 'armor' | 'weapons' | 'slash';

// Read-only art inventory. Nothing in this view purchases, equips, unlocks,
// awards or modifies the player's inventory or combat configuration.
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
  // The shortest current attack CD also accounts for the wind rune and
  // shortest combo tempo. No visual preview is permitted to extend it.
  private readonly previewCooldown = Math.min(...Object.values(WEAPONS).map(w => w.slashCd)) * 0.8 * 0.92;

  constructor(scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0).setDepth(89).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x080a11, 0.88).setInteractive();
    const panel = scene.add.rectangle(W / 2, H / 2, 718, 404, 0x101820).setStrokeStyle(2, 0xc29b65);
    const text = (x: number, y: number, value: string, size = 20, color = '#eee2cc') =>
      scene.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setOrigin(0.5);
    const button = (group: Phaser.GameObjects.Container, x: number, y: number, w: number, label: string, click: () => void) => {
      const bg = scene.add.rectangle(x, y, w, 32, 0x27343b).setStrokeStyle(1, 0xb69b77)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => { p.event.stopPropagation(); click(); });
      group.add([bg, text(x, y, label, 18)]);
      return bg;
    };
    this.container.add([dim, panel, text(400, 44, 'KHO ĐỒ', 29, '#f5e3ba')]);
    button(this.container, 710, 47, 84, 'Đóng', () => this.hide());
    this.pages = { armor: scene.add.container(0, 0), weapons: scene.add.container(0, 0), slash: scene.add.container(0, 0) };
    for (const [i, [id, label]] of ([['armor', 'GIÁP & NHẪN'], ['weapons', 'THỬ VŨ KHÍ'], ['slash', 'VỆT CHÉM']] as const).entries()) {
      this.tabs.push({ id, bg: button(this.container, 225 + i * 175, 86, 165, label, () => this.showTab(id)) });
    }
    const armor = this.pages.armor;
    armor.add(text(400, 118, 'Xem trước hình vật phẩm · chưa sở hữu, chưa có chỉ số', 18, '#b7c4bd'));
    for (const [row, tier] of V5_ARMOR_TIERS.entries()) {
      const y = 176 + row * 75;
      armor.add(text(113, y, tier.label, 20, tier.color));
      for (const [col, slot] of V5_ARMOR_SLOTS.entries()) {
        const x = 232 + col * 139;
        const icon = scene.add.image(x, y - 8, `armor_${slot.id}_${tier.id}`);
        icon.setScale(47 / Math.max(icon.width, icon.height));
        armor.add([scene.add.rectangle(x, y, 121, 69, 0x1a232a).setStrokeStyle(1, 0x4c5357), icon, text(x, y + 21, slot.label, 15)]);
      }
      const ring = V5_RINGS[row];
      const icon = scene.add.image(650, y - 8, ring.id);
      icon.setScale(42 / Math.max(icon.width, icon.height));
      armor.add([scene.add.rectangle(650, y, 112, 69, 0x1a232a).setStrokeStyle(1, 0x4c5357), icon, text(650, y + 21, ring.label, 15)]);
    }
    armor.add(text(650, 136, 'NHẪN', 15, '#d9c7a4'));

    const weapons = this.pages.weapons;
    for (const [idx, def] of V5_WEAPONS.entries()) {
      this.weaponButtons.push(button(weapons, 300 + idx * 200, 127, 192, def.label, () => this.showWeapon(idx)));
      const group = scene.add.container(0, 0);
      for (const [i, skin] of SKIN_LIST.entries()) {
        const center = 180 + i * 220, x = center - 17, y = 304, scale = 2.4;
        const body = scene.add.image(x, y, ATLAS_KEY, `preview_${skin.id}_grip`)
          .setOrigin(0.5, 0.94).setScale(scale / SPRITE_DENSITY);
        // Source body uses 80×52 logical pixels, glove at (50,30).
        const handX = x + (50 - 40) * scale;
        const handY = y + (30 - 52 * 0.94) * scale;
        const weapon = scene.add.image(handX, handY, def.id)
          .setOrigin(def.grip[0] / def.size[0], def.grip[1] / def.size[1])
          .setScale(def.scale);
        group.add([scene.add.rectangle(center, 251, 205, 193, 0x162128).setStrokeStyle(1, 0x505b59),
          scene.add.ellipse(x, y + 1, 91, 9, 0x080f16), weapon, body,
          text(center, 334, skin.name, 18, '#e3d6b6')]);
      }
      weapons.add(group);
      this.preview.push(group);
    }
    weapons.add(text(400, 390, 'Chỉ thử hình dáng · chưa mở khóa hay thay chỉ số', 19, '#b7c4bd'));

    const slash = this.pages.slash;
    slash.add(text(400, 126, 'Vệt chém trang trí · xem thử, không đổi sát thương', 18, '#b7c4bd'));
    for (const [i, tier] of V5_SLASHES.entries()) {
      const x = 145 + i * 170;
      const icon = scene.add.image(x, 226, `skin_slash_${tier.id}`).setScale(1.05);
      const fx = scene.add.image(x - 20, 280, `v5-slash-${tier.id}`, 1)
        .setOrigin(V5_SLASH_SIZE.x / V5_SLASH_SIZE.width, V5_SLASH_SIZE.y / V5_SLASH_SIZE.height)
        .setScale(1.05).setVisible(false);
      this.slashImages.push(fx);
      slash.add([scene.add.rectangle(x, 232, 157, 172, 0x1a232a).setStrokeStyle(1, 0x505b59),
        icon, fx, text(x, 302, tier.label, 16, '#d9c7a4')]);
      // Keep the representative asset visible between short playback bursts.
      fx.setData('still', icon);
    }
    slash.add(text(400, 363, 'Bỏ frame trống · tốc độ giới hạn theo hồi đòn nhanh nhất', 18, '#b7c4bd'));
    this.container.add(Object.values(this.pages));
    this.showTab('armor');
    this.showWeapon(0);
  }
  get visible() { return this.container.visible; }
  show() { this.showTab('armor'); this.container.setVisible(true); }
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
