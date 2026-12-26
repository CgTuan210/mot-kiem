import Phaser from 'phaser';
import {
  ACTION_BUTTONS,
  DPAD_LEFT,
  DPAD_RIGHT,
  resolveDpadDirection,
  type TouchButtonDef,
} from './controls';
import { HapticFeedback, initIosSystemUi } from './haptics';
import {
  FLOOR,
  H,
  PLAYER_MAX_GUARD,
  PLAYER_MAX_HP,
  STAGES,
  W,
  getStageConfig,
  newGame,
  nextStage,
  retryStage,
  step,
  swipeBox,
  type GameEvent,
  type Input,
} from './logic';
import { Sfx } from './sfx';
import {
  ATLAS_KEY,
  BOSS_SCALES,
  PLAYER_SCALE,
  TIER_COLORS_NUM,
  TIER_PALETTES,
  generateAllSprites,
  type BossPose,
  type PlayerPose,
} from './sprites';
import { VfxManager } from './vfx';

const BEST_KEY = 'motkiem_best_v2';
const loadBest = () => {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
};
const saveBest = (t: number) => {
  try {
    localStorage.setItem(BEST_KEY, String(t));
  } catch {
    /* ignore */
  }
};

class Fight extends Phaser.Scene {
  g = newGame();
  sfx = new Sfx();
  haptics = new HapticFeedback();
  vfx!: VfxManager;

  auraGfx!: Phaser.GameObjects.Graphics;
  teleGfx!: Phaser.GameObjects.Graphics;
  hudGfx!: Phaser.GameObjects.Graphics;

  playerSprite!: Phaser.GameObjects.Sprite;
  bossSprite!: Phaser.GameObjects.Sprite;
  waveSprites: Phaser.GameObjects.Sprite[] = [];

  // HUD text elements + dirty cache (prevents redundant GPU canvas text uploads)
  pHpTxt!: Phaser.GameObjects.Text;
  pGuardTxt!: Phaser.GameObjects.Text;
  pChargeTxt!: Phaser.GameObjects.Text;
  tierTxt!: Phaser.GameObjects.Text;
  bossNameTxt!: Phaser.GameObjects.Text;
  bossSubTxt!: Phaser.GameObjects.Text;
  statsTxt!: Phaser.GameObjects.Text;
  muteTxt!: Phaser.GameObjects.Text;
  uiBtnTxt!: Phaser.GameObjects.Text;
  hintTxt!: Phaser.GameObjects.Text;
  bannerBg!: Phaser.GameObjects.Rectangle;
  bannerBorder!: Phaser.GameObjects.Graphics;
  bannerTitle!: Phaser.GameObjects.Text;
  bannerSub!: Phaser.GameObjects.Text;
  private textCache = new Map<Phaser.GameObjects.Text, { text: string; color: string }>();

  // Input state & buffers (zero dropped taps during hitstop / cooldowns)
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  slashBufT = 0;
  jumpBufT = 0;
  blockTapT = 0;
  queuedDash: -1 | 0 | 1 = 0;
  touchMove: -1 | 0 | 1 = 0;
  lastMove: -1 | 0 | 1 = 0;
  touchBlock = false;
  movePointerId: number | null = null;
  blockPointerId: number | null = null;
  touchUiVisible = false;
  touchBtnVisuals: {
    def: TouchButtonDef;
    hit: Phaser.GameObjects.Arc;
    gfx: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
    pressed: boolean;
    scale: number;
  }[] = [];
  private lifecycleBound = false;

  // Visual / spring animation state
  best = loadBest();
  animTime = 0;
  bossHpTrail = STAGES[0].bossHp;
  bossTrailHold = 0;
  playerHpTrail = PLAYER_MAX_HP;
  playerTrailHold = 0;
  pSquashX = 1;
  pSquashY = 1;
  bSquashX = 1;
  bSquashY = 1;
  wasGrounded = true;
  ghostTimer = 0;
  bossGhostTimer = 0;

  create() {
    this.sfx.init();
    initIosSystemUi();
    generateAllSprites(this);
    this.vfx = new VfxManager(this);

    this.teleGfx = this.add.graphics().setDepth(6);
    this.auraGfx = this.add.graphics().setDepth(8);

    this.bossSprite = this.add
      .sprite(this.g.b.x, this.g.b.y, ATLAS_KEY, 'boss_1_idle0')
      .setOrigin(0.5, 0.96)
      .setScale(BOSS_SCALES[1])
      .setDepth(12);

    this.playerSprite = this.add
      .sprite(this.g.p.x, this.g.p.y, ATLAS_KEY, 'p_t1_idle0')
      .setOrigin(0.5, 0.96)
      .setScale(PLAYER_SCALE)
      .setDepth(15);

    this.hudGfx = this.add.graphics().setDepth(50).setScrollFactor(0);
    this.buildHud();
    this.buildInput();
    this.buildTouchControls();
    this.bindLifecycleCleanup();

    this.vfx.resetStage(this.g.stage);
    this.bossHpTrail = this.g.b.maxHp;
    this.showStageIntro();
  }

  private setTextIfChanged(obj: Phaser.GameObjects.Text, text: string, color?: string) {
    const prev = this.textCache.get(obj);
    const nextColor = color ?? prev?.color ?? '';
    if (prev && prev.text === text && prev.color === nextColor) return;
    if (!prev || prev.text !== text) obj.setText(text);
    if (color && (!prev || prev.color !== color)) obj.setColor(color);
    this.textCache.set(obj, { text, color: nextColor });
  }

  private buildHud() {
    const font = { fontFamily: 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif' };

    this.pHpTxt = this.add
      .text(16, 10, '', { ...font, fontSize: '12px', fontStyle: 'bold', color: '#f8f0dc', stroke: '#0b0a14', strokeThickness: 3 })
      .setDepth(52)
      .setScrollFactor(0);

    this.pGuardTxt = this.add
      .text(16, 40, '', { ...font, fontSize: '10px', fontStyle: 'bold', color: '#a5f3fc', stroke: '#0b0a14', strokeThickness: 3 })
      .setDepth(52)
      .setScrollFactor(0);

    this.pChargeTxt = this.add
      .text(72, 65, '', { ...font, fontSize: '10px', fontStyle: 'bold', color: '#ffe066', stroke: '#0b0a14', strokeThickness: 3 })
      .setDepth(52)
      .setScrollFactor(0);

    this.tierTxt = this.add
      .text(16, 82, '', { ...font, fontSize: '11px', fontStyle: 'bold', color: '#d8dee9', stroke: '#0b0a14', strokeThickness: 3 })
      .setDepth(52)
      .setScrollFactor(0);

    this.bossNameTxt = this.add
      .text(W / 2, 11, '', { ...font, fontSize: '14px', fontStyle: 'bold', color: '#ffe6d6', stroke: '#0b0a14', strokeThickness: 4 })
      .setOrigin(0.5, 0)
      .setDepth(52)
      .setScrollFactor(0);

    this.bossSubTxt = this.add
      .text(W / 2, 46, '', { ...font, fontSize: '11px', fontStyle: 'bold', color: '#ffd43b', stroke: '#0b0a14', strokeThickness: 3 })
      .setOrigin(0.5, 0)
      .setDepth(52)
      .setScrollFactor(0);

    this.statsTxt = this.add
      .text(W - 16, 10, '', { ...font, fontSize: '11px', fontStyle: 'bold', color: '#f3e9d2', align: 'right', stroke: '#0b0a14', strokeThickness: 3 })
      .setOrigin(1, 0)
      .setDepth(52)
      .setScrollFactor(0);

    this.muteTxt = this.add
      .text(W - 14, 57, '[M] ÂM: BẬT', {
        ...font,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#e6d8b5',
        backgroundColor: '#12182add',
        padding: { x: 7, y: 4 },
      })
      .setOrigin(1, 0)
      .setDepth(54)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });

