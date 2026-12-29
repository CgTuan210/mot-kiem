import { bossArt, showActorArt } from '../character-art';
import Phaser from 'phaser';
import { BOSS_LIST, getBossMaxHp } from '../bosses';
import { SPRITE_DENSITY } from '../pixel-buf';
import { H, W } from '../logic';
import { updateHudSettingsAction, type ProgressData } from '../progress';
import { BOSS_ATLAS_KEY } from '../sprites';
import type { GameMode } from '../types';

import { GAME_FONT as FONT } from './typeface';

const ACH_NAMES: Record<string, string> = {
  first_clear: 'Nhất Kiếm Khai Môn (Vượt 1 ải)',
  untouchable: 'Vô Khuyết Kiếm Tâm (Vượt ải không mất máu)',
  purist_blade: 'Nguyên Thủy Đạo (Qua ải bằng Trường Kiếm +0)',
  speed_master: 'Thần Tốc Phá Trận (Đạt 3 sao)',
  dark_lord_slayer: 'Diệt Hắc Ám (Hạ Chúa Tể Hắc Ám)',
  ng_plus_conqueror: 'Vô Địch Luân Hồi (Phá đảo New Game+)',
  boss_rush_clear: 'Thần Kiếm Liên Trảm (Vượt Boss Rush)',
};

export interface CodexModalCallbacks {
  getProgress: () => ProgressData;
  setProgress: (next: ProgressData) => void;
  onLaunchMode: (mode: GameMode, stageIdx?: number) => void;
  onAudioSettings: () => void;
  onSettingsChanged: (next: ProgressData) => void;
  onClose: () => void;
}

type CodexTab = 'bosses' | 'modes' | 'settings';

export class CodexModal {
  readonly container: Phaser.GameObjects.Container;
  private activeTab: CodexTab = 'bosses';
  private tabBtns: { id: CodexTab; bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }[] = [];
  private bossPane: Phaser.GameObjects.Container;
  private modesPane: Phaser.GameObjects.Container;
  private settingsPane: Phaser.GameObjects.Container;

  // Boss dossier
  private bossListItems: { idx: number; bg: Phaser.GameObjects.Rectangle; name: Phaser.GameObjects.Text; mark: Phaser.GameObjects.Text }[] = [];
  private bossPreview: Phaser.GameObjects.Sprite;
  private bossTitle: Phaser.GameObjects.Text;
  private bossMeta: Phaser.GameObjects.Text;
  private bossDesc: Phaser.GameObjects.Text;
  private bossTip: Phaser.GameObjects.Text;
  private selBossIdx = 0;

  // Modes
  private ngBtnBg: Phaser.GameObjects.Rectangle;
  private ngBtnTxt: Phaser.GameObjects.Text;
  private rushRecordTxt: Phaser.GameObjects.Text;
  private achTxt: Phaser.GameObjects.Text;

  // Settings
  private scaleBtnTxts: { val: number; bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }[] = [];
  private alphaBtnTxts: { val: number; bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }[] = [];
  private lowFxBg: Phaser.GameObjects.Rectangle;
  private lowFxTxt: Phaser.GameObjects.Text;
  private motionBtns: { key: 'noShake' | 'noHitstop' | 'noFlash'; label: string; bg: Phaser.GameObjects.Rectangle; txt: Phaser.GameObjects.Text }[] = [];

  constructor(scene: Phaser.Scene, private cb: CodexModalCallbacks) {
    this.container = scene.add.container(0, 0).setDepth(86).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0x05080f, 0.82).setInteractive();
    const frame = scene.add.rectangle(W / 2, H / 2, 748, 404, 0x0d151d, 0.98).setStrokeStyle(2, 0xc29b65, 1);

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

    this.container.add([dim, frame, closeBg, closeTxt]);

