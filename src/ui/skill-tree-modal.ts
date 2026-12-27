import Phaser from 'phaser';
import { MAX_CHARACTER_LEVEL, characterLevelForXp, characterTitle, xpForLevel } from '../character-progress';
import { H, W } from '../logic';
import {
  getAvailableSkillPoints,
  resetSkillsAction,
  unlockSkillAction,
  type ProgressData,
} from '../progress';
import { SKILLS, SKILL_LIST, canUnlockSkill } from '../skills';
import type { SkillBranch, SkillId } from '../types';

const FONT = 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif';

const BRANCH_META: { id: SkillBranch; name: string; color: string; hex: number; x: number }[] = [
  { id: 'kiem', name: 'KIẾM ĐẠO', color: '#ff8787', hex: 0xff8787, x: 158 },
  { id: 'thu', name: 'THỦ ĐẠO', color: '#66d9e8', hex: 0x66d9e8, x: 400 },
  { id: 'anh', name: 'ẢNH ĐẠO', color: '#d0bfff', hex: 0xd0bfff, x: 642 },
];

export interface SkillTreeCallbacks {
  getProgress: () => ProgressData;
  setProgress: (next: ProgressData) => void;
  onClose: () => void;
}

export class SkillTreeModal {
  readonly container: Phaser.GameObjects.Container;
  private pointsTxt: Phaser.GameObjects.Text;
  private nodes: { id: SkillId; bg: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text; costTxt: Phaser.GameObjects.Text }[] = [];
  private previewTitle: Phaser.GameObjects.Text;
  private previewDesc: Phaser.GameObjects.Text;
  private unlockBtnBg: Phaser.GameObjects.Rectangle;
  private unlockBtnTxt: Phaser.GameObjects.Text;
  private selected: SkillId = 'kd_finisher';

  constructor(scene: Phaser.Scene, private cb: SkillTreeCallbacks) {
    this.container = scene.add.container(0, 0).setDepth(86).setScrollFactor(0).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0x05080f, 0.82).setInteractive();
    const frame = scene.add.rectangle(W / 2, H / 2, 748, 404, 0x0d151d, 0.98).setStrokeStyle(2, 0xc29b65, 1);

