import Phaser from 'phaser';
import { H, W } from '../logic';
import { SPRITE_DENSITY } from '../pixel-buf';
import { PIXEL_EFFECTS } from '../pixel-effects';
import type { Sfx } from '../sfx';
import { ATLAS_KEY, PLAYER_SCALE } from '../sprites';
import { finishedChapters, reunionUnlocked, type StoryProgress } from '../story-progress';
import type { SkinId, WeaponId } from '../types';
import {
  VILLAGE_START_X, VILLAGE_STOPS, distanceVolume, stopAvailable, stopPosition,
  targetVillageCamera, villagePosition, villageWindowCount, type VillageStop,
} from '../village';
import type { OnlineLobbyClient } from '../online-lobby';
import type { GameViewport } from '../viewport';
import { GAME_FONT as FONT } from './typeface';

const GROUND = 312;

const SOUND_SOURCES = [
  { kind: 'hammer', x: 173, rate: 2.8, range: 290 },
  { kind: 'fire', x: 105, rate: 0.72, range: 155 },
  { kind: 'water', x: 910, rate: 1.35, range: 190 },
  { kind: 'bird', x: 1340, rate: 7.1, range: 350 },
  { kind: 'wind', x: 793, rate: 4.4, range: 630 },
  { kind: 'bell', x: 1230, rate: 8.2, range: 320 },
  { kind: 'door', x: 805, rate: 10.4, range: 145 },
] as const;
const WINDOWS = [
  { x: 82, y: 134, w: 25, h: 21, paintedLit: true },
  { x: 338, y: 225, w: 24, h: 27, paintedLit: true },
  { x: 987, y: 192, w: 27, h: 18, paintedLit: false },
  { x: 393, y: 224, w: 23, h: 26, paintedLit: true },
  { x: 1134, y: 220, w: 28, h: 18, paintedLit: false },
  { x: 422, y: 224, w: 23, h: 26, paintedLit: true },
  { x: 1266, y: 229, w: 26, h: 19, paintedLit: false },
  { x: 464, y: 225, w: 22, h: 25, paintedLit: true },
  { x: 1343, y: 237, w: 22, h: 16, paintedLit: false },
  { x: 931, y: 254, w: 14, h: 16, paintedLit: false },
  { x: 1489, y: 255, w: 17, h: 14, paintedLit: false },
] as const;

export class LobbyView {
  readonly container: Phaser.GameObjects.Container;
  private world: Phaser.GameObjects.Container;
  private sky: Phaser.GameObjects.Rectangle;
  private ground: Phaser.GameObjects.Rectangle;
  private header: Phaser.GameObjects.Rectangle;
  private footer: Phaser.GameObjects.Rectangle;
  private windows: Phaser.GameObjects.Graphics;
  private motes: Phaser.GameObjects.Graphics;
  private flames: Phaser.GameObjects.Image[];
  private sparks: Phaser.GameObjects.Image;
  private portalRift: Phaser.GameObjects.Image;
  private portalBurst: Phaser.GameObjects.Image;
  private portalEnterT = 0;
  private portalPendingStop?: VillageStop;
  private portalPendingCb?: (station: VillageStop) => void;
  private hero: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private monument: Phaser.GameObjects.Sprite;
  private title: Phaser.GameObjects.Text;
  private prompt: Phaser.GameObjects.Text;
  private action: Phaser.GameObjects.Text;
  private interactButton: Phaser.GameObjects.Rectangle;
  private runLabel: Phaser.GameObjects.Text;
  private roomLabel!: Phaser.GameObjects.Text;
  private chatTicker!: Phaser.GameObjects.Text;
  private remotePool: { sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text }[] = [];
  private actors: { stop: VillageStop; prop?: Phaser.GameObjects.Image; x: number; available: boolean }[] = [];
  private story!: StoryProgress;
  private active?: VillageStop;
  private x = VILLAGE_START_X;
  private cameraX = 0;
  private viewportWidth = W;
  private viewportInset = 0;
  private face: -1 | 1 = 1;
  private walkPointer: number | null = null;
  private touchDirection: -1 | 0 | 1 = 0;
  private running = false;
  private ambienceTick = -1;
  private footTime = 0;
  private readonly soundTicks = SOUND_SOURCES.map(() => -1);