    const tabs: { id: CodexTab; label: string; x: number }[] = [
      { id: 'bosses', label: 'HỒ SƠ BOSS', x: 118 },
      { id: 'modes', label: 'CHẾ ĐỘ & THỬ THÁCH', x: 298 },
      { id: 'settings', label: 'CÀI ĐẶT', x: 478 },
    ];
    for (const tab of tabs) {
      const bg = scene.add
        .rectangle(tab.x, 34, 160, 28, 0x16242d, 0.96)
        .setStrokeStyle(1.5, 0x445660, 0.9)
        .setInteractive({ useHandCursor: true });
      const txt = scene.add
        .text(tab.x, 34, tab.label, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#dce7f2' })
        .setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.activeTab = tab.id;
        this.refresh();
      });
      this.tabBtns.push({ id: tab.id, bg, txt });
      this.container.add([bg, txt]);
    }

    // ---- BOSS DOSSIER PANE ----
    this.bossPane = scene.add.container(0, 0);
    BOSS_LIST.forEach((b, i) => {
      const y = 96 + i * 46;
      const bg = scene.add
        .rectangle(152, y, 214, 44, 0x132029, 0.96)
        .setStrokeStyle(1.5, 0x445660, 0.85)
        .setInteractive({ useHandCursor: true });
      const name = scene.add
        .text(56, y - 6, `${i + 1}. ${b.name}`, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f4ead9' })
        .setOrigin(0, 0.5);
      const mark = scene.add
        .text(56, y + 9, '', { fontFamily: FONT, fontSize: '9px', color: '#adb5bd' })
        .setOrigin(0, 0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.selBossIdx = i;
        this.refresh();
      });
      this.bossListItems.push({ idx: i, bg, name, mark });
      this.bossPane.add([bg, name, mark]);
    });

    const cardBg = scene.add.rectangle(512, 232, 474, 326, 0x091118, 0.92).setStrokeStyle(1, 0x3b4d56, 0.85);
    this.bossPreview = scene.add
      .sprite(366, 206, BOSS_ATLAS_KEY, 'boss_rust_knight_idle0')
      .setOrigin(0.5, 0.94)
      .setScale(1.85 / SPRITE_DENSITY);
    this.bossTitle = scene.add.text(448, 86, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffe066' });
    this.bossMeta = scene.add.text(448, 114, '', { fontFamily: FONT, fontSize: '16px', color: '#a5f3fc' }).setLineSpacing(3);
    this.bossDesc = scene.add
      .text(294, 228, '', { fontFamily: FONT, fontSize: '16px', color: '#dce7f2', wordWrap: { width: 438 } })
      .setLineSpacing(3);
    this.bossTip = scene.add
      .text(294, 294, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#8ce99a', wordWrap: { width: 438 } })
      .setLineSpacing(3);
    this.bossPane.add([cardBg, this.bossPreview, this.bossTitle, this.bossMeta, this.bossDesc, this.bossTip]);

    // ---- MODES & CHALLENGES PANE ----
    this.modesPane = scene.add.container(0, 0).setVisible(false);
    const makeModeCard = (x: number, y: number, title: string, desc: string, color: number, onClick: () => void) => {
      const bg = scene.add
        .rectangle(x, y, 212, 128, 0x101c26, 0.96)
        .setStrokeStyle(2, color, 0.9)
        .setInteractive({ useHandCursor: true });
      const t = scene.add.text(x, y - 34, title, { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffe066' }).setOrigin(0.5);
      const d = scene.add
        .text(x, y + 6, desc, { fontFamily: FONT, fontSize: '15px', color: '#dce7f2', align: 'center', wordWrap: { width: 186 } })
        .setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        onClick();
      });
      this.modesPane.add([bg, t, d]);
      return { bg, t };
    };

    makeModeCard(158, 146, 'PHÒNG LUYỆN TẬP', 'Thử nghiệm 5 vũ khí, combo, Parry, phá thế & đòn đỏ không thể đỡ.', 0x63e6be, () => {
      this.hide();
      this.cb.onLaunchMode('training', 0);
    });
    makeModeCard(400, 146, 'BOSS RUSH', 'Đánh liên tiếp các boss với cơ hội chọn Cường Hóa giữa trận.', 0xffa94d, () => {
      this.hide();
      this.cb.onLaunchMode('bossRush', 0);
    });
    const ng = makeModeCard(642, 146, 'NEW GAME+', 'Mở sau khi phá đảo. Boss hung hăng và có nhiều đòn hơn.', 0xe599f7, () => {
      if (!this.cb.getProgress().ngPlusUnlocked) return;
      this.hide();
      this.cb.onLaunchMode('ngPlus', 0);
    });
    this.ngBtnBg = ng.bg;
    this.ngBtnTxt = ng.t;

    this.rushRecordTxt = scene.add
      .text(400, 224, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#a5f3fc' })
      .setOrigin(0.5);

    const achBox = scene.add.rectangle(400, 326, 704, 156, 0x091118, 0.92).setStrokeStyle(1, 0x3b4d56, 0.9);
    const achTitle = scene.add.text(68, 258, 'THÀNH TÍCH & THỬ THÁCH', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffe066' });
    this.achTxt = scene.add.text(68, 280, '', { fontFamily: FONT, fontSize: '15px', color: '#dce7f2' }).setLineSpacing(2.5);
    this.modesPane.add([this.rushRecordTxt, achBox, achTitle, this.achTxt]);

    // ---- SETTINGS PANE ----
    this.settingsPane = scene.add.container(0, 0).setVisible(false);
    const setCard = scene.add.rectangle(W / 2, 240, 648, 326, 0x091118, 0.92).setStrokeStyle(1.5, 0x3b4d56, 0.9);
    this.settingsPane.add(setCard);

    this.settingsPane.add(
      scene.add.text(116, 108, 'Kích thước nút cảm ứng', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f5e3ba' })
    );
    [
      { val: 0.85, lbl: 'Nhỏ (85%)' },
      { val: 1.0, lbl: 'Chuẩn (100%)' },
      { val: 1.15, lbl: 'Lớn (115%)' },
    ].forEach((opt, i) => {
      const x = 412 + i * 106;
      const bg = scene.add
        .rectangle(x, 118, 96, 32, 0x16242d)
        .setStrokeStyle(1.5, 0x445660)
        .setInteractive({ useHandCursor: true });
      const txt = scene.add.text(x, 118, opt.lbl, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#dce7f2' }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        const next = updateHudSettingsAction(this.cb.getProgress(), { btnScale: opt.val });
        this.cb.setProgress(next);
        this.cb.onSettingsChanged(next);
        this.refresh();
      });
      this.scaleBtnTxts.push({ val: opt.val, bg, txt });
      this.settingsPane.add([bg, txt]);
    });

    this.settingsPane.add(
      scene.add.text(116, 162, 'Độ mờ nút cảm ứng', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f5e3ba' })
    );
    [
      { val: 0.5, lbl: 'Mờ (50%)' },
      { val: 0.72, lbl: 'Vừa (72%)' },
      { val: 0.95, lbl: 'Rõ (95%)' },
    ].forEach((opt, i) => {
      const x = 412 + i * 106;
      const bg = scene.add
        .rectangle(x, 172, 96, 32, 0x16242d)
        .setStrokeStyle(1.5, 0x445660)
        .setInteractive({ useHandCursor: true });
      const txt = scene.add.text(x, 172, opt.lbl, { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#dce7f2' }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        const next = updateHudSettingsAction(this.cb.getProgress(), { btnAlpha: opt.val });
        this.cb.setProgress(next);
        this.cb.onSettingsChanged(next);
        this.refresh();
      });
      this.alphaBtnTxts.push({ val: opt.val, bg, txt });
      this.settingsPane.add([bg, txt]);
    });

    this.settingsPane.add(
      scene.add.text(116, 214, 'Hiệu ứng chiến đấu', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f5e3ba' })
    );
    this.settingsPane.add(
      scene.add.text(116, 236, 'Tắt rung, khựng hình hoặc chớp màn hình.', { fontFamily: FONT, fontSize: '13px', color: '#adb5bd' })
    );
    ([
      { key: 'noShake', label: 'Rung' },
      { key: 'noHitstop', label: 'Khựng' },
      { key: 'noFlash', label: 'Chớp' },
    ] as const).forEach((opt, i) => {
      const x = 412 + i * 106;
      const bg = scene.add
        .rectangle(x, 226, 96, 32, 0x16242d)
        .setStrokeStyle(1.5, 0x445660)
        .setInteractive({ useHandCursor: true });
      const txt = scene.add.text(x, 226, '', { fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#dce7f2' }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        const prog = this.cb.getProgress();
        const next = updateHudSettingsAction(prog, { [opt.key]: !prog.hudSettings[opt.key] });
        this.cb.setProgress(next);
        this.cb.onSettingsChanged(next);
        this.refresh();
      });
      this.motionBtns.push({ key: opt.key, label: opt.label, bg, txt });
      this.settingsPane.add([bg, txt]);
    });

    this.settingsPane.add(
      scene.add.text(116, 274, 'Chế độ giảm hiệu ứng (Low-FX)', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#f5e3ba' })
    );
    this.settingsPane.add(
      scene.add.text(116, 296, 'Giảm hạt sáng & ánh sáng nền cho iPhone 11 / máy yếu.', { fontFamily: FONT, fontSize: '13px', color: '#adb5bd' })
    );
    this.lowFxBg = scene.add
      .rectangle(570, 286, 136, 34, 0x16242d)
      .setStrokeStyle(1.5, 0x445660)
      .setInteractive({ useHandCursor: true });
    this.lowFxTxt = scene.add.text(570, 286, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#dce7f2' }).setOrigin(0.5);
    this.lowFxBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      const prog = this.cb.getProgress();
      const next = updateHudSettingsAction(prog, { lowFx: !prog.hudSettings.lowFx });
      this.cb.setProgress(next);
      this.cb.onSettingsChanged(next);
      this.refresh();
    });
    const mixer = scene.add.rectangle(W / 2, 356, 236, 36, 0x16242d)
      .setStrokeStyle(1.5, 0x659185).setInteractive({ useHandCursor: true });
    const mixerLabel = scene.add.text(W / 2, 356, 'ÂM LƯỢNG TỪNG NHÓM', {
      fontFamily: FONT, fontSize: '16px', color: '#e4edeb',
    }).setOrigin(0.5);
    mixer.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.cb.onAudioSettings();
    });
    this.settingsPane.add([this.lowFxBg, this.lowFxTxt, mixer, mixerLabel]);

    this.container.add([this.bossPane, this.modesPane, this.settingsPane]);
  }

  show(tab: CodexTab = 'bosses', settingsOnly = false) {
    for (const button of this.tabBtns) {
      const visible = !settingsOnly || button.id === 'settings';
      button.bg.setVisible(visible);
      button.txt.setVisible(visible);
      if (visible) button.bg.setInteractive({ useHandCursor: true });
      else button.bg.disableInteractive();
    }
    this.activeTab = tab;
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
    for (const tb of this.tabBtns) {
      const act = tb.id === this.activeTab;
      tb.bg.setFillStyle(act ? 0x263c48 : 0x121d26).setStrokeStyle(act ? 2 : 1, act ? 0xffe066 : 0x445660);
      tb.txt.setColor(act ? '#ffe066' : '#cbd5e1');
    }

    this.bossPane.setVisible(this.activeTab === 'bosses');
    this.modesPane.setVisible(this.activeTab === 'modes');
    this.settingsPane.setVisible(this.activeTab === 'settings');

    // Refresh Boss Dossier
    for (const item of this.bossListItems) {
      const b = BOSS_LIST[item.idx];
      const cleared = prog.challenges.bossesCleared.indexOf(b.id) !== -1;
      const noHit = prog.challenges.noHitStages.indexOf(item.idx) !== -1;
      const basic = prog.challenges.basicWeaponStages.indexOf(item.idx) !== -1;
      const sel = item.idx === this.selBossIdx;
      item.bg.setFillStyle(sel ? 0x20353f : 0x132029).setStrokeStyle(sel ? 2 : 1, sel ? 0xffe066 : 0x445660);
      const tags = [cleared ? '✓ Đã hạ' : 'Chưa hạ'];
      if (noHit) tags.push('No-Hit');
      if (basic) tags.push('Kiếm +0');
      item.mark.setText(tags.join(' • ')).setColor(cleared ? '#8ce99a' : '#8d96a8');
    }

    const b = BOSS_LIST[this.selBossIdx];
    showActorArt(this.bossPreview, bossArt(b.id), 110);
    this.bossTitle.setText(b.name);
    this.bossMeta.setText(`${b.title}\nHP: ${getBossMaxHp(b.id)} • Phá thế: ${b.maxPosture} • ${b.phaseThresholds.length + 1} Giai đoạn\nSố chiêu: ${b.moves.length}`);
    this.bossDesc.setText(`Mô tả:\n${b.dossierDesc}`);
    this.bossTip.setText(`Chiến thuật:\n${b.dossierTip}`);

    // Refresh Modes
    const ngOpen = prog.ngPlusUnlocked;
    this.ngBtnBg.setFillStyle(ngOpen ? 0x2b1a3d : 0x1f232c).setStrokeStyle(2, ngOpen ? 0xe599f7 : 0x5c6670);
    this.ngBtnTxt.setText(ngOpen ? 'NEW GAME+' : '🔒 NEW GAME+').setColor(ngOpen ? '#ffe066' : '#8d96a8');
    this.rushRecordTxt.setText(
      prog.bossRushBest !== null ? `Kỷ lục Boss Rush: ${prog.bossRushBest.toFixed(1)}s` : 'Boss Rush: Chưa có kỷ lục'
    );
    const achLines = Object.keys(ACH_NAMES).map((k) => {
      const done = prog.challenges.achievements.indexOf(k) !== -1;
      return `${done ? '★' : '☆'} ${ACH_NAMES[k]}`;
    });
    this.achTxt.setText(achLines.join('\n'));

    // Refresh Settings
    for (const s of this.scaleBtnTxts) {
      const act = Math.abs(prog.hudSettings.btnScale - s.val) < 0.03;
      s.bg.setFillStyle(act ? 0x1b5e43 : 0x16242d).setStrokeStyle(act ? 2 : 1, act ? 0xffe066 : 0x445660);
      s.txt.setColor(act ? '#ffe066' : '#dce7f2');
    }
    for (const a of this.alphaBtnTxts) {
      const act = Math.abs(prog.hudSettings.btnAlpha - a.val) < 0.05;
      a.bg.setFillStyle(act ? 0x1b5e43 : 0x16242d).setStrokeStyle(act ? 2 : 1, act ? 0xffe066 : 0x445660);
      a.txt.setColor(act ? '#ffe066' : '#dce7f2');
    }
    for (const m of this.motionBtns) {
      const off = prog.hudSettings[m.key];
      m.bg
        .setFillStyle(off ? 0x1b5e43 : 0x16242d)
        .setStrokeStyle(1.5, off ? 0x8ce99a : 0x445660);
      m.txt
        .setText(`${m.label}: ${off ? 'TẮT' : 'BẬT'}`)
        .setColor(off ? '#8ce99a' : '#dce7f2');
    }
    this.lowFxBg
      .setFillStyle(prog.hudSettings.lowFx ? 0x1b5e43 : 0x16242d)
      .setStrokeStyle(1.5, prog.hudSettings.lowFx ? 0x8ce99a : 0x445660);
    this.lowFxTxt
      .setText(prog.hudSettings.lowFx ? 'BẬT (Nhẹ)' : 'TẮT (Đẹp)')
      .setColor(prog.hudSettings.lowFx ? '#8ce99a' : '#dce7f2');
  }
}
