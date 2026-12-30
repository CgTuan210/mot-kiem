import { groundWindupPose } from '../attack-windup';
import { showMotionActor, walkPose, type ActorPose } from '../actor-motion';
import { villageActivity, sparringActivity } from '../village-activity';
import { attackKind, attackMotion, attackPhase, attackPose, slashArt, startAttack, type AttackAnimation } from '../combo-visuals';
import { decodePracticeAttacks, encodePracticeAttack, PRACTICE_POSE_BATCH, PRACTICE_SEQUENCE_SIZE, type PracticeAttackCue } from '../lobby-practice';
import { showProjectileArt } from '../projectile-art';
import { WEAPONS } from '../weapons';
import { potionAnimKey, potionFxKey } from '../potion-art-data';
import type { GameEvent } from '../types';
import { getSessionToken, isOnlineConfigured } from '../api-client';
import { drawRoundButton, drawTouchDirections } from './touch-buttons';
import Phaser from 'phaser';
import { heroArt, hideHeldWeapon, placeHeldWeapon, showActorArt } from '../character-art';
import { FLOOR, H, newGame, useTonic, W, type Game, type NewGameOptions } from '../logic';
import { SPRITE_DENSITY } from '../pixel-buf';
import { PIXEL_EFFECTS, PixelEffectPool } from '../pixel-effects';
import type { Sfx } from '../sfx';
import { ATLAS_KEY, PLAYER_SCALE } from '../sprites';
import { finishedChapters, reunionUnlocked, type StoryProgress } from '../story-progress';
import type { HudSettings, WeaponId } from '../types';
import {
  VILLAGE_START_X, VILLAGE_WIDTH, VILLAGE_WALK_SPEED, VILLAGE_RUN_SPEED, VILLAGE_STOPS, distanceVolume, stopAvailable,
  targetVillageCamera, villageWindowCount, type VillageStop,
} from '../village';
import type { OnlineLobbyClient } from '../online-lobby';
import type { GameViewport } from '../viewport';
import { GAME_FONT as FONT } from './typeface';

