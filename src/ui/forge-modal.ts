import Phaser from 'phaser';
import {
  MATERIALS,
  MATERIAL_LIST,
  MAX_WEAPON_LEVEL,
  MASTERY_THRESHOLDS,
  RUNES,
  RUNE_LIST,
  WEAPON_BRANCH_LEVEL,
  type WeaponBranch,
  canAfford,
  getMasteryLevel,
  getUpgradeCost,
  getWeaponCraftCost,
  getWeaponDamageMult,
  getWeaponVisualTier,
} from '../forge';
import { H, W } from '../logic';
import {
  SCYTHE_PRICE_XU,
  canBuyScythe,
  craftRuneAction,
  craftWeaponAction,
  equipRuneAction,
  setWeaponBranchAction,
  upgradeWeaponAction,
  type ProgressData,
} from '../progress';
import type { MaterialsBag, RuneId, WeaponId } from '../types';
import { WEAPONS, WEAPON_LIST } from '../weapons';

const MATERIAL_LABELS = {
  ironShard: 'Thiết Tinh', emberCore: 'Hỏa Tinh', iceCrystal: 'Băng Tinh',
  voidEssence: 'U Ảnh', bloodJade: 'Huyết Ngọc',
};

import { GAME_FONT as FONT } from './typeface';

function fmtCost(cost: Partial<MaterialsBag> | null): string {
  if (!cost) return '—';
  const parts: string[] = [];
  for (const k of MATERIAL_LIST) {
    const n = cost[k] ?? 0;
    if (n > 0) parts.push(`${MATERIAL_LABELS[k]} ${n}`);
  }
  return parts.length ? parts.join(' • ') : 'Miễn phí';
}

export interface ForgeModalCallbacks {
  getProgress: () => ProgressData;
  setProgress: (next: ProgressData) => void;
  getSelectedWeapon: () => WeaponId;
  setSelectedWeapon: (id: WeaponId) => void;
  onClose: () => void;
}

export class ForgeModal {
  private detailScroll = 0;
  private details!: Phaser.GameObjects.Container;
  readonly container: Phaser.GameObjects.Container;
  private matTxts: Record<string, Phaser.GameObjects.Text> = {};
  private weaponCards: { id: WeaponId; bg: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text }[] = [];
  private detailTitle: Phaser.GameObjects.Text;
  private detailStats: Phaser.GameObjects.Text;
  private detailSkills: Phaser.GameObjects.Text;
  private detailProsCons: Phaser.GameObjects.Text;
  private craftBtnBg: Phaser.GameObjects.Rectangle;
  private craftBtnTxt: Phaser.GameObjects.Text;
  private branches: { id: WeaponBranch; bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[] = [];
  private upgradeCostTxt: Phaser.GameObjects.Text;
  private runeCards: { id: RuneId; bg: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; state: Phaser.GameObjects.Text }[] = [];
  private runeRuleTxt: Phaser.GameObjects.Text;
  private runeActionBg: Phaser.GameObjects.Rectangle;
  private runeActionTxt: Phaser.GameObjects.Text;
  private selectedRune: RuneId = 'fire';

  constructor(private scene: Phaser.Scene, private cb: ForgeModalCallbacks) {
    this.container = scene.add.container(0, 0).setDepth(86).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0x05080f, 0.82).setInteractive();
    const frame = scene.add.rectangle(W / 2, H / 2, 748, 404, 0x0d151d, 0.98).setStrokeStyle(2, 0xc29b65, 1);

    const heading = scene.add
      .text(44, 34, 'LÒ RÈN VŨ KHÍ', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f5e3ba' })
      .setOrigin(0, 0.5);

    const closeBg = scene.add
      .rectangle(W - 68, 34, 68, 28, 0x4d1d24, 0.96)
      .setStrokeStyle(1.5, 0xff8787, 0.9)
      .setInteractive({ useHandCursor: true });
    const closeTxt = scene.add
      .text(W - 68, 34, 'ĐÓNG', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffe3e3' })
      .setOrigin(0.5);
    closeBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.hide();
      this.cb.onClose();
    });

    this.container.add([dim, frame, heading, closeBg, closeTxt]);

    // Materials bar
    MATERIAL_LIST.forEach((mId, i) => {
      const m = MATERIALS[mId];
      const mx = 214 + (i % 3) * 150;
      const dot = scene.add.rectangle(mx, 34 + Math.floor(i / 3) * 15, 7, 7, m.hex);
      const t = scene.add
        .text(mx + 8, 34 + Math.floor(i / 3) * 15, '', { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: m.color })
        .setOrigin(0, 0.5);
      this.matTxts[mId] = t;
      this.container.add([dot, t]);
    });

    // Left column: 7 weapons (tightened to fit inside 404px frame)
    const wHeader = scene.add.text(44, 56, 'CHỌN VŨ KHÍ', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#bca17b' });
    this.container.add(wHeader);
    WEAPON_LIST.forEach((w, i) => {
      const y = 92 + i * 44;
      const bg = scene.add
        .rectangle(118, y, 150, 38, 0x132029, 0.95)
        .setStrokeStyle(1.5, 0x445660, 0.85)
        .setInteractive({ useHandCursor: true });
      const title = scene.add
        .text(50, y - 8, w.name, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: w.accentHex })
        .setOrigin(0, 0.5);
      const sub = scene.add
        .text(50, y + 8, '', { fontFamily: FONT, fontSize: '9px', color: '#cbd5e1' })
        .setOrigin(0, 0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.cb.setSelectedWeapon(w.id);
        this.refresh();
      });
      this.weaponCards.push({ id: w.id, bg, title, sub });
      this.container.add([bg, title, sub]);
    });

