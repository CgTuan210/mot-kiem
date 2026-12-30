import Phaser from 'phaser';
import { characterLevelForXp } from '../character-progress';
import { H, W } from '../logic';
import { xpBarStateAt, type StageRank, type StageResultsData } from '../stage-results';
import { GAME_FONT as FONT } from './typeface';

const RANK_STYLE: Record<StageRank, { hex: string; border: number; fill: number }> = {
  S: { hex: '#ffe066', border: 0xffe066, fill: 0x3b2c12 },
  A: { hex: '#74c0fc', border: 0x74c0fc, fill: 0x132b3f },
  B: { hex: '#8ce99a', border: 0x8ce99a, fill: 0x133022 },
  C: { hex: '#cfd6e6', border: 0x8d96a8, fill: 0x1c2430 },
};

const PANEL_X = W / 2;
const PANEL_Y = H / 2;
const PANEL_W = 640;
const PANEL_H = 392;
const BAR_LEFT = PANEL_X - 284;
const BAR_TOP = 309;
const BAR_W = 568;
const BAR_H = 20;

const SCORE_ANIM_DUR = 0.85;
const XP_DELAY = 0.25;
const XP_ANIM_DUR = 1.35;

export class StageResultsModal {
  readonly container: Phaser.GameObjects.Container;
  private data: StageResultsData | null = null;
  private onContinueCb: (() => void) | null = null;
  private animT = 0;
  private finished = false;
  private shownLevel = 1;
  private levelFlashT = 0;
  private levelUpBannerShown = false;

  private titleTxt: Phaser.GameObjects.Text;
  private subTxt: Phaser.GameObjects.Text;
  private starsTxt: Phaser.GameObjects.Text;
  private rankBg: Phaser.GameObjects.Rectangle;
  private rankTxt: Phaser.GameObjects.Text;

  private statValues: Phaser.GameObjects.Text[] = [];
  private scoreTxt: Phaser.GameObjects.Text;
  private scoreHintTxt: Phaser.GameObjects.Text;
  private rewardXuTxt: Phaser.GameObjects.Text;
  private rewardMatTxt: Phaser.GameObjects.Text;

  private levelTxt: Phaser.GameObjects.Text;
  private xpGainTxt: Phaser.GameObjects.Text;
  private xpNumTxt: Phaser.GameObjects.Text;
  private levelUpTxt: Phaser.GameObjects.Text;
  private barFill: Phaser.GameObjects.Graphics;

  private btnBg: Phaser.GameObjects.Rectangle;
  private btnTxt: Phaser.GameObjects.Text;
  private hintTxt: Phaser.GameObjects.Text;

