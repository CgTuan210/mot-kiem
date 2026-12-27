import Phaser from 'phaser';
import { LOBBY_SPAWN_X, LOBBY_STATIONS, lobbyDialogue, moveInLobby, nearbyLobbyStation, type LobbyStation } from '../lobby';
import { PIXEL_EFFECTS } from '../pixel-effects';
import { SPRITE_DENSITY } from '../pixel-buf';
import { H, W } from '../logic';
import { ATLAS_KEY, PLAYER_SCALE } from '../sprites';
import type { GameViewport } from '../viewport';
import type { BossId, SkinId, WeaponId } from '../types';

import { GAME_FONT as FONT } from './typeface';
const GROUND = 312;

export class LobbyView {
  readonly container: Phaser.GameObjects.Container;
  private sky: Phaser.GameObjects.Rectangle;
  private ground: Phaser.GameObjects.Rectangle;
  private courtyard: Phaser.GameObjects.Image;
  private headerVeil: Phaser.GameObjects.Rectangle;
  private footerVeil: Phaser.GameObjects.Rectangle;
  private portal: Phaser.GameObjects.Image;
  private torch: Phaser.GameObjects.Image;
  private forgeSparks: Phaser.GameObjects.Image;
  private smith?: Phaser.GameObjects.Image;
  private dust: Phaser.GameObjects.Graphics;
  private ambientFrame = -1;
  private stationLabels: Phaser.GameObjects.Text[] = [];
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
      scene.add.text(x, y, words, { fontFamily: FONT, fontSize: `${Math.round(fontSize * 1.34)}px`, fontStyle: 'bold', color, stroke: '#141921', strokeThickness: 2 });
    this.sky = scene.add.rectangle(0, 0, W, GROUND, 0x222d39).setOrigin(0);
    this.ground = scene.add.rectangle(0, GROUND, W, H - GROUND, 0x131b26).setOrigin(0);
    this.container.add([this.sky, this.ground]);
    this.courtyard = scene.add.image(W / 2, GROUND, 'sword-courtyard').setOrigin(0.5, 0.676);
    this.headerVeil = scene.add.rectangle(0, 0, W, 76, 0x0b111a, 0.8).setOrigin(0);
    this.footerVeil = scene.add.rectangle(0, 358, W, H - 358, 0x101720, 0.9).setOrigin(0);
    const rules = scene.add.graphics()
      .fillStyle(0xb89863).fillRect(36, 74, 728, 1)
      .fillStyle(0x718d83, 0.8).fillRect(36, 359, 728, 1);
    const flare = PIXEL_EFFECTS['courtyard-torch'];
    this.torch = scene.add.image(618, GROUND - 7, 'courtyard-torch', 0)
      .setOrigin(flare.x / flare.width, flare.y / flare.height).setScale(0.83);
    const ember = PIXEL_EFFECTS['rune-ember'];
    this.forgeSparks = scene.add.image(213, GROUND - 46, 'rune-ember', 0)
      .setOrigin(ember.x / ember.width, ember.y / ember.height).setScale(0.4).setVisible(false);
    this.dust = scene.add.graphics();
    this.story = text(36, 52, '', 12, '#d2d9ce');
    this.prompt = text(W / 2, 335, '', 13, '#f4e5cd')
      .setOrigin(0.5).setWordWrapWidth(704).setAlign('center')
      .setBackgroundColor('#111a23e8').setPadding(10, 3);
    this.container.add([this.courtyard, this.torch, this.dust, this.headerVeil, this.footerVeil,
      rules, text(36, 16, 'SẢNH KIẾM', 25), this.story, this.prompt]);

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
      const prop = scene.add.image(station.x, GROUND + 2, ATLAS_KEY, `lobby_${station.id}`).setOrigin(0.5, 0.93).setScale(1 / SPRITE_DENSITY);
      const label = text(station.x, 198, station.name, 14)
        .setOrigin(0.5).setBackgroundColor('#131c25cf').setPadding(9, 2);
      if (station.id === 'forge') this.smith = prop;
      this.stationLabels.push(label);
      this.container.add([prop, label]);
    }
    const rift = PIXEL_EFFECTS['lobby-rift'];
    this.portal = scene.add.image(690, GROUND - 7, 'lobby-rift', 0)
      .setOrigin(rift.x / rift.width, rift.y / rift.height).setScale(0.78).setAlpha(0.88);
    this.container.add([this.portal, this.forgeSparks]);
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

  resize(view: GameViewport) {
    this.sky.setPosition(-view.x, -view.y).setSize(view.width, GROUND + view.y);
    this.ground.setPosition(-view.x, GROUND).setSize(view.width, view.height - view.y - GROUND);
    this.courtyard.setX(view.width / 2 - view.x).setScale(view.width / this.courtyard.width);
    this.headerVeil.setPosition(-view.x, -view.y).setSize(view.width, 76 + view.y);
    this.footerVeil.setPosition(-view.x, 358).setSize(view.width, view.height - view.y - 358);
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

    const frame = Math.floor(time * 8) % PIXEL_EFFECTS['lobby-rift'].frames;
    if (Number(this.portal.frame.name) !== frame) this.portal.setFrame(frame);
    const tick = Math.floor(time * 12);
    if (tick !== this.ambientFrame) {
      this.ambientFrame = tick;
      this.torch.setFrame(Math.floor(time * 8) % PIXEL_EFFECTS['courtyard-torch'].frames);
      const spark = Math.floor((time % 3.2) * 26);
      const smithPose = spark < 5 ? 'lobby_forge_strike' : 'lobby_forge';
      if (this.smith && this.smith.frame.name !== smithPose) this.smith.setFrame(smithPose);
      this.forgeSparks.setVisible(spark < PIXEL_EFFECTS['rune-ember'].frames);
      if (this.forgeSparks.visible) this.forgeSparks.setFrame(spark);
      this.dust.clear();
      for (let index = 0; index < 14; index++) {
        const drift = (index * 113 + time * (6 + index % 4)) % (W + 30) - 15;
        const y = 227 + (index * 31) % 92 + Math.sin(time * 0.7 + index) * 13;
        const a = 0.24 + (1 + Math.sin(time * 1.1 + index)) * 0.18;
        this.dust.fillStyle(index < 6 ? 0xf4bc75 : 0xb8c8ad, a).fillRect(Math.round(drift), Math.round(y), index % 4 ? 1 : 2, 1);
      }
    }
    const station = nearbyLobbyStation(this.x);
    if (station !== this.lastStation || !this.prompt.text) {
      this.lastStation = station;
      for (const [index, label] of this.stationLabels.entries()) {
        const active = station?.id === LOBBY_STATIONS[index].id;
        label.setColor(active ? '#ffdc91' : '#eee1c8').setBackgroundColor(active ? '#323329f5' : '#131c25cf');
      }
      this.interactButton.setFillStyle(station ? 0x28495a : 0x22303c);
      this.interactButton.setStrokeStyle(2, station?.accent ?? 0x52606b);
      this.action.setText(station?.action ?? 'TƯƠNG TÁC · E');
      this.prompt.setText(station ? lobbyDialogue(station.id, boss) : 'Di chuyển đến nhân vật hoặc cổng. Bàn phím dùng A/D và E.');
    }
  }
}
