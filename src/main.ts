import { advanceGroundWindup, cancelGroundWindup, groundWindupPose } from './attack-windup';
import { applyCharacterFrame } from './character-frames';
import { bossMotion, enemyMotion, isWalkingActor, showMotionActor, walkPose } from './actor-motion';
import { drawRoundButton, drawTouchDirections } from './ui/touch-buttons';
import { bossArt, hideHeldWeapon, placeHeldWeapon, preloadCharacterArt, showActorArt, showHeroArt } from './character-art';
import { preloadV5, filterV5 } from './art-v5';
import { preloadPotions, registerPotionArt } from './potion-art';
import { POTION_ART, potionHudState, potionIconKey, type PotionId } from './potion-art-data';
import { V5_NPCS, V5_NPC_PORTRAITS } from './art-v5-data';
import { ArtGallery } from './ui/art-gallery';
import { attackKind, attackMotion, attackPhase, attackPose, COMBO_ART, ENEMY_ATTACK_ART, startAttack, type AttackAnimation } from './combo-visuals';
import { showProjectileArt } from './projectile-art';
import { comboChain, groundComboStep, type ComboRoute } from './combos';
import Phaser from 'phaser';
import { gameViewport, renderViewport } from './viewport';
import { GAME_FONT as FONT, loadGameFont } from './ui/typeface';
import { characterLevelForXp, recommendedCharacterLevel } from './character-progress';
import { getBossConfig, getBossMove } from './bosses';
import { frameCombat } from './combat-camera';
import {
  ACTION_BUTTON_LIST,
  resolveDpadDirection,
  resolveActionButton,
  keyboardCombatAction,
  type ActionBtnId,
  type TouchButtonDef,
} from './controls';
import { MATERIALS, MATERIAL_LIST, RUNES, emptyMaterials } from './forge';
import { HapticFeedback, initIosSystemUi } from './haptics';
import {
  EXECUTE_RANGE,
  FLOOR,
  H,
  W,
  advanceStage,
  bossBodyBox,
  enemyAttackBox,
  newGame,
  parryBox,
  pickBoon,
  playerBodyBox,
  retryStage,
  setCharacterLevelInRun,
  setWeaponInRun,
  step,
  swipeBox,
  useTonic,
  type Game,
} from './logic';
import { BOSS_DIALOGUE } from './lobby';
import { BOONS } from './boons';
import { CHAPTERS, CHAPTER_MEMENTOS, ENDINGS, FINAL_RECOGNITION, HIDDEN_REQUIREMENT, OPENING_LINE, STORY_BEATS, STORY_POINTS, storyChapter, type StoryPoint } from './story-data';
import { canChooseHidden, collectPoint, completeQuest, countItems, exchangeTonic, finishedChapters, forgeAncestralSword, memoryStatus, recordEnding, reunionUnlocked, setLanternChoice, setSmithChoice, unlockIndex, type JourneyQuest, type StoryEnding, type StoryProgress } from './story-progress';
import type { VillageStop } from './village';
import { SPRITE_DENSITY } from './pixel-buf';
import { PIXEL_EFFECTS, loadPixelEffects } from './pixel-effects';
import {
  CHARACTER_UNLOCK_XU,
  applyServerSyncAction,
  awardCharacterXp,
  buyScytheAction,
  canBuyScythe,
  computeStars,
  finishChronicleStage,
  isCharacterUnlocked,
  lockStarterCharacterAction,
  saveChronicle,
  loadProgress,
  markTipSeenAction,
  recordBossRushClear,
  recordStageClear,
  saveCheckpointData,
  unlockCharacterWithXuAction,
  type ProgressData,
  type SavedCheckpoint,
} from './progress';
import {
  buyCosmeticOnline,
  claimStageClearOnline,
  buyEquipmentOnline,
  buyScytheOnline,
  clearSessionToken,
  consumeSessionFromUrl,
  consumeSessionFromUrlHash,
  fetchMeResult,
  getSessionToken,
  isOnlineConfigured,
  lockStarterOnline,
  telegramLoginUrl,
  unlockCharacterOnline,
} from './api-client';
import { computeEquipmentBonuses } from './equipment';
import { OnlineLobbyClient } from './online-lobby';
import { LoginScreen } from './ui/login-screen';
import { Sfx } from './sfx';
import { COSMETIC_SKINS, SKIN_LIST, SKINS } from './skins';
import {
  ATLAS_KEY,
  BOSS_ATLAS_KEY,
  PLAYER_SCALE,
  generateAllSprites,
  type PlayerPose,
} from './sprites';
import { STAGES, STORY_STAGES, buildBossRushSegments, getCampaignStage, trapWarning } from './stages';
import { buildStageResults } from './stage-results';
import type {
  BoonId,
  BossId,
  Enemy,
  EnemyKind,
  GameEvent,
  GameMode,
  Input,
  MaterialsBag,
  RunRewards,
  SkinId,
  TrainingDummyMode,
  WeaponId,
} from './types';
import { BoonModal } from './ui/boon-modal';
import { CodexModal } from './ui/codex-modal';
import { ForgeModal } from './ui/forge-modal';
import { LobbyView } from './ui/lobby-view';
import { StageResultsModal } from './ui/stage-results-modal';
import { StoryDialogue, type DialogueOption, type DialoguePage } from './ui/story-dialogue';
import { AudioMixer } from './ui/audio-mixer';
import { EndingVista } from './ui/ending-vista';
import { SkillTreeModal } from './ui/skill-tree-modal';
import { shouldOverlayCosmeticSlash, VfxManager } from './vfx';
import { WEAPON_LIST, WEAPONS } from './weapons';

// ---- Global Error Boundary (prevents black screen on runtime failures) ----
function showFatalError(err: unknown) {
  if (typeof document === 'undefined' || !document.body) return;
  let el = document.getElementById('fatal-error-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fatal-error-overlay';
    el.style.cssText =
      'position:fixed;inset:0;z-index:99999;background:#12080d;color:#ffe3e3;padding:24px;font-family:system-ui,sans-serif;overflow:auto;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:12px;';
    document.body.appendChild(el);
  }
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  const stack = err instanceof Error && err.stack ? err.stack.split('\n').slice(0, 6).join('\n') : '';
  el.innerHTML = '';
  const h = document.createElement('div');
  h.textContent = 'Đã xảy ra lỗi khi chạy game';
  h.style.cssText = 'font-size:20px;font-weight:700;color:#ff8787;';
  const pre = document.createElement('pre');
  pre.textContent = `${msg}\n\n${stack}`.trim();
  pre.style.cssText =
    'max-width:92vw;max-height:55vh;overflow:auto;background:#1f0f17;border:1px solid #ff5a4f;border-radius:8px;padding:12px;font-size:12px;text-align:left;white-space:pre-wrap;color:#ffd8a8;';
  const btn = document.createElement('button');
  btn.textContent = 'Tải lại game';
  btn.style.cssText =
    'padding:10px 22px;border-radius:8px;border:2px solid #ffe066;background:#6e1a24;color:#fff;font-weight:700;font-size:14px;cursor:pointer;';
  btn.onclick = () => window.location.reload();
  el.append(h, pre, btn);
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => {
    const raw = ev.error ?? ev.message;
    const text = raw instanceof Error ? raw.message : String(raw ?? '');
    if (!text || text.includes('ResizeObserver loop')) return;
    showFatalError(raw);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    if (ev.reason === undefined || ev.reason === null) return;
    showFatalError(ev.reason);
  });
}

const fmtHp = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const MAP_REGION_WIDTH = 480;
const MAP_WORLD_W = CHAPTERS.length * MAP_REGION_WIDTH;
const MAP_NODE_POS = STORY_STAGES.map((_, i) => ({
  x: Math.floor(i / 3) * MAP_REGION_WIDTH + 88 + (i % 3) * 142,
  y: [222, 155, 201, 173, 222, 151, 205, 144, 187, 165, 218, 146, 215, 146, 204][i],
}));
const BOSS_RUSH_COUNT = buildBossRushSegments().length;


const GROUND_PREVIEW_KINDS = ['combo1', 'combo2', 'combo3'] as const;

class Fight extends Phaser.Scene {
  uiMode: 'menu' | 'lobby' | 'map' | 'play' = 'menu';
  selectedSkin: SkinId = 'knight';
  selectedWeapon: WeaponId = 'sword';
  selectedStage = 0;