    this.muteTxt.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.sfx.unlock();
      this.toggleMute();
    });

    this.uiBtnTxt = this.add
      .text(W - 104, 57, 'NÚT: TẮT', {
        ...font,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#b8c4db',
        backgroundColor: '#12182add',
        padding: { x: 7, y: 4 },
      })
      .setOrigin(1, 0)
      .setDepth(54)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });

    this.uiBtnTxt.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.sfx.unlock();
      this.setTouchUiVisible(!this.touchUiVisible);
    });

    this.hintTxt = this.add
      .text(
        W / 2,
        H - 18,
        'A/D Đi • Space Nhảy • J Chém • K Lướt • L/Shift Đỡ & Perfect Block (Phản 100%) • M Âm • R Chơi lại',
        { ...font, fontSize: '10px', color: '#cfd6e6', stroke: '#090912', strokeThickness: 2 }
      )
      .setOrigin(0.5)
      .setDepth(52)
      .setScrollFactor(0);

    this.bannerBg = this.add
      .rectangle(W / 2, 185, 440, 114, 0x0b0e1a, 0.86)
      .setDepth(60)
      .setScrollFactor(0)
      .setVisible(false);
    this.bannerBorder = this.add.graphics().setDepth(61).setScrollFactor(0).setVisible(false);
    this.bannerTitle = this.add
      .text(W / 2, 162, '', {
        ...font,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffe066',
        align: 'center',
        stroke: '#090912',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(62)
      .setScrollFactor(0)
      .setVisible(false);
    this.bannerSub = this.add
      .text(W / 2, 206, '', {
        ...font,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f3e9d2',
        align: 'center',
        stroke: '#090912',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(62)
      .setScrollFactor(0)
      .setVisible(false);
  }

  private clearActiveTouches() {
    this.movePointerId = null;
    this.blockPointerId = null;
    this.touchMove = 0;
    this.touchBlock = false;
    this.blockTapT = 0;
  }

  private bindLifecycleCleanup() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    const onLost = () => this.clearActiveTouches();
    window.addEventListener('blur', onLost);
    window.addEventListener('pagehide', onLost);
    window.addEventListener('touchcancel', onLost, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        this.clearActiveTouches();
      }
    });
  }

  private buildInput() {
    this.keys = this.input.keyboard!.addKeys(
      'A,D,LEFT,RIGHT,W,UP,SPACE,J,Z,K,X,L,S,DOWN,SHIFT,M,R,ENTER'
    ) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.addPointer(4);

    const unlock = () => this.sfx.unlock();
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => {
      unlock();
      if (e.code === 'KeyM') this.toggleMute();
      if (e.code === 'KeyR') this.fullRestart();
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      unlock();
      if (this.g.state !== 'play') {
        this.tryAdvanceState();
        return;
      }
      if (p.wasTouch) this.setTouchUiVisible(true);
      const dir = resolveDpadDirection(p.x, p.y, true);
      if (dir !== 0 && this.movePointerId === null) {
        this.movePointerId = p.id;
        this.touchMove = dir;
      }
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.movePointerId) {
        const dir = resolveDpadDirection(p.x, p.y, true);
        if (dir !== 0) this.touchMove = dir;
      }
    });

    const release = (p: Phaser.Input.Pointer) => {
      if (p.id === this.movePointerId) {
        this.movePointerId = null;
        this.touchMove = 0;
      }
      // Only release block when the owning finger lifts (drift-safe on iPhone!)
      if (p.id === this.blockPointerId) {
        this.blockPointerId = null;
        this.touchBlock = false;
      }
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('pointercancel', release);
  }

  private buildTouchControls() {
    const makeBtn = (
      def: TouchButtonDef,
      onDown: (p: Phaser.Input.Pointer) => void
    ) => {
      const gfx = this.add.graphics().setDepth(55).setScrollFactor(0);
      const hit = this.add
        .circle(def.cx, def.cy, def.r + 4, 0x000000, 0.001)
        .setDepth(57)
        .setScrollFactor(0)
        .setInteractive();
      const label = this.add
        .text(def.cx, def.cy + (def.r >= 30 ? 15 : 10), def.label, {
          fontFamily: 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif',
          fontSize: def.r >= 34 ? '11px' : def.r >= 30 ? '10px' : '9px',
          fontStyle: 'bold',
          color: '#f7efd8',
          stroke: '#090912',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(56)
        .setScrollFactor(0);

      const entry = { def, hit, gfx, label, pressed: false, scale: 1 };
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.sfx.unlock();
        entry.pressed = true;
        entry.scale = 0.88;
        onDown(p);
      });
      const releaseVisual = () => {
        entry.pressed = false;
      };
      hit.on('pointerup', releaseVisual);
      hit.on('pointerupoutside', releaseVisual);
      hit.on('pointercancel', releaseVisual);
      if (def.id !== 'block') {
        hit.on('pointerout', releaseVisual);
      }
      this.touchBtnVisuals.push(entry);
    };

    makeBtn(ACTION_BUTTONS.slash, () => {
      if (this.g.state === 'play') this.slashBufT = 0.1;
      else this.tryAdvanceState();
    });
    makeBtn(ACTION_BUTTONS.block, (p) => {
      this.blockPointerId = p.id;
      this.touchBlock = true;
      this.blockTapT = 0.12;
    });
    makeBtn(ACTION_BUTTONS.jump, () => {
      this.jumpBufT = 0.1;
    });
    makeBtn(ACTION_BUTTONS.dash, () => {
      this.queuedDash = this.touchMove || this.g.p.face;
    });

    const isTouchCapable =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.setTouchUiVisible(isTouchCapable);
  }

  private setTouchUiVisible(v: boolean) {
    this.touchUiVisible = v;
    for (const entry of this.touchBtnVisuals) {
      entry.hit.setVisible(v);
      entry.gfx.setVisible(v);
      entry.label.setVisible(v);
    }
    if (this.uiBtnTxt) {
      this.setTextIfChanged(this.uiBtnTxt, v ? 'NÚT: BẬT' : 'NÚT: TẮT', v ? '#ffe066' : '#b8c4db');
    }
    if (v) {
      this.setTextIfChanged(this.hintTxt, 'Chạm trái/phải để đi • ĐỠ đúng lúc để Perfect Block (Phản 100%)');
    } else {
      this.setTextIfChanged(
        this.hintTxt,
        'A/D Đi • Space Nhảy • J Chém • K Lướt • L/Shift Đỡ & Perfect Block (Phản 100%) • M Âm • R Chơi lại'
      );
    }
  }

  private toggleMute() {
    const m = this.sfx.toggleMute();
    this.setTextIfChanged(this.muteTxt, m ? '[M] ÂM: TẮT' : '[M] ÂM: BẬT', m ? '#ff8787' : '#b8c4db');
  }

  private resetBuffers() {
    this.slashBufT = 0;
    this.jumpBufT = 0;
    this.blockTapT = 0;
    this.queuedDash = 0;
  }

  private fullRestart() {
    this.g = newGame();
    this.bossHpTrail = this.g.b.maxHp;
    this.bossTrailHold = 0;
    this.playerHpTrail = PLAYER_MAX_HP;
    this.playerTrailHold = 0;
    this.resetBuffers();
    this.vfx.clearTransient();
    this.vfx.resetStage(this.g.stage);
    this.hideBanner();
    this.showStageIntro();
  }

  private advanceToNextStage() {
    nextStage(this.g);
    this.bossHpTrail = this.g.b.maxHp;
    this.bossTrailHold = 0;
    this.playerHpTrail = PLAYER_MAX_HP;
    this.playerTrailHold = 0;
    this.resetBuffers();
    this.vfx.clearTransient();
    this.vfx.resetStage(this.g.stage);
    this.hideBanner();
    this.showStageIntro();
  }

  private restartCurrentStage() {
    retryStage(this.g);
    this.bossHpTrail = this.g.b.maxHp;
    this.bossTrailHold = 0;
    this.playerHpTrail = PLAYER_MAX_HP;
    this.playerTrailHold = 0;
    this.resetBuffers();
    this.vfx.clearTransient();
    this.vfx.resetStage(this.g.stage);
    this.hideBanner();
    this.showStageIntro();
  }

  private tryAdvanceState() {
    if (this.g.state === 'stageClear' && this.g.over > 0.7) {
      this.advanceToNextStage();
    } else if (this.g.state === 'won' && this.g.over > 0.7) {
      this.fullRestart();
    } else if (this.g.state === 'lost' && this.g.over > 0.6) {
      this.restartCurrentStage();
    }
  }

  private showStageIntro() {
    const cfg = getStageConfig(this.g.stage);
    this.vfx.spawnText(W / 2, 132, `MÀN ${cfg.stage} / ${STAGES.length}`, '#ffe066', 24, true, 1.35);
    this.vfx.spawnText(W / 2, 162, cfg.bossName.toUpperCase(), '#ff8787', 16, false, 1.35);
    this.vfx.spawnText(W / 2, 186, `Kiếm: ${cfg.tierName} (Lực +${cfg.playerDmg})`, '#a5f3fc', 12, false, 1.35);
  }

  private showBanner(title: string, sub: string, borderColor: number, titleColor: string) {
    this.bannerBg.setVisible(true);
    this.bannerBorder.setVisible(true).clear();
    this.bannerBorder.lineStyle(3, borderColor, 1).strokeRect(W / 2 - 220, 128, 440, 114);
    this.bannerBorder.lineStyle(1, 0xffffff, 0.35).strokeRect(W / 2 - 214, 134, 428, 102);
    this.bannerTitle.setText(title).setColor(titleColor).setVisible(true);
    this.bannerSub.setText(sub).setVisible(true);
  }

  private hideBanner() {
    this.bannerBg.setVisible(false);
    this.bannerBorder.setVisible(false);
    this.bannerTitle.setVisible(false);
    this.bannerSub.setVisible(false);
  }

  private readInput(dt: number, frozen: boolean): Input {
    const k = this.keys;
    const just = Phaser.Input.Keyboard.JustDown;

    if (!frozen) {
      this.slashBufT = Math.max(0, this.slashBufT - dt);
      this.jumpBufT = Math.max(0, this.jumpBufT - dt);
      this.blockTapT = Math.max(0, this.blockTapT - dt);
    }

    const move: -1 | 0 | 1 =
      k.A.isDown || k.LEFT.isDown
        ? -1
        : k.D.isDown || k.RIGHT.isDown
          ? 1
          : this.touchMove;
    this.lastMove = move;

    if (just(k.SPACE) || just(k.W) || just(k.UP)) this.jumpBufT = 0.1;
    if (just(k.J) || just(k.Z)) this.slashBufT = 0.1;
    if (just(k.K) || just(k.X)) this.queuedDash = move || this.g.p.face;
    if (just(k.L) || just(k.S) || just(k.DOWN) || just(k.SHIFT)) this.blockTapT = 0.12;

    const block =
      k.L.isDown ||
      k.S.isDown ||
      k.DOWN.isDown ||
      k.SHIFT.isDown ||
      this.touchBlock ||
      this.blockTapT > 0;

    if (
      this.g.state !== 'play' &&
      (just(k.ENTER) || just(k.SPACE) || just(k.J) || just(k.Z))
    ) {
      this.tryAdvanceState();
    }

    return {
      move,
      jump: this.jumpBufT > 0,
      dash: this.queuedDash,
      slash: this.slashBufT > 0,
      block,
    };
  }

  private handleEvents(events: GameEvent[]) {
    const { p, b } = this.g;
    for (let idx = 0; idx < events.length; idx++) {
      const e = events[idx];
      const stage = e.stage ?? this.g.stage;
      const ex = e.x ?? b.x;
      const ey = e.y ?? b.y - b.h * 0.5;
      const dir = e.dir ?? p.face;

      switch (e.type) {
        case 'slash': {
          this.sfx.slash(stage, p.slashKind);
          this.vfx.spawnSlash(p.x + p.face * 10, p.y - 30, p.face, p.combo, stage, p.slashKind);
          this.pSquashX = p.slashKind === 'parry' ? 1.32 : 1.18 + stage * 0.02;
          this.pSquashY = p.slashKind === 'parry' ? 0.78 : 0.88 - stage * 0.015;
          if (stage >= 3 || p.slashKind !== 'normal') {
            this.vfx.spawnGhost(
              this.playerSprite,
              p.slashKind === 'parry' ? 0x5ef2ff : TIER_COLORS_NUM[stage].blade,
              0.42,
              0.16
            );
          }
          break;
        }
        case 'hit': {
          this.sfx.hit(stage, 'normal');
          this.haptics.hit(stage, 'normal');
          this.vfx.spawnHitSparks(ex, ey, dir, stage, 6 + stage * 4);
          if (stage >= 2) {
            this.vfx.spawnRing(ex, ey, 28 + stage * 11, TIER_COLORS_NUM[stage].blade, 2 + stage * 0.6, 0.22);
          }
          if (stage >= 4) {
            this.vfx.spawnCutLine(ex, ey, (p.combo === 0 ? 0.5 : -0.45) * dir, 120 + stage * 18, TIER_COLORS_NUM[stage].blade);
            this.vfx.flashScreen(0xffffff, 0.14);
          }
          this.vfx.addCameraPunch(dir * (2 + stage * 1.4), (Math.random() - 0.5) * stage, 0.16 + stage * 0.075, stage >= 3 ? 0.012 * (stage - 2) : 0);
          this.bSquashX = 0.86 - stage * 0.015;
          this.bSquashY = 1.12 + stage * 0.012;
          this.bossTrailHold = 0.22;
          this.vfx.spawnText(ex, ey - 18, `-${e.dmg}`, stage >= 4 ? '#ffe066' : '#ffffff', 15 + stage * 2, true, 0.62);
          break;
        }
        case 'big': {
          this.sfx.hit(stage, 'big');
          this.haptics.hit(stage, 'big');
          this.vfx.spawnHitSparks(ex, ey, dir, stage, 20 + stage * 4, 0xffe066);
          this.vfx.spawnRing(ex, ey, 95 + stage * 12, 0xffe066, 6, 0.32);
          this.vfx.spawnCutLine(ex, ey, -0.42 * dir, 220, TIER_PALETTES[stage].bladeGlow === '#7e8896' ? 0x5ac8be : TIER_COLORS_NUM[stage].blade, 0xffffff);
          this.vfx.spawnCutLine(ex, ey, 0.55 * dir, 160, 0xffe066, 0xffffff);
          this.vfx.flashScreen(0xfff3bf, 0.34);
          this.vfx.addCameraPunch(dir * 12, -3, 0.72, 0.042);
          this.bSquashX = 0.76;
          this.bSquashY = 1.24;
          this.bossTrailHold = 0.32;
          this.vfx.spawnText(ex, ey - 28, `TUYỆT CHIÊU -${e.dmg}!`, '#ffe066', 22, true, 0.88);
          break;
        }
        case 'parry': {
          this.sfx.parryRiposte();
          this.haptics.hit(5, 'parry');
          this.vfx.spawnHitSparks(ex, ey, dir, 5, 28, 0x5ef2ff);
          this.vfx.spawnStarburst(ex, ey, 68, 0x5ef2ff, 0xffffff, 8);
          this.vfx.spawnRing(ex, ey, 118, 0xffe066, 6, 0.34);
          this.vfx.spawnCutLine(ex, ey, -0.35 * dir, 260, 0x3bc9db, 0xffffff);
          this.vfx.flashScreen(0x99e9f2, 0.36);
          this.vfx.addCameraPunch(dir * 14, -4, 0.78, 0.048);
          this.bSquashX = 0.74;
          this.bSquashY = 1.26;
          this.bossTrailHold = 0.36;
          this.vfx.spawnText(ex, ey - 32, `PARRY PHẢN KIẾM! -${e.dmg}`, '#5ef2ff', 21, true, 0.96);
          break;
        }
        case 'perfectBlock': {
          this.sfx.perfectBlock();
          this.haptics.perfectBlock();
          this.vfx.spawnHitSparks(ex, ey, -dir, 5, 24, 0xffe066);
          this.vfx.spawnStarburst(ex, ey, 62, 0xffe066, 0xffffff, 8);
          this.vfx.spawnRing(ex, ey, 90, 0x5ef2ff, 5, 0.28);
          this.vfx.flashScreen(0xfff9db, 0.38);
          this.vfx.addCameraPunch(-dir * 8, 0, 0.62, 0.036);
          this.pSquashX = 0.86;
          this.pSquashY = 1.15;
          if (e.source !== 'wave') {
            this.vfx.spawnReflectBolt(ex, ey, b.x, b.y - b.h * 0.52, 0x5ef2ff);
            this.bSquashX = 1.22;
            this.bSquashY = 0.84;
            this.bossTrailHold = 0.36;
            this.vfx.spawnText(ex, ey - 42, 'PERFECT BLOCK!', '#ffe066', 18, true, 0.95);
            this.vfx.spawnText(b.x, b.y - b.h - 8, `PHẢN 100%! -${e.dmg}`, '#5ef2ff', 20, true, 0.98);
          } else {
            this.vfx.spawnText(ex, ey - 38, 'PHẢN SÓNG 100%!', '#5ef2ff', 18, true, 0.92);
          }
          break;
        }
        case 'reflectHit': {
          this.sfx.hit(5, 'parry');
          this.haptics.hit(5, 'parry');
          this.vfx.spawnHitSparks(ex, ey, dir, 5, 22, 0x5ef2ff);
          this.vfx.spawnStarburst(ex, ey, 54, 0x5ef2ff, 0xffffff, 6);
          this.vfx.spawnRing(ex, ey, 84, 0x5ef2ff, 5, 0.28);
          this.vfx.addCameraPunch(dir * 9, -2, 0.54, 0.03);
          this.bossTrailHold = 0.32;
          this.vfx.spawnText(ex, ey - 26, `PHẢN 100%! -${e.dmg}`, '#5ef2ff', 20, true, 0.9);
          break;
        }
        case 'block': {
          this.sfx.block();
          this.haptics.block();
          this.playerTrailHold = 0.22;
          this.vfx.spawnHitSparks(ex, ey, -dir, 2, 10, 0xa5f3fc);
          this.vfx.spawnRing(ex, ey, 40, 0xa5f3fc, 3, 0.18);
          this.vfx.addCameraPunch(-dir * 4, 0, 0.22, 0);
          this.pSquashX = 0.88;
          this.pSquashY = 1.1;
          this.vfx.spawnText(ex, ey - 26, `ĐỠ (-${e.dmg})`, '#a5f3fc', 13, false, 0.55);
          break;
        }
        case 'guardBreak': {
          this.sfx.guardBreak();
          this.haptics.guardBreak();
          this.vfx.spawnRing(ex, ey, 68, 0xff5a4f, 5, 0.3);
          this.vfx.spawnHitSparks(ex, ey, 0, 3, 18, 0xff8787);
          this.vfx.addCameraPunch(0, 4, 0.55, 0);
          this.vfx.spawnText(ex, ey - 32, 'VỠ THẾ!', '#ff5a4f', 20, true, 0.88);
          break;
        }
        case 'perfect': {
          this.sfx.perfectDodge();
          this.haptics.hit(2, 'normal');
          this.vfx.spawnRing(ex, ey, 56, 0x5ac8be, 4, 0.24);
          this.vfx.flashScreen(0x5ac8be, 0.16);
          this.vfx.spawnText(ex, ey - 32, 'NÉ HOÀN HẢO +1', '#5ef2ff', 15, true, 0.72);
          break;
        }
        case 'hurt': {
          this.sfx.hurt();
          this.haptics.hurt();
          this.playerTrailHold = 0.28;
          this.vfx.spawnHitSparks(ex, ey, -dir, 2, 14, 0xff5a4f);
          this.vfx.flashScreen(0xd9433b, 0.26);
          this.vfx.addCameraPunch(-dir * 9, 2, 0.58, 0.02);
          this.pSquashX = 0.78;
          this.pSquashY = 1.22;
          this.vfx.spawnText(ex, ey - 24, `-${e.dmg}`, '#ff6b6b', 18, true, 0.72);
          break;
        }
        case 'slam': {
          this.sfx.slam(stage);
          this.haptics.slam();
          this.vfx.spawnDust(ex, FLOOR, 16, 0);
          this.vfx.spawnRing(ex, FLOOR - 4, 72 + stage * 10, 0xff922b, 4, 0.28);
          this.vfx.addCameraPunch(0, 6, 0.48 + stage * 0.05, 0.015);
          this.bSquashX = 1.36;
          this.bSquashY = 0.72;
          break;
        }
        case 'bossWindup': {
          this.sfx.glint();
          this.vfx.spawnStarburst(ex, ey, 34, 0xffe066, 0xffffff, 4);
          break;
        }
        case 'stageClear': {
          this.sfx.stageClear();
          this.haptics.perfectBlock();
          this.vfx.spawnHitSparks(ex, ey, 0, 5, 36, 0xffe066);
          this.vfx.spawnRing(ex, ey, 160, 0xffe066, 7, 0.55);
          this.vfx.flashScreen(0xffffff, 0.48);
          this.vfx.addCameraPunch(0, -4, 0.85, 0.05);
          const next = getStageConfig(this.g.stage + 1);
          this.showBanner(
            `VƯỢT MÀN ${this.g.stage}!`,
            `Nâng cấp: ${next.tierName} (Sát thương ${next.playerDmg} / chém)\nBoss tiếp: ${next.bossName}\nChạm hoặc nhấn Enter/Space để tiếp tục`,
            0xffe066,
            '#ffe066'
          );
          break;
        }
        case 'won': {
          this.sfx.won();
          this.haptics.perfectBlock();
          this.vfx.spawnHitSparks(ex, ey, 0, 5, 48, 0xe599f7);
          this.vfx.spawnRing(ex, ey, 200, 0xffe066, 8, 0.7);
          this.vfx.flashScreen(0xfff3bf, 0.55);
          this.vfx.addCameraPunch(0, -6, 0.9, 0.06);
          if (!this.best || this.g.time < this.best) {
            this.best = this.g.time;
            saveBest(this.best);
          }
          this.showBanner(
            'PHÁ ĐẢO! THIÊN KIẾM ĐẠI THÀNH',
            `Thời gian: ${this.g.time.toFixed(1)}s  •  Kỷ lục: ${this.best.toFixed(1)}s\nPerfect Block: ${this.g.perfectBlocks}  •  Parry: ${this.g.parries}\nChạm hoặc nhấn Enter/Space để chơi lại`,
            0xe599f7,
            '#ffe066'
          );
          break;
        }
        case 'lost': {
          this.sfx.guardBreak();
          this.haptics.guardBreak();
          this.vfx.flashScreen(0x8a0f0f, 0.4);
          this.vfx.addCameraPunch(0, 6, 0.75, 0);
          const cfg = getStageConfig(this.g.stage);
          this.showBanner(
            'GỤC NGÃ!',
            `Màn ${cfg.stage}: ${cfg.bossName}\nChạm hoặc nhấn Enter/Space để đánh lại màn này\n(Nhấn R để chơi lại từ Màn 1)`,
            0xff5a4f,
            '#ff8787'
          );
          break;
        }
      }
    }
  }

  private getPlayerPose(): PlayerPose {
    const p = this.g.p;
    if (p.stunT > 0 || p.hitFlash > 0) return 'hurt';
    if (p.slashT > 0) {
      if (p.slashKind === 'parry') return 'parry';
      return p.combo === 0 ? 'slash0' : 'slash1';
    }
    if (p.dashT > 0) return 'dash';
    if (p.blocking) return 'block';
    if (p.y < FLOOR - 2) return p.vy < 0 ? 'jump' : 'fall';
    // Only animate running when player is actively pressing left/right (not knockback slide)
    if (this.lastMove !== 0) {
      const idx = Math.floor(this.animTime * 11) % 4;
      return `run${idx}` as PlayerPose;
    }
    return Math.floor(this.animTime * 2.5) % 2 === 0 ? 'idle0' : 'idle1';
  }

  private getBossPose(): BossPose {
    const b = this.g.b;
    if (b.phase === 'stagger') return 'stagger';
    if (b.phase === 'windup') return 'windup';
    if (b.phase === 'attack') return 'attack';
    return Math.floor(this.animTime * 2.1) % 2 === 0 ? 'idle0' : 'idle1';
  }

  update(_: number, ms: number) {
    const rawDt = Math.min(ms / 1000, 1 / 30);
    const frozen = this.g.freeze > 0;
    const input = this.readInput(rawDt, frozen);
    const prevDashT = this.g.p.dashT;
    const prevVy = this.g.p.vy;
    const prevSlashCd = this.g.p.slashCd;

    const events = step(this.g, input, rawDt);
    if (!frozen) {
      this.queuedDash = 0;
      if (this.g.p.slashT > 0 && prevSlashCd <= 0) this.slashBufT = 0;
      if (this.g.p.vy < 0) this.jumpBufT = 0;
      this.animTime += rawDt;
    }

    if (!frozen && this.g.state === 'play') {
      if (prevDashT <= 0 && this.g.p.dashT > 0) {
        this.pSquashX = 1.32;
        this.pSquashY = 0.78;
        this.vfx.spawnDust(this.g.p.x, FLOOR, 6, -this.g.p.dashDir);
      }
      const grounded = this.g.p.y >= FLOOR;
      if (this.wasGrounded && !grounded && this.g.p.vy < 0) {
        this.pSquashX = 0.78;
        this.pSquashY = 1.26;
        this.vfx.spawnDust(this.g.p.x, FLOOR, 5, 0);
      } else if (!this.wasGrounded && grounded && prevVy > 150) {
        this.pSquashX = 1.26;
        this.pSquashY = 0.76;
        this.vfx.spawnDust(this.g.p.x, FLOOR, 7, 0);
      }
      this.wasGrounded = grounded;
    }

    this.handleEvents(events);

    if (this.g.state === 'stageClear' && this.g.over > 2.8) {
      this.advanceToNextStage();
    } else if (this.g.state === 'lost' && this.g.over > 2.4) {
      this.restartCurrentStage();
    }

    if (this.bossTrailHold > 0) {
      this.bossTrailHold -= rawDt;
    } else if (this.bossHpTrail > this.g.b.hp) {
      this.bossHpTrail = Math.max(this.g.b.hp, this.bossHpTrail - this.g.b.maxHp * 0.65 * rawDt);
    } else {
      this.bossHpTrail = this.g.b.hp;
    }

    if (this.playerTrailHold > 0) {
      this.playerTrailHold -= rawDt;
    } else if (this.playerHpTrail > this.g.p.hp) {
      this.playerHpTrail = Math.max(this.g.p.hp, this.playerHpTrail - PLAYER_MAX_HP * 0.75 * rawDt);
    } else {
      this.playerHpTrail = this.g.p.hp;
    }

    const btnLerp = 1 - Math.exp(-18 * rawDt);
    for (const entry of this.touchBtnVisuals) {
      const target = entry.pressed ? 0.9 : 1;
      entry.scale += (target - entry.scale) * btnLerp;
    }

    const sLerp = 1 - Math.exp(-15 * rawDt);
    this.pSquashX += (1 - this.pSquashX) * sLerp;
    this.pSquashY += (1 - this.pSquashY) * sLerp;
    this.bSquashX += (1 - this.bSquashX) * sLerp;
    this.bSquashY += (1 - this.bSquashY) * sLerp;

    this.syncSprites(rawDt);

    const vfxDt = frozen ? rawDt * 0.25 : rawDt;
    this.vfx.update(vfxDt, this.g.stage, this.cameras.main, this.g.b.x, this.g.b.y - this.g.b.h * 0.5);

    this.drawTelegraphsAndAuras();
    this.drawHud();
  }

  private syncSprites(dt: number) {
    const { p, b, stage } = this.g;

    const pPose = this.getPlayerPose();
    const pBaseKey = `p_t${stage}_${pPose}`;
    const pFrame = p.hitFlash > 0 ? `${pBaseKey}_w` : pBaseKey;
    if (this.playerSprite.frame.name !== pFrame) {
      this.playerSprite.setFrame(pFrame);
    }
    this.playerSprite
      .setPosition(p.x, p.y + 2)
      .setFlipX(p.face < 0)
      .setScale(PLAYER_SCALE * this.pSquashX, PLAYER_SCALE * this.pSquashY);

    if (p.inv > 0 && p.hitFlash <= 0 && p.parryFlashT <= 0 && Math.floor(p.inv * 14) % 2 === 1) {
      this.playerSprite.setAlpha(0.42);
    } else {
      this.playerSprite.setAlpha(1);
    }

    const bPose = this.getBossPose();
    const bBaseKey = `boss_${stage}_${bPose}`;
    const bFrame = b.hitFlash > 0 ? `${bBaseKey}_w` : bBaseKey;
    if (this.bossSprite.frame.name !== bFrame) {
      this.bossSprite.setFrame(bFrame);
    }
    const bScale = BOSS_SCALES[stage] ?? BOSS_SCALES[1];
    this.bossSprite
      .setPosition(b.x, b.y + 2)
      .setFlipX(b.dir < 0)
      .setScale(bScale * this.bSquashX, bScale * this.bSquashY)
      .setAngle(
        b.phase === 'stagger'
          ? -b.dir * 8
          : b.phase === 'attack' && b.attack === 'charge'
            ? b.dir * 6
            : 0
      );

    if (this.g.freeze <= 0) {
      this.ghostTimer -= dt;
      if ((p.dashT > 0 || (p.slashT > 0 && p.slashKind === 'parry')) && this.ghostTimer <= 0) {
        this.ghostTimer = 0.032;
        this.vfx.spawnGhost(this.playerSprite, p.slashKind === 'parry' ? 0xffe066 : 0x5ac8be, 0.48, 0.16);
      }
      this.bossGhostTimer -= dt;
      if (b.phase === 'attack' && b.attack === 'charge' && this.bossGhostTimer <= 0) {
        this.bossGhostTimer = 0.04;
        this.vfx.spawnGhost(this.bossSprite, 0xff4d4f, 0.4, 0.18);
      }
    }

    while (this.waveSprites.length < this.g.waves.length) {
      this.waveSprites.push(
        this.add.sprite(0, FLOOR, ATLAS_KEY, 'wave_enemy').setOrigin(0.5, 0.96).setScale(2.1).setDepth(16)
      );
    }
    for (let i = 0; i < this.waveSprites.length; i++) {
      const sp = this.waveSprites[i];
      if (i < this.g.waves.length) {
        const w = this.g.waves[i];
        const wFrame = w.reflected ? 'wave_reflect' : 'wave_enemy';
        if (sp.frame.name !== wFrame) sp.setFrame(wFrame);
        sp.setVisible(true)
          .setPosition(w.x, FLOOR + 3)
          .setFlipX(w.dir < 0)
          .setScale(w.reflected ? 2.4 : 2.1);
      } else {
        sp.setVisible(false);
      }
    }
  }

  private drawTelegraphsAndAuras() {
    const { p, b, stage } = this.g;
    const tg = this.teleGfx;
    const ag = this.auraGfx;
    tg.clear();
    ag.clear();

    const pShadowScale = Math.max(0.35, 1 - (FLOOR - p.y) / 220);
    ag.fillStyle(0x05060c, 0.42).fillEllipse(p.x, FLOOR + 2, 34 * pShadowScale, 8 * pShadowScale);
    const bShadowScale = Math.max(0.35, 1 - (FLOOR - b.y) / 260);
    ag.fillStyle(0x05060c, 0.48).fillEllipse(b.x, FLOOR + 2, b.w * 0.95 * bShadowScale, 12 * bShadowScale);

    if (b.phase === 'windup') {
      const pulse = 0.22 + 0.14 * Math.sin(this.animTime * 28);
      tg.fillStyle(0xff4d4f, pulse);
      tg.lineStyle(2, 0xffd43b, 0.65);
      if (b.attack === 'swipe') {
        const r = swipeBox(this.g);
        tg.fillRect(r.x, r.y, r.w, r.h).strokeRect(r.x, r.y, r.w, r.h);
      } else if (b.attack === 'charge') {
        const lx = b.dir > 0 ? b.x : 0;
        const lw = b.dir > 0 ? W - b.x : b.x;
        tg.fillRect(lx, FLOOR - b.h, lw, b.h).strokeRect(lx, FLOOR - b.h, lw, b.h);
      } else if (b.attack === 'slam') {
        const ratio = Math.max(0.25, b.t / Math.max(0.01, b.windupMax));
        tg.fillEllipse(b.toX, FLOOR + 2, b.w * (1.2 + ratio * 0.6), 24);
        tg.strokeEllipse(b.toX, FLOOR + 2, b.w * 1.1, 18);
      }
    } else if (b.phase === 'attack' && b.attack === 'swipe') {
      const r = swipeBox(this.g);
      tg.fillStyle(0xff5a4f, 0.55).fillRect(r.x, r.y, r.w, r.h);
    }

    if (b.phase === 'stagger') {
      for (let i = 0; i < 3; i++) {
        const a = this.animTime * 5 + (i * Math.PI * 2) / 3;
        const sx = b.x + Math.cos(a) * 28;
        const sy = b.y - b.h - 14 + Math.sin(a) * 7;
        ag.fillStyle(0xffe066, 0.95).fillRect(sx - 3, sy - 3, 6, 6);
      }
    }

    if (p.blocking) {
      const perfect = p.perfectBlockT > 0;
      const sx = p.x + p.face * 24;
      const sy = p.y - 28;
      ag.lineStyle(perfect ? 5 : 3, perfect ? 0xffe066 : 0x66d9e8, perfect ? 0.95 : 0.62);
      ag.beginPath();
      ag.arc(sx - p.face * 10, sy, 26, p.face > 0 ? -0.95 : Math.PI - 0.95, p.face > 0 ? 0.95 : Math.PI + 0.95, false);
      ag.strokePath();
    }

    if (p.riposteT > 0) {
      const r = 28 + Math.sin(this.animTime * 24) * 5;
      ag.lineStyle(3, 0x5ef2ff, 0.72).strokeCircle(p.x, p.y - 28, r);
      ag.fillStyle(0xffe066, 0.14).fillCircle(p.x, p.y - 28, r);
    } else if (p.charge >= 3) {
      ag.lineStyle(2, TIER_COLORS_NUM[stage].blade, 0.5 + 0.3 * Math.sin(this.animTime * 14)).strokeCircle(p.x, p.y - 28, 25);
    }

    if (stage >= 4 && b.phase !== 'stagger') {
      const auraCol = stage === 5 ? 0x9c36b5 : 0xe8590c;
      ag.fillStyle(auraCol, 0.12 + 0.05 * Math.sin(this.animTime * 7)).fillCircle(b.x, b.y - b.h * 0.5, b.w * 0.62);
    }
  }

  private drawPanelFrame(
    h: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    hg: number,
    borderColor: number,
    cornerColor = 0xe6c87a
  ) {
    h.fillStyle(0x0a0d19, 0.82).fillRoundedRect(x, y, w, hg, 5);
    h.lineStyle(1, borderColor, 0.78).strokeRoundedRect(x, y, w, hg, 5);
    // Top subtle highlight bar
    h.fillStyle(0xffffff, 0.06).fillRect(x + 6, y + 1, w - 12, 2);
    // Gold filigree corner brackets
    const c = 7;
    h.lineStyle(2, cornerColor, 0.9);
    // TL
    h.lineBetween(x - 1, y + c, x - 1, y - 1);
    h.lineBetween(x - 1, y - 1, x + c, y - 1);
    // TR
    h.lineBetween(x + w - c, y - 1, x + w + 1, y - 1);
    h.lineBetween(x + w + 1, y - 1, x + w + 1, y + c);
    // BL
    h.lineBetween(x - 1, y + hg - c, x - 1, y + hg + 1);
    h.lineBetween(x - 1, y + hg + 1, x + c, y + hg + 1);
    // BR
    h.lineBetween(x + w - c, y + hg + 1, x + w + 1, y + hg + 1);
    h.lineBetween(x + w + 1, y + hg + 1, x + w + 1, y + hg - c);
  }

  private drawTouchActionButtons() {
    if (!this.touchUiVisible) return;
    const { p } = this.g;
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 12);

    for (const entry of this.touchBtnVisuals) {
      const { def, gfx, label, pressed, scale } = entry;
      gfx.clear();
      const r = def.r * scale;
      const cx = def.cx;
      const cy = def.cy;

      let fill = def.fill;
      let rim = def.rim;
      let glow = 0;
      let cdFrac = 0;
      let labelText = def.label;

      if (def.id === 'slash') {
        if (p.riposteT > 0) {
          rim = 0x5ef2ff;
          glow = 0.36 + 0.25 * pulse;
          labelText = 'PHẢN!';
        } else if (p.charge >= 3) {
          rim = 0xffe066;
          glow = 0.32 + 0.24 * pulse;
          labelText = 'TUYỆT!';
        }
      } else if (def.id === 'block') {
        if (p.stunT > 0) {
          fill = 0x3b1219;
          rim = 0xff5a4f;
        } else if (p.blocking && p.perfectBlockT > 0) {
          rim = 0xffe066;
          glow = 0.45;
        } else if (p.blocking) {
          glow = 0.25;
        }
      } else if (def.id === 'dash' && p.dashCd > 0) {
        cdFrac = Math.min(1, p.dashCd / 0.44);
      }

      // Soft outer aura glow when active or ready
      if (glow > 0 || pressed) {
        gfx.fillStyle(rim, pressed ? 0.28 : glow * 0.55).fillCircle(cx, cy, r + 7);
      }

      // Drop shadow & dark lacquer body
      gfx.fillStyle(0x05060c, 0.55).fillCircle(cx, cy + 3, r + 1);
      gfx.fillStyle(fill, pressed ? 0.94 : 0.78).fillCircle(cx, cy, r);
      // Inner bevel shine
      gfx.fillStyle(0xffffff, pressed ? 0.16 : 0.08).fillCircle(cx - r * 0.18, cy - r * 0.22, r * 0.55);
      // Outer metallic rim + inner gold hairline
      gfx.lineStyle(pressed ? 3 : 2.5, rim, pressed ? 1 : 0.88).strokeCircle(cx, cy, r);
      gfx.lineStyle(1, 0xf3e9d2, 0.28).strokeCircle(cx, cy, r - 4);

      // Cooldown veil for dash
      if (cdFrac > 0.02) {
        gfx.fillStyle(0x070912, 0.62);
        gfx.beginPath();
        gfx.moveTo(cx, cy);
        gfx.arc(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdFrac, false);
        gfx.closePath();
        gfx.fillPath();
      }

      // Crisp custom vector icon centered above label
      const iy = cy - (def.r >= 30 ? 8 : 7) * scale;
      const ic = pressed ? 0xffffff : rim;
      if (def.id === 'slash') {
        // Diagonal katana blade + guard
        gfx.lineStyle(3 * scale, 0xf8f3e6, 0.96);
        gfx.lineBetween(cx - 11 * scale, iy + 8 * scale, cx + 11 * scale, iy - 12 * scale);
        gfx.lineStyle(2 * scale, ic, 0.95);
        gfx.lineBetween(cx - 9 * scale, iy + 1 * scale, cx - 1 * scale, iy + 9 * scale);
        gfx.lineStyle(2 * scale, 0xe6c87a, 0.9);
        gfx.lineBetween(cx - 13 * scale, iy + 10 * scale, cx - 7 * scale, iy + 4 * scale);
      } else if (def.id === 'block') {
        // Crest shield with gold emblem
        gfx.lineStyle(2.5 * scale, ic, 0.96);
        gfx.beginPath();
        gfx.moveTo(cx, iy - 10 * scale);
        gfx.lineTo(cx + 9 * scale, iy - 6 * scale);
        gfx.lineTo(cx + 8 * scale, iy + 3 * scale);
        gfx.lineTo(cx, iy + 10 * scale);
        gfx.lineTo(cx - 8 * scale, iy + 3 * scale);
        gfx.lineTo(cx - 9 * scale, iy - 6 * scale);
        gfx.closePath();
        gfx.strokePath();
        gfx.fillStyle(0xffe066, p.blocking ? 0.95 : 0.6).fillCircle(cx, iy - 1 * scale, 2.5 * scale);
      } else if (def.id === 'dash') {
        // Double wind chevron >>
        gfx.lineStyle(2.4 * scale, ic, cdFrac > 0 ? 0.45 : 0.95);
        for (const ox of [-5, 3]) {
          gfx.beginPath();
          gfx.moveTo(cx + (ox - 4) * scale, iy - 5 * scale);
          gfx.lineTo(cx + (ox + 2) * scale, iy);
          gfx.lineTo(cx + (ox - 4) * scale, iy + 5 * scale);
          gfx.strokePath();
        }
      } else if (def.id === 'jump') {
        // Upward double chevron ^^
        gfx.lineStyle(2.4 * scale, ic, 0.95);
        for (const oy of [-3, 3]) {
          gfx.beginPath();
          gfx.moveTo(cx - 6 * scale, iy + (oy + 3) * scale);
          gfx.lineTo(cx, iy + (oy - 3) * scale);
          gfx.lineTo(cx + 6 * scale, iy + (oy + 3) * scale);
          gfx.strokePath();
        }
      }

      label.setPosition(cx, cy + (def.r >= 30 ? 15 : 11) * scale).setScale(scale);
      this.setTextIfChanged(
        label,
        labelText,
        def.id === 'slash' && p.riposteT > 0
          ? '#5ef2ff'
          : def.id === 'slash' && p.charge >= 3
            ? '#ffe066'
            : '#f7efd8'
      );
    }
  }

  private drawHud() {
    const { p, b, stage } = this.g;
    const cfg = getStageConfig(stage);
    const pal = TIER_PALETTES[stage];
    const h = this.hudGfx;
    h.clear();

    // Top-left: Player Lacquer Card
    this.drawPanelFrame(h, 10, 8, 200, 94, 0x4b5b7e, 0xe6c87a);

    const hpW = 184;
    const hpRatio = Math.max(0, p.hp / PLAYER_MAX_HP);
    const pTrailRatio = Math.max(hpRatio, Math.min(1, this.playerHpTrail / PLAYER_MAX_HP));
    h.fillStyle(0x181c2e).fillRect(17, 26, hpW, 11);
    h.fillStyle(0xfff3bf, 0.85).fillRect(17, 26, hpW * pTrailRatio, 11);
    h.fillStyle(hpRatio > 0.3 ? 0x37b24d : 0xf03e3e).fillRect(17, 26, hpW * hpRatio, 11);
    h.fillStyle(0xffffff, 0.25).fillRect(17, 26, hpW * hpRatio, 3);
    h.lineStyle(1, 0x2c3652, 0.9).strokeRect(17, 26, hpW, 11);
    this.setTextIfChanged(this.pHpTxt, `MÁU ${Math.ceil(p.hp)}/${PLAYER_MAX_HP}`);

    const gdW = 160;
    const gdRatio = Math.max(0, p.guard / PLAYER_MAX_GUARD);
    h.fillStyle(0x181c2e).fillRect(17, 54, gdW, 7);
    const gdCol =
      p.stunT > 0 ? 0xff4d4f : p.blocking && p.perfectBlockT > 0 ? 0xffe066 : gdRatio < 0.35 ? 0xff922b : 0x3bc9db;
    h.fillStyle(gdCol).fillRect(17, 54, gdW * gdRatio, 7);
    h.lineStyle(1, 0x2c3652, 0.85).strokeRect(17, 54, gdW, 7);
    this.setTextIfChanged(
      this.pGuardTxt,
      p.stunT > 0 ? 'THẾ THỦ: VỠ THẾ!' : this.touchUiVisible ? 'THẾ THỦ (ĐỠ)' : 'THẾ THỦ (L/Shift)',
      p.stunT > 0 ? '#ff6b6b' : '#a5f3fc'
    );

    // Ornate Charge Diamond Gems (3)
    for (let i = 0; i < 3; i++) {
      const px = 25 + i * 16;
      const py = 72;
      const filled = i < p.charge;
      const col = filled ? (p.charge >= 3 ? 0xffe066 : 0x5ef2ff) : 0x20273d;
      h.fillStyle(col);
      h.fillTriangle(px, py - 6, px + 6, py, px, py + 6);
      h.fillTriangle(px, py - 6, px - 6, py, px, py + 6);
      h.lineStyle(1, filled ? 0xffffff : 0x627294, filled ? 0.9 : 0.65);
      h.beginPath();
      h.moveTo(px, py - 6);
      h.lineTo(px + 6, py);
      h.lineTo(px, py + 6);
      h.lineTo(px - 6, py);
      h.closePath();
      h.strokePath();
    }
    this.setTextIfChanged(
      this.pChargeTxt,
      p.riposteT > 0
        ? 'BẤM CHÉM PHẢN!'
        : p.charge >= 3
          ? 'TUYỆT CHIÊU SẴN SÀNG'
          : `NẠP ${p.charge}/3`,
      p.riposteT > 0 ? '#5ef2ff' : p.charge >= 3 ? '#ffe066' : '#cbd5e1'
    );

    this.setTextIfChanged(this.tierTxt, `MÀN ${stage}/5 • ${cfg.tierName}`, pal.blade);

    // Top-center: Ornate Boss Health Banner
    const bx = 236;
    const bw = 328;
    const by = 30;
    const enraged = b.hp <= b.maxHp * cfg.rageThreshold && b.hp > 0;
    this.drawPanelFrame(
      h,
      bx - 8,
      8,
      bw + 16,
      54,
      enraged ? 0xff5a4f : 0x6e4758,
      enraged ? 0xff8787 : 0xe6c87a
    );

    h.fillStyle(0x1b111c).fillRect(bx, by, bw, 13);
    const trailRatio = Math.max(0, Math.min(1, this.bossHpTrail / b.maxHp));
    h.fillStyle(0xfff3bf, 0.88).fillRect(bx, by, bw * trailRatio, 13);
    const bRatio = Math.max(0, Math.min(1, b.hp / b.maxHp));
    h.fillStyle(b.phase === 'stagger' ? 0xffd43b : enraged ? 0xf03e3e : 0xd9433b).fillRect(bx, by, bw * bRatio, 13);
    h.fillStyle(0xffffff, 0.24).fillRect(bx, by, bw * bRatio, 3);
    h.lineStyle(1, 0x523442, 0.9).strokeRect(bx, by, bw, 13);

    this.setTextIfChanged(this.bossNameTxt, cfg.bossName.toUpperCase());
    if (b.phase === 'stagger') {
      this.setTextIfChanged(this.bossSubTxt, 'CHOÁNG! CHÉM PHẢN PARRY NGAY!', '#5ef2ff');
    } else if (enraged) {
      this.setTextIfChanged(this.bossSubTxt, `CUỒNG NỘ • ${Math.ceil(b.hp)}/${b.maxHp}`, '#ff8787');
    } else {
      this.setTextIfChanged(this.bossSubTxt, `HP ${Math.ceil(b.hp)}/${b.maxHp} • Lực đánh: ${cfg.playerDmg}`, '#ffd43b');
    }

    // Top-right: Stats Card
    this.drawPanelFrame(h, W - 186, 8, 176, 44, 0x4b5b7e, 0xe6c87a);
    this.setTextIfChanged(
      this.statsTxt,
      `${this.g.time.toFixed(1)}s` +
        (this.best ? `  Kỷ lục ${this.best.toFixed(1)}s` : '') +
        `\nPB: ${this.g.perfectBlocks}  •  Parry: ${this.g.parries}`
    );

    // Connected dark-lacquer D-pad capsule (exact alignment with controls.ts)
    if (this.touchUiVisible) {
      const leftActive = this.touchMove === -1;
      const rightActive = this.touchMove === 1;
      const capX = DPAD_LEFT.x - 4;
      const capY = DPAD_LEFT.y - 4;
      const capW = DPAD_RIGHT.x + DPAD_RIGHT.w - DPAD_LEFT.x + 8;
      const capH = DPAD_LEFT.h + 8;

      h.fillStyle(0x090d1a, 0.72).fillRoundedRect(capX, capY, capW, capH, 16);
      h.lineStyle(1.5, 0xe6c87a, 0.48).strokeRoundedRect(capX, capY, capW, capH, 16);

      // Center hairline divider at exact DPAD_MID_X
      const midX = (DPAD_LEFT.x + DPAD_LEFT.w + DPAD_RIGHT.x) / 2;
      h.lineStyle(1, 0xe6c87a, 0.25).lineBetween(midX, capY + 10, midX, capY + capH - 10);

      // Left pad glow & chevron
      h.fillStyle(leftActive ? 0x5ef2ff : 0x1a223a, leftActive ? 0.34 : 0.45).fillRoundedRect(
        DPAD_LEFT.x,
        DPAD_LEFT.y,
        DPAD_LEFT.w,
        DPAD_LEFT.h,
        12
      );
      if (leftActive) {
        h.lineStyle(2, 0x5ef2ff, 0.9).strokeRoundedRect(DPAD_LEFT.x, DPAD_LEFT.y, DPAD_LEFT.w, DPAD_LEFT.h, 12);
      }
      const lcx = DPAD_LEFT.x + DPAD_LEFT.w / 2;
      const lcy = DPAD_LEFT.y + DPAD_LEFT.h / 2;
      h.lineStyle(3.2, leftActive ? 0xffffff : 0xf3e9d2, leftActive ? 1 : 0.72);
      h.beginPath();
      h.moveTo(lcx + 7, lcy - 12);
      h.lineTo(lcx - 8, lcy);
      h.lineTo(lcx + 7, lcy + 12);
      h.strokePath();

      // Right pad glow & chevron
      h.fillStyle(rightActive ? 0x5ef2ff : 0x1a223a, rightActive ? 0.34 : 0.45).fillRoundedRect(
        DPAD_RIGHT.x,
        DPAD_RIGHT.y,
        DPAD_RIGHT.w,
        DPAD_RIGHT.h,
        12
      );
      if (rightActive) {
        h.lineStyle(2, 0x5ef2ff, 0.9).strokeRoundedRect(DPAD_RIGHT.x, DPAD_RIGHT.y, DPAD_RIGHT.w, DPAD_RIGHT.h, 12);
      }
      const rcx = DPAD_RIGHT.x + DPAD_RIGHT.w / 2;
      const rcy = DPAD_RIGHT.y + DPAD_RIGHT.h / 2;
      h.lineStyle(3.2, rightActive ? 0xffffff : 0xf3e9d2, rightActive ? 1 : 0.72);
      h.beginPath();
      h.moveTo(rcx - 7, rcy - 12);
      h.lineTo(rcx + 8, rcy);
      h.lineTo(rcx - 7, rcy + 12);
      h.strokePath();
    }

    this.drawTouchActionButtons();
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: W,
  height: H,
  backgroundColor: '#0b0e1a',
  render: { pixelArt: true, antialias: false, roundPixels: false },
  scene: Fight,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
});