    const heading = scene.add
      .text(44, 34, 'CÂY VÕ HỌC', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#f5e3ba' })
      .setOrigin(0, 0.5);
    this.pointsTxt = scene.add
      .text(210, 35, '', { fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#ffe066' }).setLineSpacing(2)
      .setOrigin(0, 0.5);

    const resetBg = scene.add
      .rectangle(W - 168, 34, 112, 28, 0x3b2c20, 0.96)
      .setStrokeStyle(1.5, 0xffd43b, 0.85)
      .setInteractive({ useHandCursor: true });
    const resetTxt = scene.add
      .text(W - 168, 34, 'ĐẶT LẠI ĐIỂM', { fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#ffe066' })
      .setOrigin(0.5);
    resetBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.cb.setProgress(resetSkillsAction(this.cb.getProgress()));
      this.refresh();
    });

    const closeBg = scene.add
      .rectangle(W - 68, 34, 68, 28, 0x4d1d24, 0.96)
      .setStrokeStyle(1.5, 0xff8787, 0.9)
      .setInteractive({ useHandCursor: true });
    const closeTxt = scene.add
      .text(W - 68, 34, 'ĐÓNG', { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffe3e3' })
      .setOrigin(0.5);
    closeBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.hide();
      this.cb.onClose();
    });

    const lineGfx = scene.add.graphics();
    this.container.add([dim, frame, heading, this.pointsTxt, resetBg, resetTxt, closeBg, closeTxt, lineGfx]);

    for (const br of BRANCH_META) {
      this.container.add(
        scene.add
          .text(br.x, 66, br.name, { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: br.color })
          .setOrigin(0.5)
      );
      lineGfx.lineStyle(2, br.hex, 0.4).lineBetween(br.x, 102, br.x, 288);
    }

    for (const node of SKILL_LIST) {
      const br = BRANCH_META.find((b) => b.id === node.branch)!;
      const y = 104 + (node.tier - 1) * 58;
      const bg = scene.add
        .rectangle(br.x, y, 206, 42, 0x132029, 0.96)
        .setStrokeStyle(1.5, 0x445660, 0.9)
        .setInteractive({ useHandCursor: true });
      const title = scene.add
        .text(br.x - 94, y - 6, node.name, { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#f4ead9' })
        .setOrigin(0, 0.5);
      const costTxt = scene.add
        .text(br.x - 94, y + 9, '', { fontFamily: FONT, fontSize: '9px', color: '#adb5bd' })
        .setOrigin(0, 0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.selected = node.id;
        this.refresh();
      });
      this.nodes.push({ id: node.id, bg, title, costTxt });
      this.container.add([bg, title, costTxt]);
    }

    // Bottom preview bar
    const prevBg = scene.add.rectangle(W / 2, 368, 704, 68, 0x091118, 0.94).setStrokeStyle(1, 0xc29b65, 0.8);
    this.previewTitle = scene.add.text(62, 344, '', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe066' });
    this.previewDesc = scene.add.text(62, 366, '', {
      fontFamily: FONT,
      fontSize: '11px',
      color: '#dce7f2',
      wordWrap: { width: 498 },
    });
    this.unlockBtnBg = scene.add
      .rectangle(662, 368, 152, 40, 0x1b5e43, 0.98)
      .setStrokeStyle(2, 0x8ce99a, 1)
      .setInteractive({ useHandCursor: true });
    this.unlockBtnTxt = scene.add
      .text(662, 368, '', { fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    this.unlockBtnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      const next = unlockSkillAction(this.cb.getProgress(), this.selected);
      if (next) {
        this.cb.setProgress(next);
        this.refresh();
      }
    });
    this.container.add([prevBg, this.previewTitle, this.previewDesc, this.unlockBtnBg, this.unlockBtnTxt]);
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
    const avail = getAvailableSkillPoints(prog);
    const level = characterLevelForXp(prog.characterXp);
    const xp = level < MAX_CHARACTER_LEVEL ? `${prog.characterXp}/${xpForLevel(level + 1)} XP` : 'Cấp tối đa';
    this.pointsTxt.setText(`Cấp ${level} · ${characterTitle(level)} · ${xp} · ${avail} điểm võ\nMỗi 2 cấp nhân vật nhận 1 điểm học kỹ năng`);

    for (const item of this.nodes) {
      const def = SKILLS[item.id];
      const unlocked = prog.unlockedSkills.indexOf(item.id) !== -1;
      const can = canUnlockSkill(item.id, prog.unlockedSkills, avail);
      const isSel = item.id === this.selected;
      item.bg.setFillStyle(unlocked ? 0x1d4a3a : isSel ? 0x20353f : 0x121c25, 0.97);
      item.bg.setStrokeStyle(isSel ? 2.5 : 1.5, isSel ? 0xffe066 : unlocked ? 0x8ce99a : can ? 0x74c0fc : 0x3b4956, 1);
      item.costTxt.setText(unlocked ? '✓ Đã học' : `Tầng ${def.tier} • Chi phí: ${def.cost} điểm`);
      item.costTxt.setColor(unlocked ? '#8ce99a' : can ? '#ffe066' : '#8d96a8');
    }

    const sel = SKILLS[this.selected];
    const selUnlocked = prog.unlockedSkills.indexOf(sel.id) !== -1;
    const selCan = canUnlockSkill(sel.id, prog.unlockedSkills, avail);
    const reqText = sel.prereq ? `  (Yêu cầu: ${SKILLS[sel.prereq].name})` : '';
    this.previewTitle.setText(`${sel.branchName} — ${sel.name}${reqText}`);
    this.previewDesc.setText(sel.desc);

    if (selUnlocked) {
      this.unlockBtnBg.setFillStyle(0x213b35).setStrokeStyle(1.5, 0x8ce99a);
      this.unlockBtnTxt.setText('ĐÃ MỞ KHÓA').setColor('#8ce99a');
    } else if (selCan) {
      this.unlockBtnBg.setFillStyle(0x1b5e43).setStrokeStyle(2, 0xffe066);
      this.unlockBtnTxt.setText(`MỞ (${sel.cost} ĐIỂM)`).setColor('#ffe066');
    } else {
      const needReq = Boolean(sel.prereq && prog.unlockedSkills.indexOf(sel.prereq) === -1);
      this.unlockBtnBg.setFillStyle(0x262936).setStrokeStyle(1.5, 0x5c6670);
      this.unlockBtnTxt.setText(needReq ? 'CHƯA ĐỦ ĐIỀU KIỆN' : 'THIẾU ĐIỂM').setColor('#9aa5b1');
    }
  }
}
