import { COMBO_ART } from './combo-visuals';
import { comboChain, groundComboStep, type ComboRoute } from './combos';
import Phaser from 'phaser';
import { MAX_COMBAT_ZOOM, MAX_VERTICAL_SHAKE, type frameCombat } from './combat-camera';
import { FLOOR, H, W } from './logic';
import { PIXEL_EFFECTS, type PixelEffectId } from './pixel-effects';
import { SPRITE_DENSITY } from './pixel-buf';
import { RUNES, getWeaponVisualTier } from './forge';
import { ATLAS_KEY } from './sprites';
import type { BiomeId, RuneId, SkinId, SlashKind, WeaponId } from './types';
import { GAME_FONT } from './ui/typeface';
import type { GameViewport, renderViewport } from './viewport';
import { WEAPONS } from './weapons';
import { POTION_ART, potionAnimKey, potionFxKey, type PotionId } from './potion-art-data';
import { V5_SLASH_SIZE, slashFrame } from './art-v5-data';
import { SKINS, type CosmeticSkinId } from './skins';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  gravity: number;
  bounce: boolean;
  addGlow: boolean;
}

interface Ring {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: number;
  lineW: number;
}

interface PixelEffect {
  sprite: Phaser.GameObjects.Image;
  id: PixelEffectId;
  elapsed: number;
  duration: number;
}

interface V5SlashEffect {
  sprite: Phaser.GameObjects.Image;
  tier: CosmeticSkinId;
  elapsed: number;
  cooldown: number;
}

interface Starburst {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  color: number;
  core: number;
  rays: number;
}

interface CutLine {
  x: number;
  y: number;
  angle: number;
  len: number;
  life: number;
  maxLife: number;
  color: number;
  core: number;
}

interface LightPool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: number;
  alpha: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  large: boolean;
}

interface Ghost {
  sprite: Phaser.GameObjects.Image;
  active: boolean;
  life: number;
  maxLife: number;
  startAlpha: number;
}

interface FloatingText {
  text: Phaser.GameObjects.Text;
  active: boolean;
  vy: number;
  life: number;
  maxLife: number;
  pop: boolean;
}

const MAX_SPARKS = 100;
const MAX_DYNAMIC_LIGHTS = 18;
const MAX_RINGS = 28;
const MAX_BURSTS = 16;
const MAX_CUT_LINES = 24;
const GHOST_POOL_SIZE = 18;
const TEXT_POOL_SIZE = 16;
const PIXEL_EFFECT_POOL_SIZE = 20;
const V5_SLASH_POOL_SIZE = 4;
const BACKDROP_MARGIN_X = 420;
const BACKDROP_MARGIN_Y = 320;
const BACKDROP_TEXTURE = 'arena-backdrop';
const AMBIENT_INTERVAL = 1 / 20;

const PORTAL_X = W - 52;
const PORTAL_SCALE = 1.22 / SPRITE_DENSITY;
const PORTAL_VFX_Y = FLOOR - 16;
const PORTAL_VFX_SCALE = 0.72;

const AMBIENT_COLORS: Record<BiomeId, number> = {
  forest: 0xbef574, marsh: 0xb5dcd7, temple: 0xff922b, forge: 0xe98c59, snow: 0xb5e8f4, citadel: 0xda77f2,
};

export const BIOME_PORTAL_TINT: Record<BiomeId, number> = {
  forest: 0x63e6be, marsh: 0x96f2d7, temple: 0xff922b, forge: 0xe8590c, snow: 0x74c0fc, citadel: 0xda77f2,
};

const GROUND_ANCHORED_FX = new Set<PixelEffectId>([
  'ground-slam',
  'boss-fissure',
  'boss-flame-pillar',
  'boss-frost-nova',
  'boss-void-pillar',
  'skill-quake',
  'skill-armor-break',
  'skill-thunder-slam',
  'ice-spikes',
]);

export function shouldOverlayCosmeticSlash(kind: SlashKind): boolean {
  return kind === 'combo1' || kind === 'combo2' || kind === 'combo3' || kind === 'air' || kind === 'air2';
}

export function resolveWeaponSkillFx(
  weapon: WeaponId,
  kind: SlashKind,
  route: ComboRoute = 'standard'
): PixelEffectId {
  const step = groundComboStep(kind);
  if (step) return COMBO_ART[comboChain(weapon, route)[step - 1].motion].effect;
  switch (kind) {
    case 'air':
    case 'air2':
      return 'air-crescent';
    case 'airPlunge':
      return 'ground-slam';
    case 'dashThrust':
      return 'thrust';
    case 'execute':
      return 'hero-execute';
    case 'parryCounter':
      if (weapon === 'greatsword' || weapon === 'hammer') return 'heavy-cleave';
      if (weapon === 'dualblades' || weapon === 'scythe') return 'double-slash';
      return 'thrust';
    case 'charge':
      if (weapon === 'spear') return 'skill-dragon-lance';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-armor-break';
      if (weapon === 'dualblades') return 'double-slash';
      if (weapon === 'scythe') return 'skill-scythe-reap';
      if (weapon === 'bloodblade') return 'skill-blood-ritual';
      return 'heavy-cleave';
    case 'skill1':
      if (weapon === 'sword') return 'skill-moon-wave';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-armor-break';
      if (weapon === 'dualblades') return 'skill-shadow-detonate';
      if (weapon === 'spear') return 'dagger-flurry';
      if (weapon === 'bloodblade') return 'skill-blood-ritual';
      return 'skill-scythe-reap';
    case 'skill2':
      if (weapon === 'sword') return 'dagger-flurry';
      if (weapon === 'greatsword' || weapon === 'hammer') return 'skill-quake';
      if (weapon === 'dualblades') return 'skill-shadow-detonate';
      if (weapon === 'spear') return 'spin-slash';
      if (weapon === 'bloodblade') return 'skill-blood-ritual';
      return 'skill-scythe-reap';
    case 'ulti':
      if (weapon === 'sword') return 'skill-moon-wave';
      if (weapon === 'greatsword') return 'skill-quake';
      if (weapon === 'hammer') return 'skill-thunder-slam';
      if (weapon === 'dualblades') return 'dagger-flurry';
      if (weapon === 'spear') return 'skill-dragon-lance';
      if (weapon === 'bloodblade') return 'skill-blood-ritual';
      return 'skill-scythe-reap';
    default:
      return weapon === 'spear' ? 'thrust' : 'sword-slash';
  }
}

export class VfxManager {
  private backdrop: Phaser.GameObjects.Image;
  private backdropBiome: BiomeId | null = null;
  private ambientT = 0;
  private bgGfx: Phaser.GameObjects.Graphics;
  private bgAddGfx: Phaser.GameObjects.Graphics;
  private vfxGfx: Phaser.GameObjects.Graphics;
  private addGfx: Phaser.GameObjects.Graphics;
  private flashRect: Phaser.GameObjects.Rectangle;
  private wipeRect: Phaser.GameObjects.Rectangle;
  private portalLabel: Phaser.GameObjects.Text;
  private portalArch: Phaser.GameObjects.Image;
  private portalRunes: Phaser.GameObjects.Image;
  private portalVfx: Phaser.GameObjects.Image;
  private portalState: 'closed' | 'opening' | 'open' | 'entering' = 'closed';
  private portalAnimT = 0;
  private portalBiome: BiomeId = 'forest';

  private sparks: Spark[] = [];
  private freeSparks: Spark[] = Array.from({ length: MAX_SPARKS }, () => ({
    x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, size: 0, color: 0, gravity: 0, bounce: false, addGlow: false,
  }));
  private rings: Ring[] = [];
  private pixelEffects: PixelEffect[] = [];
  private pixelEffectCursor = 0;
  private v5Slashes: V5SlashEffect[] = [];
  private v5SlashCursor = 0;
  private potionEffects = new Set<Phaser.GameObjects.Sprite>();
  private bursts: Starburst[] = [];
  private cutLines: CutLine[] = [];
  private dynamicLights: LightPool[] = Array.from({ length: MAX_DYNAMIC_LIGHTS }, () => ({
    x: 0, y: 0, rx: 0, ry: 0, color: 0, alpha: 0,
  }));
  private lightCount = 0;
  private motes: Mote[] = [];