  progress: ProgressData = loadProgress();
  g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0 });
  sfx = new Sfx();
  haptics = new HapticFeedback();
  vfx!: VfxManager;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private uiPointer = new Phaser.Math.Vector2();
  private slowRenderSeconds = 0;
  private reducedResolution = false;

  auraGfx!: Phaser.GameObjects.Graphics;
  teleGfx!: Phaser.GameObjects.Graphics;
  platformGfx!: Phaser.GameObjects.Graphics;
  hazardGfx!: Phaser.GameObjects.Graphics;
  hudGfx!: Phaser.GameObjects.Graphics;
  respawnVeil!: Phaser.GameObjects.Rectangle;
  respawnTxt!: Phaser.GameObjects.Text;

  playerSprite!: Phaser.GameObjects.Sprite;
  bossSprite!: Phaser.GameObjects.Sprite;
  private heldWeapon!: Phaser.GameObjects.Image;
  private playerAttack?: AttackAnimation;
  private combatPoseTime = 0;
  private walkDistance = 0;
  private hitboxGfx!: Phaser.GameObjects.Graphics;
  private showHitboxes = (new URLSearchParams(window.location.search).get('hitboxes') ?? import.meta.env.VITE_ART_HITBOXES) === '1';
  savepointSprite!: Phaser.GameObjects.Sprite;
  enemySprites: Phaser.GameObjects.Sprite[] = [];
  private enemyArmorSprites: Phaser.GameObjects.Sprite[] = [];
  projSprites: Phaser.GameObjects.Sprite[] = [];
  cloneSprites: Phaser.GameObjects.Sprite[] = [];
  chestSprites: Phaser.GameObjects.Sprite[] = [];
  totemSprites: Phaser.GameObjects.Sprite[] = [];
  eliteTagPool: Phaser.GameObjects.Text[] = [];
  private enemyAuraPool: Phaser.GameObjects.Image[] = [];
  private spawnRiftPool: Phaser.GameObjects.Image[] = [];
  private lastSlashDur = 0.22;

  // Modals
  forgeModal!: ForgeModal;
  skillModal!: SkillTreeModal;
  codexModal!: CodexModal;
  boonModal!: BoonModal;
  private stageResultsModal!: StageResultsModal;
  private stageStartXp = 0;
  private stageStartSkillPoints = 0;
  private stageStartStoryCoins = 0;
  private stageStartMats: MaterialsBag = emptyMaterials();
  private stageResultsQueued = false;
  private lobby!: LobbyView;
  private onlineLobby = new OnlineLobbyClient();
  private loginScreen!: LoginScreen;
  private storyDialogue!: StoryDialogue;
  private audioMixer!: AudioMixer;
  private endingVista!: EndingVista;
  private artGallery!: ArtGallery;
  private storyFerry!: Phaser.GameObjects.Image;
  private storyPointGfx!: Phaser.GameObjects.Graphics;
  private storyAction!: Phaser.GameObjects.Text;
  private storyCompanion!: Phaser.GameObjects.Sprite;
  private escortX = 0;
  private drawnStoryPoints?: StoryPoint[];
  private drewStoryTrade = false;
  private pointCache?: { story: StoryProgress; stage: number; segment: number; points: StoryPoint[] };
  private brokenLamps = new Set<string>();
  private finalSpeechShown = false;
  private visitedLobby = false;

  // HUD text elements + dirty cache
  pHpTxt!: Phaser.GameObjects.Text;
  pGuardTxt!: Phaser.GameObjects.Text;
  pChargeTxt!: Phaser.GameObjects.Text;
  pMetaTxt!: Phaser.GameObjects.Text;
  comboTxt!: Phaser.GameObjects.Text;
  bossNameTxt!: Phaser.GameObjects.Text;
  bossSubTxt!: Phaser.GameObjects.Text;
  statsTxt!: Phaser.GameObjects.Text;
  mapBtnTxt!: Phaser.GameObjects.Text;
  menuBtnTxt!: Phaser.GameObjects.Text;
  muteTxt!: Phaser.GameObjects.Text;
  uiBtnTxt!: Phaser.GameObjects.Text;
  hintTxt!: Phaser.GameObjects.Text;
  tipTxt!: Phaser.GameObjects.Text;
  private tipT = 0;
  bannerBg!: Phaser.GameObjects.Rectangle;
  bannerBorder!: Phaser.GameObjects.Graphics;
  bannerTitle!: Phaser.GameObjects.Text;
  bannerSub!: Phaser.GameObjects.Text;
  trainingStrip!: Phaser.GameObjects.Container;
  trainingDummyBtn!: Phaser.GameObjects.Text;
  trainingStatsTxt!: Phaser.GameObjects.Text;
  private lastRewards: RunRewards | null = null;
  private textCache = new Map<Phaser.GameObjects.Text, { text: string; color: string }>();
  private hudDrawKey = '';
  private pressedActions = new Set<ActionBtnId>();

  // Main Menu elements
  menuContainer!: Phaser.GameObjects.Container;
  private titleActions!: Phaser.GameObjects.Container;
  private titleHero!: Phaser.GameObjects.Sprite;
  private titleWeapon!: Phaser.GameObjects.Image;
  private titleShade!: Phaser.GameObjects.Rectangle;
  private titleSettings!: Phaser.GameObjects.Container;
  private titleHeroHeight = 164;
  private equipmentOverlay!: Phaser.GameObjects.Container;
  private menuEquipment!: Phaser.GameObjects.Container;
  private menuBackdrop!: Phaser.GameObjects.Image;
  private menuHero!: Phaser.GameObjects.Sprite;
  private previewWeapon!: Phaser.GameObjects.Image;
  private menuFx!: Phaser.GameObjects.Image;
  private menuComboTime = -1;
  private menuComboRoute: ComboRoute = 'standard';
  private menuComboTabs: { route: ComboRoute; bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[] = [];
  private menuComboSteps: Phaser.GameObjects.Text[] = [];
  private menuComboHint!: Phaser.GameObjects.Text;
  private menuWeaponDetail!: Phaser.GameObjects.Text;
  private menuMapBg!: Phaser.GameObjects.Rectangle;
  private menuMapTxt!: Phaser.GameObjects.Text;
  menuSkinName!: Phaser.GameObjects.Text;
  menuSkinDesc!: Phaser.GameObjects.Text;
  menuWeaponCards: {
    id: WeaponId;
    bg: Phaser.GameObjects.Rectangle;
    title: Phaser.GameObjects.Text;
    icon: Phaser.GameObjects.Image;
    rank: Phaser.GameObjects.Text;
  }[] = [];
  menuContinueBg!: Phaser.GameObjects.Rectangle;
  menuContinueTxt!: Phaser.GameObjects.Text;

  // World Map elements
  mapContainer!: Phaser.GameObjects.Container;
  mapScrollContainer!: Phaser.GameObjects.Container;
  mapHeroSprite!: Phaser.GameObjects.Sprite;
  mapNodes: {
    idx: number;
    ring: Phaser.GameObjects.Arc;
    core: Phaser.GameObjects.Arc;
    numTxt: Phaser.GameObjects.Text;
    metaTxt: Phaser.GameObjects.Text;
    labelTxt: Phaser.GameObjects.Text;
  }[] = [];
  mapScrollX = 0;
  mapDragActive = false;
  mapDragPointerId: number | null = null;
  mapDragStartX = 0;
  mapDragScrollStart = 0;
  mapDragMoved = false;
  mapCardTitle!: Phaser.GameObjects.Text;
  mapCardSub!: Phaser.GameObjects.Text;
  mapCardRecord!: Phaser.GameObjects.Text;
  mapPlayBg!: Phaser.GameObjects.Rectangle;
  mapPlayTxt!: Phaser.GameObjects.Text;
  mapContBg!: Phaser.GameObjects.Rectangle;
  mapContTxt!: Phaser.GameObjects.Text;
  mapMuteTxt!: Phaser.GameObjects.Text;

  // Quick Hero/Weapon Picker modal on World Map
  pickerContainer!: Phaser.GameObjects.Container;
  private choosingStarter = false;
  private scythePurchasePending = false;
  pickerHeroSprite!: Phaser.GameObjects.Sprite;
  private pickerWeapon!: Phaser.GameObjects.Image;
  pickerSkinName!: Phaser.GameObjects.Text;
  pickerSkinDesc!: Phaser.GameObjects.Text;
  pickerWeaponCards: { id: WeaponId; bg: Phaser.GameObjects.Rectangle; title: Phaser.GameObjects.Text }[] = [];

  // Input state & buffers
  keys: Record<string, Phaser.Input.Keyboard.Key> | null = null;
  slashBufT = 0;
  jumpBufT = 0;
  blockTapT = 0;
  skill1BufT = 0;
  skill2BufT = 0;
  ultiBufT = 0;
  queuedDash: -1 | 0 | 1 = 0;
  private slashTouchPointerId: number | null = null;
  private slashHeldT = 0;
  private slashWasHeld = false;
  private chargeReleaseBufT = 0;
  touchMove: -1 | 0 | 1 = 0;
  lastMove: -1 | 0 | 1 = 0;
  movePointerId: number | null = null;
  actionPointers = new Map<number, ActionBtnId | null>();
  touchUiVisible = false;
  private touchUiPreference: boolean | null = null;
  private actionControls!: Phaser.GameObjects.Container;
  touchBtnVisuals: {
    def: TouchButtonDef;
    gfx: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
    icon?: Phaser.GameObjects.Image;
    pressed: boolean;
    scale: number;
    drawKey?: string;
  }[] = [];
  private lifecycleBound = false;
  private tonicShakeUntil = 0;
  private selectedPotion: PotionId = 'heal';

  // Visual / spring animation state
  animTime = 0;
  bossHpTrail = STAGES[0].bossHp;
  bossTrailHold = 0;
  playerHpTrail = SKINS.knight.maxHp;
  playerTrailHold = 0;
  pSquashX = 1;
  pSquashY = 1;
  bSquashX = 1;
  bSquashY = 1;
  wasGrounded = true;
  private landingT = 0;
  private capeLagX = 110;
  ghostTimer = 0;
  bossGhostTimer = 0;
  crashed = false;

  preload() {
    loadPixelEffects(this);
    preloadV5(this);
    preloadCharacterArt(this);
    preloadPotions(this);
    this.load.image('east-village', new URL('./assets/east-village.webp', import.meta.url).href);
    this.load.image('sword-courtyard', new URL('./assets/sword-courtyard.webp', import.meta.url).href);
    this.load.spritesheet('weapon-cards', new URL('./assets/weapon-cards.webp', import.meta.url).href, { frameWidth: 128, frameHeight: 88 });
    this.load.image('moon-shrine', new URL('./assets/moon-shrine.webp', import.meta.url).href);
  }

  create() {
    try {
      this.sfx.init();
      initIosSystemUi();
      generateAllSprites(this);
      filterV5(this);
      registerPotionArt(this);
      this.cameras.main.setOrigin(0.5, FLOOR / H);
      this.uiCamera = this.cameras.add(0, 0, W, H, false, 'UI').setOrigin(0, 0);
      this.vfx = new VfxManager(this, this.uiCamera);
      this.syncMotionSettings();

      this.platformGfx = this.add.graphics().setDepth(5);
      this.hazardGfx = this.add.graphics().setDepth(6);
      this.teleGfx = this.add.graphics().setDepth(7);
      this.auraGfx = this.add.graphics().setDepth(8);
      this.hitboxGfx = this.add.graphics().setDepth(43);

      this.savepointSprite = this.add
        .sprite(180, FLOOR + 2, ATLAS_KEY, 'savepoint_off')
        .setOrigin(0.5, 0.95)
        .setScale(1.42 / SPRITE_DENSITY)
        .setDepth(10)
        .setVisible(false);

      this.bossSprite = this.add
        .sprite(this.g.b.x, this.g.b.y, BOSS_ATLAS_KEY, 'boss_rust_knight_idle0')
        .setOrigin(0.5, 0.94)
        .setScale(STAGES[0].bossScale / SPRITE_DENSITY)
        .setDepth(12)
        .setVisible(false);

      this.playerSprite = this.add
        .sprite(this.g.p.x, this.g.p.y, ATLAS_KEY, 'p_knight_sword_idle0')
        .setOrigin(0.5, 0.94)
        .setScale(PLAYER_SCALE)
        .setDepth(15);

      this.heldWeapon = this.add.image(0, 0, 'held-sword').setDepth(16).setVisible(false);

      for (let i = 0; i < 8; i++) {
        const tag = this.add
          .text(0, 0, '', {
            fontFamily: FONT,
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffffff',
            stroke: '#090912',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 1)
          .setDepth(36)
          .setVisible(false);
        this.eliteTagPool.push(tag);
      }

      this.respawnVeil = this.add
        .rectangle(W / 2, H / 2, W + 80, H + 80, 0x060812, 0)
        .setDepth(80)

        .setVisible(false);
      this.respawnTxt = this.add
        .text(W / 2, H / 2, 'HỒI SINH TẠI ĐIỂM LƯU...', {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffe066',
          stroke: '#090912',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(81)

        .setVisible(false);

      this.hudGfx = this.add.graphics().setDepth(50);
      this.buildHud();
      this.buildMenu();
      this.buildWorldMap();
      this.buildQuickPicker();
      this.buildModals();
      this.artGallery = new ArtGallery(this, {
        getProgress: () => this.progress,
        setProgress: (next) => {
          this.progress = next;
          this.refreshMenu();
        },
        onBuyCosmetic: buyCosmeticOnline,
        onBuyEquipment: buyEquipmentOnline,
        onClose: () => {
          this.refreshMenu();
        },
      });
      this.lobby = new LobbyView(
        this,
        this.sfx,
        (station) => this.interactInLobby(station),
        () => this.enterMenu(),
        () => {
          this.refreshMenu();
          this.equipmentOverlay.setVisible(true);
        },
        () => {
          if (isOnlineConfigured() && !getSessionToken()) {
            this.loginScreen.showLogin('Đăng nhập Telegram để vào sảnh online');
            return;
          }
          const nextRoom = this.onlineLobby.roomId === 'room-1' ? 'room-2' : 'room-1';
          const charId = isCharacterUnlocked(this.progress, this.selectedSkin)
            ? this.selectedSkin
            : (this.progress.starterCharacter ?? 'knight');
          const weapon = this.progress.unlockedWeapons.includes(this.selectedWeapon) ? this.selectedWeapon : 'sword';
          this.onlineLobby.connect(nextRoom, charId, weapon);
        },
      );
      this.loginScreen = new LoginScreen(this, {
        onLogin: () => {
          const url = telegramLoginUrl();
          if (!url) {
            this.loginScreen.showError('Chưa cấu hình VITE_API_BASE cho server.');
            return;
          }
          if (url.includes('app=ios')) {
            this.loginScreen.showLogin('Hoàn tất đăng nhập Telegram trên trình duyệt.');
          } else {
            this.loginScreen.showLoading('Đang mở Telegram đăng nhập...', 0.2);
          }
          window.location.assign(url);
        },
        onRetry: () => {
          void this.syncAccountAndEnterMenu();
        },
        onOffline: () => {
          this.loginScreen.hide();
          this.enterMenu();
        },
      });
      this.storyDialogue = new StoryDialogue(this, this.sfx);
      this.stageResultsModal = new StageResultsModal(
        this,
        () => {
          this.sfx.checkpoint();
          this.haptics.perfectBlock();
        },
        () => this.sfx.uiClick()
      );
      this.audioMixer = new AudioMixer(this, this.sfx);
      this.endingVista = new EndingVista(this);
      this.storyPointGfx = this.add.graphics().setDepth(26);
      this.storyFerry = this.add.image(336, FLOOR + 2, V5_NPCS.lai).setOrigin(0.5, 1)
        .setScale(55 / 43).setDepth(25).setVisible(false);
      this.storyCompanion = this.add.sprite(84, FLOOR, ATLAS_KEY, 'p_rogue_sword_idle0').setOrigin(0.5, 0.94)
        .setScale(PLAYER_SCALE * 0.74).setDepth(25).setVisible(false);
      this.storyAction = this.add.text(W / 2, 311, '', {
        fontFamily: FONT, fontSize: '18px', color: '#fff0c7', backgroundColor: '#152431',
        padding: { x: 12, y: 8 },
      }).setOrigin(0.5).setDepth(57).setVisible(false).setInteractive({ useHandCursor: true });
      this.storyAction.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        pointer.event.stopPropagation();
        this.interactInStage();
      });
      this.buildInput();
      this.buildTouchControls();
      // Screen-space objects use the UI camera so zoom and shake leave touch targets in place.
      for (const obj of this.children.getChildren()) {
        const { depth } = obj as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Depth;
        this.ignoreRecursive(depth >= 50 ? this.cameras.main : this.uiCamera, obj);
      }
      // Phaser's Canvas text renderer reads the source texture resolution created
      // at construction, so changing the backing canvas afterward doubles text.
      if (this.game.renderer.type === Phaser.WEBGL) {
        for (const obj of this.children.getChildren()) this.setTextDensity(obj);
      }
      this.resizeViewport();
      this.scale.on(Phaser.Scale.Events.RESIZE, this.resizeViewport, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.scale.off(Phaser.Scale.Events.RESIZE, this.resizeViewport, this);
        this.onlineLobby.disconnect();
        this.sfx.dispose();
      });
      this.bindLifecycleCleanup();

      const saved = this.progress.chronicleCheckpoint ?? this.progress.checkpoint;
      if (saved) {
        this.selectedSkin = saved.skinId;
        this.selectedWeapon = saved.weaponId;
        this.selectedStage = Math.min(STORY_STAGES.length - 1, saved.stageIndex);
      } else if (this.progress.unlockedWeapons.indexOf(this.selectedWeapon) === -1) {
        this.selectedWeapon = 'sword';
      }
      const onDeepLink = (ev: Event) => {
        const raw = (ev as CustomEvent<string>).detail;
        if (typeof raw !== 'string') return;
        const win = window as unknown as { __motkiemDeepLink?: string };
        delete win.__motkiemDeepLink;
        if (consumeSessionFromUrl(raw)) {
          void this.syncAccountAndEnterMenu();
        }
      };
      window.addEventListener('motkiem:deeplink', onDeepLink);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        window.removeEventListener('motkiem:deeplink', onDeepLink);
      });

      consumeSessionFromUrlHash();
      if (!isOnlineConfigured()) {
        this.enterMenu();
      } else {
        this.menuContainer.setVisible(false);
        this.mapContainer.setVisible(false);
        this.lobby.container.setVisible(false);
        this.setHudVisible(false);
        if (getSessionToken()) {
          void this.syncAccountAndEnterMenu();
        } else {
          this.loginScreen.showLogin();
        }
      }
    } catch (err) {
      this.crashed = true;
      showFatalError(err);
    }
  }

  private ignoreRecursive(cam: Phaser.Cameras.Scene2D.Camera, obj: Phaser.GameObjects.GameObject) {
    cam.ignore(obj);
    if (obj instanceof Phaser.GameObjects.Container) {
      for (const child of obj.list) this.ignoreRecursive(cam, child);
    }
  }

  private attachWorld(obj: Phaser.GameObjects.GameObject) {
    this.ignoreRecursive(this.uiCamera, obj);
  }

  private makeWeaponCardIcon(x: number, y: number, id: WeaponId, index: number, maxW: number, maxH: number) {
    if (index < 5) {
      return this.add.image(x, y, 'weapon-cards', index).setDisplaySize(maxW, maxH);
    }
    const key = id === 'scythe' ? 'weapon_scythe' : 'weapon_hammer';
    const img = this.add.image(x, y, key);
    const scale = Math.min(maxW / Math.max(1, img.width), maxH / Math.max(1, img.height));
    return img.setScale(scale);
  }

  private shortWeaponName(id: WeaponId): string {
    if (id === 'scythe') return 'Liềm';
    if (id === 'spear') return 'Thương';
    return WEAPONS[id].name;
  }

  private buildModals() {
    this.forgeModal = new ForgeModal(this, {
      getProgress: () => this.progress,
      setProgress: (next) => {
        this.progress = next;
        this.refreshMenu();
        this.refreshWorldMap();
        this.refreshQuickPicker();
      },
      getSelectedWeapon: () => this.selectedWeapon,
      setSelectedWeapon: (id) => {
        this.selectedWeapon = id;
        this.refreshMenu();
        this.refreshWorldMap();
      },
      onClose: () => {
        if (this.progress.unlockedWeapons.indexOf(this.selectedWeapon) === -1) {
          this.selectedWeapon = 'sword';
        }
        this.refreshMenu();
        this.refreshWorldMap();
      },
    });
    this.skillModal = new SkillTreeModal(this, {
      getProgress: () => this.progress,
      setProgress: (next) => {
        this.progress = next;
        this.refreshMenu();
      },
      onClose: () => {
        this.refreshMenu();
      },
    });
    this.codexModal = new CodexModal(this, {
      getProgress: () => this.progress,
      setProgress: (next) => {
        this.progress = next;
      },
      onLaunchMode: (mode, stageIdx) => this.startMatch(stageIdx ?? 0, false, mode),
      onAudioSettings: () => this.audioMixer.show(),
      onSettingsChanged: (next) => {
        this.progress = next;
        this.syncMotionSettings();
        this.resizeViewport();
        for (const entry of this.touchBtnVisuals) entry.drawKey = '';
      },
      onClose: () => {
        this.refreshMenu();
        this.refreshWorldMap();
      },
    });
    this.boonModal = new BoonModal(this, (boonId: BoonId) => {
      if (pickBoon(this.g, boonId)) {
        this.boonModal.hide();
        this.sfx.checkpoint();
        this.vfx.spawnText(W / 2, 146, 'ĐÃ NHẬN CƯỜNG HÓA!', '#ffe066', 18, true, 1.0, true);
        if (this.g.checkpoint) {
          this.g.checkpoint.runBoons = this.g.runBoons.slice();
          saveCheckpointData(this.g.checkpoint);
          this.progress = loadProgress();
        }
      }
    });
  }

  private async syncAccountAndEnterMenu() {
    this.loginScreen.showLoading('Đang kết nối server...', 0.25);
    const res = await fetchMeResult();
    if (!res.ok) {
      if (res.reason === 'not_configured') {
        this.loginScreen.hide();
        this.enterMenu();
        return;
      }
      if (res.reason === 'unauthorized') {
        clearSessionToken();
        this.loginScreen.showLogin('Phiên đăng nhập hết hạn. Đăng nhập lại.');
        return;
      }
      const msg = res.reason === 'network'
        ? 'Không kết nối được server. Kiểm tra mạng hoặc CORS.'
        : `Server lỗi (${res.status ?? 'unknown'}). Thử lại sau.`;
      this.loginScreen.showError(msg);
      return;
    }
    this.loginScreen.showLoading('Đang cập nhật tài khoản về máy...', 0.72);
    this.progress = applyServerSyncAction(this.progress, {
      xu: res.profile.xu,
      starterCharacter: res.profile.starterCharacter,
      unlockedCharacters: res.profile.unlockedCharacters,
      cloudVersion: res.profile.saveVersion,
      inventory: res.profile.inventory,
    });
    this.loginScreen.showLoading('Đồng bộ hoàn tất!', 1);
    await new Promise((resolve) => setTimeout(resolve, 260));
    this.loginScreen.hide();
    this.enterMenu();
  }

  private isAnyModalOpen(): boolean {
    return Boolean(
      this.loginScreen?.visible ||
      this.forgeModal?.visible ||
        this.skillModal?.visible ||
        this.codexModal?.visible ||
        this.boonModal?.visible ||
        this.stageResultsModal?.visible ||
        this.storyDialogue?.visible ||
        this.audioMixer?.visible ||
        this.pickerContainer?.visible || this.artGallery?.visible || this.equipmentOverlay?.visible
    );
  }

  private setTextDensity(obj: Phaser.GameObjects.GameObject) {
    if (obj instanceof Phaser.GameObjects.Text) obj.setResolution(2);
    if (obj instanceof Phaser.GameObjects.Container) {
      for (const child of obj.list) this.setTextDensity(child);
    }
  }

  private resizeViewport() {
    const { width: screenWidth, height: screenHeight } = this.scale.parentSize;
    if (!screenWidth || !screenHeight) return;
    const safeArea = document.getElementById('safe-area');
    const safe = safeArea ? window.getComputedStyle(safeArea) : null;
    const view = gameViewport(screenWidth, screenHeight, {
      left: parseFloat(safe?.paddingLeft ?? '') || 0,
      right: parseFloat(safe?.paddingRight ?? '') || 0,
      top: parseFloat(safe?.paddingTop ?? '') || 0,
      bottom: parseFloat(safe?.paddingBottom ?? '') || 0,
    });
    const pixels = renderViewport(view, window.devicePixelRatio, this.progress.hudSettings.lowFx || this.reducedResolution);
    const gameSize = this.scale.gameSize;
    if (gameSize.width !== pixels.width || gameSize.height !== pixels.height) {
      this.scale.setGameSize(pixels.width, pixels.height);
    }

    this.uiCamera.setViewport(0, 0, pixels.width, pixels.height)
      .setZoom(pixels.resolution).setScroll(-view.x, -view.y);
    this.vfx.setViewport(this.cameras.main, view, pixels);
    const centerX = view.width / 2 - view.x;
    const centerY = view.height / 2 - view.y;
    const artScale = Math.max(view.width / this.menuBackdrop.width, view.height / this.menuBackdrop.height);
    this.menuBackdrop.setScale(artScale).setPosition(centerX, view.height - view.y);
    this.titleShade.setPosition(centerX, centerY).setSize(view.width, view.height);
    const groundY = view.height - view.y - this.menuBackdrop.displayHeight * 0.128;
    this.titleHero.setPosition(view.portrait ? centerX : centerX - 167,
      view.portrait ? groundY : Math.min(398, groundY));
    this.titleHeroHeight = view.portrait ? 252 : 164;
    this.titleActions.setScale(view.portrait ? 1.9 : 1)
      .setPosition(view.portrait ? centerX : centerX + 180, centerY + (view.portrait ? -130 : 6));
    this.lobby.resize(view);
    this.endingVista.resize(centerX, centerY, view.width, view.height);
    for (const container of [this.forgeModal.container, this.skillModal.container, this.codexModal.container,
      this.boonModal.container, this.stageResultsModal.container, this.storyDialogue.container, this.audioMixer.container, this.pickerContainer, this.equipmentOverlay]) {
      const dim = container.first as Phaser.GameObjects.Rectangle;
      dim.setPosition(centerX, centerY).setSize(view.width, view.height);
    }
    this.respawnVeil.setPosition(centerX, centerY).setSize(view.width, view.height);
  }

  private inputPoint(pointer: Phaser.Input.Pointer) {
    return this.uiCamera.getWorldPoint(pointer.x, pointer.y, this.uiPointer);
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
    const base = { fontFamily: FONT, stroke: '#090912' };

    this.pHpTxt = this.add
      .text(24, 14, '', { ...base, fontSize: '16px', fontStyle: 'bold', color: '#f8f0dc', strokeThickness: 3 })
      .setDepth(52)
      ;

    this.pGuardTxt = this.add
      .text(24, 41, '', { ...base, fontSize: '15px', fontStyle: 'bold', color: '#a5f3fc', strokeThickness: 3 })
      .setDepth(52)
      ;

    this.pChargeTxt = this.add
      .text(76, 57, '', { ...base, fontSize: '12px', fontStyle: 'bold', color: '#ffe066', strokeThickness: 2, wordWrap: { width: 126 } })
      .setDepth(52)
      ;

    this.pMetaTxt = this.add
      .text(24, 86, '', { ...base, fontSize: '13px', fontStyle: 'bold', color: '#d8dee9', strokeThickness: 2, wordWrap: { width: 181 } })
      .setDepth(52)
      ;

    this.comboTxt = this.add
      .text(24, 132, '', { ...base, fontSize: '20px', fontStyle: 'bold', color: '#ffe066', strokeThickness: 4 })
      .setDepth(52)
      ;

    this.bossNameTxt = this.add
      .text(W / 2, 13, '', { ...base, fontSize: '16px', fontStyle: 'bold', color: '#f3dfbe', strokeThickness: 4 })
      .setOrigin(0.5, 0)
      .setDepth(52)
      ;

    this.bossSubTxt = this.add
      .text(W / 2, 46, '', { ...base, fontSize: '15px', fontStyle: 'bold', color: '#ffd43b', strokeThickness: 3 })
      .setOrigin(0.5, 0)
      .setDepth(52)
      ;

    this.statsTxt = this.add
      .text(W - 24, 15, '', { ...base, fontSize: '10.5px', fontStyle: 'bold', color: '#f3e9d2', align: 'right', strokeThickness: 3 })
      .setOrigin(1, 0)
      .setDepth(52)
      ;

    const makePill = (x: number, y: number, label: string, color: string, onClick: () => void) => {
      const t = this.add
        .text(x, y, label, {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color,
          backgroundColor: '#142129',
          padding: { x: 5, y: 5 },
        })
        .setOrigin(1, 0)
        .setDepth(54)

        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        onClick();
      });
      return t;
    };

    this.muteTxt = makePill(W - 14, 56, 'ÂM: BẬT', '#e6d8b5', () => this.toggleMute());
    this.uiBtnTxt = makePill(W - 68, 56, 'NÚT: TẮT', '#b8c4db', () => {
      this.touchUiPreference = !this.touchUiVisible;
      this.setTouchUiVisible(this.touchUiPreference);
    });
    this.mapBtnTxt = makePill(W - 140, 56, 'ẢI', '#92c8be', () => this.enterWorldMap());
    this.menuBtnTxt = makePill(W - 169, 56, 'MENU', '#ffe066', () => this.enterMenu());

    this.hintTxt = this.add
      .text(W / 2, H - 18, '', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#cfd6e6',
        stroke: '#090912',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(52)
      ;

    this.tipTxt = this.add
      .text(W / 2, 124, '', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        backgroundColor: '#0b1420ee',
        padding: { x: 10, y: 5 },
        stroke: '#090912',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(58)

      .setVisible(false);

    // Training Room compact strip
    this.trainingStrip = this.add.container(0, 0).setDepth(57).setVisible(false);
    const makeTrBtn = (x: number, y: number, label: string, color: string, onClick: () => void) => {
      const t = this.add
        .text(x, y, label, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color,
          backgroundColor: '#13252f',
          padding: { x: 8, y: 4 },
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        onClick();
      });
      return t;
    };
    this.trainingDummyBtn = makeTrBtn(292, 82, 'Bù nhìn: Đứng', '#63e6be', () => {
      const order: TrainingDummyMode[] = ['idle', 'attack', 'unblockable'];
      const cur = order.indexOf(this.g.trainingMode);
      this.g.trainingMode = order[(cur + 1) % order.length];
      this.trainingDummyBtn.setText(
        this.g.trainingMode === 'idle'
          ? 'Bù nhìn: Đứng'
          : this.g.trainingMode === 'attack'
            ? 'Bù nhìn: Đánh'
            : 'Bù nhìn: Đỏ'
      );
    });
    const fillChargeBtn = makeTrBtn(406, 82, 'Nạp 3/3', '#ffe066', () => {
      this.g.p.charge = 3;
      this.g.p.skill1Cd = 0;
      this.g.p.skill2Cd = 0;
      this.g.p.hp = this.g.p.maxHp;
      this.g.p.guard = this.g.p.maxGuard;
    });
    const cycleWepBtn = makeTrBtn(498, 82, 'Đổi vũ khí', '#74c0fc', () => {
      const idx = WEAPON_LIST.findIndex((w) => w.id === this.g.weaponId);
      const next = WEAPON_LIST[(idx + 1) % WEAPON_LIST.length].id;
      this.selectedWeapon = next;
      setWeaponInRun(
        this.g,
        next,
        this.progress.weaponLevels[next] ?? 0,
        this.progress.weaponMastery[next] ?? 0,
        this.progress.equippedRunes[next] ?? null,
        this.progress.weaponBranches[next],
      );
    });
    this.trainingStatsTxt = this.add
      .text(400, 102, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#a5f3fc', stroke: '#090912', strokeThickness: 3 })
      .setOrigin(0.5);
    this.trainingStrip.add([this.trainingDummyBtn, fillChargeBtn, cycleWepBtn, this.trainingStatsTxt]);

    this.bannerBg = this.add
      .rectangle(W / 2, 190, 496, 152, 0x0b0e1a, 0.92)
      .setDepth(60)

      .setVisible(false);
    this.bannerBorder = this.add.graphics().setDepth(61).setVisible(false);
    this.bannerTitle = this.add
      .text(W / 2, 146, '', {
        ...base,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffe066',
        align: 'center',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(62)

      .setVisible(false);
    this.bannerSub = this.add
      .text(W / 2, 206, '', {
        ...base,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#f3e9d2',
        align: 'center',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(62)

      .setVisible(false);
  }

  private buildMenu() {
    this.menuBackdrop = this.add.image(W / 2, H, 'moon-shrine').setOrigin(0.5, 1).setDepth(45);
    this.menuContainer = this.add.container(0, 0).setDepth(70);
    this.titleActions = this.add.container(580, 231);
    this.titleShade = this.add.rectangle(W / 2, H / 2, W, H, 0x05090f, 0.22);
    this.titleHero = this.add.sprite(233, 375, ATLAS_KEY, 'p_knight_sword_idle0');
    this.titleWeapon = this.add.image(0, 0, 'held-sword');
    this.menuContainer.add([this.titleShade, this.titleHero, this.titleWeapon, this.titleActions]);

    const text = (x: number, y: number, value: string, size: number, color = '#eee2cc', bold = false) =>
      this.add.text(x, y, value, { fontFamily: FONT, fontSize: Math.round(size * 1.36) + 'px', color, fontStyle: bold ? 'bold' : '' });
    const button = (x: number, y: number, w: number, h: number, fill: number, rim: number, click: () => void) => {
      const bg = this.add.rectangle(x, y, w, h, fill, 0.94).setStrokeStyle(1, rim).setInteractive({ useHandCursor: true });
      bg.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        click();
      });
      return bg;
    };

    const title = text(0, -107, 'MỘT KIẾM', 51, '#f7e5c3', true).setOrigin(0.5)
      .setShadow(0, 3, '#090e12', 4, false, true);
    const rule = this.add.graphics();
    rule.lineStyle(1, 0xd7ac73, 0.72).lineBetween(-93, -55, -13, -55).lineBetween(13, -55, 93, -55);
    rule.fillStyle(0xe7bd84).fillPoints([{ x: -5, y: -55 }, { x: 0, y: -60 }, { x: 5, y: -55 }, { x: 0, y: -50 }], true);
    this.menuMapBg = button(0, -1, 244, 48, 0xd8ac75, 0xffda9e, () => this.enterLobby());
    this.menuMapTxt = text(0, -1, 'VÀO LÀNG', 16, '#1c1712', true).setOrigin(0.5);
    this.menuContinueBg = button(0, -1, 244, 48, 0xd8ac75, 0xffda9e, () => this.resumeFromTitle());
    this.menuContinueTxt = text(0, -1, 'TIẾP TỤC', 16, '#1c1712', true).setOrigin(0.5);
    this.titleSettings = this.add.container(0, 91);
    const settings = button(0, 0, 132, 38, 0x111923, 0x786a55, () => this.codexModal.show('settings', true));
    settings.on('pointerover', () => settings.setStrokeStyle(1, 0xe7bd84));
    settings.on('pointerout', () => settings.setStrokeStyle(1, 0x786a55));
    this.titleSettings.add([settings, text(0, 0, 'Cài đặt', 12, '#ecddc2', true).setOrigin(0.5)]);
    this.titleActions.add([title, rule, this.menuMapBg, this.menuMapTxt, this.menuContinueBg, this.menuContinueTxt, this.titleSettings]);

    this.equipmentOverlay = this.add.container(0, 0).setDepth(82).setVisible(false);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x05090f, 0.82).setInteractive();
    dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => event.stopPropagation());
    this.menuEquipment = this.add.container(0, 0);
    this.equipmentOverlay.add([dim, this.menuEquipment]);
    const add = (...items: Phaser.GameObjects.GameObject[]) => this.menuEquipment.add(items);
    const preview = this.add.graphics();
    this.drawPanelFrame(preview, 32, 24, 372, 402, 0x5c5347, 0xc29b65);
    preview.fillStyle(0xc29b65, 0.25).fillEllipse(217, 343, 180, 12);
    this.menuHero = this.add.sprite(217, 343, ATLAS_KEY, 'p_knight_sword_idle0')
      .setOrigin(0.5, 0.94).setScale(PLAYER_SCALE * 2.28);
    this.previewWeapon = this.add.image(217, 343, 'held-sword');
    this.menuFx = this.add.image(0, 0, 'sword-slash', 0).setVisible(false);
    const back = button(104, 54, 110, 32, 0x25323a, 0x786a55, () => this.closeEquipment());
    add(preview, this.menuHero, this.previewWeapon, this.menuFx, back, text(104, 54, '‹  VỀ LÀNG', 10, '#eee2cc', true).setOrigin(0.5));

    const panel = this.add.graphics();
    this.drawPanelFrame(panel, 419, 24, 349, 402, 0x5c5347, 0xc29b65);
    panel.fillStyle(0x303a3c).fillRect(441, 74, 305, 1).fillRect(441, 146, 305, 1);
    add(panel, text(441, 41, 'Trang bị', 22, '#f5e3ba', true));
    const inventory = button(700, 53, 90, 30, 0x27343b, 0xc29b65, () => this.artGallery.show());
    add(inventory, text(700, 53, 'KHO ĐỒ', 12, '#ead5aa', true).setOrigin(0.5));
    add(text(441, 82, 'NHÂN VẬT', 10, '#bca17b', true).setLetterSpacing(1));
    this.menuSkinName = text(441, 98, '', 17, '#f4ead9', true);
    this.menuSkinDesc = text(441, 130, '', 11, '#c6d8d1').setInteractive({ useHandCursor: true });
    this.menuSkinDesc.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      if (isCharacterUnlocked(this.progress, this.selectedSkin)) return;
      const next = unlockCharacterWithXuAction(this.progress, this.selectedSkin);
      if (next) {
        this.progress = next;
        this.sfx.checkpoint();
        void unlockCharacterOnline(this.selectedSkin).then((res) => {
          if (!res?.ok) return;
          this.progress = applyServerSyncAction(this.progress, {
            xu: res.xu,
            unlockedCharacters: res.unlockedCharacters,
          });
          this.refreshMenu();
        });
      } else {
        this.sfx.uiClick();
      }
      this.refreshMenu();
    });
    add(this.menuSkinName, this.menuSkinDesc);

    const skinPrev = button(676, 110, 40, 36, 0x17262b, 0x50605d, () => this.cycleSkin(-1));
    const skinNext = button(722, 110, 40, 36, 0x17262b, 0x50605d, () => this.cycleSkin(1));
    add(skinPrev, skinNext,
      text(676, 109, '‹', 24, '#ead5aa', true).setOrigin(0.5),
      text(722, 109, '›', 24, '#ead5aa', true).setOrigin(0.5));

    add(text(441, 151, 'VŨ KHÍ', 10, '#d1b686', true).setLetterSpacing(1));
    WEAPON_LIST.forEach((weapon, index) => {
      const firstRow = index < 4;
      const col = firstRow ? index : index - 4;
      const cardW = firstRow ? 72 : 94;
      const x = firstRow ? 477 + col * 77 : 488 + col * 105;
      const y = firstRow ? 190 : 244;
      const bg = button(x, y, cardW, 49, 0x111e23, 0x415352, () => {
        this.selectedWeapon = weapon.id;
        if (!this.progress.unlockedWeapons.includes(weapon.id)) {
          this.forgeModal.show();
          return;
        }
        this.menuComboTime = 0;
        this.refreshMenu();
      });
      const icon = this.makeWeaponCardIcon(x, y - 7, weapon.id, index, firstRow ? 52 : 64, firstRow ? 32 : 36);
      const label = text(x, y + 15, weapon.name.replace('Liềm Hắc Nguyệt', 'Liềm'), firstRow ? 8.5 : 9.5, '#b9c8c0', true).setOrigin(0.5);
      const rank = text(x + cardW / 2 - 4, y - 22, '', 9, '#ecd4a1', true).setOrigin(1, 0);
      this.menuWeaponCards.push({ id: weapon.id, bg, title: label, icon, rank });
      add(bg, icon, label, rank);
    });

    for (const [x, route, name] of [
      [517, 'standard', 'CHÉM TẠI CHỖ'],
      [669, 'advance', 'TIẾN + CHÉM'],
    ] as const) {
      const bg = button(x, 283, 145, 20, 0x19292c, 0x59706c, () => {
        this.menuComboRoute = route;
        this.menuComboTime = 0;
        this.refreshMenu();
      });
      const label = text(x, 283, name, 10, '#dae4d6', true).setOrigin(0.5);
      this.menuComboTabs.push({ route, bg, label });
      add(bg, label);
    }

    this.menuWeaponDetail = text(593, 153, '', 8.5, '#bed4ca').setOrigin(0, 0).setX(561);
    add(this.menuWeaponDetail);
    for (let index = 0; index < 3; index++) {
      const stepLabel = text(489 + index * 104, 308, '', 10.5, '#f0e5cc').setOrigin(0.5);
      this.menuComboSteps.push(stepLabel);
      add(stepLabel);
    }
    this.menuComboHint = text(593, 325, '', 9, '#9ebbb0').setOrigin(0.5);
    add(this.menuComboHint);

  }

  private closeEquipment() {
    this.menuComboTime = -1;
    this.menuFx.setVisible(false);
    this.equipmentOverlay.setVisible(false);
  }

  private resumeFromTitle() {
    const chronicle = this.progress.chronicleCheckpoint;
    const checkpoint = chronicle ?? this.progress.checkpoint;
    if (checkpoint) this.startMatch(checkpoint.stageIndex, true, chronicle ? 'chronicle' : checkpoint.mode ?? 'story');
    else this.enterLobby();
  }

  private buildWorldMap() {
    this.mapContainer = this.add.container(0, 0).setDepth(72).setVisible(false);
    this.mapScrollContainer = this.add.container(0, 0);
    const mapTexture = 'world-map';
    if (!this.textures.exists(mapTexture)) {
      const art = new Phaser.GameObjects.Graphics(this);
      this.drawWorldMapArt(art);
      art.generateTexture(mapTexture, MAP_WORLD_W, H);
      art.destroy();
    }
    this.mapScrollContainer.add(this.add.image(0, 0, mapTexture).setOrigin(0));

    // Create 6 interactive stage nodes along the golden route
    STORY_STAGES.forEach((st, idx) => {
      const pos = MAP_NODE_POS[idx];
      const ring = this.add.circle(pos.x, pos.y, 26, 0x090d1a, 0.45).setStrokeStyle(2.5, 0xe6c87a, 0.85);
      const core = this.add
        .circle(pos.x, pos.y, 19, 0x1a223a, 1)
        .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(st.themeColor).color, 1)
        .setInteractive({ useHandCursor: true });
      const numTxt = this.add
        .text(pos.x, pos.y, String(idx + 1), {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090912',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const labelTxt = this.add
        .text(pos.x, pos.y + 34, st.name, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f3e9d2',
          stroke: '#090912',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      const metaTxt = this.add
        .text(pos.x, pos.y + 49, '', {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffe066',
          stroke: '#090912',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      core.on('pointerup', () => {
        if (this.mapDragMoved) return;
        this.selectedStage = idx;
        this.refreshWorldMap();
      });

      this.mapNodes.push({ idx, ring, core, numTxt, metaTxt, labelTxt });
      this.mapScrollContainer.add([ring, core, numTxt, labelTxt, metaTxt]);
    });

    this.mapHeroSprite = this.add
      .sprite(MAP_NODE_POS[0].x, MAP_NODE_POS[0].y - 16, ATLAS_KEY, 'p_knight_sword_idle0')
      .setOrigin(0.5, 0.94)
      .setScale(PLAYER_SCALE * 0.85);
    this.mapScrollContainer.add(this.mapHeroSprite);
    this.mapContainer.add(this.mapScrollContainer);

    // Drag / scroll arrows for mobile horizontal map
    const dragZone = this.add
      .rectangle(W / 2, 190, W, 240, 0x000000, 0)
      .setInteractive();
    dragZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.mapDragActive = true;
      this.mapDragPointerId = p.id;
      this.mapDragStartX = this.inputPoint(p).x;
      this.mapDragScrollStart = this.mapScrollX;
      this.mapDragMoved = false;
    });
    this.mapContainer.addAt(dragZone, 0);

    const arrowL = this.add
      .text(16, 190, '◀', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#ffe066',
        backgroundColor: '#0b0e1add',
        padding: { x: 6, y: 7 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const arrowR = this.add
      .text(W - 16, 190, '▶', {
        fontFamily: FONT,
        fontSize: '15px',
        color: '#ffe066',
        backgroundColor: '#0b0e1add',
        padding: { x: 6, y: 7 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    arrowL.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.mapScrollX = Math.max(0, this.mapScrollX - 240);
    });
    arrowR.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.mapScrollX = Math.min(MAP_WORLD_W - W, this.mapScrollX + 240);
    });

    // Top Map Bar
    const topBar = this.add.rectangle(W / 2, 26, W, 52, 0x070a14, 0.86);
    const mapTitle = this.add
      .text(20, 26, `BẢN ĐỒ • ${STORY_STAGES.length} ẢI`, {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);

    const makeMapPill = (x: number, label: string, color: string, onClick: () => void) => {
      const t = this.add
        .text(x, 26, label, {
          fontFamily: FONT,
          fontSize: '16px',
          fontStyle: 'bold',
          color,
          backgroundColor: '#1a233d',
          padding: { x: 10, y: 6 },
        })
        .setOrigin(1, 0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        onClick();
      });
      return t;
    };

    this.mapMuteTxt = makeMapPill(W - 14, 'ÂM: BẬT', '#e6d8b5', () => this.toggleMute());
    const backMenu = makeMapPill(W - 88, 'SẢNH', '#ffe066', () => this.enterLobby());
    const openCodex = makeMapPill(W - 148, 'HỒ SƠ', '#e599f7', () => this.codexModal.show('bosses'));
    const openSkills = makeMapPill(W - 210, 'VÕ HỌC', '#66d9e8', () => this.skillModal.show());
    const openForge = makeMapPill(W - 278, 'LÒ RÈN', '#ffd43b', () => this.forgeModal.show());
    const openPicker = makeMapPill(W - 344, 'ĐỔI TƯỚNG', '#5ef2ff', () => {
      this.refreshQuickPicker();
      this.pickerContainer.setVisible(true);
    });

    // Bottom Stage Info Card
    const cardBg = this.add
      .rectangle(W / 2, 376, 720, 114, 0x0a0d19, 0.92)
      .setStrokeStyle(2, 0xe6c87a, 0.85);
    this.mapCardTitle = this.add
      .text(62, 338, '', { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffe066' })
      .setOrigin(0, 0.5);
    this.mapCardSub = this.add
      .text(62, 366, '', { fontFamily: FONT, fontSize: '11.5px', color: '#dbe4f5' })
      .setOrigin(0, 0.5);
    this.mapCardRecord = this.add
      .text(62, 396, '', { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#a5f3fc' })
      .setOrigin(0, 0.5);

    this.mapPlayBg = this.add
      .rectangle(W - 130, 376, 152, 48, 0x8a1c24, 0.96)
      .setStrokeStyle(2.5, 0xffe066, 1)
      .setInteractive({ useHandCursor: true });
    this.mapPlayTxt = this.add
      .text(W - 130, 376, 'VÀO ẢI', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.mapPlayBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      if (this.selectedStage <= unlockIndex(this.progress.chronicle)) this.startMatch(this.selectedStage, false, 'chronicle');
    });

    this.mapContBg = this.add
      .rectangle(W - 294, 376, 146, 44, 0x103845, 0.96)
      .setStrokeStyle(2, 0x5ef2ff, 1)
      .setInteractive({ useHandCursor: true });
    this.mapContTxt = this.add
      .text(W - 294, 376, 'TIẾP TỤC', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#5ef2ff',
        stroke: '#090912',
        strokeThickness: 3,
      })
      .setOrigin(0.5);
    this.mapContBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      const cp = this.progress.chronicleCheckpoint;
      if (cp) this.startMatch(cp.stageIndex, true, 'chronicle');
    });

    this.mapContainer.add([
      arrowL,
      arrowR,
      topBar,
      mapTitle,
      this.mapMuteTxt,
      backMenu,
      openCodex,
      openSkills,
      openForge,
      openPicker,
      cardBg,
      this.mapCardTitle,
      this.mapCardSub,
      this.mapCardRecord,
      this.mapPlayBg,
      this.mapPlayTxt,
      this.mapContBg,
      this.mapContTxt,
    ]);
  }

  private drawWorldMapArt(g: Phaser.GameObjects.Graphics) {
    const skies = [0x0f1a2d, 0x12262a, 0x262018, 0x260d0a, 0x140821];
    const hills = [0x182b44, 0x29484a, 0x56432a, 0x45160f, 0x290e3d];
    const ground = [0x101e2c, 0x183331, 0x2e221f, 0x30120d, 0x11061c];
    for (let region = 0; region < skies.length; region++) {
      const x = region * MAP_REGION_WIDTH;
      g.fillStyle(skies[region]).fillRect(x, 0, MAP_REGION_WIDTH, H);
      g.fillStyle(hills[region]).fillRect(x, 125, MAP_REGION_WIDTH, 205);
      g.fillStyle([0xeef5fc, 0x9fdbcf, 0xffe5bb, 0xff7935, 0xc894ef][region], 0.6)
        .fillCircle(x + 188, 98, region === 1 ? 58 : 32);
      for (let offset = 0; offset < MAP_REGION_WIDTH; offset += 48) {
        const left = x + offset;
        const right = Math.min(x + MAP_REGION_WIDTH, left + 63);
        const peak = 158 + offset % 71;
        if (region === 2 || region === 4) {
          g.fillStyle(ground[region]).fillRect(left + 12, peak, Math.min(23, right - left - 12), 320 - peak);
        } else {
          g.fillStyle(ground[region]).fillTriangle(left, 320, left + 22, peak, right, 320);
          if (region === 1) g.fillStyle(0x639c94, 0.45).fillRect(left + 3, 239 + offset % 45, 32, 2);
        }
      }
    }

    // Terrain ground band
    g.fillStyle(0x0b0d17).fillRect(0, 310, MAP_WORLD_W, 140);
    g.fillStyle(0x3b4d66, 0.35).fillRect(0, 310, MAP_WORLD_W, 3);

    // Golden dashed route connecting nodes 0 -> 5
    for (let i = 0; i < MAP_NODE_POS.length - 1; i++) {
      const a = MAP_NODE_POS[i];
      const b = MAP_NODE_POS[i + 1];
      const steps = 14;
      for (let s = 0; s < steps; s += 2) {
        const u0 = s / steps;
        const u1 = Math.min(1, (s + 1) / steps);
        const x0 = a.x + (b.x - a.x) * u0;
        const y0 = a.y + (b.y - a.y) * u0 - Math.sin(u0 * Math.PI) * 18;
        const x1 = a.x + (b.x - a.x) * u1;
        const y1 = a.y + (b.y - a.y) * u1 - Math.sin(u1 * Math.PI) * 18;
        g.lineStyle(4, 0xe6c87a, 0.72).lineBetween(x0, y0, x1, y1);
      }
    }
  }

  private buildQuickPicker() {
    this.pickerContainer = this.add.container(0, 0).setDepth(82).setVisible(false);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x05060c, 0.74).setInteractive();
    const card = this.add
      .rectangle(W / 2, H / 2, 580, 342, 0x0c1020, 0.97)
      .setStrokeStyle(2, 0xe6c87a, 0.95);
    const heading = this.add
      .text(W / 2, 76, 'ĐỔI NHÂN VẬT & VŨ KHÍ', {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffe066',
      })
      .setOrigin(0.5);

    this.pickerHeroSprite = this.add
      .sprite(W / 2 - 196, 206, ATLAS_KEY, 'p_knight_sword_idle0')
      .setOrigin(0.5, 0.94)
      .setScale(PLAYER_SCALE * 1.15);

    const prevBtn = this.add
      .text(W / 2 - 52, 130, '◀', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#ffe066',
        backgroundColor: '#1a223a',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    const nextBtn = this.add
      .text(W / 2 + 216, 130, '▶', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#ffe066',
        backgroundColor: '#1a223a',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.pickerSkinName = this.add
      .text(W / 2 + 82, 124, '', { fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    this.pickerSkinDesc = this.add
      .text(W / 2 + 82, 146, '', { fontFamily: FONT, fontSize: '15px', color: '#a5f3fc' })
      .setOrigin(0.5);

    prevBtn.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.cycleSkin(-1);
      this.refreshQuickPicker();
      this.refreshWorldMap();
    });
    nextBtn.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.cycleSkin(1);
      this.refreshQuickPicker();
      this.refreshWorldMap();
    });

    this.pickerWeapon = this.add.image(0, 0, 'held-sword');
    this.pickerContainer.add([dim, card, heading, this.pickerHeroSprite, this.pickerWeapon, prevBtn, nextBtn, this.pickerSkinName, this.pickerSkinDesc]);

    WEAPON_LIST.forEach((w, idx) => {
      const row = idx < 4 ? 0 : 1;
      const col = idx < 4 ? idx : idx - 4;
      const cardW = row === 0 ? 90 : 116;
      const wx = row === 0 ? 342 + col * 96 : 358 + col * 128;
      const wy = row === 0 ? 204 : 266;
      const bg = this.add
        .rectangle(wx, wy, cardW, 50, 0x161e33, 0.94)
        .setStrokeStyle(2, 0x4b5b7e, 0.85)
        .setInteractive({ useHandCursor: true });
      const icon = this.makeWeaponCardIcon(wx, wy - 7, w.id, idx, row === 0 ? 44 : 50, row === 0 ? 28 : 32);
      const wt = this.add
        .text(wx, wy + 15, this.shortWeaponName(w.id), { fontFamily: FONT, fontSize: row === 0 ? '11px' : '12px', fontStyle: 'bold', color: w.accentHex })
        .setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        if (this.progress.unlockedWeapons.indexOf(w.id) === -1) {
          this.selectedWeapon = w.id;
          this.pickerContainer.setVisible(false);
          this.forgeModal.show();
          return;
        }
        this.selectedWeapon = w.id;
        this.refreshQuickPicker();
        this.refreshWorldMap();
      });
      this.pickerWeaponCards.push({ id: w.id, bg, title: wt });
      this.pickerContainer.add([bg, icon, wt]);
    });

    const closeBg = this.add
      .rectangle(W / 2, 344, 156, 36, 0x1b5e43, 0.96)
      .setStrokeStyle(2, 0x8ce99a, 1)
      .setInteractive({ useHandCursor: true });
    const closeTxt = this.add
      .text(W / 2, 344, 'XÁC NHẬN', { fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5);
    closeBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.pickerContainer.setVisible(false);
      if (this.choosingStarter) {
        this.choosingStarter = false;
        const next = lockStarterCharacterAction(this.progress, this.selectedSkin);
        if (next) {
          this.progress = next;
          void lockStarterOnline(this.selectedSkin);
        }
        this.enterLobby();
      }
    });
    this.pickerContainer.add([closeBg, closeTxt]);
  }

  private refreshQuickPicker() {
    const skin = SKINS[this.selectedSkin];
    const unlockedChar = isCharacterUnlocked(this.progress, this.selectedSkin);
    this.pickerSkinName.setText(unlockedChar ? skin.name : `🔒 ${skin.name}`);
    this.pickerSkinDesc.setText(
      unlockedChar
        ? `${skin.passiveDesc} · ${this.progress.xu.toLocaleString('vi-VN')} Xu`
        : `Mở bằng ${CHARACTER_UNLOCK_XU.toLocaleString('vi-VN')} Xu (có ${this.progress.xu.toLocaleString('vi-VN')} Xu)`,
    );
    showActorArt(this.pickerHeroSprite, `rig-${this.selectedSkin}`, 76);
    this.pickerHeroSprite.setAlpha(unlockedChar ? 1 : 0.45);
    const weapon = this.progress.unlockedWeapons.includes(this.selectedWeapon) ? this.selectedWeapon : 'sword';
    placeHeldWeapon(this.pickerWeapon, this.pickerHeroSprite, this.selectedSkin, weapon);
    for (const c of this.pickerWeaponCards) {
      const unlocked = this.progress.unlockedWeapons.indexOf(c.id) !== -1;
      const active = c.id === this.selectedWeapon;
      const w = WEAPONS[c.id];
      c.bg.setFillStyle(active ? 0x243356 : unlocked ? 0x12182a : 0x1c141c, 0.95);
      c.bg.setStrokeStyle(active ? 2.5 : 1.5, active ? 0xffe066 : unlocked ? 0x4b5b7e : 0x6b3b4b, active ? 1 : 0.75);
      c.title.setText(unlocked ? `${this.shortWeaponName(c.id)}${this.progress.weaponLevels[c.id] ? ' +' + this.progress.weaponLevels[c.id] : ''}` : `🔒 ${this.shortWeaponName(c.id)}`);
    }
  }

  private cycleSkin(delta: number) {
    const idx = SKIN_LIST.findIndex((s) => s.id === this.selectedSkin);
    const next = (idx + delta + SKIN_LIST.length) % SKIN_LIST.length;
    this.selectedSkin = SKIN_LIST[next].id;
    this.refreshMenu();
  }

  private refreshMenu() {
    const skin = SKINS[this.selectedSkin];
    const unlockedChar = isCharacterUnlocked(this.progress, this.selectedSkin);
    this.menuSkinName.setText(unlockedChar ? skin.name : `🔒 ${skin.name}`);
    this.menuSkinDesc.setText(
      unlockedChar
        ? `${skin.passiveDesc} · ${this.progress.xu.toLocaleString('vi-VN')} Xu`
        : `Chưa mở · ${CHARACTER_UNLOCK_XU.toLocaleString('vi-VN')} Xu (bạn có ${this.progress.xu.toLocaleString('vi-VN')} Xu)`,
    );
    this.menuHero?.setAlpha(unlockedChar ? 1 : 0.48);

    const safeWeapon = this.progress.unlockedWeapons.indexOf(this.selectedWeapon) !== -1 ? this.selectedWeapon : 'sword';
    const selected = WEAPONS[safeWeapon];
    const eqRune = this.progress.equippedRunes[selected.id];
    const runeTxt = eqRune ? ` · ${RUNES[eqRune].name.replace('Phù Văn ', '')}` : '';
    this.menuWeaponDetail.setText(`Lực ${selected.comboDmg.join(' / ')}${runeTxt}`);
    const chain = comboChain(selected.id, this.menuComboRoute);
    for (const [index, step] of this.menuComboSteps.entries()) {
      step.setText(`${index + 1}. ${chain[index].name}`);
      step.setScale(Math.min(1, 98 / step.width));
    }
    for (const tab of this.menuComboTabs) {
      const active = tab.route === this.menuComboRoute;
      tab.bg.setFillStyle(active ? 0x31433c : 0x15242a).setStrokeStyle(1, active ? 0xe2ba77 : 0x485d57);
      tab.label.setColor(active ? '#ffe0a0' : '#b8c9c3');
    }
    this.menuComboHint.setText(this.menuComboRoute === 'standard'
      ? 'Chạm tab để diễn thử · Nhấn Chém 3 nhịp'
      : 'Nhịp đầu giữ hướng về địch rồi nhấn Chém');
    for (const card of this.menuWeaponCards) {
      const unlocked = this.progress.unlockedWeapons.indexOf(card.id) !== -1;
      const active = card.id === selected.id;
      const clv = this.progress.weaponLevels[card.id] ?? 0;
      card.bg.setFillStyle(active ? 0x283331 : unlocked ? 0x111e23 : 0x1c141c);
      card.bg.setStrokeStyle(active ? 2 : 1, active ? 0xe0bb80 : unlocked ? 0x415352 : 0x6b3b4b);
      card.icon.setAlpha(unlocked ? 1 : 0.54);
      card.rank.setText(unlocked ? (clv ? '+' + clv : '') : '🔒');
      card.title
        .setText(this.shortWeaponName(card.id))
        .setColor(active ? '#fde5ba' : unlocked ? '#b9c8c0' : '#a88c95');
    }

    const cp = this.progress.chronicleCheckpoint ?? this.progress.checkpoint;
    const hasCp = Boolean(cp);
    this.titleSettings.setY(hasCp ? 99 : 60);
    this.menuContinueBg.setVisible(hasCp);
    this.menuContinueTxt.setVisible(hasCp);
    if (cp) this.menuContinueTxt.setText(`TIẾP TỤC ẢI ${cp.stageIndex + 1}`);
    this.menuMapBg.setY(hasCp ? 49 : -1).setDisplaySize(244, hasCp ? 36 : 48)
      .setFillStyle(hasCp ? 0x111923 : 0xd8ac75).setStrokeStyle(1, hasCp ? 0x786a55 : 0xffda9e);
    this.menuMapTxt.setY(hasCp ? 49 : -1).setColor(hasCp ? '#ecddc2' : '#1c1712');
  }

  private refreshWorldMap() {
    this.progress = loadProgress();
    const story = this.progress.chronicle;
    const unlocked = unlockIndex(story);
    this.mapNodes.forEach((n) => {
      const isUnlocked = n.idx <= unlocked;
      const isSelected = n.idx === this.selectedStage;
      const stage = STORY_STAGES[n.idx];
      const cleared = story.cleared.includes(stage.id);
      n.core.setFillStyle(isUnlocked ? (cleared ? 0x1b5e43 : 0x1a2645) : 0x161822);
      n.ring.setStrokeStyle(isSelected ? 3.5 : 2, isSelected ? 0xffe066 : isUnlocked ? 0xe6c87a : 0x475069);
      n.numTxt.setText(isUnlocked ? String(n.idx + 1) : '🔒');
      n.labelTxt.setColor(isUnlocked ? '#f3e9d2' : '#cbd5e1');
      n.metaTxt.setText(cleared ? 'ĐÃ QUA' : isUnlocked ? 'MỞ' : 'KHÓA').setColor(cleared ? '#ffe066' : '#a5daca');
    });
    const pos = MAP_NODE_POS[this.selectedStage];
    const stage = STORY_STAGES[this.selectedStage];
    const chapter = storyChapter(stage.index);
    const isUnlocked = stage.index <= unlocked;
    this.mapHeroSprite.setPosition(pos.x, pos.y - 16)
      ;
    showHeroArt(this.mapHeroSprite, story.hero ?? this.selectedSkin, 30);
    this.mapScrollX = Math.max(0, Math.min(MAP_WORLD_W - W, pos.x - W / 2));
    this.mapCardTitle.setText(`Ải ${stage.index + 1} · ${stage.name}`);
    this.mapCardSub.setText(`Chương ${Math.floor(stage.index / 3) + 1} · ${chapter.name} · Cấp đề nghị ${recommendedCharacterLevel(stage.index)}`).setColor(chapter.tint);
    this.mapCardRecord.setText(isUnlocked ? (story.cleared.includes(stage.id) ? 'Đã qua · Có thể trở lại tìm ký ức' : 'Sẵn sàng xuất trận') : 'Hoàn thành ải trước để mở khóa')
      .setColor(isUnlocked ? '#a5f3fc' : '#ff8787');

    this.mapPlayBg.setFillStyle(isUnlocked ? 0x8a1c24 : 0x262936, 0.96);
    this.mapPlayBg.setStrokeStyle(2.5, isUnlocked ? 0xffe066 : 0x4b5563, 1);
    this.mapPlayTxt.setText(isUnlocked ? 'VÀO ẢI' : 'KHÓA').setColor(isUnlocked ? '#ffe066' : '#8d96a8');

    const cp = this.progress.chronicleCheckpoint;
    const showCont = Boolean(cp?.mode === 'chronicle' && cp.stageIndex === this.selectedStage && isUnlocked);
    this.mapContBg.setVisible(showCont);
    this.mapContTxt.setVisible(showCont);
  }

  private enterNavigation(mode: 'menu' | 'lobby' | 'map') {
    this.uiMode = mode;
    if (mode !== 'lobby') this.onlineLobby.disconnect();
    this.sfx.playTheme(mode === 'menu' ? 'menu' : 'village');
    this.storyPointGfx.clear();
    this.drawnStoryPoints = undefined;
    this.drewStoryTrade = false;
    this.storyCompanion.setVisible(false);
    this.storyFerry.setVisible(false);
    this.artGallery.hide();
    this.storyAction.setVisible(false);
    this.audioMixer.hide();
    this.endingVista.hide();
    this.vfx.resetCamera(this.cameras.main);
    this.progress = loadProgress();
    this.clearActiveTouches();
    this.resetBuffers();
    this.hideBanner();
    this.forgeModal.hide();
    this.skillModal.hide();
    this.codexModal.hide();
    this.boonModal.hide();
    this.stageResultsModal.hide();
    this.stageResultsQueued = false;
    this.storyDialogue.hide();
    this.vfx.clearTransient();
    this.vfx.finishTransition();
    this.menuBackdrop.setVisible(mode !== 'lobby');
    this.closeEquipment();
    this.menuContainer.setVisible(mode === 'menu');
    this.mapContainer.setVisible(mode === 'map');
    this.lobby.container.setVisible(mode === 'lobby');
    this.pickerContainer.setVisible(false);
    this.setHudVisible(false);
    this.bossSprite.setVisible(false);
    hideHeldWeapon(this.heldWeapon);
    this.hitboxGfx.clear();
    this.savepointSprite.setVisible(false);
    this.respawnVeil.setVisible(false);
    this.respawnTxt.setVisible(false);
    this.forAllEnemySprites((sp) => sp.setVisible(false));
    this.forAllProjSprites((sp) => sp.setVisible(false));
    this.forAllCloneSprites((sp) => sp.setVisible(false));
    this.forAllChestSprites((sp) => sp.setVisible(false));
    this.forAllTotemSprites((sp) => sp.setVisible(false));
    for (const tag of this.eliteTagPool) tag.setVisible(false);
    for (const sp of this.enemyAuraPool) sp.setVisible(false);
    for (const sp of this.spawnRiftPool) sp.setVisible(false);
    this.playerSprite.setVisible(false);
    this.auraGfx.clear();
    this.teleGfx.clear();
    this.platformGfx.clear();
    this.hazardGfx.clear();
  }

  private enterMenu() {
    this.enterNavigation('menu');
    this.refreshMenu();
  }

  private enterLobby() {
    if (this.uiMode === 'menu' && !this.progress.starterCharacter && !this.progress.chronicle.hero) {
      this.choosingStarter = true;
      this.refreshQuickPicker();
      this.pickerContainer.setVisible(true);
      return;
    }
    const rememberPosition = this.uiMode === 'map' && this.visitedLobby;
    this.enterNavigation('lobby');
    if (!isCharacterUnlocked(this.progress, this.selectedSkin)) {
      this.selectedSkin = this.progress.starterCharacter ?? 'knight';
    }
    const story = this.progress.chronicle;
    const { skin, weapon } = this.lobbyLoadout();
    this.lobby.open(story, rememberPosition, this.lobbyOptions(skin, weapon));
    this.actionControls.setVisible(true);
    this.onlineLobby.connect(this.onlineLobby.roomId, skin, weapon);
    this.visitedLobby = true;
    if (story.pendingChapterChoice !== null && story.cleared.includes(STORY_BEATS[story.pendingChapterChoice].id)) {
      this.finalSpeechShown = false;
      this.finishStoryScene(story.pendingChapterChoice);
    } else if (reunionUnlocked(story) && !story.endings.includes('reunion')) {
      this.showEnding('reunion');
    }
  }

  private lobbyLoadout() {
    const skin = isCharacterUnlocked(this.progress, this.selectedSkin)
      ? this.selectedSkin : this.progress.starterCharacter ?? this.progress.chronicle.hero ?? 'knight';
    const weapon = this.progress.unlockedWeapons.includes(this.selectedWeapon) ? this.selectedWeapon : 'sword';
    return { skin, weapon } as const;
  }

  private lobbyOptions(skin: SkinId, weapon: WeaponId) {
    return {
      skin, weapon, unlockedSkills: this.progress.unlockedSkills,
      weaponLevel: this.progress.weaponLevels[weapon],
      masteryXp: this.progress.weaponMastery[weapon],
      equippedRune: this.progress.equippedRunes[weapon],
      weaponBranch: this.progress.weaponBranches[weapon],
      noHitstop: this.progress.hudSettings.noHitstop,
    };
  }

  private storeStory(story: StoryProgress, checkpoint?: SavedCheckpoint | null) {
    const previous = this.progress.chronicle;
    this.progress = saveChronicle(this.progress, story, checkpoint);
    if (this.uiMode === 'lobby' && story !== previous) this.lobby.refresh(story);
  }

  private talk(pages: readonly DialoguePage[], after?: () => void) {
    this.clearActiveTouches();
    this.resetBuffers();
    this.storyDialogue.open(pages.map(page => {
      const texture = V5_NPC_PORTRAITS[page.name];
      return !page.portrait && texture ? { ...page, portrait: { texture, frame: '__BASE' } } : page;
    }), after);
  }

  private villageQuest(name: string, quest: JourneyQuest, offer: string, turnIn: string, voice?: DialoguePage['voice']) {
    const story = this.progress.chronicle;
    const started = story.started.includes(quest);
    const done = story.done.includes(quest);
    const updated = completeQuest(story, quest);
    const choices: DialogueOption[] = [];
    if (!started) choices.push({ label: 'Nhận việc', choose: () => {
      this.storeStory({ ...story, started: [...story.started, quest] });
      this.sfx.checkpoint();
    } });
    else if (updated !== story) choices.push({ label: quest === 'relics' ? 'Trao di vật và thuyết phục' : 'Hoàn thành', choose: () => {
      this.storeStory(updated);
      this.sfx.checkpoint();
      this.sfx.playTheme('memory');
      this.talk([{ name, line: turnIn, voice }], () => this.sfx.playTheme('village'));
    } });
    if (choices.length) choices.push({ label: 'Để sau', choose: () => {} });
    this.talk([{ name, line: done ? turnIn : offer, voice, choices }]);
  }

  private interactInLobby(station: VillageStop) {
    if (this.uiMode !== 'lobby' || this.isAnyModalOpen()) return;
    const s = this.progress.chronicle;
    const chapters = finishedChapters(s);
    const { name } = station;
    switch (station.id) {
      case 'portal':
        this.sfx.portalOpen();
        if (this.progress.checkpoint) {
          const old = this.progress.checkpoint;
          this.talk([{ name, line: 'Từ đây có thể theo đường núi hoặc trở lại điểm lưu của chuyến đi trước.',
            choices: [{ label: 'Bản đồ 5 chương', choose: () => this.enterWorldMap() },
              { label: 'Điểm lưu chuyến trước', choose: () => this.startMatch(old.stageIndex, true, old.mode ?? 'story') }] }]);
        } else this.enterWorldMap();
        return;
      case 'training':
        this.startMatch(0, false, 'training');
        return;
      case 'skills':
        this.talk([{ name, voice: 'master', line: chapters === 0 ? OPENING_LINE : 'Làng đã có thêm ánh đèn. Khi mỏi tay, trở về sân tập.',
          portrait: { texture: 'villager-skills' },
          choices: [{ label: 'Học võ', choose: () => this.skillModal.show() },
            { label: 'Luyện tập', choose: () => this.startMatch(0, false, 'training') },
            { label: 'Rời đi', choose: () => {} }] }]);
        return;
      case 'forge': {
        const forged = forgeAncestralSword(s);
        const choices: DialogueOption[] = [{ label: 'Vào lò rèn', choose: () => this.forgeModal.show() }];
        if (forged !== s) choices.push({ label: 'Rèn Một Kiếm', choose: () => {
          this.storeStory(forged);
          this.sfx.villageSound('hammer', 0.9);
          this.talk([{ name, voice: 'smith', line: 'Đặt quặng tổ lên đe. Lần này hai ta cùng rèn.' }]);
        } });
        choices.push({ label: 'Rời đi', choose: () => {} });
        this.talk([{ name, voice: 'smith', portrait: { texture: 'villager-forge' },
          line: s.ancestralSword ? 'Kiếm đã nối bằng quặng tổ.' : s.smith === 'spare' ? 'Ta trở về để giữ lửa lò.' :
            chapters === 3 ? 'Nếu về mỏ, nhìn kỹ thứ còn sót lại trên đe.' : 'Đặt kiếm lên đe. Ta xem lưỡi trước.',
          choices }]);
        return;
      }
      case 'merchant':
      case 'man': {
        const goods = `Thuốc hồi 20 HP. Xu ${s.coins} · Thuốc ${s.tonic}/10.`;
        const line = station.id === 'man' ? (s.endings.includes('reunion') ? 'Con về rồi. Chén của con ở đây.' :
          chapters >= 5 ? 'Mẹ vẫn để sẵn một chén, mong có ngày con về.' : 'Ngồi xuống uống ngụm nước đã.') :
          chapters >= 4 ? 'Ta giữ gùi cạnh cửa. Những món trong đó phải về đúng người.' : 'Đường trên núi dài. Mang theo chút thuốc.';
        const choices: DialogueOption[] = station.id === 'merchant'
          ? [{ label: 'Mở cửa hàng', choose: () => this.artGallery.show(true) }] : [];
        if (station.id === 'merchant' && canBuyScythe(this.progress)) {
          choices.push({ label: 'Mua Liềm Hắc Nguyệt · 200.000 Xu', choose: () => { void this.buyMerchantScythe(name); } });
        }
        if (exchangeTonic(s, true) !== s) choices.push({ label: 'Mua · 4 Xu', choose: () => {
          this.storeStory(exchangeTonic(s, true));
          this.interactInLobby(station);
        } });
        if (exchangeTonic(s, false) !== s) choices.push({ label: 'Bán · 2 Xu', choose: () => {
          this.storeStory(exchangeTonic(s, false));
          this.interactInLobby(station);
        } });
        choices.push({ label: 'Rời đi', choose: () => {} });
        this.talk([{ name, voice: station.id === 'man' ? 'man' : 'default', line: `${line} ${goods}`, choices }]);
        return;
      }
      case 'qua':
      case 'guard':
        this.villageQuest(name, 'guard', `Hãy đưa đội tuần về an táng. Đã an táng ${countItems(s, 'burial')}/10.`,
          'Đội tuần đã về. Lệnh cuối của Vũ: “Đừng mở cổng.”', station.id === 'qua' ? 'qua' : 'default');
        return;
      case 'courier':
        this.villageQuest(name, 'courier', `Em đang tìm thư đi lạc. Anh giúp em nhé? Đã nhặt ${countItems(s, 'letter')}/5.`,
          'Em đã giữ đủ năm lá thư. Em sẽ chép lại chuyện của làng.', 'ti');
        return;
      case 'herbalist':
        this.villageQuest(name, 'herbalist', `Hộ tống tôi ở Bến đò, rồi mang về thảo dược ba vùng (${countItems(s, 'herb')}/3).`,
          'Sương nhớ lại nhờ những cây thuốc này.');
        return;
      case 'lai':
        this.talk([{ name, voice: 'lai', line: s.done.includes('runeTrade') ?
          'Phần ký ức gửi ở đò đã trở về.' : 'Ta đợi ở Bến đò. Mang theo một cường hóa kiếm được trong chuyến đi ấy.' }]);
        return;
      case 'shrine': {
        const outcome = s.lanterns === 'release' ?
          'Có người đã trở về. Có người vẫn chưa nhớ được tên mình.' : s.lanterns === 'keep' ?
            'Đèn còn sáng. Người nhà tôi vẫn ở trong đền.' :
            'Đèn hồn cháy ngược. Người sống yếu đi, đèn lại sáng thêm.';
        if (s.lanternCompanion && s.lanterns) {
          this.talk([
            { name, voice: 'ha', line: 'Bé Đèn là em gái tôi. Tôi đã đổi tên em để giữ những ngọn đèn.' },
            { name: 'Bé Đèn', voice: 'lantern', line: 'Em vẫn nhận ra chị.' },
            { name, voice: 'ha', line: outcome },
          ]);
        } else if (!s.lanternCompanion) {
          const pages: DialoguePage[] = [
            { name, voice: 'ha', line: 'Nếu quay lại đền, hãy cho ngọn đèn nhỏ đi cùng.' },
            { name: 'Bé Đèn', voice: 'lantern', line: 'Em còn nhớ đường tới những ngọn đèn.',
              choices: [{ label: 'Đi cùng nhau', choose: () => this.storeStory({ ...s, lanternCompanion: true }) },
                { label: 'Để sau', choose: () => {} }] },
          ];
          this.talk(pages);
        } else this.talk([{ name, voice: 'ha', line: outcome }]);
        return;
      }
      case 'den':
        this.talk([{ name, voice: 'lantern', line: s.lanternCompanion ? 'Em còn nhớ đường tới những ngọn đèn.' : 'Cho em soi đường cùng nhé?',
          choices: s.lanternCompanion ? undefined : [
            { label: 'Đi cùng nhau', choose: () => this.storeStory({ ...s, lanternCompanion: true }) },
            { label: 'Để sau', choose: () => {} },
          ] }]);
        return;
      case 'nameless':
        this.talk([{ name, voice: 'nameless', line: 'Giọng của Vực Quên' }]);
        return;
      case 'laomuc':
        this.villageQuest(name, 'paintings', `Tìm giúp ta sáu mảnh tranh trong Lò Nham (${countItems(s, 'painting')}/6).`,
          'Giờ ta có thể ghép lại khuôn mặt làng mình đã quên.');
        return;
      case 'kieu':
        this.villageQuest(name, 'relics', `Hãy trả di vật của các môn đệ (${countItems(s, 'relic')}/3).`,
          'Mỗi sáng ta phải nhắc người ấy tên mình. Ta sẽ trao lại lời hứa.', 'kieu');
        return;
      case 'codex': {
        const pages: DialoguePage[] = memoryStatus(s).map((memory, index) => ({
          name: `Bia ký ức · ${index + 1}/5`,
          line: memory.complete ? `${memory.name} đã tìm lại.` : memory.hint,
        }));
        const fragments = CHAPTER_MEMENTOS.filter((_, index) =>
          s.cleared.includes(STORY_BEATS[index === 4 ? 13 : index * 3 + 2].id));
        if (fragments.length) pages.push({ name: 'Mảnh kiếm', line: `${fragments.length}/5 · ${fragments.join(' · ')}` });
        pages.push({ name, line: chapters < 3 ? 'Những hàng dưới còn phủ rêu.' :
          `${s.lanterns === 'release' ? 'Đèn đã được thả.' : 'Còn một lựa chọn ở Chính điện.'} ${s.smith === 'spare' ? 'Lò rèn còn lửa.' : 'Còn một lựa chọn ở Miệng lò.'}` });
        if (chapters >= 4 && s.hero) pages.push({ name, line: HIDDEN_REQUIREMENT[s.hero] });
        const choices: DialogueOption[] = [{ label: 'Hồ sơ Boss & thử thách', choose: () => this.codexModal.show('bosses') }];
        if (s.endings.length) choices.push({ label: 'Vực Quên · NG+', choose: () => this.startMatch(0, false, 'chronicleNgPlus') });
        choices.push({ label: 'Rời đi', choose: () => {} });
        if (reunionUnlocked(s)) {
          choices[choices.length - 1] = { label: 'Cảnh cuối', choose: () => this.showEnding('reunion') };
        }
        pages.push({ name, line: 'Những người đã gặp còn dấu tích ở đây.', choices });
        this.talk(pages);
        return;
      }
    }
  }

  private async buyMerchantScythe(name: string) {
    if (this.scythePurchasePending) return;
    this.scythePurchasePending = true;
    try {
      let next: ProgressData | null;
      if (isOnlineConfigured() && getSessionToken()) {
        const result = await buyScytheOnline();
        const progress = loadProgress();
        next = result?.ok ? applyServerSyncAction({
          ...progress,
          unlockedWeapons: Array.from(new Set([...progress.unlockedWeapons, 'scythe' as const])),
        }, { xu: result.xu }) : null;
      } else next = buyScytheAction(this.progress);
      if (next) {
        this.progress = next;
        this.sfx.checkpoint();
        this.refreshMenu();
      }
      if (this.uiMode === 'lobby') this.talk([{ name, line: next
        ? 'Liềm Hắc Nguyệt đã vào Kho Đồ.'
        : 'Chưa mua được Liềm. Cần qua Chương 1 và đủ 200.000 Xu.' }]);
    } finally {
      this.scythePurchasePending = false;
    }
  }

  private playStageTheme() {
    if (this.g.bossActive || this.g.mode === 'bossRush') {
      const rate: Record<BossId, number> = {
        rust_knight: 0.91, sword_spirit: 1.09, red_executioner: 1.02, frost_regent: 0.96,
        lava_colossus: 0.84, shadow_king: 1.14, dark_lord: this.g.b.phaseIdx === 1 ? 0.94 : this.g.b.phaseIdx === 2 ? 1.11 : 0.88,
      };
      this.sfx.playTheme('boss', this.g.mode === 'chronicleNgPlus' ? 0.78 : rate[this.g.b.id]);
    } else if (this.g.mode === 'chronicle') this.sfx.playTheme(storyChapter(this.g.stageIndex).id);
    else this.sfx.playTheme(this.g.mode === 'training' ? 'village' : 'forest');
  }

  private showChronicleIntro() {
    const index = this.g.stageIndex;
    const beat = STORY_BEATS[index];
    if (this.boonModal.visible) return;
    if (this.g.bossActive) {
      this.showChronicleBoss();
      return;
    }
    if (this.g.segmentIndex > 0) return;
    const pages: DialoguePage[] = [];
    if (index === 0) pages.push({ name: 'Sư phụ', line: OPENING_LINE, voice: 'master' });
    if (index !== 5) pages.push({ name: beat.speaker ?? storyChapter(index).name, line: beat.intro, voice: index === 6 ? 'ha' : 'default' });
    if (beat.clue) pages.push({ name: beat.speaker ?? storyChapter(index).name, line: beat.clue });
    this.talk(pages);
  }

  private showChronicleBoss() {
    const beat = STORY_BEATS[this.g.stageIndex];
    if (!beat.quote || !beat.boss) return;
    this.talk([{ name: beat.bossName ?? '', line: beat.quote, voice: beat.boss === 'sword_spirit' ? 'suong' : 'lord',
      portrait: { texture: bossArt(beat.boss) } }]);
  }

  private showFinalRecognition(after?: () => void) {
    this.finalSpeechShown = true;
    this.talk(FINAL_RECOGNITION.map((line) => ({ name: 'Chúa Tể', line, voice: 'lord',
      portrait: { texture: bossArt('dark_lord') } })), after);
  }

  private finishStoryScene(index = this.g.stageIndex) {
    const beat = STORY_BEATS[index];
    const chapter = storyChapter(index);
    const openChoice = (name: string, line: string, choices: DialogueOption[]) =>
      this.talk([{ name, line, choices }]);
    this.sfx.playTheme('memory');
    if (index === 8) {
      openChoice('Chính điện', 'Thả đèn đưa người thân về, có người mất trí nhớ. Giữ đèn bảo toàn ký ức, người thân vẫn ở lại.', [
        { label: 'Thả đèn', choose: () => {
          this.storeStory(setLanternChoice(this.progress.chronicle, 'release'));
          this.enterLobby();
        } },
        { label: 'Giữ đèn', choose: () => {
          this.storeStory(setLanternChoice(this.progress.chronicle, 'keep'));
          this.enterLobby();
        } },
      ]);
    } else if (index === 11) {
      openChoice('Miệng lò', 'Lãng Khách biến mất cùng mảnh kiếm cuối. Bác Đe vẫn đứng cạnh lò.', [
        { label: 'Tha Bác Đe', choose: () => {
          this.storeStory(setSmithChoice(this.progress.chronicle, 'spare'));
          this.enterLobby();
        } },
        { label: 'Đuổi Bác Đe', choose: () => {
          this.storeStory(setSmithChoice(this.progress.chronicle, 'exile'));
          this.enterLobby();
        } },
      ]);
    } else if (index === 14) {
      const reveal = () => this.talk([
        { name: 'Ngai trên vực', line: 'Chúa Tể là Vũ. Anh lấy ký ức mình chặn vực và cố giữ lại khuôn mặt đứa út.' },
        { name: 'Ngai trên vực', line: 'Đứa út đã chết khi lao ra đỡ cho Vũ đêm kiếm gãy. Chuôi kiếm đã giữ ký ức về nó và nặn thành người.' },
        { name: 'Ngai trên vực', line: 'Lãng Khách bẻ kiếm vì tin Vực Quên sẽ trả lại cho anh khuôn mặt người vợ.' },
      ], () => this.offerEndings());
      if (this.finalSpeechShown) reveal();
      else this.showFinalRecognition(reveal);
    } else {
      const endings: Partial<Record<number, string>> = {
        2: 'Hiệp Sĩ Rỉ Sét đã giữ cổng mười năm theo lệnh Vũ.',
        5: 'Hồn Mặt Nạ là Sương. ' + beat.intro,
        13: 'Tử Thần Liềm là Lãng Khách. Lá thư không người nhận là thư anh viết cho vợ.',
      };
      this.talk([{ name: chapter.name, line: endings[index] ?? `Đã qua ${beat.name}. Có thể về làng và tiếp tục từ cổng.` }], () => this.enterLobby());
    }
  }

  private offerEndings() {
    const story = this.progress.chronicle;
    const choices: DialogueOption[] = [
      { label: 'Đội vương miện', choose: () => this.showEnding('crown') },
      { label: 'Nối Một Kiếm', choose: () => this.showEnding('sword') },
    ];
    if (story.hero && canChooseHidden(story)) {
      const ending = `hidden-${story.hero}` as const;
      choices.push({ label: 'Không kiếm', choose: () => this.showEnding(ending) });
    }
    this.talk([{ name: 'Ngai trên vực', line: 'Vực vẫn mở. Đoạn chuôi và vương miện ở trước mặt em.', choices }]);
  }

  private showEnding(ending: StoryEnding) {
    const next = recordEnding(this.progress.chronicle, ending);
    if (!next.endings.includes(ending)) return;
    this.storeStory(next);
    const card = ENDINGS[ending];
    const rates: Record<StoryEnding, number> = { crown: 0.88, sword: 0.94, 'hidden-knight': 1.02, 'hidden-rogue': 1.1, 'hidden-ironclad': 0.82, reunion: 1 };
    this.sfx.playTheme('ending', rates[ending]);
    this.endingVista.show(ending, next.hero ?? this.selectedSkin);
    const choices: DialogueOption[] = [{ label: 'Về làng', choose: () => this.enterLobby() }];
    this.talk([{ name: card.name, line: card.line, choices }]);
  }

  private scenePoints() {
    const s = this.progress.chronicle;
    const { stageIndex: stage, segmentIndex: segment } = this.g;
    const cache = this.pointCache;
    if (cache?.story === s && cache.stage === stage && cache.segment === segment) return cache.points;
    const points = STORY_POINTS.filter((p) => p.stage === stage && p.segment === segment &&
      !s.collected.includes(p.id) && !this.brokenLamps.has(p.id));
    this.pointCache = { story: s, stage, segment, points };
    return points;
  }

  private canTradeMemory() {
    return this.g.stageIndex === 3 && this.g.segmentIndex === 1 && this.g.runBoons.length > 0 &&
      !this.progress.chronicle.done.includes('runeTrade');
  }

  private storyInteraction(points: StoryPoint[]) {
    const near = points.find((p) => Math.abs(p.x - this.g.p.x) < 44);
    if (near) return { kind: 'point', near } as const;
    if (this.canTradeMemory() && Math.abs(this.g.p.x - 336) < 48) return { kind: 'trade' } as const;
    const s = this.progress.chronicle;
    if (this.g.stageIndex === 3 && this.g.segmentIndex === 0 && this.g.enemies.every((enemy) => enemy.hp <= 0) &&
        s.started.includes('herbalist') && !s.herbalistEscorted && this.escortX >= 660 && Math.abs(this.g.p.x - 697) < 44) return { kind: 'escort' } as const;
    if (s.tonic && this.g.p.hp < this.g.p.maxHp) return { kind: 'tonic' } as const;
  }

  private drawStoryPoints(dt: number) {
    if (this.g.mode === 'chronicle') this.updateStoryCompanion(dt);
    else if (this.storyCompanion.visible) this.storyCompanion.setVisible(false);
    if (this.g.mode !== 'chronicle' || this.g.state === 'won' || this.g.state === 'lost') {
      this.storyAction.setVisible(false);
      this.storyFerry.setVisible(false);
      if (this.drawnStoryPoints || this.drewStoryTrade) {
        this.drawnStoryPoints = undefined;
        this.drewStoryTrade = false;
        this.storyPointGfx.clear();
      }
      return;
    }
    const points = this.scenePoints();
    const gfx = this.storyPointGfx;
    const trade = this.canTradeMemory();
    this.storyFerry.setVisible(trade);
    if (points !== this.drawnStoryPoints || trade !== this.drewStoryTrade) {
      this.drawnStoryPoints = points;
      this.drewStoryTrade = trade;
      gfx.clear();
      for (const point of points) {
        const color = point.kind === 'lantern' ? 0xffc66c : point.kind === 'burial' ? 0xafd7c7 : 0xaed6ed;
        gfx.fillStyle(0x14202b, 0.94).fillRect(point.x - 8, FLOOR - 19, 16, 19);
        gfx.lineStyle(1, color, 0.9).strokeRect(point.x - 8, FLOOR - 19, 16, 19);
        gfx.fillStyle(color, 0.95).fillRect(point.x - 2, FLOOR - 15, 4, 7);
      }

    }
    const action = this.storyInteraction(points);
    const descriptions = { burial: 'An táng', lantern: 'Đèn hồn', painting: 'Nhặt mảnh tranh',
      relic: 'Nhặt di vật', letter: 'Nhặt thư', herb: 'Hái thuốc', ore: 'Nhặt quặng tổ' };
    const label = action?.kind === 'point' ? descriptions[action.near.kind] : action?.kind === 'trade' ?
      'Trả phí đò' : action?.kind === 'escort' ? 'Đưa cô hái thuốc qua bến' : action ? 'Dùng thuốc' : '';
    this.storyAction.setVisible(Boolean(label) && !this.isAnyModalOpen());
    if (label) this.setTextIfChanged(this.storyAction, `${label}  [P]`);
  }

  private updateStoryCompanion(dt: number) {
    const s = this.progress.chronicle;
    const { stageIndex, segmentIndex, p, bossActive, state } = this.g;
    const escort = stageIndex === 3 && segmentIndex === 0 && s.started.includes('herbalist') && !s.herbalistEscorted;
    const lantern = stageIndex >= 6 && stageIndex <= 8 && s.lanternCompanion;
    const rogue = stageIndex >= 3 && stageIndex <= 11 && !bossActive;
    const active = (state === 'play' || state === 'gate') && (escort || lantern || rogue);
    this.storyCompanion.setVisible(active);
    if (!active) return;
    const target = Math.max(52, p.x - 33);
    const from = this.escortX || 72;
    const pace = escort ? (Math.abs(p.x - from) <= 164 ? 120 : 0) : 240;
    if (!this.isAnyModalOpen()) this.escortX = Math.max(52, from + Phaser.Math.Clamp(target - from, -pace * dt, pace * dt));
    const x = this.escortX || from;
    const moving = Math.abs(x - from) > 0.05;
    const pose = moving ? walkPose(this.combatPoseTime) : 'idle';
    showMotionActor(this.storyCompanion,
      lantern ? V5_NPCS.den : escort ? 'villager-herbalist' : 'villager-wanderer', p.x < x ? -1 : 1, pose, lantern ? 43 : 49);
    this.storyCompanion.clearTint();
    this.storyCompanion.setAlpha(1).setPosition(x, lantern ? FLOOR - 5 + Math.sin(this.combatPoseTime * 4) * 3 : FLOOR);
  }

  // Selection hook for the inventory/picker when it becomes available.
  // Defaults to heal so the existing tonic HUD and interaction remain unchanged.
  setSelectedPotion(id: PotionId) {
    this.selectedPotion = id;
    for (const entry of this.touchBtnVisuals) if (entry.def.id === 'tonic') entry.drawKey = undefined;
  }

  private useActionTonic() {
    if (this.uiMode !== 'lobby') {
      this.drinkTonic();
      return;
    }
    const blockHeld = this.isBlockingByTouch() || this.blockTapT > 0 ||
      Boolean(this.keys && (this.keys.L.isDown || this.keys.S.isDown || this.keys.DOWN.isDown));
    if (this.selectedPotion !== 'heal' || !this.lobby.drinkPracticeTonic(blockHeld)) {
      this.tonicShakeUntil = this.animTime + 0.18;
    }
  }

  private drinkTonic() {
    // TODO: energy logic — call spawnPotionFx('energy', ...) only after a successful use.
    // TODO: buff_dmg logic — call spawnPotionFx('buff_dmg', ...) only after a successful use.
    // Neither inventory nor gameplay exists in this checkout. Do NOT consume heal as a substitute.
    if (this.selectedPotion !== 'heal') {
      if (this.uiMode === 'play' && !this.isAnyModalOpen()) this.tonicShakeUntil = this.animTime + 0.18;
      return;
    }
    if (this.uiMode !== 'play' || this.isAnyModalOpen()) return;
    const k = this.keys;
    const blockHeld = Boolean(k && (k.L.isDown || k.S.isDown || k.DOWN.isDown || k.SHIFT.isDown)) ||
      this.isBlockingByTouch() || this.blockTapT > 0;
    const result = useTonic(this.g, this.progress.chronicle, blockHeld);
    if (!result.ok) {
      this.tonicShakeUntil = this.animTime + 0.18;
      return;
    }
    this.storeStory(result.story); // Persist immediately; stage-clear saves keep this same inventory.
    this.sfx.checkpoint();
    this.vfx.spawnPotionFx('heal', this.g.p.x, this.g.p.y - 28);
    this.vfx.spawnText(this.g.p.x, this.g.p.y - 78, `+${fmtHp(result.healed)} HP`, '#8ce99a', 14, false, 1.0);
  }

  private interactInStage() {
    if (this.uiMode !== 'play' || this.g.mode !== 'chronicle' || this.isAnyModalOpen() ||
        (this.g.state !== 'play' && this.g.state !== 'gate')) return;
    const action = this.storyInteraction(this.scenePoints());
    if (!action) return;
    const story = this.progress.chronicle;
    this.sfx.uiClick();
    if (action.kind === 'escort') {
      this.storeStory({ ...story, herbalistEscorted: true });
      this.talk([{ name: 'Cô hái thuốc', line: 'Ta sang bến an toàn rồi. Khi qua ba vùng, giúp ta tìm đủ thảo dược nhé.' }]);
    } else if (action.kind === 'tonic') {
      this.g.p.hp = Math.min(this.g.p.maxHp, this.g.p.hp + 20);
      this.storeStory({ ...story, tonic: story.tonic - 1 });
      this.sfx.checkpoint();
    } else if (action.kind === 'trade') {
      const chooseBoon = (offset: number) => {
        const choices: DialogueOption[] = this.g.runBoons.slice(offset, offset + 2).map((boon) => ({
          label: BOONS[boon].name, choose: () => {
            const index = this.g.runBoons.indexOf(boon);
            if (index < 0) return;
            this.g.runBoons.splice(index, 1);
            const checkpoint = this.g.checkpoint
              ? { ...this.g.checkpoint, runBoons: this.g.runBoons.slice() } : null;
            this.g.checkpoint = checkpoint;
            this.storeStory(completeQuest({ ...story, started: [...story.started, 'runeTrade'] }, 'runeTrade'),
              checkpoint);
            this.sfx.playTheme('memory');
            this.talk([{ name: 'Ông Lái', voice: 'lai', line: 'Cầm lấy phần ký ức Sương đã gửi.' }], () => this.playStageTheme());
          },
        }));
        choices.push(offset + 2 < this.g.runBoons.length ? { label: 'Xem cường hóa khác', choose: () => chooseBoon(offset + 2) } :
          { label: 'Để sau', choose: () => {} });
        this.talk([{ name: 'Ông Lái', voice: 'lai', line: 'Một cường hóa trong chuyến đi này để đổi lấy ký ức.', choices }]);
      };
      chooseBoon(0);
    } else {
      const point = action.near;
      if (point.kind !== 'lantern') {
        this.storeStory(collectPoint(story, point));
        this.sfx.checkpoint();
        return;
      }
      const choices: DialogueOption[] = [{ label: 'Thắp đèn', choose: () => {
        const lit = collectPoint(story, point);
        if (point.stage === 6 && !lit.lanternCompanion) {
          this.talk([{ name: 'Bé Đèn', voice: 'lantern', line: 'Cho em soi đường cùng nhé?',
            choices: [{ label: 'Đi cùng nhau', choose: () => this.storeStory({ ...lit, lanternCompanion: true }) },
              { label: 'Đi một mình', choose: () => this.storeStory(lit) }] }]);
        } else this.storeStory(lit);
        this.sfx.villageSound('bell', 0.7);
      } }];
      if (point.stage === 7) choices.push({ label: 'Đập đèn', choose: () => {
        this.brokenLamps.add(point.id);
        this.pointCache = undefined;
        for (const enemy of this.g.enemies) if (enemy.hp > 0) enemy.hp = Math.max(0.3, enemy.hp * 0.65);
        this.vfx.spawnPhaseBurst(point.x, FLOOR - 20, 0xffbf6d);
        this.sfx.totemBreak();
      } });
      choices.push({ label: 'Để sau', choose: () => {} });
      this.talk([{ name: 'Đèn hồn', line: point.stage === 7 ? 'Đập đèn làm quái yếu đi, nhưng ký ức trong đèn sẽ tắt.' :
        'Dưới chân em, ánh đèn không hắt bóng.', choices }]);
    }
  }

  private enterWorldMap() {
    this.enterNavigation('map');
    this.selectedStage = unlockIndex(this.progress.chronicle);
    this.refreshWorldMap();
  }

  private startMatch(stageIdx = this.selectedStage, resumeCheckpoint = false, mode: GameMode = 'story') {
    this.progress = loadProgress();
    this.onlineLobby.disconnect();
    this.uiMode = 'play';
    this.lastRewards = null;
    this.storyDialogue.hide();
    const cp = resumeCheckpoint ? (mode === 'chronicle' ? this.progress.chronicleCheckpoint : this.progress.checkpoint) : null;
    const runMode: GameMode = cp?.mode ?? mode;
    this.finalSpeechShown = false;
    this.brokenLamps.clear();
    this.pointCache = undefined;
    this.escortX = 0;
    const requestedSkin = cp?.skinId ?? ((runMode === 'chronicle' || runMode === 'chronicleNgPlus') ? this.progress.chronicle.hero : null) ?? this.selectedSkin;
    if (!this.progress.starterCharacter) {
      const locked = lockStarterCharacterAction(this.progress, requestedSkin);
      if (locked) {
        this.progress = locked;
        void lockStarterOnline(requestedSkin);
      }
    }
    const chosenSkin = isCharacterUnlocked(this.progress, requestedSkin)
      ? requestedSkin
      : (this.progress.starterCharacter ?? 'knight');
    this.selectedSkin = chosenSkin;
    if (runMode === 'chronicle' && !this.progress.chronicle.hero) {
      this.storeStory({ ...this.progress.chronicle, hero: chosenSkin });
    }
    const chosenW = cp ? cp.weaponId : this.progress.unlockedWeapons.indexOf(this.selectedWeapon) !== -1 ? this.selectedWeapon : 'sword';
    this.selectedWeapon = chosenW;
    this.selectedStage = cp ? cp.stageIndex : stageIdx;
    this.g = newGame({
      weapon: chosenW,
      skin: chosenSkin,
      stageIndex: this.selectedStage,
      mode: runMode,
      unlockedSkills: this.progress.unlockedSkills,
      characterLevel: characterLevelForXp(this.progress.characterXp),
      weaponBranch: this.progress.weaponBranches[chosenW],
      weaponLevel: this.progress.weaponLevels[chosenW] ?? 0,
      masteryXp: this.progress.weaponMastery[chosenW] ?? 0,
      equippedRune: this.progress.equippedRunes[chosenW] ?? null,
      equipmentBonuses: computeEquipmentBonuses(this.progress.equippedArmor, this.progress.equippedRing),
      checkpoint: cp,
      noHitstop: Boolean(this.progress.hudSettings.noHitstop),
    });
    this.walkDistance = 0;
    this.syncMotionSettings();
    this.syncTrailsToCurrent();
    this.resetBuffers();
    this.clearActiveTouches();
    this.hideBanner();
    this.forgeModal?.hide();
    this.skillModal?.hide();
    this.codexModal?.hide();
    this.boonModal?.hide();
    this.stageResultsModal?.hide();
    this.snapshotStageStart();
    this.vfx.clearTransient();
    this.vfx.resetStage(runMode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome);
    this.lobby.container.setVisible(false);
    this.closeEquipment();
    this.menuBackdrop.setVisible(false);
    this.menuContainer.setVisible(false);
    hideHeldWeapon(this.heldWeapon);
    this.mapContainer.setVisible(false);
    this.pickerContainer.setVisible(false);
    this.respawnVeil.setVisible(false);
    this.respawnTxt.setVisible(false);
    this.setHudVisible(true);
    this.playerSprite.setVisible(true);
    this.trainingStrip.setVisible(runMode === 'training');
    if (runMode === 'training') {
      this.trainingDummyBtn.setText('Bù nhìn: Đứng');
    }
    if (this.g.state === 'boonPick' && this.g.boonChoices.length > 0) {
      this.boonModal.show(this.g.boonChoices);
    }
    this.showStageIntro();
    this.playStageTheme();
    if (this.g.mode === 'chronicleNgPlus') this.talk([{ name: 'Người Không Tên', line: 'Giọng của Vực Quên', voice: 'nameless' }]);
    else if (this.g.mode === 'chronicle') this.showChronicleIntro();
    else if (this.g.bossActive) this.showBossDialogue(false);
    this.showTip('charge', 'Giữ CHÉM / J để tụ lực phá thế địch!');
  }

  private showTip(tipId: string, text: string) {
    if (this.progress.seenTips.indexOf(tipId) !== -1) return;
    this.progress = markTipSeenAction(this.progress, tipId);
    this.tipTxt.setText(text).setVisible(true);
    this.tipT = 3.2;
  }

  private setHudVisible(v: boolean) {
    const objs = [
      this.pHpTxt,
      this.pGuardTxt,
      this.pChargeTxt,
      this.pMetaTxt,
      this.comboTxt,
      this.bossNameTxt,
      this.bossSubTxt,
      this.statsTxt,
      this.mapBtnTxt,
      this.menuBtnTxt,
      this.muteTxt,
      this.uiBtnTxt,
      this.hintTxt,
      this.hudGfx,
    ];
    for (const o of objs) o.setVisible(v);
    if (!v) {
      this.tipTxt.setVisible(false);
      this.trainingStrip.setVisible(false);
    }
    this.actionControls.setVisible(v && this.touchUiVisible);
  }

  private forAllEnemySprites(fn: (s: Phaser.GameObjects.Sprite) => void) {
    for (const sp of this.enemySprites) fn(sp);
    for (const sp of this.enemyArmorSprites) fn(sp);
  }
  private forAllProjSprites(fn: (s: Phaser.GameObjects.Sprite) => void) {
    for (const sp of this.projSprites) fn(sp);
  }
  private forAllCloneSprites(fn: (s: Phaser.GameObjects.Sprite) => void) {
    for (const sp of this.cloneSprites) fn(sp);
  }
  private forAllChestSprites(fn: (s: Phaser.GameObjects.Sprite) => void) {
    for (const sp of this.chestSprites) fn(sp);
  }
  private forAllTotemSprites(fn: (s: Phaser.GameObjects.Sprite) => void) {
    for (const sp of this.totemSprites) fn(sp);
  }

  private clearActiveTouches() {
    this.movePointerId = null;
    this.slashTouchPointerId = null;
    this.slashHeldT = 0;
    this.slashWasHeld = false;
    this.chargeReleaseBufT = 0;
    this.touchMove = 0;
    this.mapDragActive = false;
    this.mapDragPointerId = null;
    this.actionPointers.clear();
    for (const entry of this.touchBtnVisuals) entry.pressed = false;
  }

  private bindLifecycleCleanup() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    const onLost = () => this.clearActiveTouches();
    window.addEventListener('blur', onLost);
    window.addEventListener('pagehide', onLost);
    window.addEventListener('touchcancel', onLost, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') this.clearActiveTouches();
    });
  }

  private resolveScaledActionButton(x: number, y: number, pad = 9): ActionBtnId | null {
    return resolveActionButton(x, y, pad, this.progress.hudSettings.btnScale || 1);
  }

  private isBlockingByTouch(): boolean {
    for (const id of this.actionPointers.values()) {
      if (id === 'block') return true;
    }
    return false;
  }

  private fireActionEnter(btnId: ActionBtnId) {
    if ((this.uiMode !== 'play' && this.uiMode !== 'lobby') || this.isAnyModalOpen()) return;
    if (this.uiMode === 'play' && (this.g.state === 'won' || this.g.state === 'lost')) {
      this.tryAdvanceEndState();
      return;
    }
    const game = this.uiMode === 'lobby' ? this.lobby.practice : this.g;
    if (btnId === 'slash') this.slashBufT = 0.12;
    else if (btnId === 'block') this.blockTapT = 0.12;
    else if (btnId === 'jump') this.jumpBufT = 0.12;
    else if (btnId === 'dash') this.queuedDash = this.combatDirection() || game.p.face;
    else if (btnId === 'skill1') this.skill1BufT = 0.14;
    else if (btnId === 'skill2') this.skill2BufT = 0.14;
    else if (btnId === 'ulti') this.ultiBufT = 0.16;
    else if (btnId === 'tonic') this.useActionTonic();
  }

  private buildInput() {
    if (this.input.keyboard) {
      this.keys = this.input.keyboard.addKeys(
        'A,D,LEFT,RIGHT,W,UP,SPACE,J,Z,K,X,L,S,DOWN,SHIFT,U,Q,I,E,O,F,M,R,ENTER'
      ) as Record<string, Phaser.Input.Keyboard.Key>;
    }
    this.input.addPointer(5);

    const handledKeys = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      // Phaser can dispatch the same queued event again before clearing its keyboard queue.
      if (e.repeat || handledKeys.has(e)) return;
      handledKeys.add(e);
      if (e.code === 'KeyM') this.toggleMute();
      if (e.code === 'KeyH') {
        this.showHitboxes = !this.showHitboxes;
        this.hitboxGfx.clear();
      }
      if (this.stageResultsModal.visible) {
        if (['Enter', 'Space', 'KeyJ', 'Escape'].includes(e.code)) this.stageResultsModal.handleAdvance();
        return;
      }
      if (this.storyDialogue.visible) {
        if (['Enter', 'Escape', 'Space', 'KeyE'].includes(e.code)) this.storyDialogue.advance();
        if (/^Digit[1-3]$/.test(e.code)) this.storyDialogue.choose(Number(e.code.slice(-1)) - 1);
        return;
      }
      if (e.code === 'Escape' && this.audioMixer.visible) this.audioMixer.hide();
      if (this.artGallery.visible) { if (e.code === 'Escape') this.artGallery.hide(); return; }
      if (this.equipmentOverlay.visible && e.code === 'Escape' && !this.forgeModal.visible) {
        this.closeEquipment();
        return;
      }
      if (this.isAnyModalOpen()) return;
      if (e.code === 'KeyP' && this.uiMode === 'play') this.interactInStage();
      if (this.uiMode === 'play' && (this.g.state === 'won' || this.g.state === 'lost') &&
          ['Enter', 'Space', 'KeyJ'].includes(e.code)) {
        this.tryAdvanceEndState();
        return;
      }
      if (e.code === 'KeyR' && this.uiMode === 'play') this.restartCurrentStage();
      if (this.uiMode === 'menu' && (e.code === 'Enter' || e.code === 'Space')) {
        this.resumeFromTitle();
      } else if (this.uiMode === 'lobby' && (e.code === 'KeyP' || e.code === 'Enter')) {
        this.lobby.interact((station) => this.interactInLobby(station));
      } else if (this.uiMode === 'map' && (e.code === 'Enter' || e.code === 'Space')) {
        if (this.selectedStage <= unlockIndex(this.progress.chronicle)) this.startMatch(this.selectedStage, false, 'chronicle');
      } else if (this.uiMode === 'play' || this.uiMode === 'lobby') {
        const action = keyboardCombatAction(e.code, this.uiMode === 'lobby');
        if (action) this.fireActionEnter(action);
      }
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if ((this.uiMode !== 'play' && this.uiMode !== 'lobby') || this.isAnyModalOpen()) return;
      if (this.uiMode === 'play' && (this.g.state === 'won' || this.g.state === 'lost')) {
        this.tryAdvanceEndState();
        return;
      }
      if (this.uiMode === 'play' && p.wasTouch && !this.touchUiVisible && this.touchUiPreference === null) {
        this.setTouchUiVisible(true);
      }
      if (this.uiMode === 'play' && !this.touchUiVisible) return;

      const { x, y } = this.inputPoint(p);
      const dir = resolveDpadDirection(x, y);
      if (dir !== 0 && this.movePointerId === null) {
        this.movePointerId = p.id;
        this.touchMove = dir;
        return;
      }

      const btn = this.resolveScaledActionButton(x, y, 9);
      if (btn) {
        this.actionPointers.set(p.id, btn);
        if (btn === 'slash') this.slashTouchPointerId = p.id;
        this.fireActionEnter(btn);
      }
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.uiMode === 'map' && this.mapDragActive && p.id === this.mapDragPointerId && !this.isAnyModalOpen()) {
        const dx = this.inputPoint(p).x - this.mapDragStartX;
        if (Math.abs(dx) > 8) this.mapDragMoved = true;
        this.mapScrollX = Math.max(0, Math.min(MAP_WORLD_W - W, this.mapDragScrollStart - dx));
        return;
      }
      if ((this.uiMode !== 'play' && this.uiMode !== 'lobby') || this.isAnyModalOpen()) return;
      const { x, y } = this.inputPoint(p);
      if (p.id === this.movePointerId) {
        const dir = resolveDpadDirection(x, y);
        if (dir !== 0) this.touchMove = dir;
        return;
      }
      if (this.actionPointers.has(p.id)) {
        const prev = this.actionPointers.get(p.id);
        const next = this.resolveScaledActionButton(x, y, 9);
        if (next !== prev) {
          if (prev === 'slash' && this.slashTouchPointerId === p.id) {
            if (this.slashHeldT >= 0.22) this.chargeReleaseBufT = 0.14;
            this.slashTouchPointerId = null;
            this.slashHeldT = 0;
          }
          this.actionPointers.set(p.id, next);
          if (next === 'slash') this.slashTouchPointerId = p.id;
          if (next) this.fireActionEnter(next);
        }
      }
    });

    const release = (p: Phaser.Input.Pointer) => {
      if (this.mapDragActive && p.id === this.mapDragPointerId) {
        this.mapDragActive = false;
        this.mapDragPointerId = null;
      }
      if (p.id === this.movePointerId) {
        this.movePointerId = null;
        this.touchMove = 0;
      }
      if (p.id === this.slashTouchPointerId) {
        if (this.slashHeldT >= 0.22) this.chargeReleaseBufT = 0.14;
        this.slashTouchPointerId = null;
        this.slashHeldT = 0;
      }
      this.actionPointers.delete(p.id);
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('pointercancel', release);
  }

  private buildTouchControls() {
    this.actionControls = this.add.container(0, 0).setDepth(74).setVisible(false);
    for (const def of ACTION_BUTTON_LIST) {
      const gfx = this.add.graphics().setDepth(55);
      const label = this.add
        .text(def.cx, def.cy + def.r * 0.44, def.label, {
          fontFamily: FONT,
          fontSize: def.id === 'slash' ? '13px' : def.r <= 23 ? '9.5px' : '11px',
          fontStyle: 'bold',
          color: '#f7efd8',
          stroke: '#090912',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(56)
        ;
      const icon = def.id === 'tonic'
        ? this.add.image(def.cx, def.cy - 5, potionIconKey(this.selectedPotion))
          .setOrigin(0.5).setDepth(55.5).setScale(POTION_ART.scale).setVisible(false)
        : undefined;
      this.actionControls.add(icon ? [gfx, icon, label] : [gfx, label]);
      icon?.setVisible(true);
      this.touchBtnVisuals.push({ def, gfx, label, icon, pressed: false, scale: 1 });
    }

    const isTouchCapable =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.setTouchUiVisible(isTouchCapable);
  }

  private setTouchUiVisible(v: boolean) {
    if (this.touchUiVisible && !v) {
      this.clearActiveTouches();
      this.resetBuffers();
    }
    this.touchUiVisible = v;
    this.actionControls.setVisible(this.uiMode === 'lobby' || (v && this.uiMode === 'play'));
    this.setTextIfChanged(this.uiBtnTxt, v ? 'NÚT: BẬT' : 'NÚT: TẮT', v ? '#ffe066' : '#b8c4db');
    this.setTextIfChanged(
      this.hintTxt,
      v ? '' : 'A/D Đi • Space Nhảy • J Chém/Giữ Tụ • K Lướt • S Chặn • Q/E Kỹ 1-2 • F Tuyệt'
    );
  }

  private toggleMute() {
    const m = this.sfx.toggleMute();
    const label = m ? 'ÂM: TẮT' : 'ÂM: BẬT';
    const col = m ? '#ff8787' : '#e6d8b5';
    this.setTextIfChanged(this.muteTxt, label, col);
    this.setTextIfChanged(this.mapMuteTxt, label, col);
  }

  private resetBuffers() {
    cancelGroundWindup(this.g);
    if (this.lobby?.practice) cancelGroundWindup(this.lobby.practice);
    this.slashBufT = 0;
    this.jumpBufT = 0;
    this.blockTapT = 0;
    this.skill1BufT = 0;
    this.skill2BufT = 0;
    this.ultiBufT = 0;
    this.queuedDash = 0;
    this.slashHeldT = 0;
    this.slashWasHeld = false;
    this.chargeReleaseBufT = 0;
  }

  private syncMotionSettings() {
    const hud = this.progress.hudSettings;
    this.vfx?.setLowFx(Boolean(hud.lowFx));
    this.vfx?.setMotionSettings({ noShake: Boolean(hud.noShake), noFlash: Boolean(hud.noFlash) });
    if (this.g) {
      this.g.noHitstop = Boolean(hud.noHitstop);
      if (this.g.noHitstop) this.g.freeze = 0;
    }
  }

  private syncTrailsToCurrent() {
    this.playerAttack = undefined;
    this.landingT = 0;
    this.capeLagX = this.g.p.x;
    this.wasGrounded = this.g.p.y >= FLOOR || Boolean(this.g.p.onPlatform);
    this.bossHpTrail = this.g.b.hp;
    this.bossTrailHold = 0;
    this.playerHpTrail = this.g.p.hp;
    this.playerTrailHold = 0;
  }

  private restartCurrentStage() {
    this.finalSpeechShown = false;
    this.brokenLamps.clear();
    this.pointCache = undefined;
    this.escortX = 0;
    retryStage(this.g);
    this.lastRewards = null;
    this.syncTrailsToCurrent();
    this.resetBuffers();
    this.boonModal.hide();
    this.stageResultsModal.hide();
    this.snapshotStageStart();
    this.storyDialogue.hide();
    this.vfx.clearTransient();
    this.vfx.resetStage(this.g.mode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome);
    this.hideBanner();
    this.showStageIntro();
    this.playStageTheme();
    if (this.g.mode === 'chronicleNgPlus') this.talk([{ name: 'Người Không Tên', line: 'Giọng của Vực Quên', voice: 'nameless' }]);
    else if (this.g.mode === 'chronicle') this.showChronicleIntro();
    else if (this.g.bossActive) this.showBossDialogue(false);
  }

  private snapshotStageStart() {
    this.stageStartXp = this.progress.characterXp;
    this.stageStartSkillPoints = this.progress.skillPointsEarned;
    this.stageStartStoryCoins = this.progress.chronicle.coins;
    this.stageStartMats = { ...this.progress.materials };
    this.stageResultsQueued = false;
  }

  private openStageResults(title: string, buttonLabel: string, onContinue: () => void) {
    const st = getCampaignStage(this.g.stageIndex, this.g.mode);
    const stars = this.g.mode === 'bossRush'
      ? (this.g.deaths === 0 ? 3 : 2)
      : computeStars(this.g.stageTime, st.parTime, this.g.deaths);
    const r = this.lastRewards;
    const badges: string[] = [];
    if (!this.g.hitTakenInStage && this.g.deaths === 0) badges.push('VÔ KHUYẾT');
    if (r?.basicWeaponClear) badges.push('KIẾM +0');
    const stageLabel = this.g.mode === 'bossRush'
      ? `Boss Rush · Kỷ lục ${this.progress.bossRushBest?.toFixed(1) ?? this.g.stageTime.toFixed(1)}s`
      : `Ải ${st.index + 1}: ${st.name}`;
    const masteryXpGained = r?.masteryXp ?? (this.g.mode === 'bossRush' ? 4 : this.g.mode === 'chronicle' ? 2 : 0);
    const results = buildStageResults({
      title,
      stageLabel,
      stageIndex: this.g.stageIndex,
      stageTime: this.g.stageTime,
      parTime: st.parTime,
      stars,
      maxCombo: this.g.maxCombo,
      parries: this.g.parries,
      postureBreaks: this.g.postureBreaks,
      executions: this.g.executions,
      deaths: this.g.deaths,
      noHit: !this.g.hitTakenInStage,
      storyCoinsGained: Math.max(0, this.progress.chronicle.coins - this.stageStartStoryCoins),
      storyCoinsTotal: this.progress.chronicle.coins,
      materialsBefore: this.stageStartMats,
      materialsAfter: this.progress.materials,
      masteryXpGained,
      badges,
      xpStart: this.stageStartXp,
      xpEnd: this.progress.characterXp,
      skillPointsGained: Math.max(0, this.progress.skillPointsEarned - this.stageStartSkillPoints),
      buttonLabel,
    });
    this.clearActiveTouches();
    this.resetBuffers();
    this.hideBanner();
    this.stageResultsQueued = false;
    this.stageResultsModal.show(results, onContinue);
  }

  private showCurrentStageResults() {
    if (this.g.mode === 'chronicleNgPlus') {
      this.openStageResults('HOÀN THÀNH VỰC QUÊN!', 'TIẾP TỤC ▶', () => {
        this.talk([{ name: 'Vực Quên', line: 'Giọng nói chìm xuống vực.', voice: 'nameless' }], () => this.enterLobby());
      });
    } else if (this.g.mode === 'chronicle') {
      this.openStageResults('HOÀN THÀNH ẢI!', 'TIẾP TỤC ▶', () => {
        this.finishStoryScene();
      });
    } else if (this.g.mode === 'bossRush') {
      this.openStageResults('VƯỢT QUA BOSS RUSH!', 'VỀ BẢN ĐỒ ▶', () => {
        this.enterWorldMap();
      });
    } else if (this.g.state === 'stageClear') {
      this.openStageResults('HOÀN THÀNH ẢI!', 'ẢI TIẾP ▶', () => {
        advanceStage(this.g);
        this.handleEvents([{ type: 'stageTransition', stageIndex: this.g.stageIndex, segmentIndex: this.g.segmentIndex }]);
      });
    } else {
      const title = this.g.mode === 'ngPlus' ? 'PHÁ ĐẢO NEW GAME+!' : `PHÁ ĐẢO ${STAGES.length} ẢI!`;
      this.openStageResults(title, 'VỀ BẢN ĐỒ ▶', () => {
        this.enterWorldMap();
      });
    }
  }

  private tryAdvanceEndState() {
    if (this.stageResultsModal.visible) return;
    if (this.g.state === 'won' && this.g.over > 0.7) {
      if (this.g.mode === 'chronicleNgPlus') this.enterLobby();
      else this.enterWorldMap();
    } else if (this.g.state === 'lost' && this.g.over > 0.6) {
      this.restartCurrentStage();
    }
  }

  private showStageIntro() {
    const st = getCampaignStage(this.g.stageIndex, this.g.mode);
    const title =
      this.g.mode === 'training'
        ? 'PHÒNG LUYỆN TẬP'
        : this.g.mode === 'bossRush'
          ? `BOSS RUSH · ${BOSS_RUSH_COUNT} BOSS`
          : this.g.bossActive
            ? st.bossName
            : `${this.g.mode === 'ngPlus' ? 'NG+ ' : ''}${st.name}`;
    this.vfx.spawnText(W / 2, 128, title, '#f5e3ba', 23, true, 1.15, true);
  }

  private showBossDialogue(after: boolean) {
    if (this.g.mode !== 'story' && this.g.mode !== 'ngPlus') return;
    const boss = this.g.b.id;
    const lines = BOSS_DIALOGUE[boss];
    this.clearActiveTouches();
    this.resetBuffers();
    this.storyDialogue.show(boss, getBossConfig(boss).name, after ? lines.after : lines.before, after);
  }

  private showBanner(title: string, sub: string, borderColor: number, titleColor: string) {
    this.bannerBg.setVisible(true);
    this.bannerBorder.setVisible(true).clear();
    this.bannerBorder.lineStyle(3, borderColor, 1).strokeRect(W / 2 - 248, 114, 496, 152);
    this.bannerBorder.lineStyle(1, 0xffffff, 0.35).strokeRect(W / 2 - 242, 120, 484, 140);
    this.bannerTitle.setText(title).setColor(titleColor).setVisible(true);
    this.bannerSub.setText(sub).setVisible(true);
  }

  private hideBanner() {
    this.bannerBg.setVisible(false);
    this.bannerBorder.setVisible(false);
    this.bannerTitle.setVisible(false);
    this.bannerSub.setVisible(false);
  }

  private combatDirection(): -1 | 0 | 1 {
    const keys = this.keys;
    if (keys?.A.isDown || keys?.LEFT.isDown) return -1;
    if (keys?.D.isDown || keys?.RIGHT.isDown) return 1;
    return this.touchMove;
  }

  private readInput(dt: number, frozen: boolean): Input {
    const k = this.keys;
    const lobby = this.uiMode === 'lobby';
    const blockKey = k ? k.L.isDown || k.S.isDown || k.DOWN.isDown || (!lobby && k.SHIFT.isDown) : false;

    if (!frozen) {
      this.slashBufT = Math.max(0, this.slashBufT - dt);
      this.jumpBufT = Math.max(0, this.jumpBufT - dt);
      this.blockTapT = Math.max(0, this.blockTapT - dt);
      this.skill1BufT = Math.max(0, this.skill1BufT - dt);
      this.skill2BufT = Math.max(0, this.skill2BufT - dt);
      this.ultiBufT = Math.max(0, this.ultiBufT - dt);
      this.chargeReleaseBufT = Math.max(0, this.chargeReleaseBufT - dt);
    }

    const move = this.combatDirection();
    this.lastMove = move;

    const keyHold = Boolean(k && (k.J.isDown || k.Z.isDown));
    const touchHold = this.slashTouchPointerId !== null;
    const slashHold = !this.isAnyModalOpen() && (keyHold || touchHold);
    if (slashHold) {
      this.slashHeldT += dt;
    } else if (this.slashWasHeld && this.slashHeldT >= 0.22) {
      this.chargeReleaseBufT = 0.14;
      this.slashHeldT = 0;
    } else {
      this.slashHeldT = 0;
    }
    this.slashWasHeld = slashHold;

    const chargeRelease = this.chargeReleaseBufT > 0;

    const block =
      blockKey ||
      this.isBlockingByTouch() ||
      this.blockTapT > 0;

    return {
      move,
      sprint: lobby && (Boolean(k?.SHIFT.isDown) || this.lobby.runningByTouch),
      jump: this.jumpBufT > 0,
      dash: this.queuedDash,
      slash: this.slashBufT > 0,
      slashHold,
      chargeRelease,
      block,
      skill1: this.skill1BufT > 0,
      skill2: this.skill2BufT > 0,
      ulti: this.ultiBufT > 0,
    };
  }

  private stepWithInput(game: Game, dt: number, paused: boolean) {
    if (paused) {
      cancelGroundWindup(game);
      this.clearActiveTouches();
      this.resetBuffers();
      this.lastMove = 0;
      return [];
    }
    const frozen = game.freeze > 0 || game.state === 'boonPick';
    const input = this.readInput(dt, frozen);
    const releasedWindup = !frozen && advanceGroundWindup(game, input, dt);
    if (game === this.g) game.captureHitboxes = this.showHitboxes;
    const hitFlash = game.p.hitFlash;
    const events = step(game, input, dt);
    if (game.p.hitFlash > hitFlash || game.p.stunT > 0) cancelGroundWindup(game);
    if (releasedWindup) {
      const slash = events.find(event => event.type === 'slash');
      if (slash) slash.releasedWindup = true;
    }
    if (!frozen) {
      this.queuedDash = 0;
      if (game.p.vy < 0) this.jumpBufT = 0;
      for (const event of events) {
        if (event.type === 'slash' || event.type === 'execute') this.slashBufT = 0;
        if (event.slashKind === 'charge') this.chargeReleaseBufT = 0;
        if (event.type === 'skill1') this.skill1BufT = 0;
        if (event.type === 'skill2') this.skill2BufT = 0;
        if (event.type === 'ulti') this.ultiBufT = 0;
      }
    }
    return events;
  }

  private handleEvents(events: GameEvent[]) {
    const { p, b } = this.g;
    const skin = SKINS[this.g.skinId];
    const weapon = WEAPONS[this.g.weaponId];
    const rune = this.g.equippedRune;

    let earnedXp = 0;
    for (const event of events) earnedXp += event.xp ?? 0;
    if (earnedXp > 0) {
      const previousPoints = this.progress.skillPointsEarned;
      this.progress = awardCharacterXp(this.progress, earnedXp);
      const level = characterLevelForXp(this.progress.characterXp);
      if (level > this.g.characterLevel) {
        setCharacterLevelInRun(this.g, level);
        const gainedPoints = this.progress.skillPointsEarned - previousPoints;
        const reward = gainedPoints ? ` · +${gainedPoints} ĐIỂM VÕ` : '';
        this.vfx.spawnText(p.x, p.y - 85, `LÊN CẤP ${level}${reward}`, '#ffe066', 15, true, 1.35);
      }
    }

    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const ex = e.x ?? b.x;
      const ey = e.y ?? b.y - b.h * 0.5;
      const dir = e.dir ?? p.face;

      const kind = attackKind(e);
      if (kind) {
        const contact = events.some(hit => hit.slashKind === kind && hit.dmg && hit.source !== 'cost' &&
          (hit.type === 'hit' || hit.type === 'parryCounter' || hit.type === 'execute'));
        this.playerAttack = startAttack(this.g.weaponId, kind, e.comboRoute ?? 'standard', dir < 0 ? -1 : 1,
          this.combatPoseTime, p.slashT, contact || e.releasedWindup);
      }
      switch (e.type) {
        case 'slash': {
          const sk = e.slashKind ?? 'combo1';
          this.sfx.slash(this.g.weaponId, sk);
          this.vfx.spawnSlash(e.x ?? p.x + dir * 10, p.y + 2, dir, this.g.weaponId, sk, rune, this.g.weaponLevel, e.comboRoute, p.slashCd, this.g.skinId);
          if (e.comboBeat === 3 || (e.comboBeat === 1 && e.comboRoute === 'advance')) {
            const move = comboChain(weapon.id, e.comboRoute ?? 'standard')[e.comboBeat - 1];
            this.vfx.spawnText(p.x, p.y - 69, move.name, weapon.accentHex, 15, true, 0.55);
          }
          this.pSquashX = sk === 'parryCounter' || sk === 'dashThrust' || sk === 'charge' ? 1.3 : 1.16;
          this.pSquashY = sk === 'parryCounter' || sk === 'dashThrust' || sk === 'charge' ? 0.8 : 0.88;
          if (sk === 'dashThrust' || sk === 'parryCounter' || sk === 'combo3' || sk === 'charge') {
            this.vfx.spawnGhost(this.playerSprite, skin.trailNum, 0.45, 0.16);
          }
          break;
        }
        case 'chargeStart': {
          this.vfx.spawnRing(p.x, p.y - 26, 28, weapon.accentNum, 2, 0.18);
          break;
        }
        case 'chargeReady': {
          this.sfx.chargeReady();
          this.haptics.chargeReady();
          this.vfx.spawnRing(p.x, p.y - 26, 48, 0xffe066, 3.5, 0.24);
          this.vfx.spawnText(p.x, p.y - 62, 'ĐẦY LỰC!', '#ffe066', 12, true, 0.45);
          break;
        }
        case 'skill1':
        case 'skill2': {
          const sk = e.type;
          this.sfx.skill(this.g.weaponId);
          this.haptics.hit(this.g.stageIndex, sk);
          this.vfx.spawnSlash(e.x ?? p.x + dir * 12, p.y + 2, dir, this.g.weaponId, sk, rune, this.g.weaponLevel, 'standard', undefined, this.g.skinId);
          this.vfx.spawnGhost(this.playerSprite, weapon.accentNum, 0.5, 0.18);
          this.vfx.addCameraPunch(dir * 5, 0, 0.28, 0.015);
          const sName = sk === 'skill1' ? weapon.skill1.name : weapon.skill2.name;
          this.vfx.spawnText(p.x, p.y - 64, sName, weapon.accentHex, 14, true, 0.68);
          break;
        }
        case 'hit': {
          const sk = e.slashKind ?? 'combo1';
          if (e.source === 'cost') {
            this.sfx.bloodSlash();
            this.vfx.spawnText(ex, ey, `HIẾN -${e.dmg}`, '#ff6b6b', 14, true, 0.6);
            break;
          }
          this.sfx.hit(this.g.weaponId, sk);
          this.haptics.hit(this.g.stageIndex, sk);
          const isHeavyWeapon = this.g.weaponId === 'greatsword' || this.g.weaponId === 'hammer';
          const isHeavy = sk === 'combo3' || sk === 'charge' || sk === 'execute' || sk === 'ulti' || isHeavyWeapon;
          this.vfx.spawnPixelEffect(isHeavy ? 'contact-heavy' : 'contact-edge', ex, ey, dir, isHeavy ? .89 : .68);
          this.vfx.spawnHitSparks(ex, ey, dir, isHeavy ? 12 : 6, weapon.accentNum, true);
          if (isHeavy && (p.y >= FLOOR - 2 || p.onPlatform)) {
            this.vfx.spawnPixelEffect('heel-scuff', p.x, p.y + 1, -dir, .84);
          }
          const fastWeapon = this.g.weaponId === 'dualblades' || this.g.weaponId === 'scythe';
          this.vfx.addCameraPunch(dir * (isHeavy ? 10 : fastWeapon ? 3 : 6), isHeavy ? 2 : 0,
            isHeavy ? .52 : fastWeapon ? .21 : .33, isHeavy ? .029 : .012);
          if (isHeavy) this.vfx.spawnRing(ex, ey, 44 * weapon.slashScale, weapon.accentNum, 2.8, .17);
          if (this.g.bossActive) {
            this.bSquashX = 0.86;
            this.bSquashY = 1.12;
            this.bossTrailHold = 0.22;
          }
          const lbl = e.backstab ? `SAU LƯNG -${e.dmg}` : `-${e.dmg}`;
          this.vfx.spawnText(ex, ey - 18, lbl, e.backstab ? '#5ef2ff' : isHeavy ? '#ffe066' : '#ffffff', isHeavy ? 19 : 15, true, 0.6);
          break;
        }
        case 'postureBreak': {
          this.sfx.postureBreak();
          this.haptics.postureBreak();
          this.vfx.spawnPostureBreak(ex, ey);
          this.vfx.flashScreen(0xffe066, 0.18);
          this.vfx.addCameraPunch(dir * 9, -2, 0.58, 0.036);
          this.vfx.spawnText(ex, ey - 38, 'PHÁ THẾ!', '#ffe066', 21, true, 0.95);
          this.showTip('posture', 'Địch mất thế! Lại gần bấm CHÉM để KẾT LIỄU!');
          break;
        }
        case 'execute': {
          this.sfx.execute();
          this.haptics.execute();
          this.vfx.spawnSlash(p.x + dir * 18, p.y + 2, dir, this.g.weaponId, 'execute', rune, this.g.weaponLevel, 'standard', undefined, this.g.skinId);
          this.vfx.spawnPostureBreak(ex, ey);
          this.vfx.spawnPixelEffect('contact-heavy', ex, ey, dir, .93, 0, 0xffe066);
          this.vfx.flashScreen(0xfff3bf, 0.34);
          this.vfx.addCameraPunch(dir * 13, -4, 0.78, 0.048);
          this.vfx.spawnText(ex, ey - 40, `KẾT LIỄU! -${e.dmg}`, '#ffe066', 22, true, 1.0);
          break;
        }
        case 'markDetonate': {
          this.sfx.markDetonate();
          this.vfx.spawnPixelEffect('skill-shadow-detonate', ex, ey + 32, 1, 0.56, 0, 0xd0bfff);
          this.vfx.spawnRing(ex, ey, 64, 0xd0bfff, 4, 0.28);
          this.vfx.spawnHitSparks(ex, ey, 0, 16, 0xd0bfff, true);
          this.vfx.spawnText(ex, ey - 34, `KÍCH BẠO x${e.marks ?? 1}! -${e.dmg}`, '#e599f7', 16, true, 0.75);
          break;
        }
        case 'runeProc': {
          if (e.runeId) {
            this.sfx.runeProc(e.runeId);
            this.vfx.spawnRuneProc(ex, ey, e.runeId);
            const rLabel =
              e.runeId === 'fire'
                ? 'CHÁY'
                : e.runeId === 'ice'
                  ? 'BĂNG'
                  : e.runeId === 'lightning'
                    ? `SÉT -${e.dmg ?? ''}`
                    : e.runeId === 'blood'
                      ? `HÚT +${e.dmg ?? ''}`
                      : 'PHONG';
            this.vfx.spawnText(ex, ey - 28, rLabel, RUNES[e.runeId].color, 12, false, 0.55);
          }
          break;
        }
        case 'unblockableWarn': {
          this.sfx.unblockableWarn();
          this.haptics.unblockableWarn();
          this.vfx.spawnUnblockableWarn(ex, ey);
          this.vfx.spawnText(ex, ey - 22, '✕ NÉ!', '#ff6b6b', 15, true, 0.65);
          this.showTip('unblockable', 'Đòn đỏ ✕ KHÔNG THỂ ĐỠ! Hãy lướt né hoặc nhảy tránh!');
          break;
        }
        case 'bossPhaseChange': {
          this.sfx.bossPhase();
          if (this.g.mode === 'chronicle' && this.g.stageIndex === 14 && e.phaseIdx === 2) this.sfx.dialogueBlip('lordFeral');
          this.playStageTheme();
          if (this.g.mode === 'chronicle' && this.g.stageIndex === 14 && e.phaseIdx === 3) this.showFinalRecognition();
          this.haptics.slam();
          const phaseColor = e.phaseIdx === 3 ? 0xff5a4f : 0xe599f7;
          this.vfx.spawnPixelEffect('boss-phase-burst', ex, ey + 18, 1, 1.0, 0, phaseColor);
          this.vfx.spawnPhaseBurst(ex, ey, phaseColor);
          this.vfx.flashScreen(0xe599f7, 0.24);
          this.vfx.addCameraPunch(0, -4, 0.68, 0.042);
          this.vfx.spawnText(W / 2, 148, `GIAI ĐOẠN ${e.phaseIdx ?? 2}!`, '#ff8787', 23, true, 1.2, true);
          break;
        }
        case 'bossCounter': {
          this.sfx.shieldClank();
          this.vfx.spawnPixelEffect('boss-phase-burst', ex, ey + 16, 1, 0.72, 0, 0xe599f7);
          this.vfx.spawnRing(ex, ey, 58, 0xe599f7, 4, 0.28);
          this.vfx.spawnText(ex, ey - 32, 'PHẢN ĐÒN!', '#e599f7', 16, true, 0.72);
          break;
        }
        case 'chestOpen': {
          this.sfx.chestOpen();
          this.haptics.perfectBlock();
          this.vfx.spawnSavepointBurst(ex, ey);
          const msg =
            e.rewardType === 'heal'
              ? 'RƯƠNG: +HỒI MÁU'
              : e.rewardType === 'runeShard'
                ? 'RƯƠNG: +NGỌC & TINH HOA'
                : 'RƯƠNG: +NGUYÊN LIỆU';
          this.vfx.spawnText(ex, ey - 26, msg, '#ffe066', 14, true, 1.0);
          break;
        }
        case 'boonReady': {
          if (this.g.boonChoices.length > 0) this.boonModal.show(this.g.boonChoices);
          break;
        }
        case 'challengeComplete': {
          this.sfx.portalOpen();
          this.vfx.spawnText(W / 2, 118, `HOÀN THÀNH THỬ THÁCH: ${e.label === 'noHit' ? 'VÔ KHUYẾT' : 'THẦN TỐC'}!`, '#8ce99a', 15, true, 1.3, true);
          break;
        }
        case 'shieldBlocked': {
          this.sfx.shieldClank();
          this.vfx.spawnPixelEffect('hero-guard', ex, ey + 28, -dir, 0.72, 0, 0x74c0fc);
          this.vfx.spawnHitSparks(ex, ey, -dir, 14, 0xa5f3fc, true);
          this.vfx.spawnRing(ex, ey, 28, 0xa5f3fc, 2.5, 0.16);
          this.vfx.spawnText(ex, ey - 24, `KHIÊN -${e.dmg}`, '#a5f3fc', 13, false, 0.55);
          break;
        }
        case 'shieldBreak': {
          this.sfx.shieldBreak();
          this.haptics.guardBreak();
          this.vfx.spawnHitSparks(ex, ey, dir, 22, 0xffe066, true);
          this.vfx.spawnRing(ex, ey, 68, 0xffe066, 5, 0.32);
          this.vfx.addCameraPunch(dir * 9, 0, 0.5, 0.025);
          this.vfx.spawnText(ex, ey - 32, 'PHÁ KHIÊN!', '#ffe066', 18, true, 0.85);
          break;
        }
        case 'enemyDead': {
          this.vfx.spawnHitSparks(ex, ey, 0, 18, 0xff922b, true);
          this.vfx.spawnRing(ex, ey, 46, 0xffe066, 3, 0.26);
          if (e.material && e.quantity) {
            const material = MATERIALS[e.material];
            this.vfx.spawnText(ex, ey - 15, `+${e.quantity} ${material.name}`, material.color, 11, false, 0.85);
          }
          break;
        }
        case 'enemyAttack': {
          if (e.source === 'archer') break;
          const col = e.unblockable
            ? 0xff4d4f
            : e.affix === 'frenzy'
              ? 0xff5a4f
              : e.affix === 'armored'
                ? 0x74c0fc
                : e.affix === 'explosive'
                  ? 0xff922b
                  : e.affix === 'leech'
                    ? 0x51cf66
                    : e.source === 'iceSeer'
                      ? 0x74c0fc
                      : e.source === 'mage' || e.source === 'warden'
                        ? 0xda77f2
                        : undefined;
          if (e.source === 'mage' || e.source === 'warden') {
            this.vfx.spawnPixelEffect('enemy-cast', ex, FLOOR, dir, 0.78, 0, col);
          } else if (e.source === 'iceSeer') {
            this.vfx.spawnPixelEffect('ice-spikes', ex, FLOOR, dir, 0.62, 0, col);
          } else if (e.source === 'brute' && e.unblockable) {
            this.vfx.spawnPixelEffect('skill-armor-break', ex, FLOOR, dir, 0.68, 0, col);
          } else if (e.source === 'flyer' || e.source === 'frostWolf') {
            this.vfx.spawnPixelEffect('enemy-claw', ex + dir * 10, ey - 12, dir, .98, 0, col);
          } else if (e.source && e.source in ENEMY_ATTACK_ART) {
            const [fxId, scale] = ENEMY_ATTACK_ART[e.source as EnemyKind];
            this.vfx.spawnPixelEffect(fxId, ex + dir * 10, ey - 10, dir, scale, 0, col);
          }
          break;
        }
        case 'enemyBlink': {
          this.vfx.spawnPixelEffect('boss-spirit-blink', ex, ey - 16, dir, 0.65, 0, 0xae3ec9);
          break;
        }
        case 'hazardErupt': {
          const hBiome = this.g.mode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome;
          if (e.label === 'curse') {
            this.vfx.spawnPixelEffect('enemy-cast', ex, FLOOR, 1, 0.76, 0, 0xae3ec9);
          } else if (hBiome === 'snow') {
            this.vfx.spawnPixelEffect('boss-frost-nova', ex, FLOOR, 1, 0.72, 0, 0x74c0fc);
          } else if (hBiome === 'citadel') {
            this.vfx.spawnPixelEffect('boss-void-pillar', ex, FLOOR, 1, 0.85, 0, 0xda77f2);
          } else {
            this.vfx.spawnPixelEffect('boss-flame-pillar', ex, FLOOR, 1, 0.72, 0, e.label === 'lava' ? 0xe8590c : 0xff922b);
          }
          break;
        }
        case 'iceVent': {
          this.vfx.spawnPixelEffect('ice-spikes', ex - (e.dmg ?? 70) * 0.4, FLOOR, 1, 0.53);
          break;
        }
        case 'boltShot': {
          this.sfx.boltShot();
          this.vfx.spawnHitSparks(ex, ey, dir, 6, 0xff922b, true);
          break;
        }
        case 'ulti': {
          this.sfx.ulti(this.g.weaponId);
          this.haptics.hit(2, 'ulti');
          this.vfx.spawnSlash(p.x + dir * 16, p.y + 2, dir, this.g.weaponId, 'ulti', rune, this.g.weaponLevel, 'standard', undefined, this.g.skinId);
          this.vfx.flashScreen(skin.slashMidNum, 0.18);
          this.vfx.addCameraPunch(dir * 11, -3, 0.68, 0.04);
          this.vfx.spawnText(p.x, p.y - 72, `${weapon.ulti.name.toUpperCase()}!`, '#ffe066', 19, true, 0.92);
          break;
        }
        case 'parry': {
          this.sfx.parry();
          this.haptics.perfectBlock();
          this.pSquashX = 1.18;
          this.pSquashY = 0.86;
          this.vfx.spawnRing(ex, ey, 72, 0xffe066, 4, 0.24);
          this.vfx.spawnPixelEffect('parry', ex, ey + 38, dir, 1.27, 0, skin.slashMidNum);
          this.vfx.flashScreen(0xfff9db, 0.14);
          this.vfx.addCameraPunch(-dir * 8, 0, 0.6, 0.036);
          if (this.g.bossActive) this.bossTrailHold = 0.32;
          this.vfx.spawnText(ex, ey - 40, 'PARRY!', '#ffe066', 20, true, 0.92);
          if (e.source !== 'proj') {
            const rx = this.g.bossActive ? b.x : ex + dir * 40;
            const ry = this.g.bossActive ? b.y - b.h - 10 : ey - 16;
            this.vfx.spawnText(rx, ry, `PHẢN -${e.dmg}`, '#5ef2ff', 17, true, 0.9);
          }
          if (p.charge >= 3) {
            this.showTip('ulti', 'Đủ 3/3 Nội tại! Bấm nút TUYỆT / F để tung Tuyệt Kỹ!');
          }
          break;
        }
        case 'parryCounter': {
          this.sfx.parryCounter();
          this.haptics.hit(2, 'parryCounter');
          this.vfx.spawnHeroExecute(ex, ey + 24, dir, this.g.skinId);
          this.vfx.spawnHitSparks(ex, ey, dir, 26, 0x5ef2ff, true);
          this.vfx.spawnPixelEffect('contact-edge', ex, ey, dir, .86, 0, 0x5ef2ff);
          this.vfx.spawnRing(ex, ey, 114, 0xffe066, 6, 0.32);
          this.vfx.flashScreen(0x99e9f2, 0.32);
          this.vfx.addCameraPunch(dir * 12, -3, 0.72, 0.044);
          if (this.g.bossActive) this.bossTrailHold = 0.34;
          this.vfx.spawnText(ex, ey - 32, `${weapon.parryCounterName}! -${e.dmg}`, '#5ef2ff', 20, true, 0.95);
          break;
        }
        case 'projHit': {
          this.sfx.hit(this.g.weaponId, 'ulti');
          this.vfx.spawnPixelEffect('contact-edge', ex, ey, dir, .67, 0, skin.slashMidNum);
          this.vfx.spawnHitSparks(ex, ey, dir, 18, 0x5ef2ff, true);
          this.vfx.spawnRing(ex, ey, 72, skin.slashMidNum, 4, 0.25);
          if (this.g.bossActive) this.bossTrailHold = 0.28;
          this.vfx.spawnText(ex, ey - 22, `-${e.dmg}`, '#5ef2ff', 19, true, 0.8);
          break;
        }
        case 'block': {
          this.sfx.block();
          this.haptics.block();
          this.playerTrailHold = 0.24;
          this.vfx.spawnHeroGuard(p.x, p.y, p.face, this.g.skinId);
          this.vfx.spawnHitSparks(ex, ey, -dir, 10, 0xa5f3fc, true);
          this.vfx.spawnRing(ex, ey, 38, 0xa5f3fc, 3, 0.18);
          this.vfx.spawnText(ex, ey - 26, `CHẶN (-${e.dmg})`, '#a5f3fc', 13, false, 0.55);
          break;
        }
        case 'guardBreak': {
          this.sfx.guardBreak();
          this.haptics.guardBreak();
          this.vfx.spawnRing(ex, ey, 68, 0xff5a4f, 5, 0.3);
          this.vfx.spawnText(ex, ey - 32, 'VỠ THẾ!', '#ff5a4f', 20, true, 0.85);
          break;
        }
        case 'perfect': {
          this.sfx.perfectDodge();
          this.vfx.spawnHeroDash(p.x, p.y, p.dashDir || p.face, this.g.skinId);
          this.vfx.spawnRing(ex, ey, 54, 0x5ac8be, 4, 0.24);
          this.vfx.spawnText(ex, ey - 32, 'NÉ HOÀN HẢO +1', '#5ef2ff', 14, true, 0.72);
          break;
        }
        case 'hurt': {
          this.sfx.hurt();
          this.haptics.hurt();
          this.playerTrailHold = 0.28;
          this.vfx.spawnPixelEffect(e.unblockable ? 'contact-heavy' : 'contact-edge', ex, ey, -dir, 0.72, 0xffab93);
          this.vfx.flashScreen(0xd9433b, e.hyperArmor ? 0.14 : 0.26);
          this.vfx.addCameraPunch(-dir * (e.hyperArmor ? 4 : 9), 2, e.hyperArmor ? 0.25 : 0.55, 0.015);
          this.pSquashX = 0.8;
          this.pSquashY = 1.2;
          this.vfx.spawnText(ex, ey - 24, e.hyperArmor ? `GIÁP -${e.dmg}` : `-${e.dmg}`, e.hyperArmor ? '#ffd43b' : '#ff6b6b', 18, true, 0.72);
          break;
        }
        case 'slam': {
          this.sfx.slam();
          this.haptics.slam();
          this.vfx.spawnPixelEffect('ground-slam', ex, FLOOR, 1, 1.25);
          this.vfx.addCameraPunch(0, 6, 0.52, 0.015);
          this.bSquashX = 1.32;
          this.bSquashY = 0.74;
          break;
        }
        case 'bossWindup': {
          this.sfx.glint();
          this.vfx.spawnStarburst(ex, ey, 34, e.unblockable ? 0xff4d4f : 0xffe066, 0xffffff, 4);
          break;
        }
        case 'bossFeint': {
          this.sfx.feint();
          this.vfx.spawnRing(ex, ey, 44, 0xffe066, 2.5, 0.2);
          this.vfx.spawnText(ex, ey - 38, 'ĐÒN GIẢ!', '#ffd43b', 13, true, 0.55);
          break;
        }
        case 'bossAttack': {
          const mv = e.moveId ? getBossMove(b.id, e.moveId) : getBossMove(b.id, b.moveId);
          const col = mv.unblockable
            ? 0xff4d4f
            : b.id === 'sword_spirit'
              ? 0x66d9e8
              : b.id === 'red_executioner' || b.id === 'lava_colossus'
                ? 0xff922b
                : b.id === 'shadow_king' || b.id === 'dark_lord'
                  ? 0xda77f2
                  : 0xdce4eb;
          this.vfx.spawnBossFx(ex + dir * 24, ey + 28, dir, mv.fxId, col);
          break;
        }
        case 'reinforcementWarn': {
          this.sfx.reinforcementWarn();
          this.vfx.spawnText(W / 2, 134, `VIỆN BINH ĐỢT ${e.waveNum ?? ''}!`, '#ffa94d', 16, true, 1.0, true);
          break;
        }
        case 'reinforcementSpawn': {
          const affixColor =
            e.affix === 'frenzy'
              ? 0xff5a4f
              : e.affix === 'armored'
                ? 0x74c0fc
                : e.affix === 'explosive'
                  ? 0xff922b
                  : e.affix === 'leech'
                    ? 0x51cf66
                    : 0xda77f2;
          this.vfx.spawnPixelEffect('spawn-rift', ex, FLOOR, 1, 0.78, 0, affixColor);
          this.vfx.spawnRing(ex, FLOOR - 24, 54, affixColor, 3, 0.28);
          this.vfx.spawnHitSparks(ex, FLOOR - 24, 0, 8, affixColor, true);
          break;
        }
        case 'eliteExplodeWarn': {
          this.sfx.bombTick();
          this.vfx.spawnRing(ex, FLOOR - 16, 48, 0xff6b35, 3, 0.35);
          this.vfx.spawnText(ex, FLOOR - 54, 'SẮP NỔ!', '#ff922b', 13, true, 0.65);
          break;
        }
        case 'eliteExplode': {
          this.sfx.slam();
          this.haptics.slam();
          this.vfx.spawnBombExplosion(ex, ey);
          break;
        }
        case 'enemyHeal': {
          this.vfx.spawnPixelEffect('elite-leech', ex, FLOOR, 1, 0.72, 0, 0x51cf66);
          this.vfx.spawnRing(ex, ey, 34, 0x51cf66, 2.5, 0.28);
          this.vfx.spawnText(ex, ey - 22, `+${e.dmg}`, '#69db7c', 12, false, 0.55);
          break;
        }
        case 'totemHit': {
          this.sfx.shieldClank();
          this.vfx.spawnHitSparks(ex, ey, dir, 10, 0xda77f2, true);
          this.vfx.spawnText(ex, ey - 20, `-${e.dmg}`, '#e599f7', 14, true, 0.55);
          break;
        }
        case 'totemDestroyed': {
          this.sfx.totemBreak();
          this.haptics.postureBreak();
          this.vfx.spawnPixelEffect('boss-phase-burst', ex, ey + 20, 1, 0.85, 0, 0xda77f2);
          this.vfx.spawnPhaseBurst(ex, ey, 0xda77f2);
          this.vfx.addCameraPunch(dir * 7, -2, 0.45, 0.024);
          this.vfx.spawnText(ex, ey - 36, 'PHÁ TRỤ!', '#ffe066', 18, true, 0.9);
          break;
        }
        case 'checkpoint': {
          this.sfx.checkpoint();
          this.haptics.perfectBlock();
          this.vfx.spawnSavepointBurst(ex, FLOOR - 26);
          this.vfx.spawnText(ex, FLOOR - 84, 'ĐÃ LƯU!', '#ffe066', 18, true, 1.1);
          this.vfx.spawnText(ex, FLOOR - 62, `+${e.dmg} HP`, '#8ce99a', 14, false, 1.0);
          if (this.g.checkpoint) {
            this.g.checkpoint.mode = this.g.mode;
            this.g.checkpoint.runBoons = this.g.runBoons.slice();
            saveCheckpointData(this.g.checkpoint);
            this.progress = loadProgress();
          }
          break;
        }
        case 'respawnStart': {
          this.sfx.guardBreak();
          this.vfx.flashScreen(0x101326, 0.6);
          break;
        }
        case 'respawned': {
          this.sfx.respawn();
          this.vfx.spawnSavepointBurst(p.x, FLOOR - 26);
          this.syncTrailsToCurrent();
          this.vfx.spawnText(p.x, FLOOR - 78, 'HỒI SINH!', '#5ef2ff', 17, true, 0.9);
          break;
        }
        case 'gateOpen': {
          this.tipT = 0;
          this.tipTxt.setVisible(false);
          this.sfx.portalOpen();
          this.haptics.perfectBlock();
          const gateBiome = this.g.mode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome;
          this.vfx.triggerPortalOpen(gateBiome);
          const msg =
            this.g.state === 'stageClear'
              ? 'HẠ GỤC BOSS! QUA ẢI TIẾP ▶'
              : 'SẠCH QUÁI! CHẠY QUA CỔNG ▶';
          this.vfx.spawnText(W / 2, 165, msg, '#ffe066', 19, true, 1.45, true);
          break;
        }
        case 'segmentTransition': {
          this.escortX = 0;
          this.vfx.triggerTransition();
          this.vfx.clearTransient();
          const segBiome = this.g.mode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome;
          if (this.g.mode === 'bossRush') {
            this.vfx.resetStage(segBiome);
          }
          this.vfx.triggerPortalEnter(p.x, FLOOR, segBiome);
          this.syncTrailsToCurrent();
          const st = getCampaignStage(this.g.stageIndex, this.g.mode);
          const waveCount = st.segments.filter((s) => s.kind === 'wave').length;
          const bossName = this.g.mode === 'chronicle' ? st.bossName : getBossConfig(this.g.b.id).name;
          this.vfx.spawnText(
            W / 2,
            152,
            this.g.bossActive ? `BOSS: ${bossName.toUpperCase()}` : `ĐỢT ${this.g.segmentIndex + 1} / ${waveCount}`,
            this.g.bossActive ? '#ff8787' : '#ffe066',
            22,
            true,
            1.35,
            true
          );
          if (this.g.state === 'boonPick' && this.g.boonChoices.length > 0) {
            this.boonModal.show(this.g.boonChoices);
          }
          this.playStageTheme();
          if (this.g.bossActive) {
            if (this.g.mode === 'chronicle') this.showChronicleBoss();
            else this.showBossDialogue(false);
          }
          break;
        }
        case 'bossDead': {
          if (this.g.mode !== 'chronicle') this.showBossDialogue(true);
          break;
        }
        case 'stageComplete': {
          if (this.g.mode === 'chronicle') {
            if (isOnlineConfigured() && getSessionToken()) {
              const stageIndex = this.g.stageIndex;
              const runId = crypto.randomUUID();
              void claimStageClearOnline(stageIndex, runId).then(result =>
                !result || result.error === 'retry_award' ? claimStageClearOnline(stageIndex, runId) : result
              ).then(result => {
                if (!result?.ok) return;
                this.progress = applyServerSyncAction(loadProgress(), { xu: result.xu });
                if (typeof result.xuAwarded === 'number') {
                  this.stageResultsModal.updateOnlineXu(result.xuAwarded, result.xu);
                }
                this.refreshMenu();
              });
            }
            this.progress = finishChronicleStage(this.progress, this.g.stageIndex, this.g.weaponId,
              this.g.chestBonusMaterials, this.g.b.phaseIdx === 3 && !this.g.executedBoss);
          } else if (this.g.mode === 'bossRush') {
            this.progress = recordBossRushClear(this.g.stageTime, this.g.weaponId);
          } else if (this.g.mode !== 'training' && this.g.mode !== 'chronicleNgPlus') {
            const st = getCampaignStage(this.g.stageIndex, this.g.mode);
            const res = recordStageClear(
              this.g.stageIndex,
              this.g.stageTime,
              this.g.deaths,
              st.parTime,
              STAGES.length - 1,
              {
                weaponId: this.g.weaponId,
                noHit: !this.g.hitTakenInStage,
                ngPlus: this.g.mode === 'ngPlus',
                bonusMaterials: this.g.chestBonusMaterials,
              }
            );
            this.progress = res.data;
            this.lastRewards = res.rewards;
            if (this.g.stageIndex < STAGES.length - 1) {
              this.stageResultsQueued = true;
            }
          }
          break;
        }
        case 'stageTransition': {
          this.snapshotStageStart();
          this.vfx.triggerTransition();
          this.vfx.clearTransient();
          const nextBiome = getCampaignStage(this.g.stageIndex, this.g.mode).biome;
          this.vfx.resetStage(nextBiome);
          this.vfx.triggerPortalEnter(p.x, FLOOR, nextBiome);
          this.syncTrailsToCurrent();
          this.showStageIntro();
          break;
        }
        case 'won': {
          this.sfx.won();
          this.haptics.perfectBlock();
          this.vfx.spawnHitSparks(ex, ey, 0, 44, 0xe599f7, true);
          this.vfx.flashScreen(0xfff3bf, 0.5);
          if (this.storyDialogue.visible) {
            this.stageResultsQueued = true;
          } else {
            this.showCurrentStageResults();
          }
          break;
        }
        case 'lost': {
          this.sfx.guardBreak();
          this.haptics.guardBreak();
          this.vfx.flashScreen(0x8a0f0f, 0.4);
          const st = getCampaignStage(this.g.stageIndex, this.g.mode);
          this.showBanner(
            'GỤC NGÃ!',
            `Ải ${st.index + 1}: ${st.name}\nChạm hoặc Enter để thử lại từ đầu ải\n(Nhấn R để đánh lại • ẢI để đổi ải)`,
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
    const heavyWeapon = this.g.weaponId === 'greatsword' || this.g.weaponId === 'hammer';
    const prog = Math.max(0, Math.min(1, 1 - p.slashT / Math.max(0.12, this.lastSlashDur)));
    if (p.ultiT > 0) {
      if (prog < 0.2 && p.slashT > 0) return 'windup_high';
      return heavyWeapon ? 'skill_slam' : 'skill_cast';
    }
    if (p.chargeHoldT > 0.08 && p.slashT <= 0) return 'charge';
    if (p.slashT > 0) {
      if (p.slashKind === 'parryCounter') return 'parry';
      if (p.slashKind === 'dashThrust') return 'dashThrust';
      if (p.slashKind === 'skill1' || p.slashKind === 'skill2') {
        if (heavyWeapon) return prog < 0.18 ? 'windup_high' : prog > 0.82 ? 'slashFollow' : 'skill_slam';
        return prog < 0.16 ? 'windup_low' : prog > 0.84 ? 'slashFollow' : 'skill_cast';
      }
      if (p.slashKind === 'charge') return prog < 0.16 ? 'windup_high' : prog > 0.84 ? 'slashFollow' : 'skill_slam';
      if (p.slashKind === 'execute') return prog < 0.15 ? 'windup_high' : prog > 0.82 ? 'slashFollow' : 'slash2';
      if (p.slashKind === 'airPlunge') return 'skill_slam';
      if (p.slashKind === 'air' || p.slashKind === 'air2') return 'air';
      const beat = groundComboStep(p.slashKind);
      if (beat) {
        const move = comboChain(this.g.weaponId, p.comboRoute)[beat - 1];
        const art = COMBO_ART[move.motion];
        if (prog < 0.15) return art.windup;
        if (prog > 0.8 || (beat === 3 && p.slashT < 0.057)) return 'slashFollow';
        return `strike_${move.motion}`;
      }
      if (p.slashKind === 'ulti') return heavyWeapon ? 'skill_slam' : 'skill_cast';
      return 'slash0';
    }
    if (p.dashT > 0) return 'dash';
    if (p.blocking) return 'block';
    if (this.landingT > 0) return 'landing';
    if (p.y < FLOOR - 2) return p.vy < 0 ? 'jump' : 'fall';
    if (this.lastMove !== 0) {
      const idx = Math.floor(this.animTime * 11) % 4;
      return `run${idx}` as PlayerPose;
    }
    return Math.floor(this.animTime * 2.5) % 2 === 0 ? 'idle0' : 'idle1';
  }

  update(_: number, ms: number) {
    if (this.crashed) return;
    try {
      const rawDt = Number.isFinite(ms) ? Math.max(0, Math.min(ms / 1000, 1 / 30)) : 1 / 60;
      this.animTime += rawDt;
      this.storyDialogue.update(rawDt);
      this.stageResultsModal.update(rawDt);
      this.endingVista.update(rawDt);
      this.artGallery.update(rawDt);
      if (this.uiMode === 'play' && this.stageResultsQueued && !this.storyDialogue.visible && !this.stageResultsModal.visible) {
        this.showCurrentStageResults();
      }

      if (this.tipT > 0) {
        this.tipT = Math.max(0, this.tipT - rawDt);
        if (this.tipT <= 0) this.tipTxt.setVisible(false);
      }

      if (this.uiMode === 'menu') {
        const skin = isCharacterUnlocked(this.progress, this.selectedSkin) ? this.selectedSkin : this.progress.starterCharacter ?? 'knight';
        showActorArt(this.titleHero, `rig-${skin}`, this.titleHeroHeight);
        const weapon = this.progress.unlockedWeapons.includes(this.selectedWeapon) ? this.selectedWeapon : 'sword';
        placeHeldWeapon(this.titleWeapon, this.titleHero, skin, weapon);
        return;
      }

      if (this.equipmentOverlay.visible) {
        const safeW = this.progress.unlockedWeapons.indexOf(this.selectedWeapon) !== -1 ? this.selectedWeapon : 'sword';
        let attack: AttackAnimation | undefined;
        if (this.menuComboTime >= 0) {
          const interval = Math.max(0.33, WEAPONS[safeW].slashCd + 0.11);
          const index = Math.floor(this.menuComboTime / interval);
          if (index < 3) {
            attack = startAttack(safeW, GROUND_PREVIEW_KINDS[index], this.menuComboRoute, 1, index * interval, interval * 0.78);
          } else this.menuComboTime = -1;
        }
        showActorArt(this.menuHero, `rig-${this.selectedSkin}`, 174);
        const phase = attack ? attackPhase(attack, this.menuComboTime) : 0;
        this.menuHero.setAngle(attack ? attackPose(attack, this.menuComboTime).lean * .35 : 0);
        placeHeldWeapon(this.previewWeapon, this.menuHero, this.selectedSkin, safeW,
          attack ? { motion: attack.motion, phase, trailColor: WEAPONS[safeW].accentNum } : undefined);
        if (this.menuComboTime >= 0) this.menuComboTime += rawDt;
        return;
      }

      if (this.uiMode === 'lobby') {
        const { skin, weapon } = this.lobbyLoadout();
        if (this.lobby.practice.skinId !== skin || this.lobby.practice.weaponId !== weapon) {
          this.lobby.configurePractice(this.lobbyOptions(skin, weapon));
          this.onlineLobby.connect(this.onlineLobby.roomId, skin, weapon);
        }
        const practice = this.lobby.practice;
        practice.noHitstop = Boolean(this.progress.hudSettings.noHitstop);
        if (practice.p.slashCd <= 0 && practice.p.ultiT <= 0) practice.p.charge = 3;
        const events = this.stepWithInput(practice, rawDt, this.isAnyModalOpen());
        const sprint = Boolean(this.keys?.SHIFT.isDown) || this.lobby.runningByTouch;
        this.lobby.update(rawDt, this.animTime, this.lastMove, sprint, events,
          this.progress.hudSettings, this.onlineLobby);
        this.updateActionControls(rawDt, practice);
        return;
      }

      // World Map scrolling & mini hero idle animation
      if (this.uiMode === 'map') {
        const targetX = -this.mapScrollX;
        this.mapScrollContainer.x += (targetX - this.mapScrollContainer.x) * Math.min(1, rawDt * 14);
        const safeW = this.progress.unlockedWeapons.indexOf(this.selectedWeapon) !== -1 ? this.selectedWeapon : 'sword';
        const pose = Math.floor(this.animTime * 2.8) % 2 === 0 ? 'idle0' : 'idle1';
        showHeroArt(this.mapHeroSprite, this.progress.chronicle.hero ?? this.selectedSkin, 30);
        const safeStageIdx = Math.max(0, Math.min(MAP_NODE_POS.length - 1, Math.floor(this.selectedStage)));
        const selPos = MAP_NODE_POS[safeStageIdx];
        this.mapHeroSprite.setPosition(selPos.x, selPos.y - 16 + Math.sin(this.animTime * 4) * 2);
        const pulse = 1 + 0.08 * Math.sin(this.animTime * 6);
        this.mapNodes[safeStageIdx]?.ring.setScale(pulse);
        return;
      }

      const dialogueOpen = this.storyDialogue.visible;
      if (!this.reducedResolution && !this.progress.hudSettings.lowFx && !dialogueOpen &&
          this.g.state === 'play' && document.visibilityState === 'visible') {
        // Allow 60 Hz timing variance and ignore one-off frame spikes.
        this.slowRenderSeconds = Math.max(0, this.slowRenderSeconds + (ms > 24 ? rawDt : -rawDt * 2));
        if (this.slowRenderSeconds >= 2.5) {
          this.reducedResolution = true;
          this.resizeViewport();
        }
      }
      const paused = this.isAnyModalOpen();
      const frozen = paused || (this.g.freeze > 0 && !this.g.noHitstop);
      const poseDt = frozen ? 0 : rawDt;
      this.combatPoseTime += poseDt;
      this.drawStoryPoints(poseDt);
      const prevDashT = this.g.p.dashT;
      const prevSlashT = this.g.p.slashT;
      const prevVy = this.g.p.vy;
      const events = this.stepWithInput(this.g, rawDt, paused);
      if ((prevSlashT <= 0 && this.g.p.slashT > 0) || this.g.p.slashT > this.lastSlashDur) {
        this.lastSlashDur = Math.max(0.12, this.g.p.slashT);
      }

      this.landingT = Math.max(0, this.landingT - rawDt);
      if (!frozen && (this.g.state === 'play' || this.g.state === 'gate' || this.g.state === 'stageClear')) {
        if (prevDashT <= 0 && this.g.p.dashT > 0) {
          this.sfx.dash();
          this.pSquashX = 1.3;
          this.pSquashY = 0.78;
          this.vfx.spawnHeroDash(this.g.p.x, this.g.p.y, this.g.p.dashDir || this.g.p.face, this.g.skinId);
          this.vfx.spawnPixelEffect('heel-scuff', this.g.p.x, this.g.p.y, -(this.g.p.dashDir || this.g.p.face), .85);
        }
        const grounded = this.g.p.y >= FLOOR || this.g.p.onPlatform;
        if (this.wasGrounded && !grounded && this.g.p.vy < 0) {
          this.pSquashX = 0.8;
          this.pSquashY = 1.24;
          this.vfx.spawnDust(this.g.p.x, this.g.p.y, 5, 0);
        } else if (!this.wasGrounded && grounded && prevVy > 150) {
          this.sfx.land();
          this.landingT = 0.09;
          this.pSquashX = 1.24;
          this.pSquashY = 0.78;
          this.vfx.spawnPixelEffect('heel-scuff', this.g.p.x, this.g.p.y, this.g.p.face, .9);
          this.vfx.spawnPixelEffect('heel-scuff', this.g.p.x, this.g.p.y, -this.g.p.face, .65);
        }
        this.wasGrounded = grounded;
      }

      this.handleEvents(events);

      if (this.g.state === 'boonPick' && this.g.boonChoices.length > 0 && !this.boonModal.visible) {
        this.boonModal.show(this.g.boonChoices);
      }

      if (this.g.state === 'respawn') {
        const a = Math.min(0.85, (1 - this.g.respawnT / 0.8) * 1.4);
        this.respawnVeil.setVisible(true).setFillStyle(0x060812, a);
        this.respawnTxt.setVisible(true).setAlpha(Math.min(1, a * 1.2));
      } else {
        this.respawnVeil.setVisible(false);
        this.respawnTxt.setVisible(false);
      }

      if (this.bossTrailHold > 0) this.bossTrailHold -= rawDt;
      else if (this.bossHpTrail > this.g.b.hp) {
        this.bossHpTrail = Math.max(this.g.b.hp, this.bossHpTrail - this.g.b.maxHp * 0.65 * rawDt);
      } else this.bossHpTrail = this.g.b.hp;

      if (this.playerTrailHold > 0) this.playerTrailHold -= rawDt;
      else if (this.playerHpTrail > this.g.p.hp) {
        this.playerHpTrail = Math.max(this.g.p.hp, this.playerHpTrail - this.g.p.maxHp * 0.75 * rawDt);
      } else this.playerHpTrail = this.g.p.hp;

      this.updateActionControls(rawDt, this.g);

      const sLerp = 1 - Math.exp(-15 * poseDt);
      this.pSquashX += (1 - this.pSquashX) * sLerp;
      this.pSquashY += (1 - this.pSquashY) * sLerp;
      this.capeLagX += (this.g.p.x - this.capeLagX) * Math.min(1, rawDt * 10);
      this.bSquashX += (1 - this.bSquashX) * sLerp;
      this.bSquashY += (1 - this.bSquashY) * sLerp;

      this.syncSprites(poseDt);
      if (this.showHitboxes) this.drawHitboxes();

      const gateOpen = this.g.state === 'gate' || this.g.state === 'stageClear';
      const portalText = this.g.state === 'stageClear' ? 'ẢI TIẾP ▶' : 'TIẾP ▶';
      const vfxDt = this.g.freeze > 0 && !this.g.noHitstop ? 0 : poseDt;
      const { p, b, enemies, projs, totems, pendingSpawns, bossActive } = this.g;
      let left = p.x;
      let right = p.x;
      let top = p.y - this.playerSprite.displayHeight * 0.8;
      if (bossActive && b.hp > 0) {
        left = Math.min(left, b.x);
        right = Math.max(right, b.x);
        top = Math.min(top, b.y - this.bossSprite.displayHeight * 0.85);
      }
      for (const enemy of enemies) {
        left = Math.min(left, enemy.x);
        right = Math.max(right, enemy.x);
      }
      for (const tm of totems) {
        left = Math.min(left, tm.x);
        right = Math.max(right, tm.x);
      }
      for (const ps of pendingSpawns) {
        left = Math.min(left, ps.x);
        right = Math.max(right, ps.x);
      }
      for (const proj of projs) {
        if (proj.x < 0 || proj.x > W) continue;
        left = Math.min(left, proj.x);
        right = Math.max(right, proj.x);
      }
      if (gateOpen) right = W;
      const frame = frameCombat(left, right, top);
      const biome = this.g.mode === 'bossRush' ? getBossConfig(this.g.b.id).biome : getCampaignStage(this.g.stageIndex, this.g.mode).biome;
      this.vfx.update(vfxDt, biome, this.cameras.main, p.x, gateOpen, portalText, frame);

      this.drawWorldFeatures();
      this.drawTelegraphsAndAuras();
      this.drawHud();
    } catch (err) {
      this.crashed = true;
      showFatalError(err);
    }
  }

  private drawHitboxes() {
    const { b, p, bossActive, debugMeleeBox, debugMeleeT } = this.g;
    const gfx = this.hitboxGfx;
    gfx.clear();
    const hero = playerBodyBox(this.g);
    gfx.lineStyle(1.5, 0x66e8ef).strokeRect(hero.x, hero.y, hero.w, hero.h);
    if (p.blocking && p.parryT > 0) {
      const pb = parryBox(this.g);
      gfx.lineStyle(1.5, 0xffe066).strokeRect(pb.x, pb.y, pb.w, pb.h);
    }
    gfx.fillStyle(0x66e8ef).fillCircle(p.x, p.y, 2);
    if (bossActive && b.hp > 0) {
      const body = bossBodyBox(this.g);
      gfx.lineStyle(1.5, 0x96e99f).strokeRect(body.x, body.y, body.w, body.h);
      gfx.fillStyle(0x96e99f).fillCircle(b.x, b.y, 2);
      const move = getBossMove(b.id, b.moveId);
      if (b.phase === 'attack' && !move.rangedOnly && move.dmg > 0 && b.shieldStanceT <= 0 && b.counterStanceT <= 0) {
        const attack = b.attack === 'swipe' ? swipeBox(this.g) : body;
        gfx.lineStyle(1.5, 0xff6b6b).strokeRect(attack.x, attack.y, attack.w, attack.h);
      }
    }
    if (debugMeleeBox && debugMeleeT > 0) {
      const r = debugMeleeBox;
      gfx.lineStyle(1.5, 0xffdc75).strokeRect(r.x, r.y, r.w, r.h);
    }
  }

  private syncSprites(dt: number) {
    const { p, b, stageIndex } = this.g;
    const st = getCampaignStage(stageIndex, this.g.mode);
    const bCfg = getBossConfig(b.id);
    const skin = SKINS[this.g.skinId];

    // Savepoint shrine sprite + dynamic floor lighting
    if (this.g.savepoint) {
      const sp = this.g.savepoint;
      this.savepointSprite
        .setVisible(true)
        .setPosition(sp.x, FLOOR + 2)
        .setFrame(sp.activated ? 'savepoint_on' : 'savepoint_off');
      if (sp.activated) {
        const flick = 0.8 + 0.2 * Math.sin(this.animTime * 11);
        this.vfx.queueLightPool(sp.x, FLOOR - 42, 74, 74, 0xffe066, 0.22 * flick);
        this.vfx.queueLightPool(sp.x, FLOOR + 2, 118, 22, 0x5ef2ff, 0.22 * flick);
      }
    } else {
      this.savepointSprite.setVisible(false);
    }

    // Chest sprites
    while (this.chestSprites.length < this.g.chests.length) {
      const sp = this.add.sprite(0, FLOOR, ATLAS_KEY, 'chest_closed').setOrigin(0.5, 0.94).setScale(1.45 / SPRITE_DENSITY).setDepth(10);
      this.attachWorld(sp);
      this.chestSprites.push(sp);
    }
    for (let i = 0; i < this.chestSprites.length; i++) {
      const sp = this.chestSprites[i];
      if (i < this.g.chests.length) {
        const ch = this.g.chests[i];
        sp.setVisible(true).setPosition(ch.x, ch.y + 2).setFrame(ch.opened ? 'chest_open' : 'chest_closed');
        if (!ch.opened) {
          this.vfx.queueLightPool(ch.x, ch.y - 10, 42, 24, 0xffe066, 0.16);
        }
      } else {
        sp.setVisible(false);
      }
    }

    // Summoning totem sprites
    while (this.totemSprites.length < this.g.totems.length) {
      const sp = this.add.sprite(0, FLOOR, ATLAS_KEY, 'totem_active').setOrigin(0.5, 0.96).setScale(1.12 / SPRITE_DENSITY).setDepth(11);
      this.attachWorld(sp);
      this.totemSprites.push(sp);
    }
    for (let i = 0; i < this.totemSprites.length; i++) {
      const sp = this.totemSprites[i];
      if (this.g.state !== 'stageClear' && i < this.g.totems.length) {
        const tm = this.g.totems[i];
        if (tm.hitFlash > 0) sp.setTintFill(0xfff9ec);
        else sp.clearTint();
        sp.setVisible(true).setPosition(tm.x, tm.y + 2);
        this.vfx.queueLightPool(tm.x, tm.y - 42, 54, 60, 0xda77f2, 0.2 + 0.08 * Math.sin(this.animTime * 9 + tm.id));
        this.vfx.queueLightPool(tm.x, FLOOR + 2, 72, 16, 0xae3ec9, 0.24);
      } else {
        sp.setVisible(false);
      }
    }

    // Player sprite
    const pose = this.getPlayerPose();
    if (this.playerAttack && (this.combatPoseTime - this.playerAttack.startedAt >= this.playerAttack.duration ||
        p.blocking || p.stunT > 0 || (p.dashT > 0 && p.slashT <= 0))) this.playerAttack = undefined;
    const windup = groundWindupPose(this.g);
    const motion = this.playerAttack && attackPose(this.playerAttack, this.combatPoseTime);
    const traveled = Math.abs(this.playerSprite.x - p.x);
    if (pose.startsWith('run') && traveled < 40) this.walkDistance = (this.walkDistance + traveled) % 76;
    const gait = this.walkDistance / 76;
    const stride = pose.startsWith('run') ? Math.sin(gait * Math.PI * 2) : 0;
    const breath = Math.sin(this.combatPoseTime * 4) * 0.02;
    const face = windup?.face ?? this.playerAttack?.face ?? p.face;
    const stretch = motion?.stretch ?? 1;
    const lean = (motion?.lean ?? (p.blocking ? -9 : p.dashT > 0 ? 15 : stride * 7)) * .35;
    showActorArt(this.playerSprite, `rig-${this.g.skinId}`, 62);
    const baseScale = this.playerSprite.scaleX;
    this.playerSprite.setScale(baseScale * this.pSquashX / stretch, baseScale * this.pSquashY * (1 + breath) * stretch);
    this.playerSprite.setPosition(p.x, p.y + 2 - Math.abs(stride) * 2)
      .setFlipX(face < 0).setAngle(face * lean)
      .setVisible(this.g.state !== 'respawn')
      .setAlpha(p.inv > 0 && p.hitFlash <= 0 && Math.floor(p.inv * 14) % 2 === 1 ? 0.44 : 1);
    const flinching = (p.hitFlash > 0 || p.stunT > 0) && !p.blocking && p.inv > 0;
    const attackArt = this.playerAttack && attackMotion(this.playerAttack, this.combatPoseTime);
    const artMotion = flinching ? 'hurt' : p.blocking ? 'guard' : windup?.motion ?? attackArt ??
      (p.dashT > 0 ? 'dash' : p.chargeHoldT > 0.11 ? 'ready' : p.y < FLOOR - 2 && !p.onPlatform ? 'jump'
        : pose.startsWith('run') ? 'walk' : 'idle');
    const slashSkin = this.playerAttack && shouldOverlayCosmeticSlash(this.playerAttack.kind) ? this.progress.equippedCosmetic : null;
    const trace = !windup && this.playerAttack && artMotion === attackArt;
    const rune = this.g.equippedRune;
    const slashColor = slashSkin ? COSMETIC_SKINS[slashSkin].accentNum
      : rune ? RUNES[rune].hex : WEAPONS[this.g.weaponId].accentNum;
    placeHeldWeapon(this.heldWeapon, this.playerSprite, this.g.skinId, this.g.weaponId, {
      motion: artMotion,
      phase: flinching ? Math.max(0, 1 - Math.max(p.hitFlash / .2, Math.min(1, p.stunT))) : trace && this.playerAttack
        ? attackPhase(this.playerAttack, this.combatPoseTime) : windup?.phase ?? (artMotion === 'walk' ? gait : 0),
      trailColor: trace ? slashColor : undefined,
      trailTier: slashSkin ? ['common', 'uncommon', 'rare', 'legendary'].indexOf(slashSkin) : 0,
    });
    if (p.hitFlash > .17) this.playerSprite.setTint(0xffbbb1);
    else if (p.parryFlashT > 0) this.playerSprite.setTint(0xfff3bf);
    else this.playerSprite.clearTint();

    // Regular wave enemy sprites
    while (this.enemySprites.length < this.g.enemies.length) {
      const sprite = this.add.sprite(0, FLOOR, ATLAS_KEY, 'enemy_grunt_idle0').setOrigin(0.5, 0.94).setDepth(13);
      this.attachWorld(sprite);
      this.enemySprites.push(sprite);
      const armor = this.add.sprite(0, FLOOR, ATLAS_KEY, 'enemy_grunt_idle0').setDepth(13.1).setVisible(false);
      this.attachWorld(armor);
      this.enemyArmorSprites.push(armor);
    }
    for (let i = 0; i < this.enemySprites.length; i++) {
      const sp = this.enemySprites[i];
      if (this.g.state !== 'stageClear' && i < this.g.enemies.length) {
        const e = this.g.enemies[i];

        const miniScale = e.isMiniBoss ? 1.18 : 1;
        const eliteScale = e.eliteAffix ? 1.12 : 1;
        const height = e.kind === 'frostWolf' ? 33 : e.kind === 'flyer' ? 22
          : e.kind === 'brute' || e.kind === 'warden' ? 62 : 55;
        const moving = sp.visible && (dt ? Math.abs(sp.x - e.x) > .12 : isWalkingActor(sp));
        const pose = enemyMotion(e, moving, this.combatPoseTime + e.id);
        showMotionActor(sp, `enemy-${e.kind}`, e.dir, pose, height * miniScale * eliteScale);
        sp.setVisible(true).setPosition(e.x, e.y + 2).setAlpha(e.stealthT > 0 ? .35 : 1);
        if (e.hitFlash > .10) sp.setTint(0xffc4ac);
        else sp.setTint(e.chillT > 0 ? 0x99e9f2 : e.burnStacks > 0 ? 0xffc078 : 0xffffff);

        const armor = this.enemyArmorSprites[i];
        const dressed = e.eliteAffix && applyCharacterFrame(armor, `elite-${e.eliteAffix}-enemy-${e.kind}`, pose);
        if (dressed) {
          armor.setPosition(sp.x, sp.y).setFlipX(sp.flipX).setScale(sp.scaleX, sp.scaleY)
            .setAlpha(sp.alpha).setVisible(true);
        } else armor.setVisible(false);
      } else {
        sp.setVisible(false);
        this.enemyArmorSprites[i].setVisible(false);
      }
    }

    // Boss sprite
    if (!this.g.bossActive || this.g.state === 'stageClear') {
      this.bossSprite.setVisible(false);
    } else {
      const duel = this.g.mode === 'chronicleNgPlus';
      const move = getBossMove(b.id, b.moveId);
      const walking = this.bossSprite.visible && (dt ? Math.abs(this.bossSprite.x - b.x) > .12 : isWalkingActor(this.bossSprite));
      const pose = bossMotion(b, move, walking, this.combatPoseTime);
      showMotionActor(this.bossSprite, duel ? V5_NPCS.nameless : bossArt(b.id), b.dir, pose,
        duel ? 90 : bCfg.hitH * 1.13);
      this.bossSprite.setVisible(true).setPosition(b.x, b.y + 2)
        .setScale(this.bossSprite.scaleX * this.bSquashX, this.bossSprite.scaleY * this.bSquashY)
        .setAlpha(b.phase === 'feint' ? .78 + .22 * Math.sin(this.combatPoseTime * 42) : 1);
      if (b.hitFlash > .10) this.bossSprite.setTint(0xffc4ac);
      else this.bossSprite.setTint(b.chillT > 0 ? 0x99e9f2 : b.burnStacks > 0 ? 0xffc078 : 0xffffff);
    }

    // Boss clones / decoys
    while (this.cloneSprites.length < this.g.bossClones.length) {
      const sp = this.add.sprite(0, FLOOR, BOSS_ATLAS_KEY, 'boss_sword_spirit_idle0').setOrigin(0.5, 0.94).setDepth(11);
      this.attachWorld(sp);
      this.cloneSprites.push(sp);
    }
    for (let i = 0; i < this.cloneSprites.length; i++) {
      const sp = this.cloneSprites[i];
      if (this.g.bossActive && i < this.g.bossClones.length) {
        const cl = this.g.bossClones[i];
        const nameless = this.g.mode === 'chronicleNgPlus';
        const walking = dt ? Math.abs(sp.x - cl.x) > .12 : isWalkingActor(sp);
        const pose = bossMotion({ ...b, ...cl }, getBossMove(b.id, b.moveId), walking, this.combatPoseTime);
        showMotionActor(sp, nameless ? V5_NPCS.nameless : bossArt(b.id), cl.dir, pose, nameless ? 90 : bCfg.hitH * 1.13);
        sp.setVisible(true).setPosition(cl.x, cl.y + 2)
          .setAlpha(0.42 + 0.14 * Math.sin(this.combatPoseTime * 18 + cl.id));
        if (cl.hitFlash > 0) sp.setTintFill(0xfff9ec);
        else sp.setTint(0xb197fc);
      } else {
        sp.setVisible(false);
      }
    }

    if (this.g.freeze <= 0) {
      this.ghostTimer -= dt;
      if ((p.dashT > 0 || p.ultiT > 0 || (p.slashT > 0 && (p.slashKind === 'parryCounter' || p.slashKind === 'dashThrust' || p.slashKind === 'skill1'))) && this.ghostTimer <= 0) {
        this.ghostTimer = 0.03;
        this.vfx.spawnGhost(this.playerSprite, p.ultiT > 0 ? 0xe599f7 : skin.trailNum, 0.5, 0.16);
      }
      this.bossGhostTimer -= dt;
      if (this.g.bossActive && this.g.state === 'play' && b.phase === 'attack' && b.attack === 'charge' && this.bossGhostTimer <= 0) {
        this.bossGhostTimer = 0.04;
        this.vfx.spawnGhost(this.bossSprite, st.biome === 'citadel' ? 0xae3ec9 : 0xff4d4f, 0.42, 0.18);
      }
    }

    // Projectile sprites + dynamic additive floor illumination
    while (this.projSprites.length < this.g.projs.length) {
      const sprite = this.add.sprite(0, FLOOR, ATLAS_KEY, 'proj_moonwave').setOrigin(0.5, 0.94).setDepth(17);
      this.attachWorld(sprite);
      this.projSprites.push(sprite);
    }
    for (let i = 0; i < this.projSprites.length; i++) {
      const sp = this.projSprites[i];
      if (i < this.g.projs.length) {
        const pr = this.g.projs[i];
        showProjectileArt(sp, pr, 0, this.animTime);

        const glowCol = pr.reflected
          ? 0x5ef2ff
          : pr.unblockable
            ? 0xff4d4f
            : pr.kind === 'purplewave' || pr.kind === 'darkorb'
              ? 0xda77f2
              : pr.kind === 'bloodwave'
                ? 0xff6b6b
                : pr.kind === 'ironwave'
                  ? 0xdce4eb
                  : 0xff922b;
        this.vfx.queueLightPool(pr.x, FLOOR + 2, 48, 14, glowCol, 0.2);
      } else {
        sp.setVisible(false);
      }
    }
  }

  private drawWorldFeatures() {
    const pg = this.platformGfx;
    const hg = this.hazardGfx;
    const lowFx = this.progress.hudSettings.lowFx;
    pg.clear();
    hg.clear();
    for (const sp of this.spawnRiftPool) sp.setVisible(false);

    // Elevated platforms (physics uses centered pl.x)
    for (const pl of this.g.platforms) {
      const left = pl.x - pl.w * 0.5;
      pg.fillStyle(0x283440).fillRect(left, pl.y, pl.w, 10);
      pg.fillStyle(0x7c8f9f).fillRect(left, pl.y, pl.w, 3);
      pg.lineStyle(1, 0x0b0e14).strokeRect(left, pl.y, pl.w, 10);
    }

    // Pending reinforcement spawn portals (telegraph position before arrival)
    let riftIdx = 0;
    const riftDef = PIXEL_EFFECTS['spawn-rift'];
    for (const ps of this.g.pendingSpawns) {
      const frac = Math.max(0, Math.min(1, ps.delay / Math.max(0.1, ps.maxDelay)));
      const pCol =
        ps.eliteAffix === 'frenzy'
          ? 0xff5a4f
          : ps.eliteAffix === 'armored'
            ? 0x74c0fc
            : ps.eliteAffix === 'explosive'
              ? 0xff922b
              : ps.eliteAffix === 'leech'
                ? 0x51cf66
                : 0xda77f2;
      if (!lowFx) {
        let sp = this.spawnRiftPool[riftIdx];
        if (!sp) {
          sp = this.add.image(0, 0, 'spawn-rift', 0)
            .setOrigin(riftDef.x / riftDef.width, riftDef.y / riftDef.height)
            .setDepth(9)
            .setVisible(false);
          this.attachWorld(sp);
          this.spawnRiftPool.push(sp);
        }
        riftIdx++;
        const progress = 1 - frac;
        const frame = Math.min(riftDef.frames - 1, Math.floor(progress * riftDef.frames));
        if (Number(sp.frame.name) !== frame) sp.setFrame(frame);
        sp.setPosition(ps.x, ps.y + 4)
          .setScale(0.76 + progress * 0.14)
          .setTint(pCol)
          .setAlpha(0.88)
          .setVisible(true);
        hg.fillStyle(pCol, 0.25).fillEllipse(ps.x, ps.y + 2, 48, 11);
      } else {
        const pulse = 0.45 + 0.35 * Math.sin(this.animTime * 20 + ps.id);
        hg.fillStyle(pCol, 0.34 * pulse).fillEllipse(ps.x, ps.y + 2, 46, 12);
        hg.lineStyle(2.5, pCol, 0.9).strokeEllipse(ps.x, ps.y + 2, 20 + 36 * frac, 6 + 10 * frac);
      }
    }

    // Arena cyclic traps (physics uses centered tr.x)
    for (const tr of this.g.traps) {
      const left = tr.x - tr.w * 0.5;
      const warn = trapWarning(tr);
      if (tr.kind === 'iceVent') {
        hg.fillStyle(0x375e78).fillRect(left, FLOOR - 3, tr.w, 5);
        if (tr.active) {
          for (let x = left + 6; x < left + tr.w - 4; x += 13) {
            hg.fillStyle(0x88dae9, 0.86).fillTriangle(x - 6, FLOOR, x + 3, FLOOR - 57, x + 6, FLOOR);
            hg.fillStyle(0xe3fbff, 0.8).fillTriangle(x, FLOOR, x + 3, FLOOR - 53, x + 5, FLOOR);
          }
        } else if (warn) {
          hg.lineStyle(2, 0xb4f1ff, 0.85).strokeRect(left, FLOOR - 58, tr.w, 58);
        }
      } else if (tr.kind === 'spikes') {
        hg.fillStyle(0x2a2f3a).fillRect(left, FLOOR - 2, tr.w, 5);
        if (tr.active) {
          for (let sx = left + 4; sx < left + tr.w - 2; sx += 10) {
            hg.fillStyle(0xff6b6b).fillTriangle(sx - 4, FLOOR, sx, FLOOR - 22, sx + 4, FLOOR);
            hg.fillStyle(0xfff5f5).fillTriangle(sx - 1, FLOOR - 4, sx, FLOOR - 20, sx + 1, FLOOR - 4);
          }
        } else if (warn) {
          hg.fillStyle(0xff922b, 0.5 + 0.4 * Math.sin(this.animTime * 28)).fillRect(left, FLOOR - 4, tr.w, 5);
        }
      } else {
        hg.fillStyle(0x3a201b).fillRect(left, FLOOR - 3, tr.w, 6);
        if (tr.active) {
          const fh = 68 + Math.sin(this.animTime * 24) * 10;
          hg.fillStyle(0xff6b35, 0.72).fillRect(left + 2, FLOOR - fh, tr.w - 4, fh);
          hg.fillStyle(0xffe066, 0.65).fillRect(left + 8, FLOOR - fh * 0.7, Math.max(4, tr.w - 16), fh * 0.7);
        } else if (warn) {
          hg.fillStyle(0xff6b35, 0.45 + 0.35 * Math.sin(this.animTime * 26)).fillRect(left, FLOOR - 6, tr.w, 6);
        }
      }
    }

    // Active / warning hazard zones (fire, lava, curse, pillars, explosive elite bombs)
    for (const hz of this.g.hazards) {
      if (hz.kind === 'bomb') {
        const rad = hz.w * 0.5;
        const cy = hz.y - rad * 0.55;
        if (hz.delay > 0) {
          const frac = Math.max(0, Math.min(1, hz.delay / Math.max(0.1, hz.maxLife)));
          const blink = 0.35 + 0.4 * Math.sin(this.animTime * (16 + (1 - frac) * 28));
          hg.fillStyle(0xff4d4f, 0.24 * blink).fillCircle(hz.x, cy, rad);
          hg.lineStyle(2.5, 0xff922b, 0.92).strokeCircle(hz.x, cy, rad);
          hg.lineStyle(2, 0xffe066, 0.88).strokeCircle(hz.x, cy, Math.max(8, rad * frac));
          hg.lineStyle(3, 0xff3b3b, 0.95).lineBetween(hz.x - 9, cy - 9, hz.x + 9, cy + 9).lineBetween(hz.x + 9, cy - 9, hz.x - 9, cy + 9);
        } else {
          hg.fillStyle(0xff5a1f, 0.66).fillCircle(hz.x, cy, rad);
          hg.fillStyle(0xffe066, 0.58).fillCircle(hz.x, cy, rad * 0.58);
        }
        continue;
      }
      const col = hz.kind === 'curse' ? 0xae3ec9 : hz.kind === 'lava' ? 0xe8590c : hz.kind === 'pillar' ? 0xff922b : 0xff6b35;
      if (hz.delay > 0) {
        const pulse = 0.25 + 0.25 * Math.sin(this.animTime * 26);
        hg.fillStyle(col, pulse).fillRect(hz.x - hz.w / 2, hz.y - 8, hz.w, 10);
        hg.lineStyle(2, hz.unblockable ? 0xff3b3b : 0xffe066, 0.85).strokeRect(hz.x - hz.w / 2, hz.y - hz.h, hz.w, hz.h);
      } else {
        hg.fillStyle(col, 0.56).fillRect(hz.x - hz.w / 2, hz.y - hz.h, hz.w, hz.h);
        hg.fillStyle(0xfff3bf, 0.42).fillRect(hz.x - hz.w / 3, hz.y - hz.h * 0.6, (hz.w * 2) / 3, hz.h * 0.6);
      }
    }
  }

  private drawTelegraphsAndAuras() {
    const { p, b, stageIndex } = this.g;
    const st = getCampaignStage(stageIndex, this.g.mode);
    const skin = SKINS[this.g.skinId];
    const lowFx = this.progress.hudSettings.lowFx;
    const tg = this.teleGfx;
    const ag = this.auraGfx;
    tg.clear();
    ag.clear();

    for (let i = 0; i < this.eliteTagPool.length; i++) this.eliteTagPool[i].setVisible(false);
    for (let i = 0; i < this.enemyAuraPool.length; i++) this.enemyAuraPool[i].setVisible(false);
    let tagIdx = 0;
    let auraIdx = 0;
    const takeAura = (fxKey: 'elite-frenzy' | 'elite-armored', x: number, y: number, scale: number, tint: number, phaseOffset: number) => {
      const def = PIXEL_EFFECTS[fxKey];
      let sp = this.enemyAuraPool[auraIdx];
      if (!sp) {
        sp = this.add.image(0, 0, fxKey, 0).setDepth(11.5).setVisible(false);
        this.attachWorld(sp);
        this.enemyAuraPool.push(sp);
      }
      auraIdx++;
      const frame = Math.floor((((this.animTime + phaseOffset) % def.duration) / def.duration) * def.frames);
      if (sp.texture.key !== fxKey) sp.setTexture(fxKey, frame);
      else if (Number(sp.frame.name) !== frame) sp.setFrame(frame);
      sp.setOrigin(def.x / def.width, def.y / def.height)
        .setPosition(x, y)
        .setScale(scale)
        .setTint(tint)
        .setAlpha(0.86)
        .setVisible(true);
    };

    const pShadow = Math.max(0.35, 1 - (FLOOR - p.y) / 220);
    ag.fillStyle(0x05060c, 0.44).fillEllipse(p.x, FLOOR + 2, 36 * pShadow, 8 * pShadow);

    // Summoning totems HP + summon countdown bar
    if (this.g.state !== 'stageClear' && this.g.totems.length > 0) {
      for (const tm of this.g.totems) {
        ag.fillStyle(0x05060c, 0.5).fillEllipse(tm.x, FLOOR + 2, tm.w * 1.4, 10);
        const bw = 44;
        const bx = tm.x - bw / 2;
        const by = tm.y - tm.h - 18;
        ag.fillStyle(0x0a0d19, 0.88).fillRect(bx - 1, by - 1, bw + 2, 7);
        ag.fillStyle(0xda77f2).fillRect(bx, by, bw * Math.max(0, tm.hp / Math.max(1, tm.maxHp)), 5);
        const sumRatio = Math.max(0, Math.min(1, 1 - tm.summonT / Math.max(0.2, tm.summonInterval)));
        ag.fillStyle(0x161b26, 0.85).fillRect(bx - 1, by + 7, bw + 2, 3);
        ag.fillStyle(0xff8787).fillRect(bx, by + 7.5, bw * sumRatio, 2);
      }
    }

    // Enemy shadows, elite affix visual rings/tags, mini HP/posture/armor bars, warden links & telegraphs
    if (this.g.state !== 'stageClear' && this.g.enemies.length > 0) {
      let firstWarden: Enemy | null = null;
      for (let i = 0; i < this.g.enemies.length; i++) {
        const x = this.g.enemies[i];
        if (x.kind === 'warden' && x.hp > 0) {
          firstWarden = x;
          break;
        }
      }
      for (const e of this.g.enemies) {
        if (e.shieldedByWarden && firstWarden) {
          ag.lineStyle(2, 0x66d9e8, 0.45).lineBetween(e.x, e.y - 26, firstWarden.x, firstWarden.y - 28);
          if (!lowFx) {
            takeAura('elite-armored', e.x, e.y + 2, 0.86, 0x66d9e8, e.id * 0.23);
          } else {
            ag.lineStyle(2, 0x66d9e8, 0.72).strokeCircle(e.x, e.y - 26, 22);
          }
        }
        ag.fillStyle(0x05060c, 0.44).fillEllipse(e.x, FLOOR + 2, e.w * 1.15, 9);

        // Unmistakable visual signifiers for the 4 elite affixes
        if (e.eliteAffix) {
          const cy = e.y - e.h * 0.5;
          if (e.eliteAffix === 'frenzy') {
            if (!lowFx) {
              takeAura('elite-frenzy', e.x, e.y + 4, 0.76, 0xff5a4f, e.id * 0.19);
            } else {
              const rad = 22 + 3 * Math.sin(this.animTime * 22);
              ag.lineStyle(2, 0xff4d4f, 0.85).strokeCircle(e.x, cy, rad);
              for (let k = 0; k < 6; k++) {
                const a = this.animTime * 6 + (k * Math.PI) / 3;
                ag.lineStyle(2, 0xff8787, 0.9).lineBetween(e.x + Math.cos(a) * rad, cy + Math.sin(a) * rad, e.x + Math.cos(a) * (rad + 7), cy + Math.sin(a) * (rad + 7));
              }
            }
          } else if (e.eliteAffix === 'armored') {
            if (!lowFx && e.armorHp > 0 && !e.shieldedByWarden) {
              takeAura('elite-armored', e.x, e.y + 2, 0.9, 0x74c0fc, e.id * 0.29);
            } else if (lowFx || e.armorHp <= 0) {
              const r = 24;
              ag.lineStyle(2.5, e.armorHp > 0 ? 0x74c0fc : 0x5c6670, e.armorHp > 0 ? 0.88 : 0.35).beginPath();
              for (let k = 0; k < 6; k++) {
                const a = -Math.PI / 2 + (k * Math.PI) / 3;
                const hx = e.x + Math.cos(a) * r;
                const hy = cy + Math.sin(a) * r;
                if (k === 0) ag.moveTo(hx, hy);
                else ag.lineTo(hx, hy);
              }
              ag.closePath().strokePath();
            }
          } else if (e.eliteAffix === 'explosive') {
            const ep = 0.5 + 0.5 * Math.sin(this.animTime * 18);
            ag.fillStyle(0xff6b35, 0.16 + 0.14 * ep).fillCircle(e.x, cy, 18 + 4 * ep);
            ag.lineStyle(2, 0xffa94d, 0.85).strokeCircle(e.x, cy, 16 + 5 * ep);
          } else if (e.eliteAffix === 'leech') {
            for (let k = 0; k < 3; k++) {
              const a = this.animTime * 4.5 + (k * Math.PI * 2) / 3;
              ag.fillStyle(0x51cf66, 0.95).fillCircle(e.x + Math.cos(a) * 23, cy + Math.sin(a) * 14, 3.5);
            }
          }
        }

        // Mini HP bar + Posture bar + Armored elite bar
        const bw = e.kind === 'brute' || e.isMiniBoss || e.eliteAffix ? 48 : 34;
        const bx = e.x - bw / 2;
        const by = e.y - e.h - 14;
        ag.fillStyle(0x0a0d19, 0.85).fillRect(bx - 1, by - 1, bw + 2, 6);
        ag.fillStyle(e.isMiniBoss ? 0xff922b : 0xe03131).fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
        let extraTop = by - 3;
        if (e.armorMax > 0) {
          ag.fillStyle(0x101c28, 0.9).fillRect(bx - 1, by + 6, bw + 2, 3.5);
          ag.fillStyle(0x74c0fc).fillRect(bx, by + 6.5, bw * Math.max(0, Math.min(1, e.armorHp / e.armorMax)), 2.5);
        } else if (e.maxPosture >= 40 || e.posture > 0) {
          ag.fillStyle(0x161b26, 0.85).fillRect(bx - 1, by + 6, bw + 2, 3);
          ag.fillStyle(e.canExecute ? 0xffe066 : 0xffa94d).fillRect(bx, by + 6.5, bw * Math.min(1, e.posture / Math.max(1, e.maxPosture)), 2);
        }

        if (e.eliteAffix && tagIdx < this.eliteTagPool.length) {
          const tag = this.eliteTagPool[tagIdx++];
          const label =
            e.eliteAffix === 'frenzy'
              ? 'CUỒNG'
              : e.eliteAffix === 'armored'
                ? 'GIÁP'
                : e.eliteAffix === 'explosive'
                  ? 'NỔ'
                  : 'HỒI';
          const col =
            e.eliteAffix === 'frenzy'
              ? '#ff8787'
              : e.eliteAffix === 'armored'
                ? '#74c0fc'
                : e.eliteAffix === 'explosive'
                  ? '#ffa94d'
                  : '#69db7c';
          tag.setText(label).setColor(col).setPosition(e.x, extraTop).setVisible(true);
          extraTop -= 12;
        }

        // Dualblades marks pips
        if (e.marks > 0) {
          for (let m = 0; m < Math.min(5, e.marks); m++) {
            ag.fillStyle(0xe599f7).fillCircle(bx + 4 + m * 7, extraTop - 3, 2.5);
          }
        }

        // Shield front glint
        if (e.kind === 'shield' && e.shieldBrokenT <= 0) {
          ag.lineStyle(3, 0xa5f3fc, 0.82).lineBetween(e.x + e.dir * 21, e.y - 44, e.x + e.dir * 21, e.y - 8);
        }

        // Execution marker
        if (e.canExecute) {
          const exPulse = 0.65 + 0.35 * Math.sin(this.animTime * 18);
          ag.lineStyle(3, 0xffe066, exPulse).strokeCircle(e.x, e.y - e.h * 0.5, 22);
        }

        if (e.phase === 'windup') {
          const pulse = 0.24 + 0.16 * Math.sin(this.animTime * 28);
          const fillCol = e.unblockable ? 0xff2222 : 0xff4d4f;
          const lineCol = e.unblockable ? 0xff5a5a : 0xffd43b;
          if (e.kind === 'archer' || e.kind === 'mage') {
            const tx = e.dir > 0 ? W : 0;
            tg.lineStyle(3, e.unblockable ? 0xff3b3b : e.kind === 'mage' ? 0xae3ec9 : 0xff922b, 0.4 + pulse).lineBetween(e.x + e.dir * 16, e.aimY, tx, e.aimY);
            tg.lineStyle(1, 0xfff9db, 0.9).lineBetween(e.x + e.dir * 16, e.aimY, tx, e.aimY);
          } else if (e.kind === 'dasher') {
            const lx = e.dir > 0 ? e.x : Math.max(0, e.x - 280);
            const lw = e.dir > 0 ? Math.min(W - e.x, 280) : Math.min(e.x, 280);
            tg.fillStyle(fillCol, pulse).lineStyle(2, lineCol, 0.8);
            tg.fillRect(lx, FLOOR - e.h, lw, e.h).strokeRect(lx, FLOOR - e.h, lw, e.h);
          } else {
            const r = enemyAttackBox(e);
            tg.fillStyle(fillCol, pulse).lineStyle(2, lineCol, 0.8);
            tg.fillRect(r.x, r.y, r.w, r.h).strokeRect(r.x, r.y, r.w, r.h);
          }
          if (e.unblockable) {
            const gx = e.x;
            const gy = e.y - e.h - 24;
            tg.lineStyle(3.5, 0xff3b3b, 0.95).lineBetween(gx - 8, gy - 8, gx + 8, gy + 8).lineBetween(gx + 8, gy - 8, gx - 8, gy + 8);
          }
        } else if (e.phase === 'attack' && e.kind !== 'archer' && e.kind !== 'mage') {
          const r = enemyAttackBox(e);
          tg.fillStyle(0xff5a4f, 0.45).fillRect(r.x, r.y, r.w, r.h);
        }

        if (e.phase === 'stagger') {
          for (let k = 0; k < 3; k++) {
            const a = this.animTime * 5 + (k * Math.PI * 2) / 3;
            ag.fillStyle(0xffe066, 0.95).fillRect(e.x + Math.cos(a) * 18 - 2.5, e.y - e.h - 22 + Math.sin(a) * 5 - 2.5, 5, 5);
          }
        }
      }
    }
    if (this.g.bossActive && this.g.state !== 'stageClear') {
      const bShadow = Math.max(0.35, 1 - (FLOOR - b.y) / 260);
      ag.fillStyle(0x05060c, 0.5).fillEllipse(b.x, FLOOR + 2, b.w * 1.15 * bShadow, 12 * bShadow);

      if (b.shieldStanceT > 0) {
        ag.lineStyle(4, 0x74c0fc, 0.85).lineBetween(b.x + b.dir * 32, b.y - b.h + 6, b.x + b.dir * 32, b.y - 6);
      }
      if (b.counterStanceT > 0) {
        ag.lineStyle(3, 0xe599f7, 0.8).strokeCircle(b.x, b.y - b.h * 0.5, 42);
      }
      if (b.canExecute) {
        const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 18);
        ag.lineStyle(4, 0xffe066, pulse).strokeCircle(b.x, b.y - b.h * 0.52, 34);
      }

      const mv = getBossMove(b.id, b.moveId);
      if (b.phase === 'feint') {
        const fp = 0.4 + 0.4 * Math.sin(this.animTime * 36);
        tg.lineStyle(2.5, 0xffe066, fp).strokeCircle(b.x, b.y - b.h * 0.55, 36 + 10 * fp);
        tg.lineStyle(2, 0xffffff, fp).lineBetween(b.x - 18, b.y - b.h - 14, b.x + 18, b.y - b.h - 14);
      } else if (b.phase === 'windup') {
        const pulse = 0.24 + 0.16 * Math.sin(this.animTime * 28);
        const fillCol = b.unblockable ? 0xff1e1e : 0xff4d4f;
        const lineCol = b.unblockable ? 0xff6b6b : 0xffd43b;
        const ratio = Math.max(0.2, Math.min(1, b.t / Math.max(0.01, b.windupMax)));
        tg.fillStyle(fillCol, pulse).lineStyle(2.5, lineCol, 0.85);
        switch (mv.telegraph) {
          case 'arc': {
            const r = swipeBox(this.g);
            const cx = b.x + b.dir * 22;
            const cy = FLOOR - 42;
            tg.beginPath();
            tg.arc(cx, cy, Math.max(46, r.w * 0.72), b.dir > 0 ? -1.15 : Math.PI - 0.85, b.dir > 0 ? 0.85 : Math.PI + 1.15, false);
            tg.strokePath();
            tg.fillStyle(fillCol, pulse * 0.75).fillRect(r.x, r.y, r.w, r.h);
            break;
          }
          case 'overhead': {
            const r = swipeBox(this.g);
            tg.fillStyle(fillCol, pulse).fillRect(r.x, r.y - 36, r.w, r.h + 36);
            tg.lineStyle(3, lineCol, 0.92).strokeRect(r.x, r.y - 36, r.w, r.h + 36);
            tg.lineStyle(3, 0xffffff, 0.85).lineBetween(r.x + r.w * 0.5, r.y - 54, r.x + r.w * 0.5, FLOOR - 4);
            break;
          }
          case 'lane': {
            const br = bossBodyBox(this.g);
            const lx = b.dir > 0 ? b.x : 0;
            const lw = b.dir > 0 ? W - b.x : b.x;
            tg.fillRect(lx, FLOOR - b.chargeH, lw, b.chargeH).strokeRect(lx, FLOOR - br.h, lw, b.chargeH);
            for (let ax = lx + 30; ax < lx + lw - 12; ax += 48) {
              tg.lineStyle(2, lineCol, 0.72).lineBetween(ax, FLOOR - b.chargeH * 0.5, ax + b.dir * 16, FLOOR - b.chargeH * 0.5);
            }
            break;
          }
          case 'ring': {
            tg.fillEllipse(b.toX, FLOOR + 2, b.w * (1.2 + ratio * 0.8), 24);
            tg.strokeEllipse(b.toX, FLOOR + 2, b.w * (1.1 + (1 - ratio) * 0.8), 20);
            break;
          }
          case 'pillars': {
            for (const ox of [-120, 0, 120]) {
              const px = Math.max(40, Math.min(W - 40, b.toX + ox));
              tg.fillStyle(fillCol, pulse * 0.75).fillRect(px - 18, FLOOR - 120, 36, 120);
              tg.lineStyle(2, lineCol, 0.85).strokeRect(px - 18, FLOOR - 120, 36, 120);
            }
            break;
          }
          case 'feint': {
            tg.lineStyle(2.5, 0xffe066, 0.8).strokeCircle(b.x, b.y - b.h * 0.55, 34 + ratio * 22);
            const r = swipeBox(this.g);
            tg.lineStyle(2, 0xffe066, 0.55).strokeRect(r.x, r.y, r.w, r.h);
            break;
          }
          case 'clone': {
            tg.lineStyle(2.5, 0xda77f2, 0.85).strokeEllipse(b.x, FLOOR + 2, b.w * 1.6, 22);
            tg.lineStyle(2, 0xe599f7, 0.72).strokeCircle(b.x, b.y - b.h * 0.5, 32 + (1 - ratio) * 24);
            break;
          }
          case 'guard': {
            tg.lineStyle(3.5, 0x74c0fc, 0.9).strokeCircle(b.x, b.y - b.h * 0.5, 42);
            tg.lineStyle(4, 0xa5f3fc, 0.95).lineBetween(b.x + b.dir * 34, b.y - b.h, b.x + b.dir * 34, b.y - 4);
            break;
          }
          case 'radial': {
            const cy = b.y - b.h * 0.5;
            for (let k = 0; k < 6; k++) {
              const a = (k * Math.PI) / 3 + (1 - ratio) * 0.5;
              tg.lineStyle(2.5, lineCol, 0.82).lineBetween(b.x + Math.cos(a) * 18, cy + Math.sin(a) * 18, b.x + Math.cos(a) * 62, cy + Math.sin(a) * 62);
            }
            break;
          }
        }
        if (b.unblockable) {
          const gx = b.x;
          const gy = b.y - b.h - 28;
          tg.lineStyle(4, 0xff3b3b, 0.98).lineBetween(gx - 11, gy - 11, gx + 11, gy + 11).lineBetween(gx + 11, gy - 11, gx - 11, gy + 11);
        }
      } else if (b.phase === 'attack' && b.attack === 'swipe' && !mv.rangedOnly && mv.dmg > 0) {
        const r = swipeBox(this.g);
        tg.fillStyle(0xff5a4f, 0.52).fillRect(r.x, r.y, r.w, r.h);
      }

      if (b.marks > 0) {
        for (let m = 0; m < Math.min(5, b.marks); m++) {
          ag.fillStyle(0xe599f7).fillCircle(b.x - 16 + m * 8, b.y - b.h - 10, 3);
        }
      }

      if (b.phase === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = this.animTime * 5 + (i * Math.PI * 2) / 3;
          ag.fillStyle(0xffe066, 0.95).fillRect(b.x + Math.cos(a) * 28 - 3, b.y - b.h - 14 + Math.sin(a) * 7 - 3, 6, 6);
        }
      }

      if (st.biome === 'citadel' && this.g.state === 'play' && b.phase !== 'stagger') {
        this.vfx.queueLightPool(b.x, b.y - b.h * 0.5, b.w * 1.3, b.w * 1.3, 0x9c36b5, 0.14);
      } else if (st.biome === 'temple' && this.g.state === 'play') {
        this.vfx.queueLightPool(b.x, FLOOR + 2, b.w * 1.2, 18, 0xff6b35, 0.18);
      }
    }

    if (this.g.state !== 'respawn' && Math.abs(p.x - this.capeLagX) > 2) {
      const lag = Math.max(-22, Math.min(22, this.capeLagX - p.x));
      const sway = Math.sin(this.animTime * 16) * 2.5;
      const capeLight = Phaser.Display.Color.HexStringToColor(skin.capeLight).color;
      const capeDark = Phaser.Display.Color.HexStringToColor(skin.capeDark).color;
      const sx = p.x - p.face * 5;
      const sy = p.y - 34;
      ag.fillStyle(capeDark, 0.85).fillTriangle(sx, sy, sx + lag * 0.65, sy + 12 + sway * 0.5, sx + lag, sy + 22 + sway);
      ag.fillStyle(capeLight, 0.72).fillTriangle(sx, sy + 2, sx + lag * 0.55, sy + 10 + sway * 0.4, sx + lag * 0.85, sy + 18 + sway * 0.8);
    }

    if (p.blocking) {
      const parry = p.parryT > 0;
      const sx = p.x + p.face * 24;
      const sy = p.y - 28;
      ag.lineStyle(parry ? 5 : 3, parry ? 0xffe066 : 0x66d9e8, parry ? 0.95 : 0.65);
      ag.beginPath();
      ag.arc(sx - p.face * 10, sy, 27, p.face > 0 ? -0.95 : Math.PI - 0.95, p.face > 0 ? 0.95 : Math.PI + 0.95, false);
      ag.strokePath();
    }

    if (p.bloodBuffT > 0) {
      ag.lineStyle(2, 0xff6b6b, 0.72).strokeCircle(p.x, p.y - 28, 30);
    }
    if (p.dodgeEmpowerT > 0) {
      ag.lineStyle(2, 0x63e6be, 0.72).strokeCircle(p.x, p.y - 28, 25);
    }
    if (p.riposteT > 0) {
      const r = 28 + Math.sin(this.animTime * 24) * 5;
      ag.lineStyle(3, 0x5ef2ff, 0.78).strokeCircle(p.x, p.y - 28, r);
      ag.fillStyle(0xffe066, 0.14).fillCircle(p.x, p.y - 28, r);
    } else if (p.charge >= 3) {
      ag.lineStyle(2, skin.slashMidNum, 0.5 + 0.3 * Math.sin(this.animTime * 14)).strokeCircle(p.x, p.y - 28, 26);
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
    const bevel = 8;
    const points = [
      { x: x + bevel, y }, { x: x + w, y },
      { x: x + w, y: y + hg - bevel }, { x: x + w - bevel, y: y + hg },
      { x, y: y + hg }, { x, y: y + bevel },
    ];
    h.fillStyle(0x101a21, 0.93).fillPoints(points, true);
    h.lineStyle(1, borderColor, 0.9).strokePoints(points, true);
    h.fillStyle(cornerColor, 0.85).fillRect(x + bevel, y, Math.min(54, w / 3), 2);
  }

  private isNearExecutable(): boolean {
    const p = this.g.p;
    if (this.g.bossActive && this.g.b.hp > 0 && this.g.b.canExecute && Math.abs(this.g.b.x - p.x) <= EXECUTE_RANGE) return true;
    for (const e of this.g.enemies) {
      if (e.hp > 0 && e.canExecute && Math.abs(e.x - p.x) <= EXECUTE_RANGE) return true;
    }
    return false;
  }

  private updateActionControls(dt: number, game: Game) {
    if (!this.actionControls.visible) return;
    const pressedSet = this.pressedActions;
    pressedSet.clear();
    for (const id of this.actionPointers.values()) if (id) pressedSet.add(id);
    const btnLerp = 1 - Math.exp(-18 * dt);
    for (const entry of this.touchBtnVisuals) {
      entry.pressed = pressedSet.has(entry.def.id);
      const targetScale = entry.pressed ? 0.9 : 1;
      const delta = targetScale - entry.scale;
      entry.scale = Math.abs(delta) < 0.001 ? targetScale : entry.scale + delta * btnLerp;
    }

    this.drawTouchActionButtons(game);
  }

  private drawTouchActionButtons(game: Game) {
    const { p } = game;
    const weapon = WEAPONS[game.weaponId];
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 12);
    const hudS = this.progress.hudSettings.btnScale || 1;
    const hudA = this.progress.hudSettings.btnAlpha || 0.72;
    const execReady = !game.practice && this.isNearExecutable();
    const chargeFrac = p.chargeHoldT > 0.05 ? Math.min(1, p.chargeHoldT / Math.max(0.1, weapon.chargeTime)) : 0;

    for (const entry of this.touchBtnVisuals) {
      const { def, gfx, label, pressed, scale } = entry;
      const effScale = scale * hudS;
      const r = def.r * effScale;
      const shakeX = def.id === 'tonic' && this.tonicShakeUntil > this.animTime
        ? Math.sin((this.tonicShakeUntil - this.animTime) * 65) * 4 * effScale
        : 0;
      const cx = def.cx + shakeX;
      const cy = def.cy;

      let fill = def.fill;
      let rim = def.rim;
      let glow = 0;
      let cdFrac = 0;
      let labelText = def.label;
      let dimmed = false;
      let potionIcon = '';

      if (def.id === 'slash') {
        if (execReady) {
          rim = 0xffe066;
          glow = 0.55 + 0.25 * pulse;
          labelText = 'LIỄU!';
        } else if (p.riposteT > 0) {
          rim = 0x5ef2ff;
          glow = 0.4 + 0.25 * pulse;
          labelText = 'PHẢN!';
        } else if (chargeFrac >= 1) {
          rim = 0xffe066;
          glow = 0.45;
        }
      } else if (def.id === 'block') {
        if (p.stunT > 0) {
          fill = 0x3b1219;
          rim = 0xff5a4f;
        } else if (p.blocking && p.parryT > 0) {
          rim = 0xffe066;
          glow = 0.45;
        } else if (p.blocking) glow = 0.24;
      } else if (def.id === 'dash' && p.dashCd > 0) {
        const fullCd = weapon.dashCd * SKINS[game.skinId].dashCdMult;
        cdFrac = Math.min(1, p.dashCd / Math.max(0.05, fullCd));
      } else if (def.id === 'skill1' && p.skill1Cd > 0) {
        cdFrac = Math.min(1, p.skill1Cd / Math.max(0.1, weapon.skill1.cd));
      } else if (def.id === 'skill2' && p.skill2Cd > 0) {
        cdFrac = Math.min(1, p.skill2Cd / Math.max(0.1, weapon.skill2.cd));
      } else if (def.id === 'tonic') {
        const tonic = potionHudState(this.selectedPotion, this.progress.chronicle.tonic, game.tonicCd, game.mode === 'training');
        potionIcon = tonic.icon;
        labelText = tonic.label;
        dimmed = tonic.dimmed;
        cdFrac = tonic.cooldownFraction;
      } else if (def.id === 'ulti') {
        if (p.charge >= 3) {
          rim = 0xffe066;
          glow = 0.5 + 0.3 * pulse;
        } else {
          dimmed = true;
        }
      }

      const guardActive = def.id === 'block' && p.blocking;
      const drawKey = `${cx.toFixed(2)}/${effScale.toFixed(2)}/${hudA.toFixed(2)}/${pressed}/${fill}/${rim}/${glow.toFixed(2)}/${cdFrac.toFixed(2)}/${chargeFrac.toFixed(2)}/${guardActive}/${dimmed}/${labelText}/${potionIcon}`;
      if (drawKey === entry.drawKey) continue;
      entry.drawKey = drawKey;
      gfx.clear();

      drawRoundButton(gfx, cx, cy, r, fill, rim, hudA, pressed, dimmed, glow,
        def.id === 'slash' || def.id === 'ulti' ? 3 : 2);

      // The potion icon and count sit inside the same control frame.
      if (def.id === 'tonic' && entry.icon) {
        if (entry.icon.texture.key !== potionIcon) entry.icon.setTexture(potionIcon);
        entry.icon.setPosition(cx, cy - 5 * effScale).setScale(POTION_ART.scale)
          .setAlpha(dimmed ? 0.35 : Math.max(0.72, hudA));
        label.setPosition(cx, cy + r * 0.48).setScale(effScale)
          .setAlpha(dimmed ? 0.48 : Math.max(0.72, hudA));
        this.setTextIfChanged(label, labelText, dimmed ? '#8d96a8' : '#f7efd8');
        if (cdFrac > 0.02) {
          const y = cy + r * 0.99;
          gfx.fillStyle(0x070912, 0.9).fillRect(cx - r * 0.7, y, r * 1.4, 3);
          gfx.fillStyle(rim, 0.95).fillRect(cx - r * 0.7, y, r * 1.4 * cdFrac, 3);
        }
        continue;
      }

      if (def.id === 'slash' && chargeFrac > 0.05) {
        gfx.lineStyle(4, chargeFrac >= 1 ? 0xffe066 : 0x66d9e8, 0.95);
        gfx.beginPath().arc(cx, cy, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeFrac, false).strokePath();
      }

      if (cdFrac > 0.02) {
        gfx.fillStyle(0x070912, 0.68);
        gfx.beginPath();
        gfx.moveTo(cx, cy);
        gfx.arc(cx, cy, r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * cdFrac, false);
        gfx.closePath();
        gfx.fillPath();
      }

      const iy = cy - r * 0.24;
      const ic = pressed ? 0xffffff : dimmed ? 0x9aa5b1 : 0xfff3df;
      if (def.id === 'slash') {
        gfx.fillStyle(ic, 0.98).beginPath();
        gfx.moveTo(cx - 5 * effScale, iy + 1 * effScale);
        gfx.lineTo(cx + 5 * effScale, iy - 11 * effScale);
        gfx.lineTo(cx + 13 * effScale, iy - 13 * effScale);
        gfx.lineTo(cx + 11 * effScale, iy - 5 * effScale);
        gfx.lineTo(cx - 1 * effScale, iy + 5 * effScale);
        gfx.closePath().fillPath();
        gfx.lineStyle(3 * effScale, rim, 1).lineBetween(cx - 9 * effScale, iy - 1 * effScale, cx + 1 * effScale, iy + 9 * effScale);
      } else if (def.id === 'block') {
        gfx.lineStyle(2.5 * effScale, ic, 0.96);
        gfx.beginPath();
        gfx.moveTo(cx, iy - 9 * effScale);
        gfx.lineTo(cx + 8 * effScale, iy - 5 * effScale);
        gfx.lineTo(cx + 7 * effScale, iy + 3 * effScale);
        gfx.lineTo(cx, iy + 9 * effScale);
        gfx.lineTo(cx - 7 * effScale, iy + 3 * effScale);
        gfx.lineTo(cx - 8 * effScale, iy - 5 * effScale);
        gfx.closePath();
        gfx.strokePath();
        gfx.fillStyle(0xffe066, guardActive ? 0.95 : 0.6).fillCircle(cx, iy - 1 * effScale, 2.5 * effScale);
      } else if (def.id === 'dash') {
        gfx.lineStyle(2.4 * effScale, ic, cdFrac > 0 ? 0.45 : 0.95);
        for (const ox of [-4, 3]) {
          gfx.beginPath();
          gfx.moveTo(cx + (ox - 3) * effScale, iy - 4 * effScale);
          gfx.lineTo(cx + (ox + 2) * effScale, iy);
          gfx.lineTo(cx + (ox - 3) * effScale, iy + 4 * effScale);
          gfx.strokePath();
        }
      } else if (def.id === 'jump') {
        gfx.lineStyle(2.4 * effScale, ic, 0.95);
        for (const oy of [-3, 3]) {
          gfx.beginPath();
          gfx.moveTo(cx - 5 * effScale, iy + (oy + 2.5) * effScale);
          gfx.lineTo(cx, iy + (oy - 2.5) * effScale);
          gfx.lineTo(cx + 5 * effScale, iy + (oy + 2.5) * effScale);
          gfx.strokePath();
        }
      } else if (def.id === 'skill1' || def.id === 'skill2') {
        gfx.fillStyle(ic, cdFrac > 0 ? 0.4 : 0.92).fillTriangle(cx, iy - 6 * effScale, cx - 5 * effScale, iy + 3 * effScale, cx + 5 * effScale, iy + 3 * effScale);
        if (def.id === 'skill2') {
          gfx.fillStyle(rim, 0.9).fillCircle(cx, iy - 2 * effScale, 2.2 * effScale);
        }
      } else if (def.id === 'ulti') {
        gfx.lineStyle(2 * effScale, ic, dimmed ? 0.45 : 0.98);
        gfx.strokeCircle(cx, iy, 6 * effScale);
        gfx.fillStyle(p.charge >= 3 ? 0xffe066 : ic, dimmed ? 0.4 : 0.98).fillCircle(cx, iy, 3 * effScale);
      }

      label.setPosition(cx, cy + r * 0.44).setScale(effScale).setAlpha(Math.max(0.55, hudA));
      this.setTextIfChanged(
        label,
        labelText,
        execReady && def.id === 'slash'
          ? '#ffe066'
          : def.id === 'slash' && p.riposteT > 0
            ? '#5ef2ff'
            : def.id === 'ulti' && p.charge >= 3
              ? '#ffe066'
              : dimmed
                ? '#8d96a8'
                : '#f7efd8'
      );
    }
  }

  private drawHud() {
    const { p, b, stageIndex } = this.g;
    this.setTextIfChanged(
      this.statsTxt,
      `${this.g.stageTime.toFixed(1)}s • Chết: ${this.g.deaths}\nParry: ${this.g.parries} • Max x${this.g.maxCombo}`
    );
    this.setTextIfChanged(
      this.comboTxt,
      this.g.comboHits >= 2 ? `x${this.g.comboHits} HIT` : '',
      this.g.comboHits >= 8 ? '#ff8787' : '#ffe066'
    );

    if (this.g.mode === 'training') {
      const dps = this.g.stageTime > 0.5 ? (this.g.trainingDamageTotal / this.g.stageTime).toFixed(1) : '0.0';
      this.setTextIfChanged(
        this.trainingStatsTxt,
        `Tổng ST: ${this.g.trainingDamageTotal.toFixed(1)} · TB/giây: ${dps} · ${p.comboStep ? `${p.comboRoute === 'advance' ? 'Tiến đòn' : 'Tại chỗ'} ${p.comboStep}/3` : 'Tiến + Chém để đổi chuỗi'}`
      );
    }

    let totemHpSum = 0;
    let totemMaxSum = 0;
    for (let i = 0; i < this.g.totems.length; i++) {
      totemHpSum += this.g.totems[i].hp;
      totemMaxSum += this.g.totems[i].maxHp;
    }

    const key = [
      stageIndex, this.g.segmentIndex, this.g.bossActive, this.g.state, this.g.enemies.length, this.g.mode,
      this.g.waveObjective, this.g.objectiveTimer.toFixed(1), this.g.totems.length, Math.ceil(totemHpSum),
      this.g.pendingSpawns.length, this.g.reinforcementsLeft,
      this.g.skinId, this.g.weaponId, this.g.weaponLevel, this.g.characterLevel, p.hp, p.maxHp, this.playerHpTrail, p.guard, p.maxGuard,
      p.stunT > 0, p.blocking && p.parryT > 0, p.charge, p.riposteT > 0, p.bloodSeals,
      b.id, b.hp, b.maxHp, b.posture, b.armorHp, b.phase, b.phaseIdx, this.bossHpTrail, this.touchUiVisible, this.touchMove,
      this.progress.hudSettings.btnAlpha,
    ].join('/');
    if (key === this.hudDrawKey) return;
    this.hudDrawKey = key;

    const st = getCampaignStage(stageIndex, this.g.mode);
    const bCfg = getBossConfig(b.id);
    const skin = SKINS[this.g.skinId];
    const weapon = WEAPONS[this.g.weaponId];
    const waveCount = st.segments.filter((s) => s.kind === 'wave').length;
    const h = this.hudGfx;
    h.clear();

    this.drawPanelFrame(h, 12, 10, 205, 115, 0x506168, 0xb5c7ad);
    const hpRatio = Math.max(0, p.hp / p.maxHp);
    const hpTrail = Math.max(hpRatio, Math.min(1, this.playerHpTrail / p.maxHp));
    h.fillStyle(0x26333b).fillRect(24, 30, 180, 7);
    h.fillStyle(0xe4c396).fillRect(24, 30, 180 * hpTrail, 7);
    h.fillStyle(hpRatio > 0.3 ? 0x78c4a4 : 0xef8070).fillRect(24, 30, 180 * hpRatio, 7);
    h.fillStyle(0xffffff, 0.23).fillRect(24, 30, 180 * hpRatio, 2);
    this.setTextIfChanged(this.pHpTxt, `CẤP ${this.g.characterLevel} · HP ${fmtHp(p.hp)}/${p.maxHp}`);

    const guard = Math.max(0, p.guard / p.maxGuard);
    const guardColor =
      p.stunT > 0 ? 0xff786a : p.blocking && p.parryT > 0 ? 0xf2cc86 : guard < 0.35 ? 0xe59f6a : 0x73b8cc;
    h.fillStyle(0x26333b).fillRect(88, 46, 116, 5);
    h.fillStyle(guardColor).fillRect(88, 46, 116 * guard, 5);
    this.setTextIfChanged(this.pGuardTxt, p.stunT > 0 ? 'VỠ THẾ!' : 'THẾ THỦ', p.stunT > 0 ? '#ef8070' : '#a8ccd3');

    for (let i = 0; i < 3; i++) {
      const x = 29 + i * 15;
      const color = i < p.charge ? (p.charge >= 3 ? 0xf2cc86 : 0x75bcac) : 0x46535b;
      h.fillStyle(color).fillTriangle(x, 59, x - 5, 64, x, 69);
      h.fillTriangle(x, 59, x + 5, 64, x, 69);
    }
    this.setTextIfChanged(
      this.pChargeTxt,
      p.riposteT > 0 ? weapon.parryCounterName : p.charge >= 3 ? `TUYỆT: ${weapon.ultiName}` : `Nội tại ${p.charge}/3`,
      p.riposteT > 0 ? '#a3ded1' : p.charge >= 3 ? '#f4ce8c' : '#aebdb8'
    );
    const sealTxt = this.g.weaponId === 'bloodblade' && p.bloodSeals > 0 ? ` · Ấn ${p.bloodSeals}` : '';
    this.setTextIfChanged(this.pMetaTxt, `${skin.name}\n${weapon.name}${this.g.weaponLevel ? ' +' + this.g.weaponLevel : ''}${sealTxt}`, '#c2c8bd');

    const centerX = 248;
    const centerW = 304;
    const accent = this.g.state === 'gate' ? 0x80c6ad : this.g.bossActive ? 0xdb8375 : 0xc29b65;
    const hasWaveBar = !this.g.bossActive && this.g.state !== 'gate' && (this.g.waveObjective === 'survive' || this.g.waveObjective === 'destroyTotem');
    this.drawPanelFrame(h, centerX, 10, centerW, this.g.bossActive ? 60 : hasWaveBar ? 58 : 54, 0x505961, accent);
    if (!this.g.bossActive) {
      this.setTextIfChanged(this.bossNameTxt, this.g.mode === 'training' ? 'Phòng Luyện Tập' : `Ải ${st.index + 1} · ${st.name}`);
      if (hasWaveBar && this.g.waveObjective === 'survive') {
        const sRatio = Math.max(0, Math.min(1, this.g.objectiveTimer / Math.max(1, this.g.objectiveDuration)));
        h.fillStyle(0x1f2530).fillRect(centerX + 17, 30, centerW - 34, 4);
        h.fillStyle(this.g.objectiveTimer <= 8 ? 0xffe066 : 0x76bba6).fillRect(centerX + 17, 30, (centerW - 34) * sRatio, 4);
      } else if (hasWaveBar && this.g.waveObjective === 'destroyTotem') {
        const tRatio = totemMaxSum > 0 ? Math.max(0, Math.min(1, totemHpSum / totemMaxSum)) : 0;
        h.fillStyle(0x1f2530).fillRect(centerX + 17, 30, centerW - 34, 4);
        h.fillStyle(0xda77f2).fillRect(centerX + 17, 30, (centerW - 34) * tRatio, 4);
      }
      const segCount = st.segments.length;
      const gap = 4;
      const segmentWidth = (centerW - 34 - (segCount - 1) * gap) / segCount;
      for (let i = 0; i < segCount; i++) {
        const done = i < this.g.segmentIndex || (i === this.g.segmentIndex && this.g.state === 'gate');
        h.fillStyle(done ? 0x76bba6 : i === this.g.segmentIndex ? 0xd4ad72 : 0x34434b)
          .fillRect(centerX + 17 + i * (segmentWidth + gap), 36, segmentWidth, 3);
      }
      const subText =
        this.g.state === 'gate'
          ? 'Qua cổng bên phải ›'
          : this.g.mode === 'training'
            ? 'Thử combo, Parry & phá thế'
            : this.g.waveObjective === 'survive'
              ? `SỐNG SÓT: ${this.g.objectiveTimer.toFixed(1)}s · Quái: ${this.g.enemies.length}`
              : this.g.waveObjective === 'destroyTotem'
                ? `PHÁ TRỤ TRIỆU HỒI (${this.g.totems.length}/${this.g.totalTotems})`
                : `Đợt ${this.g.segmentIndex + 1}/${waveCount} · Còn ${this.g.enemies.length + this.g.pendingSpawns.length} quái${this.g.reinforcementsLeft > 0 ? ` · +${this.g.reinforcementsLeft} vb` : ''}`;
      const subCol =
        this.g.state === 'gate'
          ? '#98dbca'
          : this.g.waveObjective === 'survive' && this.g.objectiveTimer <= 8
            ? '#ffe066'
            : this.g.waveObjective === 'destroyTotem'
              ? '#e599f7'
              : '#bfc9c1';
      this.setTextIfChanged(this.bossSubTxt, subText, subCol);
    } else {
      const totalPhases = bCfg.phaseThresholds.length + 1;
      const trail = Math.max(0, Math.min(1, this.bossHpTrail / Math.max(1, b.maxHp)));
      const health = Math.max(0, Math.min(1, b.hp / Math.max(1, b.maxHp)));
      const postureRatio = Math.max(0, Math.min(1, b.posture / Math.max(1, b.maxPosture)));
      const color = b.phase === 'stagger' ? 0xe3bc73 : b.phaseIdx >= 2 ? 0xff785f : 0xcf7469;

      // HP Bar
      h.fillStyle(0x372a31).fillRect(centerX + 17, 30, centerW - 34, 6);
      h.fillStyle(0xe4c396).fillRect(centerX + 17, 30, (centerW - 34) * trail, 6);
      h.fillStyle(color).fillRect(centerX + 17, 30, (centerW - 34) * health, 6);

      // Posture Bar
      h.fillStyle(0x1f2530).fillRect(centerX + 17, 38, centerW - 34, 4);
      h.fillStyle(b.canExecute ? 0xffe066 : 0xffa94d).fillRect(centerX + 17, 38, (centerW - 34) * postureRatio, 4);

      // Lava Colossus Armor indicator
      if (b.armorMax > 0) {
        const armorRatio = Math.max(0, Math.min(1, b.armorHp / b.armorMax));
        h.fillStyle(0x1a2530).fillRect(centerX + 17, 43, centerW - 34, 2.5);
        h.fillStyle(0x74c0fc).fillRect(centerX + 17, 43, (centerW - 34) * armorRatio, 2.5);
      }

      // Phase pips
      for (let pi = 0; pi < totalPhases; pi++) {
        h.fillStyle(pi < b.phaseIdx ? 0xffd43b : 0x3b4450).fillCircle(centerX + centerW - 22 - pi * 10, 20, 3);
      }

      this.setTextIfChanged(this.bossNameTxt, `${this.g.mode === 'chronicleNgPlus' ? st.bossName : this.g.mode === 'chronicle' ? STORY_BEATS[this.g.stageIndex].bossName : bCfg.name}${this.g.mode === 'bossRush' ? ` (${this.g.segmentIndex + 1}/${BOSS_RUSH_COUNT})` : ''}`);
      const status =
        this.g.state === 'stageClear'
          ? 'Đã hạ boss · Qua cổng ›'
          : b.canExecute
            ? 'MẤT THẾ! Lại gần KẾT LIỄU!'
            : b.armorHp > 0 && b.armorExposedT <= 0
              ? `GIÁP ${Math.ceil(b.armorHp)} · ${fmtHp(b.hp)}/${b.maxHp}`
              : `GĐ ${b.phaseIdx}/${totalPhases} · ${fmtHp(b.hp)} / ${b.maxHp} HP`;
      this.setTextIfChanged(this.bossSubTxt, status, b.canExecute ? '#ffe066' : b.phaseIdx >= 2 ? '#ff9a86' : '#e6c599');
    }

    this.drawPanelFrame(h, W - 204, 10, 190, 41, 0x465760, 0xa89673);

    if (this.touchUiVisible) drawTouchDirections(h, this.touchMove, this.progress.hudSettings.btnAlpha || 0.72);
  }
}

void loadGameFont().then(() => {
  try {
    new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-root',
      width: W,
      height: H,
      backgroundColor: '#0b0e1a',
      audio: { noAudio: true },
      // Allow a small RAF timing margin so 60 Hz displays keep rendering each frame.
      fps: { limit: 62 },
      render: { pixelArt: true, antialias: false, roundPixels: false },
      scene: Fight,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    });
  } catch (err) {
    showFatalError(err);
  }
});
