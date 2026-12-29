import Phaser from 'phaser';
import { H, W } from '../logic';
import { GAME_FONT as FONT } from './typeface';

export type LoginScreenMode = 'login' | 'loading' | 'error';

export class LoginScreen {
  readonly container: Phaser.GameObjects.Container;
  private veil: Phaser.GameObjects.Rectangle;
  private card: Phaser.GameObjects.Rectangle;
  private title: Phaser.GameObjects.Text;
  private status: Phaser.GameObjects.Text;
  private barBg: Phaser.GameObjects.Rectangle;
  private barFill: Phaser.GameObjects.Rectangle;
  private loginBtn: Phaser.GameObjects.Rectangle;
  private loginLabel: Phaser.GameObjects.Text;
  private retryBtn: Phaser.GameObjects.Rectangle;
  private retryLabel: Phaser.GameObjects.Text;
  private offlineBtn: Phaser.GameObjects.Rectangle;
  private offlineLabel: Phaser.GameObjects.Text;

  private mode: LoginScreenMode = 'login';
  private progress = 0;
  private targetProgress = 0;
  private animT = 0;
  private readonly barMaxW = 280;

  constructor(
    scene: Phaser.Scene,
    handlers: {
      onLogin: () => void;
      onRetry: () => void;
      onOffline: () => void;
    },
  ) {
    this.container = scene.add.container(0, 0).setDepth(76).setVisible(false);
    this.veil = scene.add.rectangle(W / 2, H / 2, W * 2, H * 2, 0x070b12, 0.72).setInteractive();
    this.card = scene.add
      .rectangle(W / 2, H / 2, 390, 268, 0x0f1922, 0.96)
      .setStrokeStyle(1.5, 0xc29b65);

    this.title = scene.add
      .text(W / 2, H / 2 - 86, 'MỘT KIẾM', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f5e3ba',
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#090e12', 0, false, true);

    const divider = scene.add.rectangle(W / 2, H / 2 - 50, 110, 2, 0xc29b65, 0.85);

    this.status = scene.add
      .text(W / 2, H / 2 - 18, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#dce7f2',
        align: 'center',
        wordWrap: { width: 340 },
      })
      .setOrigin(0.5);

    this.barBg = scene.add
      .rectangle(W / 2, H / 2 + 24, this.barMaxW + 4, 14, 0x090f16, 1)
      .setStrokeStyle(1, 0x5c5347);
    this.barFill = scene.add
      .rectangle(W / 2 - this.barMaxW / 2, H / 2 + 24, 0, 10, 0xe1b86c, 1)
      .setOrigin(0, 0.5);

    const makeBtn = (
      y: number,
      w: number,
      h: number,
      fill: number,
      rim: number,
      label: string,
      color: string,
      onClick: () => void,
    ) => {
      const bg = scene.add
        .rectangle(W / 2, y, w, h, fill, 0.96)
        .setStrokeStyle(1.5, rim)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        onClick();
      });
      const txt = scene.add
        .text(W / 2, y, label, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(0.5);
      return { bg, txt };
    };

    const login = makeBtn(
      H / 2 + 28,
      280,
      42,
      0x1d4e68,
      0x74c0fc,
      'ĐĂNG NHẬP TELEGRAM',
      '#e7f5ff',
      handlers.onLogin,
    );
    this.loginBtn = login.bg;
    this.loginLabel = login.txt;

    const retry = makeBtn(
      H / 2 + 28,
      280,
      40,
      0x27403d,
      0x63e6be,
      'THỬ LẠI',
      '#d3f9d8',
      handlers.onRetry,
    );
    this.retryBtn = retry.bg;
    this.retryLabel = retry.txt;

    const offline = makeBtn(
      H / 2 + 80,
      280,
      36,
      0x1b222a,
      0x6c757d,
      'CHƠI OFFLINE',
      '#cbd5e1',
      handlers.onOffline,
    );
    this.offlineBtn = offline.bg;
    this.offlineLabel = offline.txt;

    this.container.add([
      this.veil,
      this.card,
      this.title,
      divider,
      this.status,
      this.barBg,
      this.barFill,
      this.loginBtn,
      this.loginLabel,
      this.retryBtn,
      this.retryLabel,
      this.offlineBtn,
      this.offlineLabel,
    ]);
  }

  get visible(): boolean {
    return this.container.visible;
  }

  showLogin(message = 'Đăng nhập để đồng bộ tài khoản & sảnh online') {
    this.mode = 'login';
    this.container.setVisible(true);
    this.status.setText(message).setColor('#dce7f2');
    this.barBg.setVisible(false);
    this.barFill.setVisible(false);
    this.loginBtn.setVisible(true);
    this.loginLabel.setVisible(true);
    this.retryBtn.setVisible(false);
    this.retryLabel.setVisible(false);
    this.offlineBtn.setVisible(true).setY(H / 2 + 82);
    this.offlineLabel.setVisible(true).setY(H / 2 + 82);
  }

  showLoading(message = 'Đang đồng bộ server...', progress = 0.25) {
    this.mode = 'loading';
    this.container.setVisible(true);
    this.status.setText(message).setColor('#ffe066');
    this.targetProgress = Math.max(this.targetProgress, Math.min(1, progress));
    if (progress <= 0.1) this.progress = 0;
    this.barBg.setVisible(true);
    this.barFill.setVisible(true);
    this.loginBtn.setVisible(false);
    this.loginLabel.setVisible(false);
    this.retryBtn.setVisible(false);
    this.retryLabel.setVisible(false);
    this.offlineBtn.setVisible(false);
    this.offlineLabel.setVisible(false);
  }

  showError(message: string) {
    this.mode = 'error';
    this.container.setVisible(true);
    this.status.setText(message).setColor('#ff8787');
    this.barBg.setVisible(false);
    this.barFill.setVisible(false);
    this.loginBtn.setVisible(false);
    this.loginLabel.setVisible(false);
    this.retryBtn.setVisible(true);
    this.retryLabel.setVisible(true);
    this.offlineBtn.setVisible(true).setY(H / 2 + 82);
    this.offlineLabel.setVisible(true).setY(H / 2 + 82);
  }

  hide() {
    this.container.setVisible(false);
    this.progress = 0;
    this.targetProgress = 0;
  }

  update(dt: number) {
    if (!this.container.visible || this.mode !== 'loading') return;
    this.animT += dt;
    this.progress += (this.targetProgress - this.progress) * Math.min(1, dt * 8);
    this.barFill.width = Math.max(6, this.barMaxW * this.progress);
    const pulse = 0.85 + 0.15 * Math.sin(this.animT * 6);
    this.barFill.setAlpha(pulse);
  }
}
