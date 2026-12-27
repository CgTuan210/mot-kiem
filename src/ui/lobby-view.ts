import Phaser from 'phaser';
import { LOBBY_SPAWN_X, LOBBY_STATIONS, lobbyDialogue, moveInLobby, nearbyLobbyStation, type LobbyStation } from '../lobby';
import { H, W } from '../logic';
import { ATLAS_KEY, PLAYER_SCALE } from '../sprites';
import type { BossId, SkinId, WeaponId } from '../types';

const FONT = 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif';
const GROUND = 312;

export class LobbyView {
  readonly container: Phaser.GameObjects.Container;
  private hero: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private story: Phaser.GameObjects.Text;
  private action: Phaser.GameObjects.Text;
  private interactButton: Phaser.GameObjects.Rectangle;
  private prompt: Phaser.GameObjects.Text;
  private x = LOBBY_SPAWN_X;
  private face: -1 | 1 = 1;
  private pointerId: number | null = null;
  private touchDirection: -1 | 0 | 1 = 0;
  private lastStation?: LobbyStation;

  constructor(scene: Phaser.Scene, onStation: (station: LobbyStation) => void, onMenu: () => void) {
    this.container = scene.add.container(0, 0).setDepth(73).setVisible(false);
    const text = (x: number, y: number, words: string, fontSize: number, color = '#f4e6cb') =>
      scene.add.text(x, y, words, { fontFamily: FONT, fontSize: `${fontSize}px`, fontStyle: 'bold', color, stroke: '#141921', strokeThickness: 2 });
    const backdrop = scene.add.graphics();
    backdrop.fillStyle(0x202936).fillRect(0, 0, W, GROUND);
    backdrop.fillGradientStyle(0x121824, 0x171c29, 0x293744, 0x333c46).fillRect(0, 0, W, GROUND);
    backdrop.fillStyle(0x181d29).fillRect(0, GROUND, W, H - GROUND);
    backdrop.fillStyle(0x364853).fillRect(0, GROUND, W, 5);
    for (let x = 0; x < W; x += 96) {
      const height = x % 5 * 5 + 80;
      backdrop.fillStyle(0x1a2736).fillRect(x, GROUND - height, 90, height);
      backdrop.fillTriangle(x - 12, GROUND - height, x + 42, GROUND - height - 40, x + 104, GROUND - height);
      backdrop.fillStyle(0x705c4a, 0.65).fillRect(x + 18, GROUND - height + 25, 11, 24);
      backdrop.fillStyle(0x587184, 0.35).fillRect(x + 5, GROUND + 13 + x % 19, 73, 3);
    }
    const frame = scene.add.graphics();
    frame.fillStyle(0x101923, 0.9).fillRect(0, 0, W, 81);
    frame.fillStyle(0xa99672).fillRect(26, 77, 748, 2);
    frame.fillStyle(0x101923, 0.95).fillRect(0, 362, W, H - 362);
    this.story = text(36, 50, '', 12, '#ccd9d4');
    this.prompt = text(W / 2, 340, '', 13, '#e4e5d6').setOrigin(0.5).setWordWrapWidth(725).setAlign('center');
    this.container.add([backdrop, frame, text(36, 18, 'SẢNH KIẾM', 24), this.story, this.prompt]);

    const button = (x: number, y: number, width: number, height: number, label: string, onDown: (p: Phaser.Input.Pointer) => void) => {
      const bg = scene.add.rectangle(x, y, width, height, 0x22303c).setStrokeStyle(2, 0x698592).setInteractive({ useHandCursor: true });
      const caption = text(x, y, label, height > 38 ? 16 : 12).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        onDown(p);
      });
      this.container.add([bg, caption]);
      return { bg, caption };
    };

    button(713, 39, 116, 36, 'MENU', onMenu);
    for (const station of LOBBY_STATIONS) {
      const prop = scene.add.image(station.x, GROUND + 2, ATLAS_KEY, `lobby_${station.id}`).setOrigin(0.5, 0.93);
      this.container.add([prop, text(station.x, 196, station.name, 14).setOrigin(0.5)]);
    }
    this.shadow = scene.add.ellipse(LOBBY_SPAWN_X, GROUND + 1, 44, 8, 0x0a111c, 0.8);
    this.hero = scene.add.sprite(LOBBY_SPAWN_X, GROUND, ATLAS_KEY, 'p_knight_sword_idle0').setOrigin(0.5, 0.94).setScale(PLAYER_SCALE);
    this.container.add([this.shadow, this.hero]);

    for (const dir of [-1, 1] as const) {
      button(dir < 0 ? 78 : 174, 407, 82, 47, dir < 0 ? '◀' : '▶', (p) => {
        if (this.pointerId !== null) return;
        this.pointerId = p.id;
        this.touchDirection = dir;
      });
    }
    const interact = button(666, 407, 209, 47, '', () => this.interact(onStation));
    this.interactButton = interact.bg;
    this.action = interact.caption;
    scene.input.on('pointerup', this.release, this);
    scene.input.on('pointerupoutside', this.release, this);
    scene.input.on('pointercancel', this.release, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerup', this.release, this);
      scene.input.off('pointerupoutside', this.release, this);
      scene.input.off('pointercancel', this.release, this);
    });
  }

  open(fragments: number, total: number, keepPosition: boolean) {
    if (!keepPosition) {
      this.x = LOBBY_SPAWN_X;
      this.face = 1;
    }
    this.story.setText(`Mảnh kiếm đã thu hồi ${fragments}/${total}`);
    this.prompt.setText('');
    this.clearTouch();
    this.container.setVisible(true);
  }

  clearTouch() {
    this.pointerId = null;
    this.touchDirection = 0;
  }

  private release(pointer: Phaser.Input.Pointer) {
    if (pointer.id === this.pointerId) this.clearTouch();
  }

  interact(callback: (station: LobbyStation) => void) {
    const station = nearbyLobbyStation(this.x);
    if (!station) return;
    this.clearTouch();
    callback(station);
  }

  update(dt: number, time: number, keyboard: -1 | 0 | 1, skin: SkinId, weapon: WeaponId, boss?: BossId) {
    const direction = keyboard || this.touchDirection;
    const oldX = this.x;
    this.x = moveInLobby(this.x, direction, dt);
    if (direction) this.face = direction;
    const moving = this.x !== oldX;
    const pose = moving ? `run${Math.floor(time * 12) % 4}` : `idle${Math.floor(time * 3) % 2}`;
    const key = `p_${skin}_${weapon}_${pose}`;
    if (this.hero.frame.name !== key) this.hero.setFrame(key);
    this.hero.setX(this.x).setFlipX(this.face < 0);
    this.shadow.setX(this.x);

    const station = nearbyLobbyStation(this.x);
    if (station !== this.lastStation || !this.prompt.text) {
      this.lastStation = station;
      this.interactButton.setFillStyle(station ? 0x28495a : 0x22303c);
      this.interactButton.setStrokeStyle(2, station?.accent ?? 0x52606b);
      this.action.setText(station?.action ?? 'TƯƠNG TÁC · E');
      this.prompt.setText(station ? lobbyDialogue(station.id, boss) : 'Di chuyển đến nhân vật hoặc cổng. Bàn phím dùng A/D và E.');
    }
  }
}