    // Center panel: weapon details + craft / upgrade
    const midBg = scene.add.rectangle(410, 224, 396, 318, 0x091118, 0.9).setStrokeStyle(1, 0x3b4d56, 0.85);
    this.detailTitle = scene.add.text(224, 74, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffe066' });
    this.detailStats = scene.add.text(224, 98, '', { fontFamily: FONT, fontSize: '14px', color: '#dce7f2', wordWrap: { width: 360 } }).setLineSpacing(3);
    this.detailSkills = scene.add
      .text(224, 138, '', { fontFamily: FONT, fontSize: '15px', color: '#b9c8c0', wordWrap: { width: 372 } })
      .setLineSpacing(2);
    this.detailProsCons = scene.add
      .text(224, 237, '', { fontFamily: FONT, fontSize: '15px', color: '#a5d8ff', wordWrap: { width: 372 } })
      .setLineSpacing(2);

    this.upgradeCostTxt = scene.add
      .text(224, 332, '', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffd43b', wordWrap: { width: 370 } });
    this.craftBtnBg = scene.add
      .rectangle(518, 403, 168, 36, 0x8a4f1c, 0.98)
      .setStrokeStyle(2, 0xffe066, 1)
      .setInteractive({ useHandCursor: true });
    this.craftBtnTxt = scene.add
      .text(518, 403, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#fff9db' })
      .setOrigin(0.5);
    this.craftBtnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      const prog = this.cb.getProgress();
      const wid = this.cb.getSelectedWeapon();
      const unlocked = prog.unlockedWeapons.indexOf(wid) !== -1;
      if (!unlocked && wid === 'scythe') return;
      const next = unlocked ? upgradeWeaponAction(prog, wid) : craftWeaponAction(prog, wid);
      if (next) {
        this.cb.setProgress(next);
        this.refresh();
      }
    });

    this.container.add([
      midBg,
      this.upgradeCostTxt,
      this.craftBtnBg,
      this.craftBtnTxt,
    ]);

    this.details = scene.add.container(0, 0, [
      this.detailTitle, this.detailStats, this.detailSkills, this.detailProsCons,
    ]);
    const clip = scene.make.graphics({}).setVisible(false);
    clip.fillRect(218, 71, 381, 194);
    this.details.setMask(clip.createGeometryMask());
    const scroller = scene.add.zone(218, 71, 381, 194).setOrigin(0).setInteractive();
    this.container.add([this.details, scroller]);
    const scrollBy = (delta: number) => {
      const bottom = this.detailProsCons.y + this.detailProsCons.height;
      this.detailScroll = Phaser.Math.Clamp(this.detailScroll + delta, 0, Math.max(0, bottom - 259));
      this.details.setY(-this.detailScroll);
    };
    let drag: { id: number; y: number } | undefined;
    scroller.on('pointerdown', (p: Phaser.Input.Pointer) => { drag = { id: p.id, y: p.y }; });
    scroller.on('wheel', (_p: Phaser.Input.Pointer, _x: number, dy: number) => scrollBy(dy));
    const move = (p: Phaser.Input.Pointer) => {
      if (!this.visible || drag?.id !== p.id || !p.isDown) return;
      scrollBy((drag.y - p.y) * H / scene.scale.height);
      drag.y = p.y;
    };
    const up = () => { drag = undefined; };
    scene.input.on('pointermove', move).on('pointerup', up).on('pointerupoutside', up);
    scene.events.once('shutdown', () => {
      scene.input.off('pointermove', move).off('pointerup', up).off('pointerupoutside', up);
      clip.destroy();
    });

    const branchButtons = [
      { id: 'attack', x: 316, label: 'CÔNG · +8% SÁT THƯƠNG' },
      { id: 'defense', x: 505, label: 'THỦ · −20% HAO THẾ' },
    ] as const;
    for (const item of branchButtons) {
      const bg = scene.add.rectangle(item.x, 282, 177, 26, 0x132029)
        .setStrokeStyle(1, 0x4b626e).setInteractive({ useHandCursor: true });
      const label = scene.add.text(item.x, 282, item.label, {
        fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#dce7f2',
      }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        const next = setWeaponBranchAction(this.cb.getProgress(), this.cb.getSelectedWeapon(), item.id);
        if (next) {
          this.cb.setProgress(next);
          this.refresh();
        }
      });
      this.branches.push({ id: item.id, bg, label });
      this.container.add([bg, label]);
    }