const GROUND = 284;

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
  private weapon: Phaser.GameObjects.Image;
  practice!: Game;
  private attack?: AttackAnimation;
  private effects: PixelEffectPool;
  private projectiles: Phaser.GameObjects.Sprite[] = [];
  private potion: Phaser.GameObjects.Sprite;
  private nextAttack = 0;
  private pendingPoses: string[] = [];
  private shadow: Phaser.GameObjects.Ellipse;
  private monument: Phaser.GameObjects.Sprite;
  private title: Phaser.GameObjects.Text;
  private prompt: Phaser.GameObjects.Text;
  private action: Phaser.GameObjects.Text;
  private controls: Phaser.GameObjects.Graphics;
  private controlsKey = '';
  private runTarget: Phaser.GameObjects.Zone;
  private interactTarget: Phaser.GameObjects.Zone;
  private runLabel: Phaser.GameObjects.Text;
  private roomLabel!: Phaser.GameObjects.Text;
  private chatTicker!: Phaser.GameObjects.Text;
  private remotePool: { sprite: Phaser.GameObjects.Sprite; weapon: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; uid?: string; pose?: string; attack?: AttackAnimation; cues: PracticeAttackCue[]; nextCue: number }[] = [];
  private actors: { stop: VillageStop; prop?: Phaser.GameObjects.Image; x: number; face: -1 | 1; available: boolean }[] = [];
  private trainees: Phaser.GameObjects.Sprite[];
  private practiceContact = -1;
  private story!: StoryProgress;
  private active?: VillageStop;
  private x = VILLAGE_START_X;
  private walkDistance = 0;
  private cameraX = 0;
  private viewportWidth = W;
  private viewportInset = 0;
  private running = false;
  private ambienceTick = -1;
  private footTime = 0;
  private readonly soundTicks = SOUND_SOURCES.map(() => -1);

  constructor(
    scene: Phaser.Scene,
    private audio: Sfx,
    onStation: (station: VillageStop) => void,
    onMenu: () => void,
    onEquipment: () => void,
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
        if (stop.art === 'codex') {
          prop = scene.add.image(stop.x, GROUND + 2, ATLAS_KEY, 'lobby_codex')
            .setOrigin(0.5, 0.94).setScale(0.92 / SPRITE_DENSITY);
        } else {
          prop = scene.add.image(stop.x, GROUND + 2, stop.art).setOrigin(0.5, 1);
        }
        this.world.add(prop);
      }
      this.actors.push({ stop, prop, x: stop.x, face: 1, available: false });
    }
    this.trainees = [286, 348].map(x => scene.add.sprite(x, GROUND + 2, 'villager-guard'));
    this.trainees[1].setTint(0xdae4f1);
    this.world.add(this.trainees);
    this.shadow = scene.add.ellipse(this.x, GROUND + 1, 42, 8, 0x0a111c, 0.62);
    this.hero = scene.add.sprite(this.x, GROUND, heroArt('knight')).setOrigin(0.5, 1);
    this.monument = scene.add.sprite(1110, GROUND, heroArt('ironclad')).setOrigin(0.5, 1)
      .setScale(78 / 144).setTint(0x8cb0a2).setVisible(false);
    this.weapon = scene.add.image(0, 0, 'held-sword').setVisible(false);
    const pEnter = PIXEL_EFFECTS['portal-enter'];
    this.portalBurst = scene.add.image(1500, GROUND + 4, 'portal-enter', 0)
      .setOrigin(pEnter.x / pEnter.width, pEnter.y / pEnter.height)
      .setScale(1.0).setTint(0x63e6be).setVisible(false);
    this.world.add([this.monument, this.shadow, this.hero, this.weapon, this.portalBurst]);

    this.header = scene.add.rectangle(0, 0, W, 65, 0x0b111a, 0.86).setOrigin(0);
    this.footer = scene.add.rectangle(0, 360, W, H - 360, 0x101720, 0.92).setOrigin(0);
    this.title = text(34, 39, '', 17, '#dcc8a3');
    this.prompt = text(388, 431, '', 14).setOrigin(0.5).setBackgroundColor('#111820e8').setPadding(10, 4);
    this.container.add([this.header, this.footer, text(34, 10, 'LÀNG CHÂN NÚI', 28), this.title, this.prompt]);

    const button = (x: number, y: number, width: number, height: number, label: string, action: (p: Phaser.Input.Pointer) => void) => {
      const bg = scene.add.rectangle(x, y, width, height, 0x263540).setStrokeStyle(1.5, 0x97aaa0).setInteractive({ useHandCursor: true });
      const caption = text(x, y, label, height > 40 ? 21 : 17).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => { p.event.stopPropagation(); action(p); });
      this.container.add([bg, caption]);
      return { bg, caption };
    };
    button(724, 34, 84, 34, 'MENU', onMenu);
    button(606, 34, 128, 34, 'TRANG BỊ', onEquipment);
    if (onSwitchRoom) {
      this.roomLabel = button(462, 34, 136, 34, 'OFFLINE', onSwitchRoom).caption;
    }
    this.chatTicker = text(34, 300, '', 12, '#dce7f2').setBackgroundColor('#0b111ab0').setPadding(6, 3).setVisible(false);
    this.container.add(this.chatTicker);
    for (let i = 0; i < 7; i++) {
      const sprite = scene.add.sprite(0, GROUND, ATLAS_KEY, 'p_knight_sword_idle0')
        .setOrigin(0.5, 0.94).setScale(PLAYER_SCALE * 0.92).setAlpha(0.92).setVisible(false);
      const label = scene.add.text(0, GROUND - 66, '', {
        fontFamily: FONT, fontSize: '11px', color: '#ffe0a0', stroke: '#090d14', strokeThickness: 2,
      }).setOrigin(0.5, 1).setVisible(false);
      const weapon = scene.add.image(0, 0, 'held-sword').setVisible(false);
      this.world.add([sprite, weapon, label]);
      this.remotePool.push({ sprite, weapon, label, cues: [], nextCue: 0 });
    }
    this.controls = scene.add.graphics();
    this.container.add(this.controls);
    this.effects = new PixelEffectPool(16, () => {
      const image = scene.add.image(0, 0, 'sword-slash', 0);
      this.world.add(image);
      return image;
    });
    this.potion = scene.add.sprite(0, 0, potionFxKey('heal'), 0).setVisible(false);
    this.potion.on(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.potion.setVisible(false));
    this.world.add(this.potion);
    const roundTarget = (x: number, y: number, r: number, action: () => void) => {
      const target = scene.add.zone(x, y, r * 2, r * 2);
      target.setInteractive(new Phaser.Geom.Circle(r, r, r), Phaser.Geom.Circle.Contains);
      target.on('pointerdown', action);
      this.container.add(target);
      return target;
    };
    this.runTarget = roundTarget(272, 373, 29, () => {
      this.running = !this.running;
      this.runLabel.setText(this.running ? 'ĐI BỘ' : 'CHẠY');
    });
    this.interactTarget = roundTarget(388, 373, 37, () => this.interact(onStation));
    this.runLabel = text(272, 373, 'CHẠY', 12).setOrigin(0.5);
    this.action = text(388, 373, 'TƯƠNG\nTÁC', 12).setOrigin(0.5).setAlign('center');
    this.container.add([this.runLabel, this.action]);
  }

  resize(view: GameViewport) {
    this.viewportWidth = view.width;
    this.viewportInset = view.x;
    this.sky.setPosition(-view.x, -view.y).setSize(view.width, GROUND + view.y);
    this.ground.setPosition(-view.x, GROUND).setSize(view.width, view.height - view.y - GROUND);
    this.header.setPosition(-view.x, -view.y).setSize(view.width, 65 + view.y);
    this.footer.setPosition(-view.x, 360).setSize(view.width, view.height - view.y - 360);
  }

  configurePractice(options: NewGameOptions) {
    const previousFace = this.practice?.p.face ?? 1;
    this.practice = newGame({ ...options, practice: { width: VILLAGE_WIDTH, x: this.x, walkSpeed: VILLAGE_WALK_SPEED, runSpeed: VILLAGE_RUN_SPEED } });
    this.practice.p.face = previousFace;
    this.attack = undefined;
    this.walkDistance = 0;
    this.pendingPoses.length = 0;
    this.effects.clear();
    this.potion.stop().setVisible(false);
  }

  open(story: StoryProgress, keepPosition: boolean, options: NewGameOptions) {
    if (!keepPosition) this.x = VILLAGE_START_X;
    this.cameraX = targetVillageCamera(this.x, this.viewportWidth, this.viewportInset);
    this.world.setX(-this.cameraX);
    this.active = undefined;
    this.portalEnterT = 0;
    this.portalPendingStop = undefined;
    this.portalPendingCb = undefined;
    this.portalBurst.setVisible(false);
    this.prompt.setText('');
    this.refresh(story);
    this.configurePractice(options);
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

  get runningByTouch() { return this.running; }

  drinkPracticeTonic(blockHeld: boolean) {
    if (!useTonic(this.practice, this.story, blockHeld).ok) return false;
    this.potion.setPosition(this.x, this.practice.p.y - FLOOR + GROUND - 28).setVisible(true).play(potionAnimKey('heal'));
    this.audio.checkpoint();
    return true;
  }

  interact(callback: (station: VillageStop) => void) {
    if (this.portalEnterT > 0) return;
    if (!this.active || !stopAvailable(this.active, this.story)) return;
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
    direction: -1 | 0 | 1,
    running: boolean,
    events: readonly GameEvent[],
    hud: HudSettings,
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
    const { p, skinId, weaponId } = this.practice;
    const moved = Math.abs(p.x - this.x);
    const moving = moved > 0 && direction !== 0;
    const cycle = running ? 86 : 76;
    if (moving && moved < 40) this.walkDistance = (this.walkDistance + moved) % cycle;
    const gait = (this.walkDistance % cycle) / cycle;
    this.x = p.x;
    const y = GROUND + p.y - FLOOR;
    const period = moving ? (running ? 14 : 8) : 2.5;
    const pose = p.blocking ? 'block' : p.dashT > 0 ? 'dash'
      : p.y < FLOOR ? 'jump' : moving ? `run${Math.floor(time * period) % 4}` : 'idle0';
    for (const event of events) {
      const kind = attackKind(event);
      if (kind) {
        const face = event.dir === -1 ? -1 : 1;
        const route = event.comboRoute ?? 'standard';
        this.attack = startAttack(weaponId, kind, route, face, this.practice.time, p.slashT, event.releasedWindup);
        this.pendingPoses.push(encodePracticeAttack(this.nextAttack, { kind, route, face }));
        if (this.pendingPoses.length > PRACTICE_POSE_BATCH) this.pendingPoses.shift();
        this.nextAttack = (this.nextAttack + 1) % PRACTICE_SEQUENCE_SIZE;
        const { effect, scale, angle } = slashArt(weaponId, kind, route, face);
        if (effect === 'skill-quake' || effect === 'skill-thunder-slam' || effect === 'skill-blood-ritual' ||
            effect === 'ground-slam' || effect === 'skill-shadow-detonate') {
          this.effects.play(effect, event.x ?? p.x, y, face, scale, angle, WEAPONS[weaponId].accentNum);
        }
        if (kind === 'ulti') this.audio.ulti(weaponId);
        else if (kind === 'skill1' || kind === 'skill2') this.audio.skill(weaponId);
        else this.audio.slash(weaponId, kind);
      } else if (event.type === 'chargeReady') this.audio.chargeReady();
    }
    if (this.attack && (p.blocking || this.practice.time - this.attack.startedAt >= this.attack.duration)) this.attack = undefined;
    const windup = groundWindupPose(this.practice);
    const motion = this.attack && attackPose(this.attack, this.practice.time);
    const bob = moving && p.y >= FLOOR && !motion ? Math.abs(Math.sin(gait * Math.PI * 2)) * 2 : 0;
    const face = windup?.face ?? this.attack?.face ?? p.face;
    showActorArt(this.hero, `rig-${skinId}`, 64);
    this.hero.setPosition(p.x, y - bob).setFlipX(face < 0)
      .setAngle(face * .35 * (motion ? motion.lean : p.blocking ? -9 : p.dashT > 0 ? 17 : 0));
    if (motion) this.hero.setScale(this.hero.scaleX / motion.stretch, this.hero.scaleY * motion.stretch);
    placeHeldWeapon(this.weapon, this.hero, skinId, weaponId, {
      motion: windup?.motion ?? (this.attack ? attackMotion(this.attack, this.practice.time) : (p.blocking ? 'guard' : p.dashT > 0 ? 'dash' : p.y < FLOOR ? 'jump'
        : p.chargeHoldT > .11 ? 'ready' : moving ? 'walk' : 'idle')),
      phase: windup?.phase ?? (this.attack ? attackPhase(this.attack, this.practice.time) : gait),
      trailColor: !windup && this.attack ? WEAPONS[weaponId].accentNum : undefined,
    });
    this.shadow.setX(this.x);
    for (let i = 0; i < this.practice.projs.length; i++) {
      let sprite = this.projectiles[i];
      if (!sprite) {
        sprite = this.world.scene.add.sprite(0, 0, ATLAS_KEY, 'proj_moonwave').setOrigin(0.5, 0.94);
        this.world.add(sprite);
        this.projectiles.push(sprite);
      }
      showProjectileArt(sprite, this.practice.projs[i], GROUND - FLOOR);
    }
    for (let i = this.practice.projs.length; i < this.projectiles.length; i++) this.projectiles[i].setVisible(false);
    this.effects.update(dt);
    if (online) {
      if (online.sendMove(this.x, face, this.pendingPoses.join('~') || pose) || online.status !== 'active') {
        this.pendingPoses.length = 0;
      }
      if (this.roomLabel) {
        const tag =
          online.status === 'active'
            ? `${online.roomId === 'room-1' ? 'PHÒNG 1' : 'PHÒNG 2'} · ${online.remotes.size + 1}/8`
            : online.status === 'read_only'
              ? 'CHỈ ĐỌC'
              : online.status === 'shutdown'
                ? 'TẠM ĐÓNG'
                : isOnlineConfigured() && !getSessionToken() ? 'ĐĂNG NHẬP' : 'OFFLINE';
        if (this.roomLabel.text !== tag) this.roomLabel.setText(tag);
      }
      const remotes = Array.from(online.remotes.values());
      const interp = 1 - Math.exp(-dt * 12);
      for (let i = 0; i < this.remotePool.length; i++) {
        const slot = this.remotePool[i];
        const rp = remotes[i];
        if (!rp) {
          slot.sprite.setVisible(false);
          hideHeldWeapon(slot.weapon);
          slot.label.setVisible(false);
          slot.uid = slot.pose = undefined;
          slot.attack = undefined;
          slot.cues.length = 0;
          slot.nextCue = 0;
          continue;
        }
        rp.x += (rp.targetX - rp.x) * interp;
        if (slot.uid !== rp.uid) {
          slot.pose = undefined;
          slot.attack = undefined;
          slot.cues.length = 0;
          slot.nextCue = 0;
          slot.uid = rp.uid;
        }
        if (slot.pose !== rp.pose) {
          slot.pose = rp.pose;
          const cues = decodePracticeAttacks(rp.pose);
          if (cues.length) {
            slot.cues = cues;
            slot.nextCue = time;
          }
        }
        if (slot.cues.length && time >= slot.nextCue) {
          const attack = slot.cues.shift()!;
          slot.nextCue = time + 0.082;
          slot.attack = startAttack(rp.weaponId, attack.kind, attack.route, attack.face, time, 0.19, true);
          const { effect, scale, angle } = slashArt(rp.weaponId, attack.kind, attack.route, attack.face);
          if (effect === 'skill-quake' || effect === 'skill-thunder-slam' || effect === 'skill-blood-ritual' ||
              effect === 'ground-slam' || effect === 'skill-shadow-detonate') {
            this.effects.play(effect, rp.x + attack.face * 10, GROUND, attack.face, scale, angle, WEAPONS[rp.weaponId].accentNum);
          }
        }
        if (slot.attack && time - slot.attack.startedAt >= slot.attack.duration) slot.attack = undefined;
        const remoteMotion = slot.attack && attackPose(slot.attack, time);
        const remoteFace = slot.attack?.face ?? rp.face;
        const stride = rp.pose.startsWith('run') ? Math.abs(Math.sin(time * 8 + i)) * 3 : 0;
        showActorArt(slot.sprite, `rig-${rp.characterId}`, 59);
        slot.sprite.setVisible(true).setPosition(rp.x, GROUND - stride).setFlipX(remoteFace < 0)
          .setAngle(remoteFace * .35 * (remoteMotion ? remoteMotion.lean : rp.pose === 'block' ? -9 : 0));
        placeHeldWeapon(slot.weapon, slot.sprite, rp.characterId, rp.weaponId, {
          motion: slot.attack ? attackMotion(slot.attack, time) : (rp.pose === 'block' ? 'guard' : rp.pose === 'dash' ? 'dash'
            : rp.pose === 'jump' ? 'jump' : rp.pose.startsWith('run') ? 'walk' : 'idle'),
          phase: slot.attack ? attackPhase(slot.attack, time) : (time * 2.9) % 1,
          trailColor: slot.attack ? WEAPONS[rp.weaponId].accentNum : undefined,
        });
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
      const activity = villageActivity(npc.stop, time, i);
      const approaching = Math.abs(npc.x - this.x) < 58;
      const prev = npc.x;
      if (!approaching) npc.x += (activity.x - npc.x) * follow;
      const d = Math.abs(npc.x - this.x);
      if (d <= nearest) { best = npc.stop; nearest = d; }
      if (!npc.prop) continue;
      const visible = npc.x > this.cameraX - 100 && npc.x < this.cameraX + this.viewportWidth + 100;
      npc.prop.setVisible(visible);
      if (!visible || npc.stop.art === 'codex' || npc.stop.art === 'none') continue;
      const walking = !approaching && Math.abs(npc.x - prev) > dt * 6;
      npc.face = approaching ? this.x < npc.x ? -1 : 1
        : walking ? npc.x < prev ? -1 : 1 : activity.face ?? npc.face;
      const pose: ActorPose = approaching ? 'idle' : walking ? walkPose(time + i * .13) : activity.pose;
      const height = npc.stop.id === 'den' ? 43 : npc.stop.id === 'qua' ? 63 : npc.stop.id === 'courier' ? 45 : 49;
      showMotionActor(npc.prop, npc.stop.art, npc.face, pose, height);
      const floating = npc.stop.id === 'den' || npc.stop.id === 'nameless';
      npc.prop.setPosition(npc.x, GROUND + 2 - (floating ? 4 + Math.sin(time * 2) * 3 : 0))
        .setAlpha(npc.stop.id === 'nameless' ? .52 : 1);
    }
    const practice = sparringActivity(time);
    const yardVisible = this.cameraX < 405 && this.cameraX + this.viewportWidth > 270;
    for (const [i, trainee] of this.trainees.entries()) {
      trainee.setVisible(yardVisible);
      if (!yardVisible) continue;
      const face = i === 0 ? 1 : -1;
      showMotionActor(trainee, 'villager-guard', face, practice.poses[i], 42);
      trainee.setPosition((i === 0 ? 288 : 350) + face * practice.step[i], GROUND + 2);
    }
    if (practice.contact && this.practiceContact !== practice.beat) {
      this.practiceContact = practice.beat;
      if (yardVisible) {
        const dir = practice.beat % 2 ? -1 : 1;
        this.effects.play('contact-edge', 319, GROUND - 22, dir, .39, 0, 0xffd18c);
        this.effects.play('heel-scuff', 319 + dir * 34, GROUND + 1, dir, .55);
      }
    }
    if (best !== this.active || !this.prompt.text) {
      this.active = best;
      this.prompt.setText(best ? `${best.name} · ${best.job}` : 'P / Enter tương tác');
    }

    const controlsKey = `${direction}/${running}/${Boolean(best)}/${hud.btnAlpha}/${hud.btnScale}`;
    if (this.controlsKey !== controlsKey) {
      this.controlsKey = controlsKey;
      const scale = hud.btnScale || 1;
      const alpha = hud.btnAlpha || 0.72;
      this.controls.clear();
      drawTouchDirections(this.controls, direction, alpha);
      this.runTarget.setScale(scale);
      this.interactTarget.setScale(scale);
      this.runLabel.setScale(scale).setAlpha(Math.max(0.55, alpha));
      this.action.setScale(scale).setAlpha(best ? Math.max(0.55, alpha) : 0.52);
      drawRoundButton(this.controls, this.runTarget.x, this.runTarget.y, 29 * scale, 0x203b61, 0x9edaff, alpha, running);
      drawRoundButton(this.controls, this.interactTarget.x, this.interactTarget.y, 37 * scale,
        0x184b4d, 0x7ef2db, alpha, false, !best);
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
    const tick = Math.floor(time * (hud.lowFx ? 8 : 12));
    if (tick === this.ambienceTick) return;
    this.ambienceTick = tick;
    const showPortal = this.cameraX + this.viewportWidth > 1410;
    this.portalRift.setVisible(showPortal);
    if (showPortal) {
      const pIdx = Math.floor(time * (hud.lowFx ? 8 : 12)) % PIXEL_EFFECTS['portal-loop'].frames;
      if (Number(this.portalRift.frame.name) !== pIdx) this.portalRift.setFrame(pIdx);
    }
    for (const [i, flame] of this.flames.entries()) {
      const index = Math.floor(time * 8 + i * 3) % PIXEL_EFFECTS['courtyard-torch'].frames;
      if (Number(flame.frame.name) !== index) flame.setFrame(index);
      flame.setAngle(Math.sin(time * 1.7 + i) * 3);
    }
    this.motes.clear();
    if (this.story.smith !== 'exile' && this.cameraX < 295) {
      for (let i = 0; i < (hud.lowFx ? 2 : 4); i++) {
        const drift = (time * 0.46 + i * 0.26) % 1;
        const x = 106 + drift * 28;
        const y = 184 - drift * 42;
        this.motes.fillStyle(0xaab6b2, 0.13 * (1 - drift)).fillRect(Math.round(x), Math.round(y), 5 + drift * 11, 4 + drift * 8);
      }
    }
    const spark = Math.floor((time % 2.8) * 27);
    this.sparks.setVisible(spark < PIXEL_EFFECTS['rune-ember'].frames && this.story.smith !== 'exile');
    if (this.sparks.visible) this.sparks.setFrame(spark);
    for (let i = 0; i < (hud.lowFx ? 7 : 15); i++) {
      const left = Math.max(0, this.cameraX - 80);
      const px = left + (i * 139 + time * (7 + i % 4)) % (this.viewportWidth + 140);
      const py = 183 + (i * 31) % 131 + Math.sin(time * 0.65 + i) * 10;
      this.motes.fillStyle(i < 4 ? 0xc8ceb0 : 0xffc675, 0.18 + 0.27 * (1 + Math.sin(i + time)) * 0.5)
        .fillRect(Math.round(px), Math.round(py), i < 4 ? 3 : 2, 1.5);
    }
  }
}