  constructor(
    scene: Phaser.Scene,
    private audio: Sfx,
    onStation: (station: VillageStop) => void,
    onMenu: () => void,
    onSwitchRoom?: () => void,
  ) {
    this.container = scene.add.container(0, 0).setDepth(73).setVisible(false);
    this.world = scene.add.container(0, 0);
    this.sky = scene.add.rectangle(0, 0, W, GROUND, 0x161e2b).setOrigin(0);
    this.ground = scene.add.rectangle(0, GROUND, W, H - GROUND, 0x131820).setOrigin(0);
    this.container.add([this.sky, this.ground, this.world]);
    const text = (x: number, y: number, words: string, size = 19, color = '#f5e5c6') =>
      scene.add.text(x, y, words, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#151820', strokeThickness: 2 });
    this.world.add([
      scene.add.image(0, GROUND, 'sword-courtyard').setOrigin(0, 0.668).setDisplaySize(800, 451),
      scene.add.image(800, GROUND, 'east-village').setOrigin(0, 0.68).setDisplaySize(800, 451),
    ]);
    this.windows = scene.add.graphics();
    this.motes = scene.add.graphics();
    this.world.add([this.windows, this.motes]);

    const torch = PIXEL_EFFECTS['courtyard-torch'];
    this.flames = [111, 742, 1175, 1469].map((x, i) =>
      scene.add.image(x, GROUND - 8 - (i % 2) * 18, 'courtyard-torch', 0)
        .setOrigin(torch.x / torch.width, torch.y / torch.height).setScale(i === 0 ? 0.7 : 0.55));
    const ember = PIXEL_EFFECTS['rune-ember'];
    this.sparks = scene.add.image(189, GROUND - 44, 'rune-ember', 0)
      .setOrigin(ember.x / ember.width, ember.y / ember.height).setScale(0.44).setVisible(false);
    const pLoop = PIXEL_EFFECTS['portal-loop'];
    this.portalRift = scene.add.image(1500, GROUND - 2, 'portal-loop', 0)
      .setOrigin(pLoop.x / pLoop.width, pLoop.y / pLoop.height)
      .setScale(0.92).setTint(0x63e6be).setAlpha(0.92);
    this.world.add([...this.flames, this.sparks, this.portalRift]);

    for (const stop of VILLAGE_STOPS) {
      let prop: Phaser.GameObjects.Image | undefined;
      if (stop.art !== 'none') {
        if (stop.art.startsWith('npc_')) {
          prop = scene.add.image(stop.x, GROUND + 2, stop.art).setOrigin(0.5, 1);
          const height = stop.id === 'den' ? 43 : stop.id === 'qua' ? 63 : 55;
          prop.setScale(height / prop.height);
          if (stop.id === 'nameless') prop.setAlpha(0.48);
        } else {
          const frame = stop.art === 'forge' || stop.art === 'skills' || stop.art === 'codex'
            ? `lobby_${stop.art}` : `p_${stop.art}_sword_idle0`;
          const fixed = frame.startsWith('lobby_');
          prop = scene.add.image(stop.x, GROUND + 2, ATLAS_KEY, frame)
            .setOrigin(0.5, 0.94).setScale(fixed ? 0.92 / SPRITE_DENSITY : PLAYER_SCALE * 0.77);
        }
        this.world.add(prop);
      }
      this.actors.push({ stop, prop, x: stop.x, available: false });
    }
    this.shadow = scene.add.ellipse(this.x, GROUND + 1, 42, 8, 0x0a111c, 0.62);
    this.hero = scene.add.sprite(this.x, GROUND, ATLAS_KEY, 'p_knight_sword_idle0').setOrigin(0.5, 0.94).setScale(PLAYER_SCALE);
    this.monument = scene.add.sprite(1110, GROUND, ATLAS_KEY, 'p_ironclad_greatsword_idle0').setOrigin(0.5, 0.94)
      .setScale(PLAYER_SCALE * 1.21).setTint(0x8cb0a2).setVisible(false);
    const pEnter = PIXEL_EFFECTS['portal-enter'];
    this.portalBurst = scene.add.image(1500, GROUND + 4, 'portal-enter', 0)
      .setOrigin(pEnter.x / pEnter.width, pEnter.y / pEnter.height)
      .setScale(1.0).setTint(0x63e6be).setVisible(false);
    this.world.add([this.monument, this.shadow, this.hero, this.portalBurst]);

    this.header = scene.add.rectangle(0, 0, W, 65, 0x0b111a, 0.86).setOrigin(0);
    this.footer = scene.add.rectangle(0, 360, W, H - 360, 0x101720, 0.92).setOrigin(0);
    this.title = text(34, 39, '', 17, '#dcc8a3');
    this.prompt = text(W / 2, 336, '', 19).setOrigin(0.5).setBackgroundColor('#111820e8').setPadding(10, 4);
    this.container.add([this.header, this.footer, text(34, 10, 'LÀNG CHÂN NÚI', 28), this.title, this.prompt]);

    const button = (x: number, y: number, width: number, height: number, label: string, action: (p: Phaser.Input.Pointer) => void) => {
      const bg = scene.add.rectangle(x, y, width, height, 0x263540).setStrokeStyle(1.5, 0x97aaa0).setInteractive({ useHandCursor: true });
      const caption = text(x, y, label, height > 40 ? 21 : 17).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => { p.event.stopPropagation(); action(p); });
      this.container.add([bg, caption]);
      return { bg, caption };
    };
    button(711, 34, 110, 34, 'MENU', onMenu);
    if (onSwitchRoom) {
      this.roomLabel = button(574, 34, 136, 34, 'OFFLINE', onSwitchRoom).caption;
    }
    this.chatTicker = text(34, 304, '', 12, '#dce7f2').setBackgroundColor('#0b111ab0').setPadding(6, 3).setVisible(false);
    this.container.add(this.chatTicker);
    for (let i = 0; i < 7; i++) {
      const sprite = scene.add.sprite(0, GROUND, ATLAS_KEY, 'p_knight_sword_idle0')
        .setOrigin(0.5, 0.94).setScale(PLAYER_SCALE * 0.92).setAlpha(0.92).setVisible(false);
      const label = scene.add.text(0, GROUND - 66, '', {
        fontFamily: FONT, fontSize: '11px', color: '#ffe0a0', stroke: '#090d14', strokeThickness: 2,
      }).setOrigin(0.5, 1).setVisible(false);
      this.world.add([sprite, label]);
      this.remotePool.push({ sprite, label });
    }
    for (const dir of [-1, 1] as const) {
      button(dir < 0 ? 70 : 164, 407, 82, 47, dir < 0 ? '◀' : '▶', (p) => {
        if (this.walkPointer !== null) return;
        this.walkPointer = p.id;
        this.touchDirection = dir;
      });
    }
    this.runLabel = button(263, 407, 94, 47, 'CHẠY', () => {
      this.running = !this.running;
      this.runLabel.setText(this.running ? 'ĐI BỘ' : 'CHẠY');
    }).caption;
    const interact = button(657, 407, 226, 47, '', () => this.interact(onStation));
    this.interactButton = interact.bg;
    this.action = interact.caption;
    const release = (p: Phaser.Input.Pointer) => { if (this.walkPointer === p.id) this.clearTouch(); };
    for (const name of ['pointerup', 'pointerupoutside', 'pointercancel']) scene.input.on(name, release);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const name of ['pointerup', 'pointerupoutside', 'pointercancel']) scene.input.off(name, release);
    });
  }

  resize(view: GameViewport) {
    this.viewportWidth = view.width;
    this.viewportInset = view.x;
    this.sky.setPosition(-view.x, -view.y).setSize(view.width, GROUND + view.y);
    this.ground.setPosition(-view.x, GROUND).setSize(view.width, view.height - view.y - GROUND);
    this.header.setPosition(-view.x, -view.y).setSize(view.width, 65 + view.y);
    this.footer.setPosition(-view.x, 360).setSize(view.width, view.height - view.y - 360);
  }

  open(story: StoryProgress, keepPosition: boolean) {
    if (!keepPosition) this.x = VILLAGE_START_X;
    this.cameraX = targetVillageCamera(this.x, this.viewportWidth, this.viewportInset);
    this.world.setX(-this.cameraX);
    this.active = undefined;
    this.portalEnterT = 0;
    this.portalPendingStop = undefined;
    this.portalPendingCb = undefined;
    this.portalBurst.setVisible(false);
    this.refresh(story);
    this.clearTouch();
    this.container.setVisible(true);
  }

  refresh(story: StoryProgress) {
    this.story = story;
    for (const npc of this.actors) {
      npc.available = stopAvailable(npc.stop, story);
      if (!npc.available) npc.prop?.setVisible(false);
    }
    this.title.setText(reunionUnlocked(story)
      ? 'Cả làng đã nhớ lại' : `Chương đã qua ${finishedChapters(story)}/5 · Xu ${story.coins}`);
    this.windows.clear();
    const lit = villageWindowCount(story);
    for (const [i, window] of WINDOWS.entries()) {
      const { x, y, w, h, paintedLit } = window;
      if (i >= lit && paintedLit) {
        this.windows.fillStyle(0x171822, 0.79).fillRect(x - w / 2, y - h / 2, w, h);
      } else if (i < lit && !paintedLit) {
        this.windows.fillStyle(0xffad61, 0.16).fillRect(x - w / 2 - 3, y - h / 2 - 2, w + 6, h + 4);
        for (let pane = x - w / 2 + 2; pane < x + w / 2 - 2; pane += 4) {
          this.windows.fillStyle(0xf2b46f, 0.64).fillRect(pane, y - h / 2 + 2, 2, h - 4);
        }
      }
    }
    if (story.smith === 'exile') this.windows.fillStyle(0x0e121b, 0.72).fillRect(54, 233, 37, 43);
    const stone = story.endings.includes('hidden-ironclad');
    this.monument.setVisible(stone);
    if (stone) {
      this.windows.fillStyle(0x283940).fillRect(1085, GROUND - 5, 51, 8);
      this.windows.fillStyle(0x799487, 0.7).fillRect(1091, GROUND - 9, 39, 4);
    }
  }

  clearTouch() {
    this.walkPointer = null;
    this.touchDirection = 0;
  }

  interact(callback: (station: VillageStop) => void) {
    if (this.portalEnterT > 0) return;
    if (!this.active || !stopAvailable(this.active, this.story)) return;
    this.clearTouch();
    this.audio.uiClick();
    if (this.active.id === 'portal') {
      this.portalEnterT = 0.24;
      this.portalPendingStop = this.active;
      this.portalPendingCb = callback;
      this.portalBurst.setPosition(this.x, GROUND + 4).setFrame(0).setVisible(true);
      return;
    }
    callback(this.active);
  }

  update(
    dt: number,
    time: number,
    keyboard: -1 | 0 | 1,
    sprint: boolean,
    skin: SkinId,
    weapon: WeaponId,
    lightEffects: boolean,
    online?: OnlineLobbyClient,
  ) {
    if (this.portalEnterT > 0) {
      this.portalEnterT -= dt;
      const enterDef = PIXEL_EFFECTS['portal-enter'];
      const phase = Math.max(0, Math.min(1, 1 - this.portalEnterT / 0.24));
      const frame = Math.min(enterDef.frames - 1, Math.floor(phase * enterDef.frames));
      if (Number(this.portalBurst.frame.name) !== frame) this.portalBurst.setFrame(frame);
      if (this.portalEnterT <= 0) {
        this.portalBurst.setVisible(false);
        const stop = this.portalPendingStop;
        const cb = this.portalPendingCb;
        this.portalPendingStop = undefined;
        this.portalPendingCb = undefined;
        if (stop && cb) cb(stop);
      }
      return;
    }
    const dir = keyboard || this.touchDirection;
    const running = sprint || this.running;
    const oldX = this.x;
    this.x = villagePosition(this.x, dir, running, dt);
    if (dir) this.face = dir;
    const moving = oldX !== this.x;
    const period = moving ? (running ? 14 : 8) : 2.5;
    const pose = moving ? `run${Math.floor(time * period) % 4}` : `idle${Math.floor(time * period) % 2}`;
    const frame = `p_${skin}_${weapon}_${pose}`;
    if (this.hero.frame.name !== frame) this.hero.setFrame(frame);
    this.hero.setX(this.x).setFlipX(this.face < 0);
    this.shadow.setX(this.x);
    if (online) {
      online.sendMove(this.x, this.face, pose);
      if (this.roomLabel) {
        const tag =
          online.status === 'active'
            ? `${online.roomId === 'room-1' ? 'PHÒNG 1' : 'PHÒNG 2'} · ${online.remotes.size + 1}/8`
            : online.status === 'read_only'
              ? 'CHỈ ĐỌC'
              : online.status === 'shutdown'
                ? 'TẠM ĐÓNG'
                : 'OFFLINE';
        if (this.roomLabel.text !== tag) this.roomLabel.setText(tag);
      }
      const remotes = Array.from(online.remotes.values());
      const interp = 1 - Math.exp(-dt * 12);
      for (let i = 0; i < this.remotePool.length; i++) {
        const slot = this.remotePool[i];
        const rp = remotes[i];
        if (!rp) {
          slot.sprite.setVisible(false);
          slot.label.setVisible(false);
          continue;
        }
        rp.x += (rp.targetX - rp.x) * interp;
        const rFrame = `p_${rp.characterId}_${rp.weaponId}_${rp.pose}`;
        if (slot.sprite.frame.name !== rFrame) slot.sprite.setFrame(rFrame);
        slot.sprite.setVisible(true).setX(rp.x).setFlipX(rp.face < 0);
        slot.label.setVisible(true).setX(rp.x);
        if (slot.label.text !== rp.name) slot.label.setText(rp.name);
      }
      if (online.messages.length > 0) {
        const lines = online.messages.slice(-3).map((m) => `${m.name}: ${m.text}`).join('\n');
        this.chatTicker.setVisible(true);
        if (this.chatTicker.text !== lines) this.chatTicker.setText(lines);
      } else {
        this.chatTicker.setVisible(false);
      }
    }
    const viewX = targetVillageCamera(this.x, this.viewportWidth, this.viewportInset);
    const follow = 1 - Math.exp(-dt * 8);
    this.cameraX += (viewX - this.cameraX) * follow;
    this.world.setX(-this.cameraX);

    let best: VillageStop | undefined;
    let nearest = 58;
    for (const [i, npc] of this.actors.entries()) {
      if (!npc.available) continue;
      const target = stopPosition(npc.stop, time, i);
      const approaching = Math.abs(npc.x - this.x) < 58;
      const prev = npc.x;
      if (!approaching) npc.x += (target - npc.x) * follow;
      const d = Math.abs(npc.x - this.x);
      if (d <= nearest) { best = npc.stop; nearest = d; }
      if (npc.prop) {
        const visible = npc.x > this.cameraX - 100 && npc.x < this.cameraX + this.viewportWidth + 100;
        npc.prop.setVisible(visible);
        if (!visible) continue;
        npc.prop.setX(npc.x).setFlipX(approaching ? this.x < npc.x : npc.x < prev);
        const work = approaching ? 0 : Math.max(0, Math.sin(time * 2.9 + i * 1.41));
        if (npc.stop.id === 'den') {
          npc.prop.setY(GROUND - 5 + Math.sin(time * 3) * 3);
        } else if (npc.stop.id === 'nameless') {
          npc.prop.setY(GROUND - 2 + Math.sin(time * 1.8) * 2).setAlpha(0.38 + work * 0.14);
        } else if (npc.stop.id === 'man' || npc.stop.id === 'merchant' || npc.stop.id === 'herbalist') {
          npc.prop.setAngle(work * (npc.stop.id === 'man' ? 8 : 5));
        } else if (npc.stop.id === 'shrine' && work > 0.1) {
          npc.prop.setY(GROUND + 2 - work * 3);
        } else npc.prop.setY(GROUND + 2);
        if (npc.stop.art === 'forge') {
          const working = time % 2.8 < 0.18 && !approaching;
          const next = working ? 'lobby_forge_strike' : 'lobby_forge';
          if (npc.prop.frame.name !== next) npc.prop.setFrame(next);
        } else if (npc.stop.art === 'rogue' || npc.stop.art === 'ironclad') {
          const mode = !approaching && Math.abs(npc.x - prev) > 0.08
            ? `run${Math.floor(time * 8) % 4}` : `idle${Math.floor(time * 2.4) % 2}`;
          const next = `p_${npc.stop.art}_sword_${mode}`;
          if (npc.prop.frame.name !== next) npc.prop.setFrame(next);
        }
      }
    }
    if (best !== this.active || !this.action.text) {
      this.active = best;
      this.action.setText(best ? best.job.toUpperCase() : 'TƯƠNG TÁC · E');
      this.prompt.setText(best ? `${best.name} · ${best.job}` : 'A/D di chuyển · Shift chạy · E tương tác');
      this.interactButton.setFillStyle(best ? 0x395954 : 0x263540);
    }

    if (moving) {
      this.footTime -= dt;
      if (this.footTime <= 0) {
        this.footTime = running ? 0.21 : 0.32;
        this.audio.footstep(this.x < 250 ? 'earth' : this.x < 500 ? 'wood' : 'stone', running ? 1 : 0.73);
      }
    } else this.footTime = 0;

    for (const [i, source] of SOUND_SOURCES.entries()) {
      const tick = Math.floor((time + (source.kind === 'hammer' ? 0 : i * 0.37)) / source.rate);
      if (tick === this.soundTicks[i]) continue;
      this.soundTicks[i] = tick;
      if (source.kind === 'hammer' && this.story.smith === 'exile') continue;
      this.audio.villageSound(source.kind, distanceVolume(this.x, source.x, source.range));
    }
    const tick = Math.floor(time * (lightEffects ? 8 : 12));
    if (tick === this.ambienceTick) return;
    this.ambienceTick = tick;
    const showPortal = this.cameraX + this.viewportWidth > 1410;
    this.portalRift.setVisible(showPortal);
    if (showPortal) {
      const pIdx = Math.floor(time * (lightEffects ? 8 : 12)) % PIXEL_EFFECTS['portal-loop'].frames;
      if (Number(this.portalRift.frame.name) !== pIdx) this.portalRift.setFrame(pIdx);
    }
    for (const [i, flame] of this.flames.entries()) {
      const index = Math.floor(time * 8 + i * 3) % PIXEL_EFFECTS['courtyard-torch'].frames;
      if (Number(flame.frame.name) !== index) flame.setFrame(index);
      flame.setAngle(Math.sin(time * 1.7 + i) * 3);
    }
    this.motes.clear();
    if (this.story.smith !== 'exile' && this.cameraX < 295) {
      for (let i = 0; i < (lightEffects ? 2 : 4); i++) {
        const drift = (time * 0.46 + i * 0.26) % 1;
        const x = 106 + drift * 28;
        const y = 184 - drift * 42;
        this.motes.fillStyle(0xaab6b2, 0.13 * (1 - drift)).fillRect(Math.round(x), Math.round(y), 5 + drift * 11, 4 + drift * 8);
      }
    }
    const spark = Math.floor((time % 2.8) * 27);
    this.sparks.setVisible(spark < PIXEL_EFFECTS['rune-ember'].frames && this.story.smith !== 'exile');
    if (this.sparks.visible) this.sparks.setFrame(spark);
    for (let i = 0; i < (lightEffects ? 7 : 15); i++) {
      const left = Math.max(0, this.cameraX - 80);
      const px = left + (i * 139 + time * (7 + i % 4)) % (this.viewportWidth + 140);
      const py = 183 + (i * 31) % 131 + Math.sin(time * 0.65 + i) * 10;
      this.motes.fillStyle(i < 4 ? 0xc8ceb0 : 0xffc675, 0.18 + 0.27 * (1 + Math.sin(i + time)) * 0.5)
        .fillRect(Math.round(px), Math.round(py), i < 4 ? 3 : 2, 1.5);
    }
  }
}