  constructor(
    scene: Phaser.Scene,
    private readonly onLevelUp: () => void,
    private readonly onClick: () => void
  ) {
    this.container = scene.add.container(0, 0).setDepth(90).setVisible(false);

    // Dim backdrop MUST be the first child for Fight.resizeViewport()
    const dim = scene.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0x05080f, 0.84).setInteractive();
    dim.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      if (this.animT > 0.35 && !this.finished) this.finishAnimation();
    });

    const panel = scene.add
      .rectangle(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 0x0d1722, 0.97)
      .setStrokeStyle(3, 0xd3aa71, 1);
    const innerFrame = scene.add
      .rectangle(PANEL_X, PANEL_Y, PANEL_W - 10, PANEL_H - 10)
      .setStrokeStyle(1, 0xffe066, 0.28);

    const left = PANEL_X - PANEL_W / 2;

    // Header
    this.titleTxt = scene.add.text(left + 26, 46, 'HOÀN THÀNH ẢI!', {
      fontFamily: FONT,
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#ffe066',
      stroke: '#090912',
      strokeThickness: 4,
    });
    this.subTxt = scene.add.text(left + 28, 75, '', {
      fontFamily: FONT,
      fontSize: '14px',
      color: '#cfd6e6',
    });
    this.starsTxt = scene.add.text(left + 28, 95, '', {
      fontFamily: FONT,
      fontSize: '18px',
      fontStyle: 'bold',
      color: '#ffe066',
    });

    this.rankBg = scene.add
      .rectangle(PANEL_X + PANEL_W / 2 - 58, 80, 58, 58, 0x3b2c12, 1)
      .setStrokeStyle(3, 0xffe066, 1);
    this.rankTxt = scene.add
      .text(PANEL_X + PANEL_W / 2 - 58, 80, 'S', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.container.add([dim, panel, innerFrame, this.titleTxt, this.subTxt, this.starsTxt, this.rankBg, this.rankTxt]);

    // 2x3 Stats Grid
    const labels = ['COMBO MAX', 'PARRY', 'THỜI GIAN', 'PHÁ THẾ', 'KẾT LIỄU', 'GỤC NGÃ'];
    const cardW = 186;
    const cardH = 36;
    const gapX = 12;
    const gapY = 7;
    const startX = PANEL_X - (cardW * 3 + gapX * 2) / 2 + cardW / 2;
    const startY = 144;
    for (let i = 0; i < 6; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const bg = scene.add.rectangle(cx, cy, cardW, cardH, 0x13202e, 0.96).setStrokeStyle(1.5, 0x35485c, 1);
      const lbl = scene.add.text(cx - cardW / 2 + 12, cy, labels[i], {
        fontFamily: FONT,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#8ea2b8',
      }).setOrigin(0, 0.5);
      const val = scene.add.text(cx + cardW / 2 - 12, cy, '-', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      }).setOrigin(1, 0.5);
      this.statValues.push(val);
      this.container.add([bg, lbl, val]);
    }

    // Score & Rewards Row
    const scoreBox = scene.add
      .rectangle(PANEL_X - 148, 242, 286, 54, 0x142230, 0.96)
      .setStrokeStyle(1.5, 0xc29b65, 0.9);
    const scoreLbl = scene.add.text(PANEL_X - 278, 224, 'TỔNG ĐIỂM', {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#d3aa71',
    });
    this.scoreTxt = scene.add.text(PANEL_X - 18, 239, '0', {
      fontFamily: FONT,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffe066',
      stroke: '#090912',
      strokeThickness: 3,
    }).setOrigin(1, 0.5);
    this.scoreHintTxt = scene.add.text(PANEL_X - 278, 252, '', {
      fontFamily: FONT,
      fontSize: '11px',
      color: '#8ea2b8',
    });

    const rewardBox = scene.add
      .rectangle(PANEL_X + 148, 242, 286, 54, 0x142230, 0.96)
      .setStrokeStyle(1.5, 0x456078, 0.9);
    const rewardLbl = scene.add.text(PANEL_X + 18, 222, 'PHẦN THƯỞNG', {
      fontFamily: FONT,
      fontSize: '12px',
      fontStyle: 'bold',
      color: '#74c0fc',
    });
    this.rewardXuTxt = scene.add.text(PANEL_X + 278, 221, '', {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#ffe066',
    }).setOrigin(1, 0);
    this.rewardMatTxt = scene.add.text(PANEL_X + 18, 244, '', {
      fontFamily: FONT,
      fontSize: '11px',
      color: '#dce7f2',
      wordWrap: { width: 256 },
    });

    // XP & Level Bar
    const xpPanel = scene.add
      .rectangle(PANEL_X, 316, BAR_W + 14, 76, 0x101c28, 0.98)
      .setStrokeStyle(1.5, 0x3b536b, 1);

    this.levelTxt = scene.add.text(BAR_LEFT + 2, 285, '', {
      fontFamily: FONT,
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffffff',
    });
    this.xpGainTxt = scene.add.text(PANEL_X, 285, '', {
      fontFamily: FONT,
      fontSize: '14px',
      fontStyle: 'bold',
      color: '#8ce99a',
    }).setOrigin(0.5, 0);
    this.xpNumTxt = scene.add.text(BAR_LEFT + BAR_W - 2, 286, '', {
      fontFamily: FONT,
      fontSize: '13px',
      color: '#a9bfd6',
    }).setOrigin(1, 0);

    const barTrack = scene.add
      .rectangle(PANEL_X, BAR_TOP + BAR_H / 2, BAR_W, BAR_H, 0x070d14, 1)
      .setStrokeStyle(1.5, 0x4b6580, 1);
    this.barFill = scene.add.graphics();

    this.levelUpTxt = scene.add.text(PANEL_X, 335, '', {
      fontFamily: FONT,
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffe066',
      stroke: '#090912',
      strokeThickness: 3,
    }).setOrigin(0.5, 0).setVisible(false);

    // Footer Button
    this.btnBg = scene.add
      .rectangle(PANEL_X, 386, 224, 36, 0xd3aa71, 1)
      .setStrokeStyle(2, 0xfff0c7, 0.9)
      .setInteractive({ useHandCursor: true });
    this.btnTxt = scene.add
      .text(PANEL_X, 386, 'TIẾP TỤC ▶', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#1c1712',
      })
      .setOrigin(0.5);
    this.hintTxt = scene.add
      .text(PANEL_X + 126, 386, 'Enter / Chạm', {
        fontFamily: FONT,
        fontSize: '12px',
        color: '#7f93a8',
      })
      .setOrigin(0, 0.5);

    this.btnBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.handleAdvance();
    });

    this.container.add([
      scoreBox, scoreLbl, this.scoreTxt, this.scoreHintTxt,
      rewardBox, rewardLbl, this.rewardXuTxt, this.rewardMatTxt,
      xpPanel, this.levelTxt, this.xpGainTxt, this.xpNumTxt, barTrack, this.barFill, this.levelUpTxt,
      this.btnBg, this.btnTxt, this.hintTxt,
    ]);
  }

  show(data: StageResultsData, onContinue: () => void) {
    this.data = data;
    this.onContinueCb = onContinue;
    this.animT = 0;
    this.finished = false;
    this.shownLevel = data.levelStart;
    this.levelFlashT = 0;
    this.levelUpBannerShown = false;

    const rStyle = RANK_STYLE[data.rank];
    this.titleTxt.setText(data.title);
    this.subTxt.setText(data.stageLabel);
    this.starsTxt.setText(data.stars > 0 ? `${'★'.repeat(data.stars)}${'☆'.repeat(3 - data.stars)}` : '');
    this.rankBg.setFillStyle(rStyle.fill, 1).setStrokeStyle(3, rStyle.border, 1).setScale(1.45);
    this.rankTxt.setText(data.rank).setColor(rStyle.hex).setScale(1.45);

    this.statValues[0].setText(`x${data.maxCombo}`).setColor(data.maxCombo >= 10 ? '#ffe066' : '#ffffff');
    this.statValues[1].setText(`${data.parries}`).setColor(data.parries >= 3 ? '#5ef2ff' : '#ffffff');
    this.statValues[2].setText(`${data.stageTime.toFixed(1)}s`).setColor(data.stageTime <= data.parTime ? '#8ce99a' : '#ffffff');
    this.statValues[3].setText(`${data.postureBreaks}`);
    this.statValues[4].setText(`${data.executions}`);
    if (data.deaths === 0 && data.noHit) {
      this.statValues[5].setText('VÔ KHUYẾT').setColor('#8ce99a').setFontSize(13);
    } else {
      this.statValues[5].setText(`${data.deaths}`).setColor(data.deaths > 0 ? '#ff8787' : '#8ce99a').setFontSize(16);
    }

    const bd = data.scoreBreakdown;
    const hintParts: string[] = [`Cơ bản ${bd.clear}`];
    if (bd.time > 0) hintParts.push(`Nhanh +${bd.time}`);
    if (bd.noHit > 0) hintParts.push(`Vô khuyết +${bd.noHit}`);
    if (bd.deathPenalty > 0) hintParts.push(`Gục -${bd.deathPenalty}`);
    this.scoreHintTxt.setText(hintParts.join(' · '));
    this.scoreTxt.setText('0');

    this.renderRewards(data);
    this.xpGainTxt.setText(data.xpGained > 0 ? `+${data.xpGained} XP` : '+0 XP');
    this.levelUpTxt.setVisible(false);
    this.levelTxt.setScale(1).setColor('#ffffff');
    this.renderXpBar(data.xpStart);

    this.btnTxt.setText(data.buttonLabel);
    this.hintTxt.setText('Bấm để tua nhanh');
    this.container.setVisible(true);
  }

  updateOnlineXu(xuAwarded: number, totalXu?: number) {
    if (!this.data || !this.container.visible) return;
    this.data.onlineXuAwarded = xuAwarded;
    if (typeof totalXu === 'number') this.data.onlineXuTotal = totalXu;
    this.renderRewards(this.data);
  }

  private renderRewards(data: StageResultsData) {
    const xuParts: string[] = [];
    if (data.onlineXuAwarded !== null) {
      xuParts.push(`+${data.onlineXuAwarded} Xu`);
    } else if (data.storyCoinsGained > 0) {
      xuParts.push(`+${data.storyCoinsGained} Xu`);
    } else {
      xuParts.push(`Xu: ${data.storyCoinsTotal}`);
    }
    this.rewardXuTxt.setText(xuParts.join(' '));

    const lines: string[] = [];
    if (data.materialsText) lines.push(data.materialsText);
    if (data.badges.length > 0) lines.push(data.badges.map((b) => `[${b}]`).join(' '));
    if (lines.length === 0) lines.push(`Xu hiện có: ${data.onlineXuTotal ?? data.storyCoinsTotal}`);
    this.rewardMatTxt.setText(lines.join(' · '));
  }

  private renderXpBar(xpValue: number) {
    const state = xpBarStateAt(xpValue);
    this.levelTxt.setText(`Cấp ${state.level} · ${state.title}`);
    this.xpNumTxt.setText(state.isMax ? 'CẤP TỐI ĐA' : `${state.curXp} / ${state.needXp} XP`);

    this.barFill.clear();
    const fillW = Math.max(0, Math.round((BAR_W - 4) * state.ratio));
    if (fillW > 0) {
      const flash = this.levelFlashT > 0;
      const mainCol = flash ? 0xffe066 : state.isMax ? 0xffe066 : 0x4cc9f0;
      const topCol = flash ? 0xfff9db : state.isMax ? 0xfff3bf : 0xa5f3fc;
      this.barFill.fillStyle(mainCol, 1).fillRect(BAR_LEFT + 2, BAR_TOP + 2, fillW, BAR_H - 4);
      this.barFill.fillStyle(topCol, 0.85).fillRect(BAR_LEFT + 2, BAR_TOP + 2, fillW, 5);
    }
  }

  private finishAnimation() {
    if (!this.data) return;
    this.finished = true;
    this.rankBg.setScale(1);
    this.rankTxt.setScale(1);
    this.scoreTxt.setText(this.data.totalScore.toLocaleString('vi-VN'));
    this.renderXpBar(this.data.xpEnd);
    if (this.data.levelEnd > this.data.levelStart) {
      this.showLevelUpBanner(this.data.levelEnd);
    }
    this.levelTxt.setScale(1).setColor(this.data.levelEnd > this.data.levelStart ? '#ffe066' : '#ffffff');
    this.hintTxt.setText('Enter / Chạm tiếp tục');
  }

  private showLevelUpBanner(level: number) {
    if (!this.data) return;
    const pts = this.data.skillPointsGained > 0 ? ` (+${this.data.skillPointsGained} ĐIỂM VÕ)` : '';
    this.levelUpTxt.setText(`★ LÊN CẤP ${level}!${pts}`).setVisible(true);
    this.levelUpBannerShown = true;
  }

  update(dt: number) {
    if (!this.container.visible || !this.data) return;
    this.animT += dt;

    if (this.levelFlashT > 0) {
      this.levelFlashT = Math.max(0, this.levelFlashT - dt);
      const pulse = 1 + (this.levelFlashT / 0.45) * 0.25;
      this.levelTxt.setScale(pulse).setColor('#ffe066');
    } else if (this.levelUpBannerShown) {
      this.levelTxt.setScale(1).setColor('#ffe066');
    }

    if (this.finished) return;

    // Rank stamp bounce
    const rankP = Math.min(1, this.animT / 0.28);
    const rankScale = rankP < 1 ? 1.45 - 0.45 * (1 - (1 - rankP) ** 3) : 1;
    this.rankBg.setScale(rankScale);
    this.rankTxt.setScale(rankScale);

    // Score count-up
    const scoreP = Math.min(1, this.animT / SCORE_ANIM_DUR);
    const scoreEased = 1 - (1 - scoreP) ** 3;
    const shownScore = Math.round(this.data.totalScore * scoreEased);
    this.scoreTxt.setText(shownScore.toLocaleString('vi-VN'));

    // XP bar fill animation
    const xpP = Math.max(0, Math.min(1, (this.animT - XP_DELAY) / XP_ANIM_DUR));
    const xpEased = 1 - (1 - xpP) ** 2;
    const animXp = this.data.xpStart + (this.data.xpEnd - this.data.xpStart) * xpEased;
    const animLv = characterLevelForXp(animXp);
    if (animLv > this.shownLevel) {
      this.shownLevel = animLv;
      this.levelFlashT = 0.45;
      this.showLevelUpBanner(animLv);
      this.onLevelUp();
    }
    this.renderXpBar(animXp);

    if (scoreP >= 1 && xpP >= 1 && this.levelFlashT <= 0) {
      this.finishAnimation();
    }
  }

  handleAdvance() {
    if (!this.container.visible) return;
    if (this.animT < 0.35) return;
    if (!this.finished) {
      this.onClick();
      this.finishAnimation();
      return;
    }
    this.onClick();
    const cb = this.onContinueCb;
    this.hide();
    if (cb) cb();
  }

  hide() {
    this.container.setVisible(false);
    this.onContinueCb = null;
    this.data = null;
  }

  get visible(): boolean {
    return this.container.visible;
  }
}