    // Right column: 5 Runes
    const rHeader = scene.add.text(622, 64, 'PHÙ VĂN', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#bca17b' });
    this.container.add(rHeader);
    RUNE_LIST.forEach((r, i) => {
      const y = 98 + i * 44;
      const bg = scene.add
        .rectangle(686, y, 132, 38, 0x132029, 0.95)
        .setStrokeStyle(1.5, 0x445660, 0.85)
        .setInteractive({ useHandCursor: true });
      const title = scene.add
        .text(628, y - 7, r.name.replace('Phù Văn ', ''), { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: r.color })
        .setOrigin(0, 0.5);
      const state = scene.add
        .text(628, y + 8, '', { fontFamily: FONT, fontSize: '9px', color: '#cbd5e1' })
        .setOrigin(0, 0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.selectedRune = r.id;
        this.refresh();
      });
      this.runeCards.push({ id: r.id, bg, title, state });
      this.container.add([bg, title, state]);
    });

    this.runeRuleTxt = scene.add
      .text(622, 304, '', { fontFamily: FONT, fontSize: '9px', color: '#dbe4f5', wordWrap: { width: 132 } })
      .setLineSpacing(2);
    this.runeActionBg = scene.add
      .rectangle(686, 376, 132, 30, 0x1b5e43, 0.98)
      .setStrokeStyle(1.5, 0x8ce99a, 1)
      .setInteractive({ useHandCursor: true });
    this.runeActionTxt = scene.add
      .text(686, 376, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    this.runeActionBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      const prog = this.cb.getProgress();
      const wid = this.cb.getSelectedWeapon();
      if (prog.unlockedWeapons.indexOf(wid) === -1) return;
      const owned = prog.unlockedRunes.indexOf(this.selectedRune) !== -1;
      if (!owned) {
        const next = craftRuneAction(prog, this.selectedRune);
        if (next) this.cb.setProgress(next);
      } else {
        const isEq = prog.equippedRunes[wid] === this.selectedRune;
        const next = equipRuneAction(prog, wid, isEq ? null : this.selectedRune);
        this.cb.setProgress(next);
      }
      this.refresh();
    });

    this.container.add([this.runeRuleTxt, this.runeActionBg, this.runeActionTxt]);
    void this.scene;
  }

  show() {
    this.refresh();
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }

  refresh() {
    const prog = this.cb.getProgress();
    const wid = this.cb.getSelectedWeapon();
    const w = WEAPONS[wid];
    const unlocked = prog.unlockedWeapons.indexOf(wid) !== -1;
    const lv = prog.weaponLevels[wid] ?? 0;
    const xp = prog.weaponMastery[wid] ?? 0;
    const mLv = getMasteryLevel(xp);
    const tier = getWeaponVisualTier(lv);
    const branch = prog.weaponBranches[wid];
    const dmgMult = getWeaponDamageMult(lv, xp, branch);

    for (const mId of MATERIAL_LIST) {
      const shortName = MATERIAL_LABELS[mId];
      this.matTxts[mId].setText(`${shortName}: ${prog.materials[mId]}`);
    }

    for (const c of this.weaponCards) {
      const isSel = c.id === wid;
      const isUn = prog.unlockedWeapons.indexOf(c.id) !== -1;
      const clv = prog.weaponLevels[c.id] ?? 0;
      const eqRune = prog.equippedRunes[c.id];
      c.bg.setFillStyle(isSel ? 0x20353f : isUn ? 0x132029 : 0x17141c, 0.96);
      c.bg.setStrokeStyle(isSel ? 2.5 : 1, isSel ? 0xffe066 : isUn ? 0x4b626e : 0x5c3742, 1);
      c.sub.setText(
        isUn
          ? `+${clv}${eqRune ? ' • ' + RUNES[eqRune].name.replace('Phù Văn ', '') : ''} • TT ${getMasteryLevel(prog.weaponMastery[c.id] ?? 0)}`
          : c.id === 'scythe'
            ? '🔒 200k Xu (Ch.1)'
            : '🔒 Chưa chế tạo'
      );
    }

    const nextM = mLv < 3 ? MASTERY_THRESHOLDS[mLv + 1] : MASTERY_THRESHOLDS[3];
    const tierLabel = ['Cơ Bản', 'Vệt Kiếm', 'Tia Lửa', 'Chấn Quang'][tier];
    this.detailTitle.setText(`${w.name} +${lv} (${tierLabel})`).setColor(w.accentHex);
    this.detailStats.setText(
      `Combo: ${w.comboDmg.join('/')}  •  Phá thế: ${w.postureDmg.join('/')}  •  Tầm: ${w.range}px\n` +
        `Hệ số lực: x${dmgMult.toFixed(2)}  •  Thông thạo: Lv.${mLv}/3 (${xp}/${nextM} XP)\n+5% sát thương mỗi cấp · Hiệu ứng +3/+6/+10 · Đổi nhánh từ +5`
    );
    this.detailSkills.setText(
      `• Tụ lực (${w.chargeName}): ${w.chargeDmg} dmg / ${w.chargePosture} phá thế\n` +
        `• Kỹ 1 (${w.skill1.name} • ${w.skill1.cd}s): ${w.skill1.desc}\n` +
        `• Kỹ 2 (${w.skill2.name} • ${w.skill2.cd}s): ${w.skill2.desc}\n` +
        `• Tuyệt kỹ (${w.ulti.name}): ${w.ulti.desc}\n` +
        `• Nội tại (${w.passiveName}): ${w.passiveDesc}`
    );
    this.detailProsCons.setText(`✓ ${w.strengths}\n✕ ${w.weaknesses}`);
    this.detailStats.setY(this.detailTitle.y + this.detailTitle.height + 7);
    this.detailSkills.setY(this.detailStats.y + this.detailStats.height + 8);
    this.detailProsCons.setY(this.detailSkills.y + this.detailSkills.height + 8);
    this.detailScroll = 0;
    this.details.setY(0);

    for (const button of this.branches) {
      const enabled = unlocked && lv >= WEAPON_BRANCH_LEVEL;
      button.bg.setVisible(enabled);
      button.label.setVisible(enabled).setColor(branch === button.id ? '#ffe066' : '#dce7f2');
      button.bg.setFillStyle(branch === button.id ? 0x3b3020 : 0x132029)
        .setStrokeStyle(branch === button.id ? 2 : 1, branch === button.id ? 0xffe066 : 0x4b626e);
    }

    if (!unlocked && wid === 'scythe') {
      const ch1Done = canBuyScythe(prog);
      this.upgradeCostTxt.setText(
        ch1Done
          ? `Giá Thương nhân: ${SCYTHE_PRICE_XU.toLocaleString('vi-VN')} Xu (bạn có ${prog.xu.toLocaleString('vi-VN')})`
          : 'Khóa: Qua hết Chương 1 (3 màn) • 200.000 Xu'
      );
      this.craftBtnBg.setFillStyle(0x2c303a, 0.98).setStrokeStyle(2, 0x5c6670, 1);
      this.craftBtnTxt
        .setText(!ch1Done ? 'CẦN QUA CH.1' : 'TẠI THƯƠNG NHÂN')
        .setColor('#9aa5b1');
    } else if (!unlocked) {
      const cost = getWeaponCraftCost(wid);
      const ok = cost ? canAfford(prog.materials, cost) : true;
      this.upgradeCostTxt.setText(`Chi phí rèn: ${fmtCost(cost)}`);
      this.craftBtnBg.setFillStyle(ok ? 0x1b5e43 : 0x2c303a, 0.98).setStrokeStyle(2, ok ? 0x8ce99a : 0x5c6670, 1);
      this.craftBtnTxt.setText(ok ? 'CHẾ TẠO VŨ KHÍ' : 'THIẾU NGUYÊN LIỆU').setColor(ok ? '#ffffff' : '#9aa5b1');
    } else if (lv >= MAX_WEAPON_LEVEL) {
      this.upgradeCostTxt.setText('Đã đạt cấp tối đa (+10)');
      this.craftBtnBg.setFillStyle(0x2c303a, 0.9).setStrokeStyle(1.5, 0xc29b65, 0.8);
      this.craftBtnTxt.setText('TỐI ĐA +10').setColor('#ffe066');
    } else {
      const cost = getUpgradeCost(lv);
      const ok = cost ? canAfford(prog.materials, cost) : false;
      this.upgradeCostTxt.setText(`Lên +${lv + 1}: ${fmtCost(cost)}`);
      this.craftBtnBg.setFillStyle(ok ? 0x8a4f1c : 0x2c303a, 0.98).setStrokeStyle(2, ok ? 0xffe066 : 0x5c6670, 1);
      this.craftBtnTxt.setText(ok ? `NÂNG LÊN +${lv + 1}` : 'THIẾU NGUYÊN LIỆU').setColor(ok ? '#fff9db' : '#9aa5b1');
    }

    // Runes
    const eq = prog.equippedRunes[wid];
    for (const rc of this.runeCards) {
      const isSel = rc.id === this.selectedRune;
      const owned = prog.unlockedRunes.indexOf(rc.id) !== -1;
      const isEq = eq === rc.id;
      rc.bg.setFillStyle(isSel ? 0x20353f : 0x132029, 0.96);
      rc.bg.setStrokeStyle(isSel ? 2 : 1, isSel ? 0xffe066 : isEq ? 0x8ce99a : 0x445660, 1);
      rc.state.setText(isEq ? '✓ Đang gắn' : owned ? 'Đã sở hữu' : 'Chưa rèn');
      rc.state.setColor(isEq ? '#8ce99a' : owned ? '#a5f3fc' : '#adb5bd');
    }

    const rDef = RUNES[this.selectedRune];
    const rOwned = prog.unlockedRunes.indexOf(this.selectedRune) !== -1;
    const rEq = eq === this.selectedRune;
    this.runeRuleTxt.setText(`${rDef.ruleDesc}\nGiá: ${fmtCost(rDef.cost)}`);
    if (!unlocked) {
      this.runeActionBg.setFillStyle(0x2c303a).setStrokeStyle(1, 0x5c6670);
      this.runeActionTxt.setText('CẦN RÈN VŨ KHÍ').setColor('#9aa5b1');
    } else if (!rOwned) {
      const ok = canAfford(prog.materials, rDef.cost);
      this.runeActionBg.setFillStyle(ok ? 0x8a4f1c : 0x2c303a).setStrokeStyle(1.5, ok ? 0xffe066 : 0x5c6670);
      this.runeActionTxt.setText(ok ? 'CHẾ TẠO PHÙ' : 'THIẾU NL').setColor(ok ? '#fff9db' : '#9aa5b1');
    } else {
      this.runeActionBg.setFillStyle(rEq ? 0x5c242b : 0x1b5e43).setStrokeStyle(1.5, rEq ? 0xff8787 : 0x8ce99a);
      this.runeActionTxt.setText(rEq ? 'GỠ PHÙ VĂN' : 'GẮN VÀO VŨ KHÍ').setColor('#ffffff');
    }
  }
}