  private ghostPool: Ghost[] = [];
  private ghostCursor = 0;
  private textPool: FloatingText[] = [];
  private textCursor = 0;

  private currentBiome: BiomeId = 'forest';
  private flashAlpha = 0;
  private flashColor = 0xffffff;
  private transitionT = 0;
  private lightningAlpha = 0;

  private shakeTrauma = 0;
  private punchX = 0;
  private punchY = 0;
  private zoomPulse = 0;
  private framingX = W / 2;
  private framingZoom = 1;
  private elapsed = 0;
  private lowFx = false;
  private noShake = false;
  private noFlash = false;
  private resolution = 1;
  private cameraScrollX = 0;
  private cameraScrollY = 0;
  private viewportWidth = W;
  private viewportLeft = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly uiCamera: Phaser.Cameras.Scene2D.Camera
  ) {
    this.backdrop = scene.add.image(-BACKDROP_MARGIN_X, -BACKDROP_MARGIN_Y, '__DEFAULT').setOrigin(0).setDepth(0);
    this.bgGfx = scene.add.graphics().setDepth(2);
    this.bgAddGfx = scene.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
    this.vfxGfx = scene.add.graphics().setDepth(30);
    this.addGfx = scene.add.graphics().setDepth(32).setBlendMode(Phaser.BlendModes.ADD);

    this.flashRect = scene.add
      .rectangle(W / 2, H / 2, W + 2 * BACKDROP_MARGIN_X, H + 2 * BACKDROP_MARGIN_Y, 0xffffff, 0)
      .setDepth(28)

      .setVisible(false);
    this.wipeRect = scene.add
      .rectangle(-W, H / 2, W + 80, H + 40, 0x090b14, 1)
      .setDepth(85)

      .setVisible(false);

    this.portalLabel = scene.add
      .text(PORTAL_X - 6, FLOOR - 146, 'TIẾP ▶', {
        fontFamily: GAME_FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(38)
      .setVisible(false);

    this.portalArch = scene.add
      .image(PORTAL_X, FLOOR + 2, ATLAS_KEY, 'lobby_portal')
      .setOrigin(0.5, 0.965)
      .setScale(PORTAL_SCALE)
      .setDepth(8)
      .setVisible(false);

    this.portalRunes = scene.add
      .image(PORTAL_X, FLOOR + 2, ATLAS_KEY, 'lobby_portal_runes')
      .setOrigin(0.5, 0.965)
      .setScale(PORTAL_SCALE)
      .setDepth(9)
      .setVisible(false);

    const pLoop = PIXEL_EFFECTS['portal-loop'];
    this.portalVfx = scene.add
      .image(PORTAL_X, PORTAL_VFX_Y, 'portal-loop', 0)
      .setOrigin(pLoop.x / pLoop.width, pLoop.y / pLoop.height)
      .setScale(PORTAL_VFX_SCALE)
      .setDepth(7)
      .setVisible(false);

    for (let i = 0; i < GHOST_POOL_SIZE; i++) {
      const sprite = scene.add
        .image(0, 0, ATLAS_KEY, 'p_knight_sword_idle0')
        .setVisible(false)
        .setActive(false);
      this.ghostPool.push({ sprite, active: false, life: 0, maxLife: 1, startAlpha: 0.4 });
    }

    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      const text = scene.add
        .text(0, 0, '', {
          fontFamily: GAME_FONT,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090912',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(42)
        .setVisible(false)
        .setActive(false);
      this.textPool.push({ text, active: false, vy: -40, life: 0, maxLife: 1, pop: false });
    }

    for (let i = 0; i < PIXEL_EFFECT_POOL_SIZE; i++) {
      const sprite = scene.add.image(0, 0, 'sword-slash', 0).setDepth(31).setVisible(false);
      this.pixelEffects.push({ sprite, id: 'sword-slash', elapsed: 0, duration: 0 });
    }

    for (let i = 0; i < V5_SLASH_POOL_SIZE; i++) {
      const texKey = scene.textures.exists('v5-slash-common') ? 'v5-slash-common' : 'sword-slash';
      const sprite = scene.add
        .image(0, 0, texKey, 0)
        .setOrigin(V5_SLASH_SIZE.x / V5_SLASH_SIZE.width, V5_SLASH_SIZE.y / V5_SLASH_SIZE.height)
        .setDepth(31.5)
        .setVisible(false);
      this.v5Slashes.push({ sprite, tier: 'common', elapsed: 0, cooldown: 0 });
    }

    this.initMotes('forest');
  }

  private initMotes(biome: BiomeId) {
    this.motes.length = 0;
    const count = biome === 'temple' ? 16 : 12;
    for (let i = 0; i < count; i++) {
      const large = i % 4 === 0;
      this.motes.push({
        x: Math.random() * W,
        y: Math.random() * (large ? H : FLOOR),
        vx: biome === 'temple' ? (Math.random() - 0.5) * (large ? 46 : 26) : (large ? -28 : -14) - Math.random() * 18,
        vy:
          biome === 'temple'
            ? (-34 - Math.random() * 44) * (large ? 1.25 : 1)
            : biome === 'forest'
              ? Math.sin(i) * 8
              : 10 + Math.random() * 20,
        size: large ? 3 + (i % 3) : Math.random() < 0.35 ? 3 : 2,
        alpha: large ? 0.14 + Math.random() * 0.14 : biome === 'forest' ? 0.4 + Math.random() * 0.5 : 0.28 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        large,
      });
    }
  }

  resetStage(biome: BiomeId) {
    this.currentBiome = biome;
    this.initMotes(biome);
    this.ambientT = AMBIENT_INTERVAL;
  }

  clearTransient() {
    this.freeSparks.push(...this.sparks);
    this.sparks.length = 0;
    this.rings.length = 0;
    for (const effect of this.pixelEffects) effect.sprite.setVisible(false);
    for (const effect of this.v5Slashes) effect.sprite.setVisible(false);
    for (const effect of this.potionEffects) effect.destroy();
    this.potionEffects.clear();
    this.bursts.length = 0;
    this.cutLines.length = 0;
    this.lightCount = 0;
    for (const g of this.ghostPool) {
      g.active = false;
      g.sprite.setVisible(false).setActive(false);
    }
    for (const t of this.textPool) {
      t.active = false;
      t.text.setVisible(false).setActive(false);
    }
    this.flashAlpha = 0;
    this.flashRect.setVisible(false);
    this.shakeTrauma = 0;
    this.punchX = 0;
    this.punchY = 0;
    this.zoomPulse = 0;
    this.framingX = W / 2;
    this.framingZoom = 1;
    this.portalLabel.setVisible(false);
    this.portalArch.setVisible(false);
    this.portalRunes.setVisible(false);
    this.portalVfx.setVisible(false);
    this.portalState = 'closed';
    this.portalAnimT = 0;
  }

  setViewport(cam: Phaser.Cameras.Scene2D.Camera, view: GameViewport, pixels: ReturnType<typeof renderViewport>) {
    const pivotX = (W / 2 + view.x) * pixels.resolution;
    const pivotY = (FLOOR + view.y) * pixels.resolution;
    this.resolution = pixels.resolution;
    this.cameraScrollX = W / 2 - pivotX;
    this.cameraScrollY = FLOOR - pivotY;
    this.viewportWidth = view.width;
    this.viewportLeft = -view.x;
    cam.setSize(pixels.width, pixels.height).setOrigin(pivotX / pixels.width, pivotY / pixels.height);
    this.resetCamera(cam);
    const centerX = view.width / 2 - view.x;
    const centerY = view.height / 2 - view.y;
    this.flashRect.setPosition(centerX, centerY).setSize(view.width * 1.4, view.height * 1.4);
    this.wipeRect.setY(centerY).setSize(view.width + 80, view.height + 8);
  }

  resetCamera(cam: Phaser.Cameras.Scene2D.Camera) {
    cam.setZoom(this.resolution).setScroll(this.cameraScrollX, this.cameraScrollY);
  }

  setLowFx(v: boolean) {
    this.lowFx = v;
    if (v) this.lightCount = 0;
  }

  setMotionSettings(opts: { noShake?: boolean; noFlash?: boolean }) {
    if (opts.noShake !== undefined) {
      this.noShake = opts.noShake;
      if (this.noShake) {
        this.shakeTrauma = 0;
        this.punchX = 0;
        this.punchY = 0;
        this.zoomPulse = 0;
      }
    }
    if (opts.noFlash !== undefined) {
      this.noFlash = opts.noFlash;
      if (this.noFlash) {
        this.flashAlpha = 0;
        this.flashRect.setVisible(false);
      }
    }
  }

  /** Queue an additive dynamic light pool for the current frame. */
  queueLightPool(x: number, y: number, rx: number, ry: number, color: number, alpha: number) {
    if (this.lowFx || this.lightCount >= MAX_DYNAMIC_LIGHTS) return;
    const light = this.dynamicLights[this.lightCount++];
    light.x = x;
    light.y = y;
    light.rx = rx;
    light.ry = ry;
    light.color = color;
    light.alpha = alpha;
  }

  triggerTransition() {
    this.transitionT = 0.46;
  }

  finishTransition() {
    this.transitionT = 0;
    this.wipeRect.setVisible(false);
  }

  addCameraPunch(dx: number, dy: number, trauma: number, zoom = 0) {
    if (this.noShake) return;
    this.punchX = Math.max(-18, Math.min(18, this.punchX + dx));
    this.punchY = Math.max(-12, Math.min(12, this.punchY + dy));
    this.shakeTrauma = Math.min(1, this.shakeTrauma + trauma);
    this.zoomPulse = Math.max(this.zoomPulse, zoom);
  }

  flashScreen(color: number, alpha: number) {
    if (this.noFlash) return;
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  triggerPortalOpen(biome: BiomeId) {
    this.portalBiome = biome;
    this.portalState = 'opening';
    this.portalAnimT = 0;
    const tint = BIOME_PORTAL_TINT[biome];
    const openDef = PIXEL_EFFECTS['portal-open'];
    this.portalArch.setPosition(PORTAL_X, FLOOR + 2).setVisible(true);
    this.portalRunes.setPosition(PORTAL_X, FLOOR + 2).setTint(tint).setAlpha(0.75).setVisible(true);
    this.portalVfx
      .setDepth(7)
      .setTexture('portal-open', 0)
      .setOrigin(openDef.x / openDef.width, openDef.y / openDef.height)
      .setPosition(PORTAL_X, PORTAL_VFX_Y)
      .setScale(PORTAL_VFX_SCALE)
      .setTint(tint)
      .setAlpha(1)
      .setVisible(true);
    this.spawnRing(PORTAL_X, FLOOR - 54, 118, tint, 4, 0.42);
  }

  triggerPortalEnter(x: number, y: number, biome: BiomeId) {
    this.portalBiome = biome;
    this.portalState = 'entering';
    this.portalAnimT = 0;
    const tint = BIOME_PORTAL_TINT[biome];
    const enterDef = PIXEL_EFFECTS['portal-enter'];
    this.portalArch.setVisible(false);
    this.portalRunes.setVisible(false);
    this.portalLabel.setVisible(false);
    this.portalVfx
      .setDepth(31)
      .setTexture('portal-enter', 0)
      .setOrigin(enterDef.x / enterDef.width, enterDef.y / enterDef.height)
      .setPosition(x, y)
      .setScale(0.95)
      .setTint(tint)
      .setAlpha(1)
      .setVisible(true);
    this.spawnRing(x, y - 34, 72, tint, 3.5, 0.28);
  }

  spawnHeroDash(x: number, y: number, dir: number, skinId: SkinId) {
    const color = SKINS[skinId].trailNum;
    this.spawnPixelEffect('hero-dash', x - dir * 10, y + 2, dir, 0.96, 0, color);
  }

  spawnHeroGuard(x: number, y: number, dir: number, skinId: SkinId) {
    const color = SKINS[skinId].slashMidNum;
    this.spawnPixelEffect('hero-guard', x + dir * 10, y + 2, dir, 0.85, 0, color);
  }

  spawnHeroExecute(x: number, y: number, dir: number, skinId: SkinId) {
    const color = SKINS[skinId].slashMidNum;
    this.spawnPixelEffect('hero-execute', x + dir * 12, y + 4, dir, 1.05, 0, color);
  }

  spawnSlash(
    x: number,
    y: number,
    dir: number,
    weapon: WeaponId,
    kind: SlashKind,
    runeId?: RuneId | null,
    weaponLevel = 0,
    route: ComboRoute = 'standard',
    cooldown?: number,
    cosmeticSkin?: CosmeticSkinId | null,
    skinId?: SkinId
  ) {
    let scale = 1.24 * WEAPONS[weapon].slashScale;
    const effect = resolveWeaponSkillFx(weapon, kind, route);
    let angle = kind === 'air' ? 18 * dir : kind === 'air2' ? -22 * dir : 0;
    const step = groundComboStep(kind);

    if (step) {
      const art = COMBO_ART[comboChain(weapon, route)[step - 1].motion];
      scale *= art.scale * (step === 3 ? 1.08 : 1);
      angle = art.angle * dir;
    } else if (kind === 'airPlunge') {
      scale = 0.86;
      angle = 0;
    } else if (kind === 'execute') {
      scale = 1.02 * WEAPONS[weapon].slashScale;
      angle = 0;
    } else if (kind === 'charge') {
      scale *= effect.startsWith('skill-') ? 0.72 : 1.12;
      angle = 0;
    } else if (kind === 'skill1') {
      scale *= effect === 'skill-shadow-detonate' ? 0.56 : effect.startsWith('skill-') ? 0.78 : 1.08;
      angle = 0;
    } else if (kind === 'skill2') {
      scale *= effect === 'skill-shadow-detonate' ? 0.6 : effect.startsWith('skill-') ? 0.8 : 1.08;
      angle = 0;
    } else if (kind === 'ulti') {
      scale *= effect === 'skill-thunder-slam' || effect === 'skill-quake' ? 0.76 : effect.startsWith('skill-') ? 0.92 : 1.22;
      angle = 0;
    }

    const tint =
      kind === 'execute' && skinId
        ? SKINS[skinId].slashMidNum
        : runeId && RUNES[runeId]
          ? RUNES[runeId].hex
          : weapon === 'bloodblade'
            ? 0xff8787
            : step || kind === 'skill1' || kind === 'skill2' || kind === 'ulti' || kind === 'charge' || weapon === 'spear' || weapon === 'scythe' || weapon === 'hammer'
              ? WEAPONS[weapon].accentNum
              : undefined;
    const fxY = GROUND_ANCHORED_FX.has(effect) ? FLOOR : y;
    this.spawnPixelEffect(effect, x, fxY, dir, scale, angle, tint, cooldown);

    if (step === 3) {
      this.spawnPixelEffect('combo-finisher', x + dir * 24, y, dir, 0.78, 0, tint ?? WEAPONS[weapon].accentNum);
    }

    if (shouldOverlayCosmeticSlash(kind) && cosmeticSkin && this.backdrop.scene.textures.exists(`v5-slash-${cosmeticSkin}`)) {
      const slot = this.v5Slashes[this.v5SlashCursor];
      this.v5SlashCursor = (this.v5SlashCursor + 1) % this.v5Slashes.length;
      const cd = Math.max(0.08, cooldown ?? WEAPONS[weapon].slashCd);
      slot.tier = cosmeticSkin;
      slot.elapsed = 0;
      slot.cooldown = cd;
      const startFrame = slashFrame(cosmeticSkin, 0, cd) ?? 1;
      slot.sprite
        .setTexture(`v5-slash-${cosmeticSkin}`, startFrame)
        .setPosition(x, y)
        .setScale(dir * scale * 0.85, scale * 0.85)
        .setAngle(angle)
        .setAlpha(0.95)
        .setVisible(true);
    }

    const tier = getWeaponVisualTier(weaponLevel);
    if (tier === 0) return;
    const hue = tint ?? WEAPONS[weapon].accentNum;
    const strong = kind === 'combo3' || kind === 'charge' || kind === 'execute' || kind === 'ulti';
    this.spawnCutLine(x + dir * 26, y - 28, -0.3 * dir, 38 * scale, hue, 0xffffff);
    if (tier >= 2 && strong) this.spawnHitSparks(x + dir * 40, y - 30, dir, this.lowFx ? 4 : 8, hue);
    if (tier === 3 && strong) this.spawnRing(x + dir * 35, y - 33, 48 * scale, hue, 2.5, 0.22);
  }

  spawnPixelEffect(id: PixelEffectId, x: number, y: number, dir = 1, scale = 1, angle = 0, tint?: number, cooldown?: number) {
    const effect = this.pixelEffects[this.pixelEffectCursor];
    this.pixelEffectCursor = (this.pixelEffectCursor + 1) % this.pixelEffects.length;
    const def = PIXEL_EFFECTS[id];
    effect.id = id;
    effect.elapsed = 0;
    effect.duration = cooldown === undefined ? def.duration : Math.min(def.duration, Math.max(0, cooldown));
    effect.sprite
      .setTexture(id, 0)
      .setOrigin(def.x / def.width, def.y / def.height)
      .setPosition(x, y)
      .setScale(dir * scale, scale)
      .setAngle(angle)
      .setAlpha(1)
      .setVisible(true);
    if (tint !== undefined) effect.sprite.setTint(tint);
    else effect.sprite.clearTint();
  }

  /** Visual only: each confirmed drink creates an independent one-shot world sprite. */
  spawnPotionFx(id: PotionId, x: number, y: number) {
    const scene = this.backdrop.scene;
    const effect = scene.add.sprite(x, y, potionFxKey(id), 0)
      .setOrigin(POTION_ART.pivot[0] / POTION_ART.frameWidth, POTION_ART.pivot[1] / POTION_ART.frameHeight)
      .setScale(POTION_ART.scale).setDepth(33);
    this.uiCamera.ignore(effect);
    this.potionEffects.add(effect);
    effect.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => effect.destroy());
    effect.once(Phaser.GameObjects.Events.DESTROY, () => this.potionEffects.delete(effect));
    effect.play(potionAnimKey(id));
    return effect;
  }

  spawnUnblockableWarn(x: number, y: number) {
    this.spawnRing(x, y, 52, 0xff3b3b, 4, 0.34);
    this.spawnCutLine(x, y, Math.PI * 0.25, 38, 0xff3b3b, 0xfff5f5);
    this.spawnCutLine(x, y, -Math.PI * 0.25, 38, 0xff3b3b, 0xfff5f5);
  }

  spawnPostureBreak(x: number, y: number) {
    this.spawnRing(x, y, 92, 0xffd43b, 6, 0.4);
    this.spawnStarburst(x, y, 64, 0xffd43b, 0xffffff, 8);
    this.spawnHitSparks(x, y, 0, this.lowFx ? 10 : 22, 0xffd43b, true);
  }

  spawnPhaseBurst(x: number, y: number, color = 0xe599f7) {
    this.spawnRing(x, y, 140, color, 6, 0.52);
    this.spawnRing(x, y, 92, 0xffffff, 3.5, 0.36);
    this.spawnStarburst(x, y, 76, color, 0xffffff, 10);
    this.spawnHitSparks(x, y, 0, this.lowFx ? 12 : 26, color, true);
  }

  spawnRuneProc(x: number, y: number, runeId: RuneId) {
    const color = RUNES[runeId]?.hex ?? 0xffe066;
    switch (runeId) {
      case 'fire':
        this.spawnPixelEffect('rune-ember', x, y + 13, 1, 1.2, 0, color);
        break;
      case 'ice':
        this.spawnPixelEffect('ice-spikes', x - 22, y + 27, 1, 0.42, 0, color);
        break;
      case 'lightning':
        this.spawnPixelEffect('rune-zap', x, y, 1, 0.9);
        break;
      case 'blood':
        this.spawnRing(x, y, 48, color, 2.5, 0.23);
        this.spawnStarburst(x, y, 26, color, 0xffd1dc, 4);
        break;
      case 'wind':
        this.spawnPixelEffect('spin-slash', x, y + 25, 1, 0.46, -15, color);
        break;
    }
    this.spawnHitSparks(x, y, 0, this.lowFx ? 4 : 8, color, !this.lowFx);
  }

  spawnBossFx(x: number, y: number, dir: number, fxId: PixelEffectId | undefined, color: number) {
    const id: PixelEffectId = fxId && PIXEL_EFFECTS[fxId] ? fxId : 'sword-slash';
    const grounded = GROUND_ANCHORED_FX.has(id);
    const scale =
      id === 'boss-flame-pillar' ||
      id === 'boss-frost-nova' ||
      id === 'boss-fissure' ||
      id === 'skill-thunder-slam' ||
      id === 'skill-quake' ||
      id === 'skill-armor-break'
        ? 0.84
        : id === 'boss-void-pillar' || id === 'boss-phase-burst' || id === 'boss-spirit-blink' || id === 'ice-spikes'
          ? 0.9
          : id === 'ground-slam'
            ? 1.05
            : id === 'heavy-cleave'
              ? 1.28
              : 1.15;
    const fxY = grounded ? FLOOR : y;
    this.spawnPixelEffect(id, x, fxY, dir, scale, 0, color);
    this.spawnRing(x, fxY - (grounded ? 14 : 34), grounded ? 84 : 56, color, 3.5, 0.26);
  }

  spawnBombExplosion(x: number, y: number) {
    this.spawnPixelEffect('elite-bomb', x, FLOOR, 1, 0.72, 0, 0xff7a2f);
    this.spawnRing(x, y, 78, 0xff5a1f, 5, 0.34);
    this.spawnRing(x, y, 48, 0xffe066, 3, 0.24);
    this.spawnHitSparks(x, y, 0, this.lowFx ? 10 : 20, 0xff922b, true);
    this.addCameraPunch(0, 4, 0.45, 0.015);
  }

  private takeSpark(): Spark {
    const spark = this.freeSparks.pop() ?? this.sparks.shift()!;
    this.sparks.push(spark);
    return spark;
  }

  spawnSavepointBurst(x: number, y: number) {
    this.spawnRing(x, y, 96, 0x5ef2ff, 5, 0.45);
    this.spawnRing(x, y, 64, 0xffe066, 3.5, 0.35);
    this.spawnStarburst(x, y, 48, 0xffe066, 0xffffff, 8);
    const count = this.lowFx ? 10 : 20;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const spd = 80 + Math.random() * 190;
      const life = 0.35 + Math.random() * 0.35;
      const spark = this.takeSpark();
      spark.x = x + (Math.random() - 0.5) * 24;
      spark.y = y + (Math.random() - 0.5) * 10;
      spark.vx = Math.cos(angle) * spd;
      spark.vy = Math.sin(angle) * spd;
      spark.life = life;
      spark.maxLife = life;
      spark.size = i % 3 === 0 ? 4 : 3;
      spark.color = i % 2 === 0 ? 0xffe066 : 0x5ef2ff;
      spark.gravity = -40;
      spark.bounce = false;
      spark.addGlow = true;
    }
  }

  spawnHitSparks(x: number, y: number, dir: number, count: number, color: number, addGlow = true) {
    const actual = this.lowFx ? Math.max(2, Math.ceil(count * 0.5)) : count;
    for (let i = 0; i < actual; i++) {
      const spread = (Math.random() - 0.5) * 2.1;
      const angle = (dir >= 0 ? 0 : Math.PI) + spread;
      const spd = 140 + Math.random() * 300;
      const life = 0.18 + Math.random() * 0.24;
      const spark = this.takeSpark();
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * spd;
      spark.vy = Math.sin(angle) * spd - 65;
      spark.life = life;
      spark.maxLife = life;
      spark.size = Math.random() < 0.35 ? 4 : 2.5;
      spark.color = i % 4 === 0 ? 0xffffff : color;
      spark.gravity = 660;
      spark.bounce = true;
      spark.addGlow = addGlow;
    }
  }

  spawnDust(x: number, y: number, count = 8, dir = 0) {
    const actual = this.lowFx ? Math.max(2, Math.ceil(count * 0.5)) : count;
    for (let i = 0; i < actual; i++) {
      const vx = dir * (40 + Math.random() * 80) + (Math.random() - 0.5) * 140;
      const vy = -30 - Math.random() * 90;
      const life = 0.2 + Math.random() * 0.2;
      const spark = this.takeSpark();
      spark.x = x + (Math.random() - 0.5) * 22;
      spark.y = y - 2;
      spark.vx = vx;
      spark.vy = vy;
      spark.life = life;
      spark.maxLife = life;
      spark.size = Math.random() < 0.5 ? 4.5 : 3;
      spark.color = 0xaab4cc;
      spark.gravity = 210;
      spark.bounce = false;
      spark.addGlow = false;
    }
  }

  spawnRing(x: number, y: number, maxR: number, color: number, lineW = 4, dur = 0.28) {
    if (this.rings.length >= MAX_RINGS) this.rings.shift();
    this.rings.push({ x, y, r: 6, maxR, life: dur, maxLife: dur, color, lineW });
  }

  spawnStarburst(x: number, y: number, radius: number, color: number, core = 0xffffff, rays = 8) {
    if (this.bursts.length >= MAX_BURSTS) this.bursts.shift();
    this.bursts.push({ x, y, life: 0.28, maxLife: 0.28, radius, color, core, rays });
  }

  spawnCutLine(x: number, y: number, angle: number, len: number, color: number, core = 0xffffff) {
    if (this.cutLines.length >= MAX_CUT_LINES) this.cutLines.shift();
    this.cutLines.push({ x, y, angle, len, life: 0.26, maxLife: 0.26, color, core });
  }

  spawnGhost(src: Phaser.GameObjects.Sprite, tint = 0x5ac8be, startAlpha = 0.45, dur = 0.18) {
    if (!src.frame || !src.texture) return;
    const slot = this.ghostPool[this.ghostCursor];
    this.ghostCursor = (this.ghostCursor + 1) % GHOST_POOL_SIZE;
    slot.active = true;
    slot.life = dur;
    slot.maxLife = dur;
    slot.startAlpha = startAlpha;
    slot.sprite
      .setTexture(src.texture.key || ATLAS_KEY, src.frame.name)
      .setPosition(src.x, src.y)
      .setOrigin(src.originX, src.originY)
      .setScale(src.scaleX, src.scaleY)
      .setFlipX(src.flipX)
      .setAngle(src.angle)
      .setDepth(src.depth - 1)
      .setAlpha(startAlpha)
      .setTint(tint)
      .setActive(true)
      .setVisible(true);
  }

  spawnText(
    x: number,
    y: number,
    label: string,
    color = '#ffffff',
    size = 18,
    pop = true,
    dur = 0.72,
    screenSpace = false
  ) {
    const slot = this.textPool[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    slot.active = true;
    slot.vy = pop ? -60 : -38;
    slot.life = dur;
    slot.maxLife = dur;
    slot.pop = pop;
    slot.text.cameraFilter = screenSpace ? this.uiCamera.scene.cameras.main.id : this.uiCamera.id;
    slot.text.setDepth(screenSpace ? 58 : 42);
    slot.text
      .setText(label)
      .setColor(color)
      .setFontSize(size)
      .setPosition(x, y)
      .setScale(pop ? 0.5 : 1)
      .setAlpha(1)
      .setActive(true)
      .setVisible(true);
  }

  update(
    dt: number,
    biome: BiomeId,
    cam: Phaser.Cameras.Scene2D.Camera,
    playerX: number,
    gateOpen: boolean,
    portalText = 'TIẾP ▶',
    frame?: ReturnType<typeof frameCombat>
  ) {
    this.elapsed += dt;
    if (this.currentBiome !== biome) this.resetStage(biome);

    if (biome === 'citadel' && Math.random() < dt * 0.24) {
      this.lightningAlpha = 0.36;
    }
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.9);

    const drag = Math.pow(0.18, dt);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        const last = this.sparks.pop()!;
        if (i < this.sparks.length) this.sparks[i] = last;
        this.freeSparks.push(s);
        continue;
      }
      s.vy += s.gravity * dt;
      s.vx *= drag;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.bounce && s.y >= FLOOR - s.size) {
        s.y = FLOOR - s.size;
        s.vy = -Math.abs(s.vy) * 0.42;
        s.vx *= 0.72;
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxR - 8) * (1 - Math.pow(1 - prog, 3));
    }

    for (const effect of this.pixelEffects) {
      if (!effect.sprite.visible) continue;
      const def = PIXEL_EFFECTS[effect.id];
      effect.elapsed += dt;
      const phase = effect.duration <= 0 ? 1 : effect.elapsed / effect.duration;
      if (phase >= 1) effect.sprite.setVisible(false);
      else {
        const frame = Math.floor(phase * def.frames);
        if (Number(effect.sprite.frame.name) !== frame) effect.sprite.setFrame(frame);
        effect.sprite.setAlpha(Math.min(1, (1 - phase) / 0.24));
      }
    }

    for (const effect of this.v5Slashes) {
      if (!effect.sprite.visible) continue;
      effect.elapsed += dt;
      const frame = slashFrame(effect.tier, effect.elapsed, effect.cooldown);
      if (frame === null) effect.sprite.setVisible(false);
      else if (Number(effect.sprite.frame.name) !== frame) effect.sprite.setFrame(frame);
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].life -= dt;
      if (this.bursts[i].life <= 0) this.bursts.splice(i, 1);
    }
    for (let i = this.cutLines.length - 1; i >= 0; i--) {
      this.cutLines[i].life -= dt;
      if (this.cutLines[i].life <= 0) this.cutLines.splice(i, 1);
    }

    for (let i = 0; i < this.ghostPool.length; i++) {
      const g = this.ghostPool[i];
      if (!g.active) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.active = false;
        g.sprite.setVisible(false).setActive(false);
        continue;
      }
      g.sprite.setAlpha((g.life / g.maxLife) * g.startAlpha);
    }

    for (let i = 0; i < this.textPool.length; i++) {
      const ft = this.textPool[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        ft.text.setVisible(false).setActive(false);
        continue;
      }
      const p = 1 - ft.life / ft.maxLife;
      ft.text.y += ft.vy * dt * (1 - p * 0.65);
      if (ft.pop) {
        const s = p < 0.16 ? 0.5 + (p / 0.16) * 0.72 : 1.22 - Math.min(0.22, (p - 0.16) * 0.9);
        ft.text.setScale(s);
      }
      ft.text.setAlpha(p > 0.65 ? (1 - p) / 0.35 : 1);
    }

    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    this.flashRect.setVisible(this.flashAlpha > 0);
    if (this.flashAlpha > 0) this.flashRect.setFillStyle(this.flashColor, this.flashAlpha);

    if (this.transitionT > 0) {
      this.transitionT = Math.max(0, this.transitionT - dt);
      const u = 1 - this.transitionT / 0.46;
      this.wipeRect.setVisible(true).setX(this.viewportLeft - this.viewportWidth / 2 + u * (this.viewportWidth * 2 + 80));
    } else {
      this.wipeRect.setVisible(false);
    }

    const damp = Math.pow(0.0008, dt);
    this.punchX *= damp;
    this.punchY *= damp;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 3.2);
    this.zoomPulse = Math.max(0, this.zoomPulse - dt * 0.25);

    const shake = this.shakeTrauma * this.shakeTrauma;
    const sx = (Math.random() * 2 - 1) * 13 * shake;
    const sy = (Math.random() * 2 - 1) * 9 * shake;
    if (frame) {
      const speed = frame.zoom < this.framingZoom ? 13 : 4;
      this.framingZoom += (frame.zoom - this.framingZoom) * (1 - Math.exp(-speed * dt));
      this.framingX += (frame.x - this.framingX) * (1 - Math.exp(-9 * dt));
      const zoom = Math.min(MAX_COMBAT_ZOOM, this.framingZoom + this.zoomPulse * Math.max(0, (this.framingZoom - 1) / 0.24));
      const edge = Math.max(0, W / 2 * (1 - 1 / zoom));
      const x = Phaser.Math.Clamp(this.framingX - W / 2 + this.punchX + sx, -edge, edge);
      const y = Phaser.Math.Clamp(this.punchY + sy, -MAX_VERTICAL_SHAKE, MAX_VERTICAL_SHAKE);
      cam.setZoom(this.resolution * zoom).setScroll(x + this.cameraScrollX, y + this.cameraScrollY);
    } else {
      this.resetCamera(cam);
    }

    if (biome !== this.backdropBiome) this.bakeBackdrop(biome);
    this.ambientT += dt;
    if (this.ambientT >= AMBIENT_INTERVAL * (this.lowFx ? 2 : 1)) {
      this.drawAmbient(biome, playerX - W / 2, this.ambientT);
      this.ambientT = 0;
    }
    if (this.portalState === 'entering') {
      this.portalAnimT += dt;
      const enterDef = PIXEL_EFFECTS['portal-enter'];
      const phase = enterDef.duration <= 0 ? 1 : this.portalAnimT / enterDef.duration;
      if (phase >= 1) {
        this.portalVfx.setVisible(false);
        this.portalState = 'closed';
        this.portalAnimT = 0;
      } else {
        const idx = Math.floor(phase * enterDef.frames);
        if (Number(this.portalVfx.frame.name) !== idx) this.portalVfx.setFrame(idx);
        this.portalVfx.setAlpha(Math.min(1, (1 - phase) / 0.25));
      }
    } else if (gateOpen) {
      if (this.portalState === 'closed') {
        this.triggerPortalOpen(biome);
      } else if (this.portalState === 'opening') {
        this.portalAnimT += dt;
        const openDef = PIXEL_EFFECTS['portal-open'];
        const phase = openDef.duration <= 0 ? 1 : this.portalAnimT / openDef.duration;
        if (phase >= 1) {
          const loopDef = PIXEL_EFFECTS['portal-loop'];
          this.portalState = 'open';
          this.portalAnimT = 0;
          this.portalVfx
            .setDepth(7)
            .setTexture('portal-loop', 0)
            .setOrigin(loopDef.x / loopDef.width, loopDef.y / loopDef.height)
            .setPosition(PORTAL_X, PORTAL_VFX_Y)
            .setScale(PORTAL_VFX_SCALE)
            .setTint(BIOME_PORTAL_TINT[this.portalBiome])
            .setAlpha(1)
            .setVisible(true);
        } else {
          const idx = Math.floor(phase * openDef.frames);
          if (Number(this.portalVfx.frame.name) !== idx) this.portalVfx.setFrame(idx);
          this.portalRunes.setAlpha(0.45 + 0.55 * phase);
        }
      } else if (this.portalState === 'open') {
        this.portalAnimT += dt;
        const loopDef = PIXEL_EFFECTS['portal-loop'];
        const idx = Math.floor((this.portalAnimT % loopDef.duration) / loopDef.duration * loopDef.frames);
        if (Number(this.portalVfx.frame.name) !== idx) this.portalVfx.setFrame(idx);
        this.portalRunes.setAlpha(0.62 + 0.32 * Math.sin(this.elapsed * 4.5));
      }
    } else if (this.portalState !== 'closed') {
      this.portalArch.setVisible(false);
      this.portalRunes.setVisible(false);
      this.portalVfx.setVisible(false);
      this.portalLabel.setVisible(false);
      this.portalState = 'closed';
      this.portalAnimT = 0;
    }

    this.drawFloorEffects(gateOpen, portalText);
    this.drawDynamicVfx();
    this.lightCount = 0;
  }

  // Reuse one texture across biomes. Only the small ambient layer moves independently.
  private bakeBackdrop(biome: BiomeId) {
    const scene = this.backdrop.scene;
    const g = new Phaser.GameObjects.Graphics(scene);
    const ba = new Phaser.GameObjects.Graphics(scene).setBlendMode(Phaser.BlendModes.ADD);
    g.translateCanvas(BACKDROP_MARGIN_X, BACKDROP_MARGIN_Y);
    ba.translateCanvas(BACKDROP_MARGIN_X, BACKDROP_MARGIN_Y);
    const margin = BACKDROP_MARGIN_X;
    const span = W + 2 * margin;
    const sky = (bands: number[]) => {
      g.fillStyle(bands[0]).fillRect(-margin, -BACKDROP_MARGIN_Y, span, BACKDROP_MARGIN_Y);
      for (let i = 0; i < bands.length; i++) g.fillStyle(bands[i]).fillRect(-margin, i * 80, span, 82);
    };
    const ground = (base: number, lip: number) => {
      g.fillStyle(base).fillRect(-margin, FLOOR, span, H + BACKDROP_MARGIN_Y - FLOOR);
      g.fillStyle(lip).fillRect(-margin, FLOOR, span, 12);
      for (let x = -margin; x < W + margin; x += 52) {
        const seam = FLOOR + 24 + (Math.abs(x) % 7) * 4;
        g.fillStyle(lip, 0.35).fillRect(x, seam, 32, 3);
        g.fillStyle(lip, 0.18).fillRect(x + 19, seam + 38, 24, 2);
      }
    };

    if (biome === 'forest') {
      // HD-2D Rừng Trăng Xám: layered sky, moon halo, volumetric god rays, mist bands, pines, tombstones
      const bands = [0x09101d, 0x10192e, 0x172540, 0x1f3252, 0x263c5e];
      sky(bands);
      const mx = 610;
      ba.fillStyle(0x74c0fc, 0.09).fillCircle(mx, 102, 118);
      ba.fillStyle(0xdde7f5, 0.14).fillCircle(mx, 102, 72);
      g.fillStyle(0xeef5fc, 0.96).fillCircle(mx, 102, 42);
      g.fillStyle(0x10192e).fillCircle(mx + 15, 94, 36);

      // Slanted volumetric moonlight god rays
      for (let i = 0; i < 4; i++) {
        const rx = mx - 180 + i * 115 + Math.sin(i) * 14;
        const ra = 0.032 + 0.015 * Math.sin(i * 1.3);
        ba.fillStyle(0xa5f3fc, ra).fillTriangle(rx + 60, 0, rx - 140, FLOOR, rx - 70, FLOOR);
      }

      // Far pine ridge + soft horizon fog gradient
      g.fillStyle(0x121d30);
      for (let x = -margin; x < W + margin; x += 48) {
        g.fillTriangle(x, FLOOR, x + 26, FLOOR - 153 + (Math.abs(x) % 3) * 18, x + 52, FLOOR);
      }
      g.fillStyle(0x3a5478, 0.14).fillRect(-margin, FLOOR - 110, span, 110);
      g.fillStyle(0x527599, 0.12).fillRect(-margin, FLOOR - 54, span, 54);

      // Near pine ridge
      g.fillStyle(0x0c1522);
      for (let x = -margin; x < W + margin; x += 62) {
        g.fillTriangle(x, FLOOR, x + 34, FLOOR - 123 + (Math.abs(x) % 4) * 14, x + 68, FLOOR);
      }
      // Mossy tombstones w/ moonlight top highlight
      for (const x of [140, 320, 520, 680]) {
        g.fillStyle(0x384559).fillRect(x, FLOOR - 36, 24, 36);
        g.fillRect(x + 4, FLOOR - 44, 16, 8);
        g.fillStyle(0x748ca8, 0.55).fillRect(x + 4, FLOOR - 44, 16, 2);
        g.fillStyle(0x4f7d46).fillRect(x, FLOOR - 36, 11, 5);
        g.fillRect(x + 12, FLOOR - 18, 12, 4);
      }
      // Forest ground w/ rim specular strip
      ground(0x101720, 0x233b30);
      g.fillStyle(0x4b7a58).fillRect(-margin, FLOOR, span, 3);
      ba.fillStyle(0x74c0fc, 0.08).fillRect(0, FLOOR - 4, W, 8);
      g.lineStyle(2, 0x67a86f, 0.85);
      for (let gx = 16; gx < W; gx += 34) {
        const sway = Math.sin(gx * 0.1) * 4;
        g.lineBetween(gx, FLOOR + 1, gx + sway, FLOOR - 10);
        g.lineBetween(gx + 6, FLOOR + 1, gx + 6 + sway * 0.8, FLOOR - 6);
      }
    } else if (biome === 'marsh') {
      sky([0x101a24, 0x172c34, 0x27474d, 0x3a5a5d]);
      g.fillStyle(0xd6ead9, 0.55).fillCircle(631, 77, 29);
      for (let x = -margin; x < W + margin; x += 94) {
        const y = 155 + Math.abs(x * 3) % 42;
        g.fillStyle(0x172a30).fillRect(x + 24, y, 47, 62);
        g.fillTriangle(x + 13, y + 5, x + 45, y - 27, x + 82, y + 5);
        g.fillRect(x + 28, y + 60, 4, 22);
        g.fillRect(x + 65, y + 60, 4, 22);
        g.fillStyle(0xd3b47d, 0.5).fillRect(x + 52, y + 23, 8, 9);
      }
      g.fillStyle(0x739b99, 0.24).fillRect(-margin, FLOOR - 64, span, 58);
      ground(0x111e24, 0x34514e);
      for (let x = -margin; x < W + margin; x += 25) {
        const y = FLOOR + 4 + Math.abs(x) % 43;
        g.fillStyle(0xa0c3b2, 0.16).fillRect(x, y, 20, 2);
      }
    } else if (biome === 'forge') {
      sky([0x160d14, 0x25151c, 0x3d201e, 0x632c21]);
      for (let i = 0; i < 6; i++) {
        const x = i * 160 - 90;
        const y = 62 + (i * 61) % 112;
        g.fillStyle(0x241419).fillTriangle(x, FLOOR, x + 88, y, x + 195, FLOOR);
        g.fillStyle(0x995b3b, 0.3).fillTriangle(x + 42, FLOOR, x + 88, y + 35, x + 112, FLOOR);
      }
      for (const x of [141, 405, 672]) {
        ba.fillStyle(0xff612c, 0.15).fillCircle(x, FLOOR - 19, 89);
        g.fillStyle(0x1d1720).fillRect(x - 30, FLOOR - 32, 60, 32);
        g.fillStyle(0xfa8240, 0.85).fillRect(x - 23, FLOOR - 14, 46, 9);
      }
      ground(0x1a121a, 0x472a29);
      g.fillStyle(0xd27842, 0.5).fillRect(-margin, FLOOR + 11, span, 3);
    } else if (biome === 'temple') {
      // HD-2D Đền Lửa Cổ: ember sun, drifting volumetric fire glow, rune arches, braziers w/ floor lights
      const bands = [0x120605, 0x220a08, 0x36110c, 0x521a10, 0x6b2214];
      sky(bands);
      const mx = 400;
      ba.fillStyle(0xff6b35, 0.18).fillCircle(mx, 128, 148);
      ba.fillStyle(0xff922b, 0.25).fillCircle(mx, 128, 86);

      // Slanted warm ash/light rays
      for (let i = 0; i < 4; i++) {
        const rx = 140 + i * 190;
        const ra = 0.04 + 0.02 * Math.sin(i);
        ba.fillStyle(0xff922b, ra).fillTriangle(rx - 40, 0, rx - 100, FLOOR, rx + 70, FLOOR);
      }

      // Ruined temple archways w/ glowing carved runes
      g.fillStyle(0x260f0c);
      for (const x of [120, 400, 680]) {
        g.fillRect(x - 64, 150, 24, FLOOR - 150);
        g.fillRect(x + 40, 150, 24, FLOOR - 150);
        g.fillRect(x - 74, 138, 148, 18);
        const rp = 0.5 + 0.35 * Math.sin(x);
        ba.fillStyle(0xff6b35, rp).fillRect(x - 54, 206, 5, 22);
        ba.fillStyle(0xffe066, rp * 0.7).fillRect(x - 53, 210, 3, 14);
        ba.fillStyle(0xff6b35, rp).fillRect(x + 49, 246, 5, 22);
        ba.fillStyle(0xffe066, rp * 0.7).fillRect(x + 50, 250, 3, 14);
        g.fillStyle(0x260f0c);
      }
      g.fillStyle(0xff6b35, 0.08).fillRect(-margin, FLOOR - 74, span, 74);

      // Brazier stands and warm floor pools
      for (const x of [190, 610]) {
        g.fillStyle(0x3a201b).fillRect(x - 10, FLOOR - 54, 20, 54);
        g.fillStyle(0x633224).fillRect(x - 16, FLOOR - 60, 32, 10);
        ba.fillStyle(0xff6b35, 0.19).fillCircle(x, FLOOR - 62, 72);
        ba.fillStyle(0xff922b, 0.16).fillEllipse(x, FLOOR + 2, 128, 22);
      }
      ground(0x160907, 0x4d1d14);
      ba.fillStyle(0xff6b35, 0.5).fillRect(-margin, FLOOR, span, 4);
      for (let x = 24; x < W; x += 96) {
        g.fillStyle(0xff6b35, 0.72).fillRect(x, FLOOR + 15, 42, 4);
        ba.fillStyle(0xffe066, 0.65).fillRect(x + 8, FLOOR + 15, 24, 3);
      }
    } else if (biome === 'snow') {
      sky([0x163047, 0x234861, 0x385b78, 0x456d89]);
      g.fillStyle(0xe8fbff, 0.75).fillCircle(596, 87, 31);
      for (let x = -margin; x < W + margin; x += 117) {
        const peak = 68 + Math.abs(x * 7) % 84;
        g.fillStyle(0x3f6284).fillTriangle(x, FLOOR, x + 67, peak, x + 159, FLOOR);
        g.fillStyle(0xa2c6da).fillTriangle(x + 50, peak + 45, x + 67, peak, x + 90, peak + 45);
        g.fillStyle(0x263e57).fillTriangle(x + 8, FLOOR, x + 49, 186 + Math.abs(x) % 19, x + 90, FLOOR);
      }
      ground(0x1e3448, 0x536e89);
      g.fillStyle(0xc4e2ec).fillRect(-margin, FLOOR, span, 4);
    } else {
      // Thành Hắc Ám: blood moon, crimson rays, gothic spires and chains
      const bands = [0x080410, 0x130721, 0x210b33, 0x301040, 0x3d144a];
      sky(bands);
      const mx = 400;
      ba.fillStyle(0xc92a2a, 0.22).fillCircle(mx, 108, 134);
      g.fillStyle(0xe03131, 0.92).fillCircle(mx, 108, 52);
      // Crimson volumetric beams
      for (let i = 0; i < 3; i++) {
        const rx = mx - 120 + i * 120;
        ba.fillStyle(0xe03131, 0.036).fillTriangle(rx + 40, 0, rx - 120, FLOOR, rx + 20, FLOOR);
      }
      g.fillStyle(0x11061c);
      for (const x of [60, 175, 310, 490, 625, 740]) {
        const top = x === 310 || x === 490 ? 112 : 168;
        g.fillRect(x - 24, top + 40, 48, FLOOR - top - 40);
        g.fillTriangle(x - 28, top + 40, x, top, x + 28, top + 40);
        ba.fillStyle(0xd6336c, 0.45).fillRect(x - 5, top + 72, 10, 28);
        g.fillStyle(0x11061c);
      }
      g.fillStyle(0x5c2b82, 0.12).fillRect(-margin, FLOOR - 80, span, 80);
      for (const x of [140, 320, 500, 670]) {
        const sway = Math.sin(x * 0.02) * 14;
        g.lineStyle(3, 0x524f69, 0.78);
        const endY = 190 + (x % 3) * 32;
        g.lineBetween(x, 0, x + sway, endY);
        g.fillStyle(0x787499).fillCircle(x + sway, endY, 4);
      }
      ground(0x0b0512, 0x3a1d54);
      ba.fillStyle(0xda77f2, 0.42).fillRect(-margin, FLOOR, span, 3);
      for (let x = 0; x < W; x += 48) {
        ba.fillStyle(0x9c36b5, 0.25).fillRect(x + 6, FLOOR + 16, 30, 3);
      }
    }

    const height = H + 2 * BACKDROP_MARGIN_Y;
    const texture = scene.textures.exists(BACKDROP_TEXTURE)
      ? scene.textures.get(BACKDROP_TEXTURE) as Phaser.Textures.CanvasTexture
      : scene.textures.createCanvas(BACKDROP_TEXTURE, span, height);
    if (texture) {
      const canvas = texture.getSourceImage() as HTMLCanvasElement;
      g.generateTexture(canvas, span, height);
      ba.generateTexture(canvas, span, height);
      texture.refresh();
      this.backdrop.setTexture(BACKDROP_TEXTURE);
      this.backdropBiome = biome;
    }
    g.destroy();
    ba.destroy();
  }

  private drawAmbient(biome: BiomeId, shift: number, ambientDt: number) {
    const g = this.bgGfx;
    const t = this.elapsed;
    g.clear();
    if (biome === 'forest') {
      // Drifting layered clouds
      g.fillStyle(0x2a3c5e, 0.42);
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 240 + t * (8 + i * 2.5)) % (W + 180)) - 90 - shift * 0.04;
        const cy = 62 + (i % 2) * 44;
        g.fillRoundedRect(cx, cy, 94 + (i % 2) * 32, 14, 7);
        g.fillRoundedRect(cx + 18, cy - 8, 52, 12, 6);
      }
    } else if (biome === 'marsh') {
      for (let i = 0; i < 8; i++) {
        const x = (i * 127 + t * (12 + i % 3)) % (W + 192) - 100;
        g.fillStyle(0xb9d4c9, 0.12).fillRect(x, FLOOR - 45 + i % 3 * 13, 123, 5);
      }
    } else if (biome === 'temple') {
      for (const x of [190, 610]) {
        const fh = 20 + Math.sin(t * 14 + x) * 6;
        g.fillStyle(0xff6b35, 0.9).fillTriangle(x - 12, FLOOR - 60, x, FLOOR - 60 - fh, x + 12, FLOOR - 60);
        g.fillStyle(0xffe066, 0.95).fillTriangle(x - 6, FLOOR - 60, x, FLOOR - 60 - fh * 0.65, x + 6, FLOOR - 60);
      }
    }

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      if (biome === 'forest') {
        m.x += Math.sin(this.elapsed * 0.9 + m.phase) * (m.large ? 20 : 14) * ambientDt;
        m.y += Math.cos(this.elapsed * 1.3 + m.phase) * (m.large ? 14 : 10) * ambientDt;
        if (!m.large) m.alpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(this.elapsed * 3.4 + m.phase));
      } else {
        m.x += (m.vx + Math.sin(this.elapsed * 1.5 + m.phase) * 10) * ambientDt;
        m.y += m.vy * ambientDt;
      }
      if (m.x < -16) m.x = W + 16;
      if (m.x > W + 16) m.x = -16;
      if (m.y > (m.large ? H + 12 : FLOOR)) {
        m.y = -8;
        m.x = Math.random() * W;
      }
      if (m.y < -12) {
        m.y = m.large ? H + 4 : FLOOR - 4;
        m.x = Math.random() * W;
      }
    }

    const color = AMBIENT_COLORS[biome];
    for (const mote of this.motes) {
      g.fillStyle(color, mote.alpha).fillRect(Math.round(mote.x), Math.round(mote.y), mote.size, mote.size);
    }
  }

  private drawFloorEffects(gateOpen: boolean, portalText: string) {
    const ba = this.bgAddGfx;
    if (ba.commandBuffer.length) ba.clear();
    if (this.lightningAlpha > 0.02) {
      ba.fillStyle(0xf3d9fa, this.lightningAlpha).fillRect(0, 0, W, FLOOR);
    }
    // Dynamic floor lights (Savepoints, player slashes, projectiles, boss aura)
    for (let i = 0; i < this.lightCount; i++) {
      const lp = this.dynamicLights[i];
      ba.fillStyle(lp.color, lp.alpha).fillEllipse(lp.x, lp.y, lp.rx, lp.ry);
    }

    // Soft ambient light pool under Thạch Môn portal when open
    if (gateOpen) {
      if (!this.lowFx) {
        const tint = BIOME_PORTAL_TINT[this.portalBiome];
        const pulse = 0.72 + 0.28 * Math.sin(this.elapsed * 4.5);
        ba.fillStyle(tint, 0.2 * pulse).fillEllipse(PORTAL_X, FLOOR + 2, 108, 18);
        ba.fillStyle(tint, 0.1 * pulse).fillEllipse(PORTAL_X, FLOOR - 54, 62, 108);
      }
      this.portalLabel
        .setText(portalText)
        .setVisible(true)
        .setY(FLOOR - 146 + Math.sin(this.elapsed * 5) * 4);
    } else {
      this.portalLabel.setVisible(false);
    }
  }

  private drawDynamicVfx() {
    const g = this.vfxGfx;
    const ag = this.addGfx;
    if (g.commandBuffer.length) g.clear();
    if (ag.commandBuffer.length) ag.clear();

    // Impact Cut Lines
    for (let i = 0; i < this.cutLines.length; i++) {
      const c = this.cutLines[i];
      const a = Math.max(0, c.life / c.maxLife);
      const dx = Math.cos(c.angle) * (c.len * 0.5);
      const dy = Math.sin(c.angle) * (c.len * 0.5);
      ag.lineStyle(Math.max(2, 9 * a), c.color, a * 0.75).lineBetween(c.x - dx, c.y - dy, c.x + dx, c.y + dy);
      ag.lineStyle(Math.max(1, 3 * a), c.core, a).lineBetween(c.x - dx * 1.12, c.y - dy * 1.12, c.x + dx * 1.12, c.y + dy * 1.12);
    }

    // Shockwave Rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const a = Math.max(0, r.life / r.maxLife);
      ag.lineStyle(Math.max(1, r.lineW * a), r.color, a * 0.9).strokeCircle(r.x, r.y, r.r);
    }

    // Parry / Crit Starbursts
    for (let i = 0; i < this.bursts.length; i++) {
      const st = this.bursts[i];
      const p = 1 - st.life / st.maxLife;
      const a = Math.max(0, 1 - p);
      const len = st.radius * (0.45 + p * 0.9);
      for (let k = 0; k < st.rays; k++) {
        const ang = (k / st.rays) * Math.PI * 2 + (st.rays === 4 ? 0 : 0.2);
        const rLen = k % 2 === 0 ? len : len * 0.6;
        ag.lineStyle(Math.max(1, 4.5 * a), st.color, a * 0.92).lineBetween(
          st.x + Math.cos(ang) * 4,
          st.y + Math.sin(ang) * 4,
          st.x + Math.cos(ang) * rLen,
          st.y + Math.sin(ang) * rLen
        );
      }
      ag.fillStyle(st.core, a).fillCircle(st.x, st.y, Math.max(2, 10 * a));
    }

    // Sparks & Dust
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      const a = Math.max(0, s.life / s.maxLife);
      if (s.addGlow) {
        ag.fillStyle(s.color, a).fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      } else {
        g.fillStyle(s.color, a * 0.85).fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
      }
    }
  }
}
