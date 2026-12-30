import { comboChain, GROUND_SLASHES, type ComboRoute, type ComboStep } from './combos';
import { getBossConfig, getBossMaxHp, getBossMove, stepBossAI } from './bosses';
import { rollBoonChoices, type BoonDef } from './boons';
import { bossKillXp, characterHpBonus, clampCharacterLevel, enemyKillXp } from './character-progress';
import { ENEMIES, getScaledEnemyHp } from './enemies';
import { DEFENSE_BRANCH_GUARD_MULT, clampWeaponLevel, emptyMaterials, getMasteryLevel, getRegionalMaterial, getWeaponDamageMult, weaponBranchAtLevel, type WeaponBranch } from './forge';
import { computeSkillModifiers } from './skills';
import { ZERO_EQUIPMENT_BONUSES, type EquipmentBonuses } from './equipment';
import { SKINS } from './skins';
import {
  STAGES,
  STORY_STAGES,
  buildBossRushSegments,
  buildTrainingSegments,
  createArenaTraps,
  getCampaignStage,
  type SegmentConfig,
} from './stages';
import type { SavedCheckpoint } from './progress';
import type { StoryProgress } from './story-progress';
import type {
  ArenaTrap,
  BossClone,
  BossId,
  BossState,
  BoonId,
  Chest,
  EliteAffix,
  Enemy,
  EnemyKind,
  GameEvent,
  GameMode,
  GameState,
  HazardZone,
  Input,
  PendingSpawn,
  Platform,
  Projectile,
  Rect,
  RuneId,
  SavepointState,
  SkinId,
  SkillId,
  SlashKind,
  SummonTotem,
  TrainingDummyMode,
  WaveObjective,
  WeaponId,
} from './types';
import { WEAPONS } from './weapons';

export * from './types';

export const W = 800;
export const H = 450;
export const FLOOR = 264;
export const BASE_PARRY_WINDOW = 0.22;
export const JUMP_VY = -560;
export const GRAVITY = 1550;
export const COMBO_RESET_TIME = 2.6;
export const COMBO_CHAIN_WINDOW = 0.85;
export const GATE_TRIGGER_X = W - 36;
export const SAVEPOINT_X = 180;
export const EXECUTE_RANGE = 116;
export const SCYTHE_POISON_DPS = 2;
export const SCYTHE_POISON_DUR = 5;
export const SCYTHE_POISON_ICD = 25;

export interface NewGameOptions {
  weapon?: WeaponId;
  skin?: SkinId;
  stageIndex?: number;
  segmentIndex?: number;
  mode?: GameMode;
  unlockedSkills?: SkillId[];
  characterLevel?: number;
  weaponLevel?: number;
  weaponBranch?: WeaponBranch | null;
  masteryXp?: number;
  equippedRune?: RuneId | null;
  runBoons?: BoonId[];
  checkpoint?: SavedCheckpoint | null;
  equipmentBonuses?: Partial<EquipmentBonuses>;
  noHitstop?: boolean;
  practice?: { width: number; x: number; walkSpeed: number; runSpeed: number };
  rng?: () => number;
}

const subHp = (hp: number, dmg: number) => Math.max(0, Math.round((hp - dmg) * 100) / 100);
const addHp = (hp: number, heal: number, maxHp: number) =>
  Math.min(maxHp, Math.round((hp + heal) * 100) / 100);
const hasOwn = (obj: object, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

function makePlayer(skinId: SkinId, startX: number, level: number, maxHpBonus = 0) {
  const maxHp = SKINS[skinId].maxHp + characterHpBonus(level) + maxHpBonus;
  return {
    x: startX,
    y: FLOOR,
    vx: 0,
    vy: 0,
    face: 1 as -1 | 1,
    hp: maxHp,
    maxHp,
    guard: 100,
    maxGuard: 100,
    dashT: 0,
    dashDir: 1 as -1 | 1,
    dashCd: 0,
    slashT: 0,
    slashCd: 0,
    attackLockT: 0,
    cancelWindowT: 0,
    slashKind: 'combo1' as SlashKind,
    comboStep: 0 as 0 | ComboStep,
    comboRoute: 'standard' as ComboRoute,
    comboWindowT: 0,
    airComboStep: 0 as 0 | 1 | 2,
    airSlashed: false,
    skill1Cd: 0,
    skill2Cd: 0,
    chargeHoldT: 0,
    chargeReadyEmitted: false,
    blocking: false,
    blockingPrev: false,
    didParry: false,
    parryT: 0,
    blockCd: 0,
    stunT: 0,
    riposteT: 0,
    parryFlashT: 0,
    inv: 0,
    charge: 0,
    dodged: false,
    hitFlash: 0,
    ultiT: 0,
    ultiHitsLeft: 0,
    ultiNextHitT: 0,
    ultiDir: 1 as -1 | 1,
    bloodSeals: 0,
    bloodBuffT: 0,
    dodgeEmpowerT: 0,
    windBonusT: 0,
    segmentHealed: 0,
    segmentHealCap: Math.round(maxHp * 0.45),
    healCd: 0,
    lightningHitCount: 0,
    lightningIcd: 0,
    poisonIcd: 0,
    onPlatform: false,
  };
}

function makeBoss(bossId: BossId, ngPlus = false): BossState {
  const cfg = getBossConfig(bossId);
  const maxHp = getBossMaxHp(bossId, ngPlus);
  return {
    id: cfg.id,
    x: 615,
    y: FLOOR,
    hp: maxHp,
    maxHp,
    posture: 0,
    maxPosture: Math.round(cfg.maxPosture * (ngPlus ? 1.15 : 1)),
    postureDecayT: 0,
    canExecute: false,
    armorHp: cfg.armorMax,
    armorMax: cfg.armorMax,
    armorExposedT: 0,
    phaseIdx: 1,
    w: cfg.hitW,
    h: cfg.hitH,
    chargeH: cfg.chargeHitH,
    phase: 'idle',
    attack: 'swipe',
    moveId: '',
    lastMoveId: '',
    moveCds: {},
    comboLeft: 0,
    chainDepth: 0,
    feintDone: false,
    t: 0.9,
    windupMax: 0.5,
    dir: -1,
    fromX: 615,
    toX: 200,
    hitFlash: 0,
    recoilVx: 0,
    glareEmitted: false,
    attackHitDone: false,
    unblockable: false,
    shieldStanceT: 0,
    counterStanceT: 0,
    marks: 0,
    burnStacks: 0,
    burnT: 0,
    burnTickT: 0,
    poisonT: 0,
    poisonTickT: 0,
    poisonTicksLeft: 0,
    chillT: 0,
    chillIcd: 0,
    playerSpamCount: 0,
    playerSpamResetT: 0,
    ngPlus,
  };
}

function makeEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  opts?: {
    isMiniBoss?: boolean;
    name?: string;
    ngPlus?: boolean;
    customY?: number;
    eliteAffix?: EliteAffix;
    initialDelay?: number;
  }
): Enemy {
  const cfg = ENEMIES[kind];
  const isMini = Boolean(opts?.isMiniBoss);
  const eliteAffix = opts?.eliteAffix;
  const maxHp = getScaledEnemyHp(kind, { isMiniBoss: isMini, eliteAffix, ngPlus: opts?.ngPlus });
  const maxPosture = isMini ? 88 : eliteAffix ? Math.max(52, cfg.maxPosture || 52) : cfg.maxPosture;
  const armorMax = eliteAffix === 'armored' ? Math.max(8, Math.round(maxHp * 0.55)) : 0;
  const sizeMult = isMini ? 1.12 : eliteAffix ? 1.07 : 1;
  const baseY = opts?.customY ?? (cfg.flying ? FLOOR - 90 : FLOOR);
  return {
    id,
    kind,
    name: opts?.name ?? cfg.name,
    isMiniBoss: isMini,
    eliteAffix,
    x,
    y: baseY,
    baseY,
    hp: maxHp,
    maxHp,
    armorHp: armorMax,
    armorMax,
    leechCd: 0,
    posture: 0,
    maxPosture,
    postureDecayT: 0,
    canExecute: false,
    w: Math.round(cfg.w * sizeMult),
    h: Math.round(cfg.h * sizeMult),
    dir: -1,
    phase: 'idle',
    t: opts?.initialDelay ?? 0.35 + (id % 3) * 0.18,
    windupMax: cfg.windup,
    hitFlash: 0,
    recoilVx: 0,
    shieldBrokenT: 0,
    attackHitDone: false,
    glareEmitted: false,
    unblockable: false,
    aimY: baseY - 28,
    marks: 0,
    burnStacks: 0,
    burnT: 0,
    burnTickT: 0,
    poisonT: 0,
    poisonTickT: 0,
    poisonTicksLeft: 0,
    chillT: 0,
    chillIcd: 0,
    shieldedByWarden: false,
    stealthT: 0,
  };
}

function getSegmentsForMode(mode: GameMode, stageIndex: number): SegmentConfig[] {
  if (mode === 'bossRush') return buildBossRushSegments();
  if (mode === 'training') return buildTrainingSegments();
  return getCampaignStage(stageIndex, mode).segments;
}

function loadSegment(g: Game, segIdx: number, isRespawn = false) {
  const segs = getSegmentsForMode(g.mode, g.stageIndex);
  const clamped = Math.max(0, Math.min(segs.length - 1, segIdx));
  const seg = segs[clamped];

  g.segmentIndex = clamped;
  g.debugMeleeBox = null;
  g.debugMeleeT = 0;
  g.executedBoss = false;
  g.projs = [];
  g.hazards = [];
  g.bossClones = [];
  g.enemies = [];
  g.pendingSpawns = [];
  g.totems = [];
  g.totalTotems = 0;
  g.subwaveKills = 0;
  g.reinforcementsSpawned = 0;
  g.lastReinforcementIdx = -1;
  g.platforms = seg.platforms ? seg.platforms.slice() : [];
  g.traps = seg.kind === 'wave' ? createArenaTraps(seg.traps) : [];
  g.chests =
    seg.kind === 'wave' && seg.chests
      ? seg.chests.map((c) => ({
          id: g.nextChestId++,
          x: c.x,
          y: FLOOR,
          opened: false,
          rewardType: c.rewardType,
          secret: c.secret,
        }))
      : [];
  g.state = 'play';
  g.over = 0;
  g.freeze = 0;
  g.hitTakenInSeg = false;
  g.segTimer = 0;
  g.optionalChallenge = seg.kind === 'wave' ? seg.optionalChallenge ?? null : null;
  g.challengeDone = false;
  g.p.segmentHealed = 0;
  g.p.segmentHealCap = Math.round(g.p.maxHp * 0.45);
  g.savepoint = seg.hasSavepoint ? { x: SAVEPOINT_X, activated: isRespawn } : null;
  g.pendingBoon = Boolean(seg.hasBoon);
  g.boonChoices = [];

  if (seg.kind === 'wave') {
    g.bossActive = false;
    g.b = makeBoss(getCampaignStage(g.stageIndex, g.mode).bossId, g.mode === 'ngPlus');
    g.waveObjective = seg.objective ?? 'eliminate';
    g.objectiveDuration = seg.objectiveDuration ?? 30;
    g.objectiveTimer = g.waveObjective === 'survive' ? g.objectiveDuration : 0;
    g.reinforcementsLeft =
      g.mode === 'training' ? 0 : seg.reinforcementWaves !== undefined ? seg.reinforcementWaves : 2;
    if (seg.totems && seg.totems.length > 0) {
      for (let i = 0; i < seg.totems.length; i++) {
        const tm = seg.totems[i];
        const maxHp = Math.round(tm.hp * (g.mode === 'ngPlus' ? 1.25 : 1.0));
        const interval = tm.summonInterval ?? 6.5;
        g.totems.push({
          id: g.nextTotemId++,
          x: tm.x,
          y: FLOOR,
          w: 44,
          h: 78,
          hp: maxHp,
          maxHp,
          hitFlash: 0,
          summonT: 4.5 + i * 1.4,
          summonInterval: interval,
        });
      }
      g.totalTotems = g.totems.length;
    }
    for (const sp of seg.spawns) {
      g.enemies.push(
        makeEnemy(g.nextEnemyId++, sp.kind, sp.x, {
          isMiniBoss: sp.isMiniBoss,
          name: sp.name,
          eliteAffix: sp.eliteAffix,
          ngPlus: g.mode === 'ngPlus',
        })
      );
    }
  } else {
    g.bossActive = true;
    g.waveObjective = 'eliminate';
    g.objectiveTimer = 0;
    g.objectiveDuration = 0;
    g.reinforcementsLeft = 0;
    g.b = makeBoss(seg.bossId, g.mode === 'ngPlus' || g.mode === 'chronicleNgPlus');
    if (g.mode === 'bossRush' && g.pendingBoon && !isRespawn && clamped > 0) {
      g.boonChoices = rollBoonChoices(g.runBoons, g.rng, 3);
      if (g.boonChoices.length > 0) {
        g.state = 'boonPick';
        g.pendingBoon = false;
      }
    }
  }
}

export function newGame(opts: NewGameOptions = {}) {
  const cp = opts.checkpoint ?? null;
  const rawWeapon = opts.weapon ?? cp?.weaponId ?? 'sword';
  const rawSkin = opts.skin ?? cp?.skinId ?? 'knight';
  const weaponId: WeaponId = hasOwn(WEAPONS, rawWeapon) ? rawWeapon : 'sword';
  const skinId: SkinId = hasOwn(SKINS, rawSkin) ? rawSkin : 'knight';
  const mode: GameMode = opts.practice ? 'training' : opts.mode ?? cp?.mode ?? 'story';
  const rawStage = opts.stageIndex ?? cp?.stageIndex ?? 0;
  const stageIndex = Number.isFinite(rawStage)
    ? Math.max(0, Math.min((mode === 'chronicle' ? STORY_STAGES : STAGES).length - 1, Math.floor(rawStage)))
    : 0;
  const rawSeg = opts.segmentIndex ?? cp?.segmentIndex ?? 0;
  const segmentIndex = Number.isFinite(rawSeg) ? Math.floor(rawSeg) : 0;
  const startX = cp && Number.isFinite(cp.x) ? Math.max(26, Math.min(W - 26, cp.x)) : 110;
  const rng = opts.rng ?? Math.random;
  const characterLevel = clampCharacterLevel(opts.characterLevel ?? 1);
  const weaponLevel = clampWeaponLevel(opts.weaponLevel ?? 0);
  const segs = getSegmentsForMode(mode, stageIndex);

  const safeCp: SavedCheckpoint | null = cp
    ? {
        stageIndex,
        segmentIndex: Math.max(0, Math.min(segs.length - 1, segmentIndex)),
        x: startX,
        weaponId,
        skinId,
        mode,
        runBoons: cp.runBoons ? cp.runBoons.slice() : [],
      }
    : null;

  const g = {
    rng,
    mode,
    practice: opts.practice ?? null,
    weaponId,
    skinId,
    stageIndex,
    segmentIndex: 0,
    bossActive: false,
    executedBoss: false,
    state: 'play' as GameState,
    time: 0,
    stageTime: 0,
    segTimer: 0,
    over: 0,
    freeze: 0,
    respawnT: 0,
    deaths: 0,
    postureBreaks: 0,
    executions: 0,
    comboHits: 0,
    comboTimer: 0,
    maxCombo: 0,
    parries: 0,
    hitTakenInStage: false,
    hitTakenInSeg: false,
    optionalChallenge: null as 'fastClear' | 'noHit' | null,
    challengeDone: false,
    waveObjective: 'eliminate' as WaveObjective,
    objectiveTimer: 0,
    objectiveDuration: 0,
    reinforcementsLeft: 0,
    reinforcementsSpawned: 0,
    subwaveKills: 0,
    lastReinforcementIdx: -1,
    trainingMode: 'idle' as TrainingDummyMode,
    trainingDamageTotal: 0,
    captureHitboxes: false,
    debugMeleeBox: null as Rect | null,
    debugMeleeT: 0,
    unlockedSkills: (opts.unlockedSkills ?? []).slice() as SkillId[],
    characterLevel,
    weaponLevel,
    weaponBranch: weaponBranchAtLevel(weaponLevel, opts.weaponBranch),
    masteryXp: Math.max(0, Math.floor(opts.masteryXp ?? 0)),
    equippedRune: (opts.equippedRune ?? null) as RuneId | null,
    equipmentBonuses: {
      maxHpBonus: Math.max(0, Math.round(opts.equipmentBonuses?.maxHpBonus ?? ZERO_EQUIPMENT_BONUSES.maxHpBonus)),
      dmgReduceBonus: Math.min(0.35, Math.max(0, opts.equipmentBonuses?.dmgReduceBonus ?? ZERO_EQUIPMENT_BONUSES.dmgReduceBonus)),
      blockBonus: Math.min(0.15, Math.max(0, opts.equipmentBonuses?.blockBonus ?? ZERO_EQUIPMENT_BONUSES.blockBonus)),
      dmgMultBonus: Math.max(0, opts.equipmentBonuses?.dmgMultBonus ?? ZERO_EQUIPMENT_BONUSES.dmgMultBonus),
      parryWindowBonus: Math.min(0.08, Math.max(0, opts.equipmentBonuses?.parryWindowBonus ?? ZERO_EQUIPMENT_BONUSES.parryWindowBonus)),
      postureMultBonus: Math.max(0, opts.equipmentBonuses?.postureMultBonus ?? ZERO_EQUIPMENT_BONUSES.postureMultBonus),
    } as EquipmentBonuses,
    tonicCd: 0,
    noHitstop: Boolean(opts.noHitstop),
    runBoons: (opts.runBoons ?? cp?.runBoons ?? []).slice() as BoonId[],
    pendingBoon: false,
    boonChoices: [] as BoonDef[],
    chestBonusMaterials: emptyMaterials(),
    nextProjId: 1,
    nextEnemyId: 1,
    nextHazardId: 1,
    nextCloneId: 1,
    nextChestId: 1,
    nextPendingId: 1,
    nextTotemId: 1,
    savepoint: null as SavepointState | null,
    checkpoint: safeCp,
    p: makePlayer(skinId, startX, characterLevel, Math.max(0, Math.round(opts.equipmentBonuses?.maxHpBonus ?? 0))),
    b: makeBoss(getCampaignStage(stageIndex, mode).bossId, mode === 'ngPlus'),
    enemies: [] as Enemy[],
    pendingSpawns: [] as PendingSpawn[],
    totems: [] as SummonTotem[],
    totalTotems: 0,
    projs: [] as Projectile[],
    hazards: [] as HazardZone[],
    bossClones: [] as BossClone[],
    platforms: [] as Platform[],
    traps: [] as ArenaTrap[],
    chests: [] as Chest[],
  };

  loadSegment(g, segmentIndex, Boolean(safeCp));
  if (g.practice) {
    g.enemies = [];
    g.platforms = [];
    g.chests = [];
    g.savepoint = null;
    g.p.x = g.practice.x;
    g.p.charge = 3;
  }
  return g;
}

export type Game = ReturnType<typeof newGame>;

export const hasBoon = (g: Game, id: BoonId) => g.runBoons.indexOf(id) !== -1;

export function pickBoon(g: Game, boonId: BoonId): boolean {
  if (g.state !== 'boonPick') return false;
  if (!g.boonChoices.some((b) => b.id === boonId)) return false;
  if (g.runBoons.indexOf(boonId) === -1) g.runBoons.push(boonId);
  if (g.checkpoint) g.checkpoint.runBoons = g.runBoons.slice();
  g.boonChoices = [];
  g.state = g.bossActive ? 'play' : 'gate';
  return true;
}

export function setCharacterLevelInRun(g: Game, level: number): void {
  const next = clampCharacterLevel(level);
  const bonus = characterHpBonus(next) - characterHpBonus(g.characterLevel);
  g.characterLevel = next;
  g.p.maxHp += bonus;
  g.p.segmentHealCap = Math.round(g.p.maxHp * 0.45);
  if (g.p.hp > 0) g.p.hp = Math.max(1, Math.min(g.p.maxHp, g.p.hp + bonus));
}

export function setWeaponInRun(
  g: Game, weaponId: WeaponId, level = 0, masteryXp = 0, rune: RuneId | null = null, branch: WeaponBranch | null = null,
) {
  if (!hasOwn(WEAPONS, weaponId)) return;
  g.weaponId = weaponId;
  g.weaponLevel = clampWeaponLevel(level);
  g.weaponBranch = weaponBranchAtLevel(g.weaponLevel, branch);
  g.masteryXp = Math.max(0, Math.floor(masteryXp));
  g.equippedRune = rune;
  g.p.comboStep = 0;
  g.p.comboRoute = 'standard';
  g.p.comboWindowT = 0;
  g.p.chargeHoldT = 0;
  g.p.chargeReadyEmitted = false;
  g.p.skill1Cd = 0;
  g.p.skill2Cd = 0;
  g.p.bloodSeals = 0;
  g.p.bloodBuffT = 0;
}

export function advanceSegment(g: Game): Game {
  const segs = getSegmentsForMode(g.mode, g.stageIndex);
  const nextIdx = g.segmentIndex + 1;
  if (nextIdx >= segs.length) {
    return advanceStage(g);
  }
  const prevHp = g.p.hp;
  const prevCharge = g.p.charge;
  const healBonus = g.mode === 'bossRush' ? Math.round(g.p.maxHp * 0.25) : 0;
  g.p = makePlayer(g.skinId, 86, g.characterLevel, g.equipmentBonuses.maxHpBonus);
  g.p.hp = addHp(prevHp, healBonus, g.p.maxHp);
  g.p.charge = prevCharge;
  loadSegment(g, nextIdx, false);
  return g;
}

export function advanceStage(g: Game): Game {
  const skin = SKINS[g.skinId];
  g.stageIndex = Math.min(STAGES.length - 1, g.stageIndex + 1);
  g.stageTime = 0;
  g.deaths = 0;
  g.hitTakenInStage = false;
  g.postureBreaks = 0;
  g.executions = 0;
  g.maxCombo = 0;
  g.parries = 0;
  g.checkpoint = null;
  g.runBoons = [];
  g.chestBonusMaterials = emptyMaterials();
  const prevHp = g.p.hp;
  const prevCharge = g.p.charge;
  g.p = makePlayer(g.skinId, 86, g.characterLevel, g.equipmentBonuses.maxHpBonus);
  g.p.hp = addHp(prevHp, skin.healOnStage, g.p.maxHp);
  g.p.charge = prevCharge;
  loadSegment(g, 0, false);
  return g;
}

export function respawnAtCheckpoint(g: Game): Game {
  if (!g.checkpoint) return retryStage(g);
  const prevCharge = Math.min(g.p.charge, 1);
  g.p = makePlayer(g.skinId, g.checkpoint.x, g.characterLevel, g.equipmentBonuses.maxHpBonus);
  g.p.charge = prevCharge;
  g.p.inv = 1.0;
  g.comboHits = 0;
  g.comboTimer = 0;
  g.respawnT = 0;
  if (g.checkpoint.runBoons) g.runBoons = g.checkpoint.runBoons.slice();
  loadSegment(g, g.checkpoint.segmentIndex, true);
  return g;
}

export function retryStage(g: Game): Game {
  g.stageTime = 0;
  g.comboHits = 0;
  g.comboTimer = 0;
  g.maxCombo = 0;
  g.parries = 0;
  g.checkpoint = null;
  g.respawnT = 0;
  g.deaths = 0;
  g.hitTakenInStage = false;
  g.postureBreaks = 0;
  g.executions = 0;
  g.runBoons = [];
  g.chestBonusMaterials = emptyMaterials();
  g.tonicCd = 0;
  g.p = makePlayer(g.skinId, 110, g.characterLevel, g.equipmentBonuses.maxHpBonus);
  loadSegment(g, 0, false);
  return g;
}

export const TONIC_CD = 3.5;

export function useTonic(g: Game, story: StoryProgress, blockHeld = false) {
  if (
    (g.state !== 'play' && g.state !== 'gate') ||
    blockHeld ||
    g.p.hp <= 0 ||
    g.p.hp >= g.p.maxHp ||
    g.tonicCd > 0 ||
    (g.mode !== 'training' && story.tonic <= 0)
  ) {
    return { ok: false as const };
  }
  const before = g.p.hp;
  g.p.hp = Math.min(g.p.maxHp, g.p.hp + 20);
  const healed = g.p.hp - before;
  g.tonicCd = TONIC_CD;
  return {
    ok: true as const,
    healed,
    story: g.mode === 'training' ? story : { ...story, tonic: story.tonic - 1 },
  };
}

export const box = (x: number, y: number, w: number, h: number): Rect => ({
  x: x - w / 2,
  y: y - h,
  w,
  h,
});

const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const clampX = (x: number, pad = 26) => Math.max(pad, Math.min(W - pad, x));
const bossEdgePad = (w: number) => Math.max(40, Math.round(w * 0.5));

export const playerBodyBox = (g: Game): Rect => box(g.p.x, g.p.y, 24, 46);

export const parryBox = (g: Game): Rect => {
  const left = g.p.face > 0 ? g.p.x - 12 : g.p.x - 41;
  return { x: left, y: g.p.y - 54, w: 53, h: 54 };
};

export const bossBodyBox = (g: Game): Rect =>
  box(
    g.b.x,
    g.b.y,
    g.b.w,
    g.b.phase === 'attack' && g.b.attack === 'charge' ? g.b.chargeH : g.b.h
  );

export const swipeBox = (g: Game): Rect => {
  const sw = Math.round(g.b.w * 1.48);
  const sh = Math.round(g.b.h * 0.84);
  const offset = Math.round(g.b.w * 0.25 + sw * 0.5);
  return box(g.b.x + g.b.dir * offset, FLOOR, sw, sh);
};

export const enemyAttackBox = (e: Enemy): Rect => {
  if (e.kind === 'dasher' || e.kind === 'frostWolf' || e.kind === 'flyer') return box(e.x, e.y, e.w + 10, e.h - 4);
  const range = e.kind === 'brute' ? 76 : e.kind === 'assassin' ? 60 : 52;
  const h = e.kind === 'brute' ? 62 : 46;
  return box(e.x + e.dir * (e.w * 0.35 + range * 0.4), e.y, range, h);
};

function spawnProj(
  g: Game,
  p: Omit<Projectile, 'id' | 'hit' | 'reflected' | 'hitTargetIds'>
): Projectile {
  const proj: Projectile = {
    ...p,
    id: g.nextProjId++,
    hit: false,
    reflected: false,
    hitTargetIds: [],
  };
  g.projs.push(proj);
  return proj;
}

function spawnHazard(g: Game, h: Omit<HazardZone, 'id'>): HazardZone {
  const hz: HazardZone = { ...h, id: g.nextHazardId++ };
  g.hazards.push(hz);
  return hz;
}

function registerPlayerComboHit(g: Game, hits: number) {
  g.comboHits += hits;
  g.comboTimer = COMBO_RESET_TIME;
  if (g.comboHits > g.maxCombo) g.maxCombo = g.comboHits;
}

function getNearestLivingEnemy(g: Game): Enemy | undefined {
  let best: Enemy | undefined;
  let bestD = Infinity;
  for (let i = 0; i < g.enemies.length; i++) {
    const e = g.enemies[i];
    if (e.hp <= 0) continue;
    const d = Math.abs(e.x - g.p.x);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function getNearestTargetX(g: Game): number {
  if (g.bossActive && g.b.hp > 0) return g.b.x;
  const tgt = getNearestLivingEnemy(g);
  let bestX: number | null = tgt ? tgt.x : null;
  let bestD = tgt ? Math.abs(tgt.x - g.p.x) : Infinity;
  if (g.waveObjective === 'destroyTotem') {
    for (let i = 0; i < g.totems.length; i++) {
      const tm = g.totems[i];
      if (tm.hp <= 0) continue;
      const d = Math.abs(tm.x - g.p.x);
      if (d < bestD) {
        bestD = d;
        bestX = tm.x;
      }
    }
  }
  return bestX !== null ? bestX : g.p.x + g.p.face * 100;
}

function applyCappedHeal(g: Game, rawHeal: number, ev?: GameEvent[], source = 'heal'): number {
  const p = g.p;
  if (p.healCd > 0 || rawHeal <= 0) return 0;
  const remainingCap = Math.max(0, p.segmentHealCap - p.segmentHealed);
  if (remainingCap <= 0) return 0;
  const actual = Math.min(remainingCap, rawHeal, p.maxHp - p.hp);
  if (actual <= 0) return 0;
  p.hp = addHp(p.hp, actual, p.maxHp);
  p.segmentHealed += actual;
  p.healCd = 1.5;
  if (ev && source === 'blood') {
    ev.push({ type: 'runeProc', runeId: 'blood', x: p.x, y: p.y - 36, dmg: Math.round(actual) });
  }
  return actual;
}

function computePlayerAttackMult(g: Game, targetX: number, kind: SlashKind): number {
  const w = WEAPONS[g.weaponId];
  const p = g.p;
  const mods = computeSkillModifiers(g.unlockedSkills);
  const mLv = getMasteryLevel(g.masteryXp);
  let mult = getWeaponDamageMult(g.weaponLevel, g.masteryXp, g.weaponBranch);

  // Spear sweet-spot spacing mechanic
  if (w.id === 'spear' && w.sweetSpotMin && kind !== 'skill2' && kind !== 'ulti' && kind !== 'execute') {
    const dist = Math.abs(targetX - p.x);
    if (dist >= w.sweetSpotMin) mult *= 1 + (w.sweetSpotBonus ?? 0.25);
    else if (dist < 34) mult *= 1 - (w.closePenalty ?? 0.25);
  }
  // Bloodblade passive & Blood Sacrifice buff
  if (w.id === 'bloodblade') {
    if (p.bloodBuffT > 0) mult *= 1.35;
    if (p.hp <= p.maxHp * 0.5 && (mLv >= 1 || g.mode === 'training')) mult *= 1.18;
  }
  if (kind === 'charge') mult *= mods.chargeDmgMult;
  if (kind === 'parryCounter') mult *= mods.riposteDmgMult;
  if (kind === 'execute') mult *= mods.executeDmgMult;
  if ((kind === 'air' || kind === 'air2' || kind === 'airPlunge') && hasBoon(g, 'air_mastery')) {
    mult *= 1.35;
  }
  if (p.dodgeEmpowerT > 0) {
    mult *= Math.max(mods.perfectDodgeEmpowerMult, hasBoon(g, 'dodge_empower') ? 1.45 : 1.0);
  }
  if (p.windBonusT > 0 && g.equippedRune === 'wind') mult *= 1.1;
  if (hasBoon(g, 'blood_pact') && p.hp <= p.maxHp * 0.6) mult *= 1.22;
  if (g.equipmentBonuses.dmgMultBonus > 0) mult *= 1 + g.equipmentBonuses.dmgMultBonus;
  return mult;
}

function computePostureMult(g: Game, kind: SlashKind, targetChillT: number): number {
  const mods = computeSkillModifiers(g.unlockedSkills);
  let mult = 1.0;
  if (kind === 'combo3') mult *= mods.finisherPostureMult;
  if (kind === 'ulti') mult *= mods.ultiPostureMult;
  if (targetChillT > 0) mult *= hasBoon(g, 'element_amp') ? 1.29 : 1.2;
  if (hasBoon(g, 'blood_pact') && g.p.hp <= g.p.maxHp * 0.6) mult *= 1.15;
  if (g.equipmentBonuses.postureMultBonus > 0) mult *= 1 + g.equipmentBonuses.postureMultBonus;
  return mult;
}

function applyRuneOnHit(
  g: Game,
  target: {
    x: number;
    y: number;
    h: number;
    burnStacks: number;
    burnT: number;
    chillT: number;
    chillIcd: number;
    posture: number;
    maxPosture: number;
    hp: number;
  },
  kind: SlashKind,
  ev: GameEvent[]
) {
  const rune = g.equippedRune;
  if (!rune) return;
  const heavy = kind === 'combo3' || kind === 'charge' || kind === 'skill1' || kind === 'skill2' || kind === 'ulti';
  const amp = hasBoon(g, 'element_amp') ? 1.45 : 1.0;

  if (rune === 'fire') {
    target.burnStacks = Math.min(3, target.burnStacks + 1);
    target.burnT = 3.0;
    ev.push({ type: 'runeProc', runeId: 'fire', x: target.x, y: target.y - target.h * 0.6 });
  } else if (rune === 'ice' && heavy && target.chillIcd <= 0) {
    target.chillT = 2.5;
    target.chillIcd = 6.0;
    ev.push({ type: 'runeProc', runeId: 'ice', x: target.x, y: target.y - target.h * 0.6 });
  } else if (rune === 'lightning') {
    g.p.lightningHitCount += 1;
    if ((g.p.lightningHitCount >= 3 || kind === 'parryCounter') && g.p.lightningIcd <= 0) {
      g.p.lightningHitCount = 0;
      g.p.lightningIcd = 1.8;
      const bonus = Math.round(1.4 * amp * 100) / 100;
      target.hp = subHp(target.hp, bonus);
      if (target.maxPosture > 0) target.posture = Math.min(target.maxPosture, target.posture + 10 * amp);
      ev.push({ type: 'runeProc', runeId: 'lightning', x: target.x, y: target.y - target.h * 0.65, dmg: bonus });
    }
  }
}

function handlePlayerDeath(g: Game, ev: GameEvent[]) {
  if (g.mode === 'training') {
    g.p.hp = g.p.maxHp;
    return;
  }
  g.deaths += 1;
  g.p.hp = 0;
  if (g.checkpoint !== null) {
    g.state = 'respawn';
    g.respawnT = 0.8;
    g.over = 0;
    ev.push({ type: 'respawnStart', x: g.p.x, y: g.p.y - 24, stageIndex: g.stageIndex });
  } else {
    g.state = 'lost';
    g.over = 0;
    ev.push({ type: 'lost', x: g.p.x, y: g.p.y - 24, stageIndex: g.stageIndex });
  }
}

function triggerPostureSplash(g: Game, srcX: number, excludeEnemyId?: number) {
  if (!hasBoon(g, 'posture_splash')) return;
  for (const e of g.enemies) {
    if (e.id === excludeEnemyId || e.maxPosture <= 0 || e.hp <= 0) continue;
    if (Math.abs(e.x - srcX) <= 180) {
      e.posture = Math.min(e.maxPosture, e.posture + 22);
    }
  }
}

function addBossPosture(g: Game, amount: number, ev: GameEvent[]) {
  const b = g.b;
  if (b.hp <= 0 || b.canExecute || amount <= 0) return;
  b.posture = Math.min(b.maxPosture, b.posture + amount);
  b.postureDecayT = 3.5;
  if (b.posture >= b.maxPosture) {
    b.posture = b.maxPosture;
    b.canExecute = true;
    b.phase = 'stagger';
    b.t = 2.3;
    b.y = FLOOR;
    b.shieldStanceT = 0;
    b.counterStanceT = 0;
    b.unblockable = false;
    g.postureBreaks += 1;
    g.freeze = 0.14;
    ev.push({ type: 'postureBreak', x: b.x, y: b.y - b.h * 0.65, bossId: b.id, stageIndex: g.stageIndex });
  }
}

function addEnemyPosture(g: Game, e: Enemy, amount: number, ev: GameEvent[]) {
  if (e.maxPosture <= 0 || e.hp <= 0 || e.canExecute || amount <= 0) return;
  e.posture = Math.min(e.maxPosture, e.posture + amount);
  e.postureDecayT = 3.5;
  if (e.posture >= e.maxPosture) {
    e.posture = e.maxPosture;
    e.canExecute = true;
    e.phase = 'stagger';
    e.t = 2.3;
    e.shieldBrokenT = 2.3;
    g.postureBreaks += 1;
    g.freeze = 0.12;
    triggerPostureSplash(g, e.x, e.id);
    ev.push({ type: 'postureBreak', x: e.x, y: e.y - e.h * 0.65, source: e.kind });
  }
}

function applyDamageToBoss(
  g: Game,
  rawDmg: number,
  postureDmg: number,
  kind: SlashKind | 'proj',
  dir: number,
  ev: GameEvent[],
  hitsCount = 1
): boolean {
  const b = g.b;
  const p = g.p;
  const armorBreak =
    g.weaponId === 'greatsword' ||
    g.weaponId === 'hammer' ||
    kind === 'charge' ||
    kind === 'skill1' ||
    kind === 'ulti' ||
    kind === 'execute';

  // Shadow King visible anti-spam counter stance (NOT instant input reading)
  if (
    b.counterStanceT > 0 &&
    kind !== 'proj' &&
    kind !== 'charge' &&
    kind !== 'ulti' &&
    kind !== 'execute'
  ) {
    b.counterStanceT = 0;
    b.phase = 'windup';
    b.moveId = 'shadow_ambush';
    b.attack = 'swipe';
    b.unblockable = false;
    b.t = 0.36;
    b.windupMax = 0.36;
    b.glareEmitted = false;
    b.attackHitDone = false;
    ev.push({ type: 'bossCounter', x: b.x, y: b.y - b.h * 0.6, bossId: b.id, dir: -dir });
    return false;
  }

  // Rust Knight frontal shield stance
  const fromFront = (p.x < b.x && b.dir === -1) || (p.x > b.x && b.dir === 1);
  if (b.shieldStanceT > 0 && fromFront && !armorBreak && kind !== 'proj') {
    const chipped = Math.round(rawDmg * 0.25 * 100) / 100;
    b.hp = subHp(b.hp, chipped);
    addBossPosture(g, postureDmg * 0.6, ev);
    ev.push({ type: 'shieldBlocked', x: b.x + b.dir * 24, y: b.y - b.h * 0.5, dmg: chipped, dir });
    return true;
  }
  if (b.shieldStanceT > 0 && armorBreak) {
    b.shieldStanceT = 0;
    ev.push({ type: 'shieldBreak', x: b.x + b.dir * 24, y: b.y - b.h * 0.5, dir });
  }

  const slashKind: SlashKind = kind === 'proj' ? 'skill1' : kind;
  let dmg = rawDmg * computePlayerAttackMult(g, b.x, slashKind);

  // Lava Colossus stone armor reduction until broken or exposed
  if (b.armorHp > 0 && b.armorExposedT <= 0) {
    if (armorBreak) {
      const armorDmg = g.weaponId === 'hammer' ? Math.max(5, Math.round(dmg * 2.2)) : Math.max(3, Math.round(dmg * 1.4));
      b.armorHp = Math.max(0, b.armorHp - armorDmg);
      if (b.armorHp === 0) {
        b.armorExposedT = 4.0;
        addBossPosture(g, 36, ev);
        ev.push({ type: 'shieldBreak', x: b.x, y: b.y - b.h * 0.5, dir });
      }
    } else {
      b.armorHp = Math.max(0, b.armorHp - Math.max(0.5, dmg * 0.4));
      dmg *= 0.55;
    }
  } else if (b.armorExposedT > 0 && b.armorMax > 0) {
    dmg *= 1.2;
  }

  dmg = Math.round(dmg * 100) / 100;
  b.hp = subHp(b.hp, dmg);
  tryApplyScythePoison(g, b, kind);
  b.hitFlash = kind === 'combo3' || kind === 'charge' || kind === 'ulti' || kind === 'execute' ? 0.2 : 0.12;
  if (!(b.phase === 'attack' && (b.attack === 'charge' || b.attack === 'slam'))) {
    b.recoilVx = dir * (g.weaponId === 'greatsword' || g.weaponId === 'hammer' ? 175 : 95);
  }
  if (g.weaponId === 'dualblades' && kind !== 'proj' && kind !== 'skill2') {
    b.marks = Math.min(5, b.marks + 1);
  }
  if (g.weaponId === 'bloodblade' && kind !== 'proj' && kind !== 'skill2') {
    p.bloodSeals = Math.min(5, p.bloodSeals + (p.hp <= p.maxHp * 0.5 ? 2 : 1));
  }
  // Dualblades combo3 micro-detonation
  if (g.weaponId === 'dualblades' && kind === 'combo3' && b.marks >= 2) {
    const det = Math.round(b.marks * 0.55 * 100) / 100;
    const count = b.marks;
    b.marks = 0;
    b.hp = subHp(b.hp, det);
    ev.push({ type: 'markDetonate', x: b.x, y: b.y - b.h * 0.6, dmg: det, marks: count });
  }
  // Sword passive: extra posture on parryCounter
  const swordPassive =
    g.weaponId === 'sword' && kind === 'parryCounter' && getMasteryLevel(g.masteryXp) >= 1 ? 1.25 : 1.0;
  addBossPosture(g, postureDmg * computePostureMult(g, slashKind, b.chillT) * swordPassive, ev);
  if (kind !== 'proj') {
    applyRuneOnHit(g, b, slashKind, ev);
    if (p.dodgeEmpowerT > 0) p.dodgeEmpowerT = 0;
    if (p.windBonusT > 0) p.windBonusT = 0;
    // Destroy any decoy Sword Spirit / Shadow King clones when hitting real boss
    if (g.bossClones.length > 0 && (b.id === 'sword_spirit' || b.id === 'shadow_king')) {
      g.bossClones = [];
      addBossPosture(g, 14, ev);
    }
  }
  registerPlayerComboHit(g, hitsCount);
  g.trainingDamageTotal += dmg;
  ev.push({
    type: kind === 'proj' ? 'projHit' : kind === 'parryCounter' ? 'parryCounter' : kind === 'execute' ? 'execute' : 'hit',
    x: b.x - dir * (b.w * 0.25),
    y: Math.min(FLOOR - 22, Math.max(b.y - b.h + 16, p.y - 28)),
    dmg,
    dir,
    stageIndex: g.stageIndex,
    weaponId: g.weaponId,
    slashKind: kind === 'proj' ? undefined : kind,
    hits: hitsCount,
  });
  return true;
}

function applyDamageToEnemy(
  g: Game,
  e: Enemy,
  rawDmg: number,
  kind: SlashKind | 'proj',
  dir: number,
  ev: GameEvent[],
  hitsCount = 1,
  postureDmg = 10
): boolean {
  const fromFront = (g.p.x < e.x && e.dir === -1) || (g.p.x > e.x && e.dir === 1);
  const armorBreak =
    g.weaponId === 'greatsword' ||
    g.weaponId === 'hammer' ||
    kind === 'charge' ||
    kind === 'skill1' ||
    kind === 'ulti' ||
    kind === 'parryCounter' ||
    kind === 'execute';

  const slashKind: SlashKind = kind === 'proj' ? 'skill1' : kind;
  let dmg = rawDmg * computePlayerAttackMult(g, e.x, slashKind);
  let backstab = false;

  if (e.shieldedByWarden && e.kind !== 'warden') {
    dmg *= 0.5;
  }

  if (e.armorHp > 0) {
    if (armorBreak) {
      const armorDmg = g.weaponId === 'hammer' ? Math.max(6, Math.round(dmg * 2.4)) : Math.max(4, Math.round(dmg * 1.8));
      e.armorHp = Math.max(0, e.armorHp - armorDmg);
      dmg *= 0.65;
    } else {
      e.armorHp = Math.max(0, e.armorHp - Math.max(0.6, dmg * 0.45));
      dmg *= 0.38;
    }
    if (e.armorHp === 0) {
      e.phase = 'stagger';
      e.t = Math.max(e.t, 0.9);
      addEnemyPosture(g, e, 24, ev);
      ev.push({ type: 'shieldBreak', x: e.x, y: e.y - e.h * 0.5, dir, affix: 'armored' });
    }
  }

  if (e.kind === 'shield' && e.shieldBrokenT <= 0 && fromFront && kind !== 'proj') {
    if (armorBreak) {
      e.shieldBrokenT = 1.8;
      e.phase = 'stagger';
      e.t = 0.85;
      ev.push({ type: 'shieldBreak', x: e.x + e.dir * 16, y: e.y - 28, dir });
    } else {
      dmg = Math.round(dmg * 0.25 * 100) / 100;
      e.hp = subHp(e.hp, dmg);
      e.hitFlash = 0.1;
      e.recoilVx = dir * 60;
      addEnemyPosture(g, e, postureDmg * 0.5, ev);
      registerPlayerComboHit(g, hitsCount);
      ev.push({
        type: 'shieldBlocked',
        x: e.x + e.dir * 16,
        y: e.y - 28,
        dmg,
        dir,
        source: e.kind,
      });
      return true;
    }
  } else if ((e.kind === 'shield' || e.kind === 'assassin') && !fromFront) {
    backstab = true;
    dmg *= 1.15;
  }

  dmg = Math.round(dmg * 100) / 100;
  if (g.mode === 'training') {
    g.trainingDamageTotal += dmg;
    e.hp = Math.max(1, subHp(e.hp, dmg));
    if (e.hp <= 1) e.hp = e.maxHp;
  } else {
    e.hp = subHp(e.hp, dmg);
  }
  tryApplyScythePoison(g, e, kind);
  e.hitFlash = kind === 'combo3' || kind === 'ulti' || kind === 'charge' || kind === 'execute' ? 0.18 : 0.12;
  const cfg = ENEMIES[e.kind];
  e.recoilVx = dir * (g.weaponId === 'greatsword' || g.weaponId === 'hammer' ? 190 : g.weaponId === 'spear' && kind === 'skill2' ? 280 : 115) * cfg.recoilMult;
  if (g.weaponId === 'dualblades' && kind !== 'proj' && kind !== 'skill2') {
    e.marks = Math.min(5, e.marks + 1);
  }
  if (g.weaponId === 'bloodblade' && kind !== 'proj' && kind !== 'skill2') {
    g.p.bloodSeals = Math.min(5, g.p.bloodSeals + (g.p.hp <= g.p.maxHp * 0.5 ? 2 : 1));
  }
  if (g.weaponId === 'dualblades' && kind === 'combo3' && e.marks >= 2) {
    const det = Math.round(e.marks * 0.55 * 100) / 100;
    const count = e.marks;
    e.marks = 0;
    e.hp = g.mode === 'training' ? Math.max(1, subHp(e.hp, det)) : subHp(e.hp, det);
    ev.push({ type: 'markDetonate', x: e.x, y: e.y - e.h * 0.6, dmg: det, marks: count });
  }
  addEnemyPosture(g, e, postureDmg * computePostureMult(g, slashKind, e.chillT), ev);
  if (kind !== 'proj') {
    applyRuneOnHit(g, e, slashKind, ev);
    if (g.p.dodgeEmpowerT > 0) g.p.dodgeEmpowerT = 0;
    if (g.p.windBonusT > 0) g.p.windBonusT = 0;
  }
  registerPlayerComboHit(g, hitsCount);
  ev.push({
    type: kind === 'proj' ? 'projHit' : kind === 'parryCounter' ? 'parryCounter' : kind === 'execute' ? 'execute' : 'hit',
    x: e.x,
    y: e.y - e.h * 0.55,
    dmg,
    dir,
    stageIndex: g.stageIndex,
    weaponId: g.weaponId,
    slashKind: kind === 'proj' ? undefined : kind,
    hits: hitsCount,
    backstab,
    affix: e.eliteAffix,
  });
  return true;
}

function applyDamageToTotem(
  g: Game,
  tm: SummonTotem,
  rawDmg: number,
  kind: SlashKind | 'proj',
  dir: number,
  ev: GameEvent[],
  hitsCount = 1
): boolean {
  if (tm.hp <= 0) return false;
  const slashKind: SlashKind = kind === 'proj' ? 'skill1' : kind;
  const dmg = Math.round(rawDmg * computePlayerAttackMult(g, tm.x, slashKind) * 100) / 100;
  tm.hp = subHp(tm.hp, dmg);
  tm.hitFlash = 0.16;
  registerPlayerComboHit(g, hitsCount);
  ev.push({
    type: 'totemHit',
    x: tm.x,
    y: tm.y - tm.h * 0.6,
    dmg,
    dir,
    stageIndex: g.stageIndex,
  });
  if (tm.hp <= 0) {
    g.totems = g.totems.filter((x) => x.id !== tm.id);
    ev.push({
      type: 'totemDestroyed',
      x: tm.x,
      y: tm.y - tm.h * 0.5,
      stageIndex: g.stageIndex,
    });
    ev.push({ type: 'slam', x: tm.x, y: FLOOR, stageIndex: g.stageIndex });
  }
  return true;
}

function triggerReinforcementWave(g: Game, ev: GameEvent[], consumeCounter = true) {
  const pool = getCampaignStage(g.stageIndex, g.mode).reinforcementPool;
  if (!pool || pool.length === 0) return;
  let pick = Math.floor(g.rng() * pool.length);
  pick = Math.max(0, Math.min(pool.length - 1, pick));
  if (pool.length > 1 && pick === g.lastReinforcementIdx) {
    pick = (pick + 1) % pool.length;
  }
  g.lastReinforcementIdx = pick;
  const squad = pool[pick];
  let firstX = W - 140;
  for (let i = 0; i < squad.spawns.length; i++) {
    const sp = squad.spawns[i];
    let sx = Math.max(80, Math.min(W - 80, sp.x));
    if (Math.abs(sx - g.p.x) < 88) {
      sx = Math.max(80, Math.min(W - 80, g.p.x + (sx >= g.p.x ? 120 : -120)));
      if (Math.abs(sx - g.p.x) < 80) {
        sx = g.p.x > W / 2 ? 120 : W - 120;
      }
    }
    if (i === 0) firstX = sx;
    const delay = 0.95 + i * 0.12;
    g.pendingSpawns.push({
      id: g.nextPendingId++,
      kind: sp.kind,
      x: sx,
      y: ENEMIES[sp.kind].flying ? FLOOR - 90 : FLOOR,
      delay,
      maxDelay: delay,
      eliteAffix: sp.eliteAffix,
      isMiniBoss: sp.isMiniBoss,
      name: sp.name,
    });
  }
  if (consumeCounter) g.reinforcementsLeft = Math.max(0, g.reinforcementsLeft - 1);
  g.reinforcementsSpawned += 1;
  g.subwaveKills = 0;
  ev.push({
    type: 'reinforcementWarn',
    x: firstX,
    y: FLOOR - 40,
    waveNum: g.reinforcementsSpawned,
    stageIndex: g.stageIndex,
  });
}

function spawnExplosiveBomb(g: Game, e: Enemy, ev: GameEvent[]) {
  if (e.eliteAffix !== 'explosive') return;
  spawnHazard(g, {
    kind: 'bomb',
    owner: 'boss',
    x: e.x,
    y: FLOOR,
    w: 132,
    h: 88,
    life: 1.0,
    maxLife: 1.0,
    delay: 0.78,
    dmg: 22,
    tickCd: 0,
    unblockable: true,
    detonated: false,
  });
  ev.push({ type: 'eliteExplodeWarn', x: e.x, y: FLOOR - 26, affix: 'explosive' });
}

function finishCurrentWave(g: Game, ev: GameEvent[]) {
  g.projs = g.projs.filter((pr) => pr.owner === 'player');
  // Preserve pending explosive bombs from the last elite so players still respect them
  g.hazards = g.hazards.filter((hz) => hz.kind === 'bomb');
  g.over = 0;
  if (g.optionalChallenge && !g.challengeDone) {
    const ok =
      (g.optionalChallenge === 'noHit' && !g.hitTakenInSeg) ||
      (g.optionalChallenge === 'fastClear' && g.segTimer <= 25);
    if (ok) {
      g.challengeDone = true;
      g.chestBonusMaterials[getRegionalMaterial(getCampaignStage(g.stageIndex, g.mode).biome)] += 4;
      ev.push({ type: 'challengeComplete', x: W / 2, y: 120, label: g.optionalChallenge });
    }
  }
  if (g.pendingBoon) {
    g.pendingBoon = false;
    g.boonChoices = rollBoonChoices(g.runBoons, g.rng, 3);
    if (g.boonChoices.length > 0) {
      g.state = 'boonPick';
      ev.push({ type: 'boonReady', x: g.p.x, y: g.p.y - 44 });
      return;
    }
  }
  g.state = 'gate';
  ev.push({
    type: 'gateOpen',
    x: W - 40,
    y: FLOOR - 60,
    stageIndex: g.stageIndex,
    segmentIndex: g.segmentIndex,
  });
}

function checkWaveOrBossClear(g: Game, ev: GameEvent[]) {
  if (g.state !== 'play' || g.mode === 'training') return;

  if (!g.bossActive) {
    const alive: Enemy[] = [];
    for (const e of g.enemies) {
      if (e.hp <= 0) {
        g.subwaveKills += 1;
        if (g.equippedRune === 'blood') applyCappedHeal(g, 5, ev, 'blood');
        spawnExplosiveBomb(g, e, ev);
        const material = getRegionalMaterial(getCampaignStage(g.stageIndex, g.mode).biome, e.id % 3 === 0);
        const quantity = e.eliteAffix ? 2 : 1;
        g.chestBonusMaterials[material] += quantity;
        ev.push({ type: 'enemyDead', x: e.x, y: e.y - e.h * 0.5, source: e.kind, affix: e.eliteAffix, material, quantity, xp: enemyKillXp(g.stageIndex, Boolean(e.eliteAffix)) });
      } else {
        alive.push(e);
      }
    }
    g.enemies = alive;

    if (g.waveObjective === 'survive') {
      if (g.objectiveTimer <= 0) {
        for (const e of g.enemies) {
          ev.push({ type: 'enemyDead', x: e.x, y: e.y - e.h * 0.5, source: e.kind });
        }
        g.enemies = [];
        g.pendingSpawns = [];
        g.reinforcementsLeft = 0;
        finishCurrentWave(g, ev);
      }
      return;
    }

    if (g.waveObjective === 'destroyTotem') {
      if (g.totems.length === 0) {
        for (const e of g.enemies) {
          ev.push({ type: 'enemyDead', x: e.x, y: e.y - e.h * 0.5, source: e.kind });
        }
        g.enemies = [];
        g.pendingSpawns = [];
        g.reinforcementsLeft = 0;
        finishCurrentWave(g, ev);
      }
      return;
    }

    if (g.enemies.length === 0 && g.pendingSpawns.length === 0 && g.reinforcementsLeft === 0) {
      finishCurrentWave(g, ev);
    }
    return;
  }

  if (g.b.hp <= 0) {
    g.b.hp = 0;
    const xpStage = g.mode === 'bossRush' ? STAGES.findIndex((stage) => stage.bossId === g.b.id) : g.stageIndex;
    ev.push({ type: 'bossDead', bossId: g.b.id, xp: bossKillXp(Math.max(0, xpStage)) });
    g.projs = g.projs.filter((pr) => pr.owner === 'player');
    g.hazards = [];
    g.bossClones = [];
    g.enemies = [];
    g.over = 0;
    if (g.equippedRune === 'blood') applyCappedHeal(g, 8, ev, 'blood');

    if (g.mode === 'bossRush') {
      const segs = buildBossRushSegments();
      if (g.segmentIndex < segs.length - 1) {
        g.state = 'gate';
        ev.push({ type: 'gateOpen', x: W - 40, y: FLOOR - 60, stageIndex: g.stageIndex, segmentIndex: g.segmentIndex });
      } else {
        g.state = 'won';
        ev.push({ type: 'stageComplete', x: g.b.x, y: g.b.y - g.b.h * 0.55, stageIndex: g.stageIndex });
        ev.push({ type: 'won', x: g.b.x, y: g.b.y - g.b.h * 0.55, stageIndex: g.stageIndex });
      }
      return;
    }

    ev.push({
      type: 'stageComplete',
      x: g.b.x,
      y: g.b.y - g.b.h * 0.55,
      stageIndex: g.stageIndex,
      bossId: g.b.id,
    });
    if (g.mode !== 'chronicle' && g.mode !== 'chronicleNgPlus' && g.stageIndex < STAGES.length - 1) {
      g.state = 'stageClear';
      ev.push({ type: 'gateOpen', x: W - 40, y: FLOOR - 60, stageIndex: g.stageIndex });
    } else {
      g.state = 'won';
      ev.push({ type: 'won', x: g.b.x, y: g.b.y - g.b.h * 0.55, stageIndex: g.stageIndex });
    }
  }
}

function tryExecuteTarget(g: Game, ev: GameEvent[]): boolean {
  const p = g.p;
  const weapon = WEAPONS[g.weaponId];
  const mods = computeSkillModifiers(g.unlockedSkills);

  let targetBoss = false;
  let targetEnemy: Enemy | null = null;
  if (g.bossActive && g.b.hp > 0 && g.b.canExecute && Math.abs(g.b.x - p.x) <= EXECUTE_RANGE) {
    targetBoss = true;
  } else {
    for (const e of g.enemies) {
      if (e.canExecute && e.hp > 0 && Math.abs(e.x - p.x) <= EXECUTE_RANGE) {
        targetEnemy = e;
        break;
      }
    }
  }
  if (!targetBoss && !targetEnemy) return false;

  const tx = targetBoss ? g.b.x : targetEnemy!.x;
  p.face = tx >= p.x ? 1 : -1;
  p.x = clampX(tx - p.face * 44);
  p.slashKind = 'execute';
  p.slashT = 0.28;
  p.slashCd = 0.34;
  p.inv = Math.max(p.inv, 0.45);
  p.attackLockT = 0.16;
  p.cancelWindowT = 0.12;
  g.executions += 1;
  g.freeze = 0.16;
  if (mods.executeChargeGain > 0) p.charge = Math.min(3, p.charge + mods.executeChargeGain);
  if (hasBoon(g, 'execution_heal')) applyCappedHeal(g, 14, ev, 'boon');
  if (g.equippedRune === 'blood') applyCappedHeal(g, 5, ev, 'blood');

  const execDmg = Math.round((weapon.comboDmg[2] * 3.1 + 4) * 10) / 10;
  if (targetBoss) {
    g.b.canExecute = false;
    g.b.posture = 0;
    applyDamageToBoss(g, execDmg, 0, 'execute', p.face, ev, 2);
    if (g.b.hp <= 0) g.executedBoss = true;
  } else if (targetEnemy) {
    targetEnemy.canExecute = false;
    targetEnemy.posture = 0;
    applyDamageToEnemy(g, targetEnemy, execDmg, 'execute', p.face, ev, 2, 0);
  }
  return true;
}

function isNormalAttackKind(kind: SlashKind | 'proj'): boolean {
  return (
    kind === 'combo1' ||
    kind === 'combo2' ||
    kind === 'combo3' ||
    kind === 'air' ||
    kind === 'air2' ||
    kind === 'airPlunge' ||
    kind === 'dashThrust'
  );
}

function tryApplyScythePoison(
  g: Game,
  target: { poisonT: number; poisonTickT: number; poisonTicksLeft: number },
  kind: SlashKind | 'proj'
) {
  if (g.weaponId === 'scythe' && isNormalAttackKind(kind) && g.p.poisonIcd <= 0) {
    target.poisonT = SCYTHE_POISON_DUR;
    target.poisonTickT = 1.0;
    target.poisonTicksLeft = SCYTHE_POISON_DUR;
    g.p.poisonIcd = SCYTHE_POISON_ICD;
  }
}

function tickStatus(
  target: {
    hp: number;
    burnStacks: number;
    burnT: number;
    burnTickT: number;
    poisonT: number;
    poisonTickT: number;
    poisonTicksLeft: number;
    chillT: number;
    chillIcd: number;
  },
  dt: number,
  amp: number,
  allowKill: boolean
) {
  target.chillT = Math.max(0, target.chillT - dt);
  target.chillIcd = Math.max(0, target.chillIcd - dt);
  if (target.burnT > 0 && target.burnStacks > 0) {
    target.burnT -= dt;
    target.burnTickT -= dt;
    if (target.burnTickT <= 0) {
      target.burnTickT = 0.6;
      const dmg = Math.round(target.burnStacks * 0.35 * amp * 100) / 100;
      target.hp = allowKill ? subHp(target.hp, dmg) : Math.max(1, subHp(target.hp, dmg));
    }
    if (target.burnT <= 0) {
      target.burnStacks = 0;
      target.burnT = 0;
    }
  }
  if (target.poisonTicksLeft > 0) {
    target.poisonT = Math.max(0, target.poisonT - dt);
    target.poisonTickT -= dt;
    while (target.poisonTickT <= 1e-6 && target.poisonTicksLeft > 0) {
      target.poisonTickT += 1.0;
      target.poisonTicksLeft -= 1;
      // Poison ignores armorHp, shields, and Warden reduction completely.
      target.hp = allowKill ? subHp(target.hp, SCYTHE_POISON_DPS) : Math.max(1, subHp(target.hp, SCYTHE_POISON_DPS));
      if (target.poisonTicksLeft === 0) target.poisonT = 0;
    }
  }
}

export function step(g: Game, i: Input, dt: number): GameEvent[] {
  const ev: GameEvent[] = [];
  if (!Number.isFinite(dt) || dt < 0) return ev;
  if (g.state === 'boonPick') return ev;
  if (g.state === 'won' || g.state === 'lost') {
    g.over += dt;
    return ev;
  }
  if (g.state === 'respawn') {
    g.respawnT -= dt;
    if (g.respawnT <= 0) {
      respawnAtCheckpoint(g);
      ev.push({
        type: 'respawned',
        x: g.p.x,
        y: g.p.y - 24,
        stageIndex: g.stageIndex,
        segmentIndex: g.segmentIndex,
      });
    }
    return ev;
  }
  if (g.noHitstop) g.freeze = 0;
  if (g.freeze > 0) {
    g.freeze -= dt;
    return ev;
  }

  const weapon = WEAPONS[g.weaponId];
  const skin = SKINS[g.skinId];
  const mods = computeSkillModifiers(g.unlockedSkills);
  const { p, b } = g;
  const worldWidth = g.practice?.width ?? W;
  const clampPlayerX = (x: number, pad = 26) => {
    const margin = g.practice ? 30 : pad;
    return Math.max(margin, Math.min(worldWidth - margin, x));
  };
  const inWalkState = g.state === 'gate' || g.state === 'stageClear';

  g.time += dt;
  g.stageTime += dt;
  g.segTimer += dt;
  if (g.captureHitboxes) g.debugMeleeT = Math.max(0, g.debugMeleeT - dt);

  p.dashCd = Math.max(0, p.dashCd - dt);
  p.slashCd = Math.max(0, p.slashCd - dt);
  p.slashT = Math.max(0, p.slashT - dt);
  p.attackLockT = Math.max(0, p.attackLockT - dt);
  p.cancelWindowT = Math.max(0, p.cancelWindowT - dt);
  p.skill1Cd = Math.max(0, p.skill1Cd - dt);
  p.skill2Cd = Math.max(0, p.skill2Cd - dt);
  g.tonicCd = Math.max(0, g.tonicCd - dt);
  p.inv = Math.max(0, p.inv - dt);
  p.blockCd = Math.max(0, p.blockCd - dt);
  p.stunT = Math.max(0, p.stunT - dt);
  p.riposteT = Math.max(0, p.riposteT - dt);
  p.parryFlashT = Math.max(0, p.parryFlashT - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.bloodBuffT = Math.max(0, p.bloodBuffT - dt);
  p.dodgeEmpowerT = Math.max(0, p.dodgeEmpowerT - dt);
  p.windBonusT = Math.max(0, p.windBonusT - dt);
  p.healCd = Math.max(0, p.healCd - dt);
  p.lightningIcd = Math.max(0, p.lightningIcd - dt);
  p.poisonIcd = Math.max(0, p.poisonIcd - dt);
  p.comboWindowT = Math.max(0, p.comboWindowT - dt);
  if (p.comboWindowT <= 0) p.comboStep = 0;
  b.hitFlash = Math.max(0, b.hitFlash - dt);

  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0) {
      g.comboTimer = 0;
      g.comboHits = 0;
    }
  }

  // Posture decay when untouched
  if (g.bossActive && b.posture > 0 && b.phase !== 'stagger') {
    b.postureDecayT = Math.max(0, b.postureDecayT - dt);
    if (b.postureDecayT <= 0) b.posture = Math.max(0, b.posture - 8 * dt);
  }
  const elemAmp = hasBoon(g, 'element_amp') ? 1.45 : 1.0;
  if (g.bossActive) tickStatus(b, dt, elemAmp, true);

  // 1. Block & Parry (respects controlled animation cancel!)
  const canCancelToDefense = p.attackLockT <= 0 && (p.slashT <= 0 || p.cancelWindowT > 0 || p.riposteT > 0);
  const risingBlock = i.block && !p.blockingPrev;
  p.blockingPrev = i.block;

  if (
    risingBlock &&
    canCancelToDefense &&
    p.blockCd <= 0 &&
    p.guard > 0 &&
    p.stunT <= 0 &&
    p.dashT <= 0 &&
    p.ultiT <= 0
  ) {
    p.blocking = true;
    p.slashT = 0;
    p.didParry = false;
    p.parryT = BASE_PARRY_WINDOW + weapon.parryWindowBonus + skin.parryWindowBonus + g.equipmentBonuses.parryWindowBonus;
    if (!inWalkState) p.face = getNearestTargetX(g) >= p.x ? 1 : -1;
  } else if (!i.block && p.blocking) {
    p.blocking = false;
    p.parryT = 0;
    p.blockCd = p.didParry ? 0 : 0.24;
    p.didParry = false;
  }

  if (!p.blocking && p.stunT <= 0) {
    p.guard = Math.min(p.maxGuard, p.guard + 28 * mods.guardRegenMult * dt);
  }

  // 2. Movement, Dash, Jump & One-way Platforms
  if (p.stunT <= 0 && !p.blocking && p.ultiT <= 0 && i.move) p.face = i.move;
  if (p.blocking && !inWalkState) p.face = getNearestTargetX(g) >= p.x ? 1 : -1;

  const canDashCancel = p.attackLockT <= 0 && (p.slashT <= 0 || p.cancelWindowT > 0 || mods.earlyDashCancel);
  const dashCdMult =
    skin.dashCdMult *
    mods.dashCdMult *
    (g.equippedRune === 'wind' ? 0.88 : 1.0) *
    (hasBoon(g, 'speed_flow') ? 0.88 : 1.0);

  if (i.dash && canDashCancel && p.dashCd <= 0 && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    p.dashT = weapon.dashDur;
    p.slashT = 0;
    p.dashCd = Math.round(weapon.dashCd * dashCdMult * 1000) / 1000;
    p.dashDir = i.dash;
    p.face = i.dash;
    p.dodged = false;
    if (g.equippedRune === 'wind') p.windBonusT = 1.2;
  }

  const grounded = p.y >= FLOOR || p.onPlatform;
  if (i.jump && grounded && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    p.vy = JUMP_VY;
    p.onPlatform = false;
    p.airSlashed = false;
    p.airComboStep = 0;
  }

  const prevY = p.y;
  if (p.ultiT > 0) {
    p.ultiT = Math.max(0, p.ultiT - dt);
    p.x = clampPlayerX(p.x + p.ultiDir * 900 * dt, 26);
    p.vy = 0;
    p.vx = 0;
    p.ultiNextHitT -= dt;
    while (p.ultiHitsLeft > 0 && p.ultiNextHitT <= 0 && !inWalkState) {
      p.ultiHitsLeft -= 1;
      p.ultiNextHitT += 0.065;
      if (g.bossActive) {
        applyDamageToBoss(g, 1.5, 6, 'ulti', p.ultiDir, ev, 1);
      } else {
        const tgt = getNearestLivingEnemy(g);
        if (tgt) applyDamageToEnemy(g, tgt, 1.5, 'ulti', p.ultiDir, ev, 1, 6);
        else if (g.totems.length > 0) {
          let bestTm = g.totems[0];
          let bestD = Math.abs(bestTm.x - p.x);
          for (let ti = 1; ti < g.totems.length; ti++) {
            const tm = g.totems[ti];
            const d = Math.abs(tm.x - p.x);
            if (tm.hp > 0 && (bestTm.hp <= 0 || d < bestD)) {
              bestTm = tm;
              bestD = d;
            }
          }
          if (bestTm.hp > 0) applyDamageToTotem(g, bestTm, 1.5, 'ulti', p.ultiDir, ev, 1);
        }
      }
    }
  } else if (p.dashT > 0) {
    p.x = clampPlayerX(p.x + p.dashDir * weapon.dashSpeed * skin.dashSpeedMult * dt);
    p.vy = 0;
    p.vx = 0;
  } else {
    const pace = g.practice
      ? i.sprint ? g.practice.runSpeed : g.practice.walkSpeed
      : weapon.moveSpeed * (hasBoon(g, 'speed_flow') ? 1.12 : 1.0);
    const moveSpeed = p.stunT > 0 ? 0 : p.blocking ? 60 : pace;
    p.x = clampPlayerX(p.x + (i.move * moveSpeed + p.vx) * dt, inWalkState ? 24 : 26);
    p.vx *= Math.pow(0.001, dt);
    if (Math.abs(p.vx) < 4) p.vx = 0;

    p.vy += GRAVITY * dt;
    p.y = p.y + p.vy * dt;
    p.onPlatform = false;
    if (p.vy >= 0) {
      for (const plat of g.platforms) {
        if (
          p.x >= plat.x - plat.w * 0.5 &&
          p.x <= plat.x + plat.w * 0.5 &&
          prevY <= plat.y + 4 &&
          p.y >= plat.y
        ) {
          p.y = plat.y;
          p.vy = 0;
          p.onPlatform = true;
          p.airSlashed = false;
          p.airComboStep = 0;
          break;
        }
      }
    }
    if (p.y >= FLOOR) {
      p.y = FLOOR;
      p.vy = 0;
      p.airSlashed = false;
      p.airComboStep = 0;
    }
  }

  // Savepoint activation
  if (g.savepoint && !g.savepoint.activated && Math.abs(p.x - g.savepoint.x) <= 44) {
    g.savepoint.activated = true;
    const heal = Math.round(p.maxHp * 0.3);
    p.hp = addHp(p.hp, heal, p.maxHp);
    g.checkpoint = {
      stageIndex: g.stageIndex,
      segmentIndex: g.segmentIndex,
      x: g.savepoint.x,
      weaponId: g.weaponId,
      skinId: g.skinId,
      mode: g.mode,
      runBoons: g.runBoons.slice(),
    };
    ev.push({
      type: 'checkpoint',
      x: g.savepoint.x,
      y: FLOOR - 46,
      dmg: heal,
      stageIndex: g.stageIndex,
      segmentIndex: g.segmentIndex,
    });
  }

  // Chest pickup check
  for (const ch of g.chests) {
    if (!ch.opened && Math.abs(p.x - ch.x) <= 38) {
      ch.opened = true;
      if (ch.rewardType === 'heal') {
        p.hp = addHp(p.hp, Math.round(p.maxHp * 0.35), p.maxHp);
      } else if (ch.rewardType === 'runeShard') {
        g.chestBonusMaterials.emberCore += 2;
        g.chestBonusMaterials.voidEssence += 1;
      } else {
        g.chestBonusMaterials[getRegionalMaterial(getCampaignStage(g.stageIndex, g.mode).biome)] += 4;
        g.chestBonusMaterials.emberCore += 1;
      }
      ev.push({ type: 'chestOpen', x: ch.x, y: ch.y - 24, rewardType: ch.rewardType });
    }
  }

  // 3. Player Charge Hold tracking
  const chargeThreshold = mods.chargeTimeOverride ?? weapon.chargeTime;
  if (i.slashHold && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    if (p.chargeHoldT === 0) ev.push({ type: 'chargeStart', x: p.x, y: p.y - 30, weaponId: g.weaponId });
    p.chargeHoldT = Math.min(chargeThreshold + 0.5, p.chargeHoldT + dt);
    if (!p.chargeReadyEmitted && p.chargeHoldT >= chargeThreshold) {
      p.chargeReadyEmitted = true;
      ev.push({ type: 'chargeReady', x: p.x, y: p.y - 34, weaponId: g.weaponId });
    }
  } else if (!i.slashHold && !i.chargeRelease) {
    p.chargeHoldT = 0;
    p.chargeReadyEmitted = false;
  }

  const doMeleeHit = (
    range: number,
    height: number,
    dmg: number,
    posture: number,
    kind: SlashKind,
    hitsCount = 1,
    centerOffset?: number,
    rear = 0
  ): boolean => {
    const cx = centerOffset !== undefined ? p.x + centerOffset : p.x + p.face * ((range - rear) * 0.5);
    const hitRect = box(cx, p.y + 6, range + rear, height);
    if (g.captureHitboxes) {
      g.debugMeleeBox = hitRect;
      g.debugMeleeT = 0.18;
    }
    if (inWalkState) return false;
    let anyHit = false;
    if (g.bossActive) {
      if (overlap(hitRect, bossBodyBox(g))) {
        anyHit = applyDamageToBoss(g, dmg, posture, kind, rear && b.x < p.x ? -1 : rear ? 1 : p.face, ev, hitsCount);
      }
      // Hit decoys cleanly
      for (let ci = g.bossClones.length - 1; ci >= 0; ci--) {
        const cl = g.bossClones[ci];
        if (overlap(hitRect, box(cl.x, cl.y, 44, 68))) {
          cl.hp = 0;
          g.bossClones.splice(ci, 1);
          ev.push({ type: 'enemyDead', x: cl.x, y: cl.y - 34 });
        }
      }
    }
    for (const e of g.enemies) {
      if (e.hp > 0 && overlap(hitRect, box(e.x, e.y, e.w, e.h))) {
        anyHit = true;
        applyDamageToEnemy(g, e, dmg, kind, rear && e.x < p.x ? -1 : rear ? 1 : p.face, ev, hitsCount, posture);
      }
    }
    if (!g.bossActive && g.totems.length > 0) {
      for (const tm of g.totems.slice()) {
        if (tm.hp > 0 && overlap(hitRect, box(tm.x, tm.y, tm.w, tm.h))) {
          anyHit = true;
          applyDamageToTotem(g, tm, dmg, kind, p.face, ev, hitsCount);
        }
      }
    }
    return anyHit;
  };

  // 3a. Dedicated Ultimate activation (`i.ulti` — SEPARATED from regular slash!)
  if (i.ulti && p.charge >= 3 && p.stunT <= 0 && p.ultiT <= 0 && p.slashCd <= 0.1) {
    const targetX = getNearestTargetX(g);
    p.face = targetX >= p.x ? 1 : -1;
    p.charge = 0;
    p.blocking = false;
    p.slashKind = 'ulti';
    p.slashT = 0.28;
    p.slashCd = Math.max(0.32, weapon.slashCd);
    p.attackLockT = 0.18;
    p.cancelWindowT = 0.1;
    if (mods.ultiCdRefundFrac > 0) {
      p.skill1Cd *= 1 - mods.ultiCdRefundFrac;
      p.skill2Cd *= 1 - mods.ultiCdRefundFrac;
    }
    ev.push({
      type: 'ulti',
      x: p.x + p.face * 28,
      y: p.y - 30,
      dir: p.face,
      weaponId: g.weaponId,
      slashKind: 'ulti',
    });

    if (g.weaponId === 'sword') {
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        spawnProj(g, {
          owner: 'player',
          kind: 'moonwave',
          x: p.x + p.face * (26 + wIdx * 28),
          y: p.y - wIdx * 10,
          vx: p.face * (620 - wIdx * 40),
          vy: 0,
          w: 44,
          h: 68,
          dmg: Math.round((weapon.ulti.dmg / 3) * 10) / 10,
          postureDmg: Math.round(weapon.ulti.posture / 3),
          life: 1.3,
          pierce: true,
        });
      }
      g.freeze = 0.09;
    } else if (g.weaponId === 'greatsword') {
      const castId = g.nextProjId;
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x - 66, 24), y: p.y, vx: -220, vy: 0, w: 54, h: 92, dmg: weapon.ulti.dmg, postureDmg: weapon.ulti.posture, life: 0.72, castId, pierce: true });
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x + 66, 24), y: p.y, vx: 220, vy: 0, w: 54, h: 92, dmg: weapon.ulti.dmg, postureDmg: weapon.ulti.posture, life: 0.72, castId, pierce: true });
      g.freeze = 0.14;
      ev.push({ type: 'slam', x: p.x, y: p.y, stageIndex: g.stageIndex });
    } else if (g.weaponId === 'dualblades') {
      p.ultiDir = p.face;
      p.ultiT = 0.28;
      p.inv = Math.max(p.inv, 0.38);
      p.ultiHitsLeft = 4;
      p.ultiNextHitT = 0;
      g.freeze = 0.07;
    } else if (g.weaponId === 'spear') {
      spawnProj(g, {
        owner: 'player',
        kind: 'kiwave',
        x: p.x + p.face * 36,
        y: p.y - 12,
        vx: p.face * 760,
        vy: 0,
        w: 62,
        h: 48,
        dmg: weapon.ulti.dmg,
        postureDmg: weapon.ulti.posture,
        life: 1.2,
        pierce: true,
      });
      g.freeze = 0.09;
    } else if (g.weaponId === 'bloodblade') {
      p.bloodSeals = Math.min(5, p.bloodSeals + 2);
      doMeleeHit(weapon.range + 60, 84, weapon.ulti.dmg * 0.55, weapon.ulti.posture * 0.6, 'ulti', 1);
      spawnProj(g, {
        owner: 'player',
        kind: 'bloodwave',
        x: p.x + p.face * 34,
        y: p.y,
        vx: p.face * 640,
        vy: 0,
        w: 52,
        h: 72,
        dmg: weapon.ulti.dmg * 0.55,
        postureDmg: weapon.ulti.posture * 0.5,
        life: 1.25,
        pierce: true,
      });
      g.freeze = 0.11;
    } else if (g.weaponId === 'scythe') {
      p.ultiDir = p.face;
      p.ultiT = 0.28;
      p.inv = Math.max(p.inv, 0.36);
      p.ultiHitsLeft = 4;
      p.ultiNextHitT = 0;
      spawnProj(g, {
        owner: 'player',
        kind: 'purplewave',
        x: p.x + p.face * 32,
        y: p.y,
        vx: p.face * 680,
        vy: 0,
        w: 50,
        h: 68,
        dmg: weapon.ulti.dmg * 0.45,
        postureDmg: weapon.ulti.posture * 0.5,
        life: 1.15,
        pierce: true,
      });
      g.freeze = 0.08;
    } else if (g.weaponId === 'hammer') {
      doMeleeHit(weapon.range + 40, 90, weapon.ulti.dmg * 0.5, weapon.ulti.posture * 0.5, 'ulti', 1);
      const castId = g.nextProjId;
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x - 66, 24), y: p.y, vx: -225, vy: 0, w: 56, h: 94, dmg: weapon.ulti.dmg * 0.65, postureDmg: weapon.ulti.posture * 0.65, life: 0.72, castId, pierce: true });
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x + 66, 24), y: p.y, vx: 225, vy: 0, w: 56, h: 94, dmg: weapon.ulti.dmg * 0.65, postureDmg: weapon.ulti.posture * 0.65, life: 0.72, castId, pierce: true });
      ev.push({ type: 'slam', x: p.x, y: p.y, stageIndex: g.stageIndex });
      g.freeze = 0.14;
    }
  }
  // 3b. Active Skill 1
  else if (i.skill1 && p.skill1Cd <= 0 && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    const targetX = getNearestTargetX(g);
    p.face = targetX >= p.x ? 1 : -1;
    p.skill1Cd = Math.round(weapon.skill1.cd * mods.skillCdMult * 100) / 100;
    p.slashKind = 'skill1';
    p.slashT = 0.24;
    p.slashCd = Math.max(0.22, weapon.slashCd * 0.8);
    p.attackLockT = 0.12;
    p.cancelWindowT = 0.12;
    ev.push({ type: 'skill1', x: p.x + p.face * 22, y: p.y - 28, dir: p.face, weaponId: g.weaponId, slashKind: 'skill1' });

    if (g.weaponId === 'sword') {
      spawnProj(g, { owner: 'player', kind: 'moonwave', x: p.x + p.face * 34, y: p.y, vx: p.face * 620, vy: 0, w: 44, h: 64, dmg: weapon.skill1.dmg, postureDmg: weapon.skill1.posture, life: 1.35, pierce: true });
    } else if (g.weaponId === 'greatsword') {
      if (doMeleeHit(weapon.range + 22, 80, weapon.skill1.dmg, weapon.skill1.posture, 'skill1')) g.freeze = 0.11;
    } else if (g.weaponId === 'dualblades') {
      p.inv = Math.max(p.inv, 0.28);
      p.x = clampPlayerX(p.x + p.face * 130);
      if (doMeleeHit(92, 68, weapon.skill1.dmg, weapon.skill1.posture, 'skill1', 2, -p.face * 46)) {
        if (g.bossActive) g.b.marks = Math.min(5, g.b.marks + 1);
      }
    } else if (g.weaponId === 'spear') {
      if (doMeleeHit(weapon.range + 30, 62, weapon.skill1.dmg, weapon.skill1.posture, 'skill1', 4)) g.freeze = 0.08;
    } else if (g.weaponId === 'bloodblade') {
      // Bloodblade: Blood Sacrifice (-12% maxHp, floor 1 HP, +35% buff + 2 Blood Seals)
      const cost = Math.min(p.hp - 1, Math.round(p.maxHp * 0.12));
      if (cost > 0) p.hp = subHp(p.hp, cost);
      p.bloodBuffT = 5.0;
      p.bloodSeals = Math.min(5, p.bloodSeals + 2);
      ev.push({ type: 'hit', x: p.x, y: p.y - 44, dmg: cost, source: 'cost', weaponId: 'bloodblade' });
    } else if (g.weaponId === 'scythe') {
      p.x = clampPlayerX(p.x + p.face * 92);
      if (doMeleeHit(weapon.range + 28, 70, weapon.skill1.dmg, weapon.skill1.posture, 'skill1', 2)) g.freeze = 0.06;
    } else if (g.weaponId === 'hammer') {
      if (doMeleeHit(weapon.range + 26, 84, weapon.skill1.dmg, weapon.skill1.posture, 'skill1')) g.freeze = 0.12;
    }
  }
  // 3c. Active Skill 2
  else if (i.skill2 && p.skill2Cd <= 0 && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    const targetX = getNearestTargetX(g);
    p.face = targetX >= p.x ? 1 : -1;
    p.skill2Cd = Math.round(weapon.skill2.cd * mods.skillCdMult * 100) / 100;
    p.slashKind = 'skill2';
    p.slashT = 0.26;
    p.slashCd = Math.max(0.24, weapon.slashCd * 0.8);
    p.attackLockT = 0.13;
    p.cancelWindowT = 0.13;
    ev.push({ type: 'skill2', x: p.x + p.face * 22, y: p.y - 28, dir: p.face, weaponId: g.weaponId, slashKind: 'skill2' });

    if (g.weaponId === 'sword') {
      p.x = clampPlayerX(p.x + p.face * 56);
      if (doMeleeHit(weapon.range + 28, 72, weapon.skill2.dmg, weapon.skill2.posture, 'skill2', 3)) g.freeze = 0.08;
    } else if (g.weaponId === 'greatsword') {
      const castId = g.nextProjId;
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x - 62, 24), y: p.y, vx: -190, vy: 0, w: 46, h: 82, dmg: weapon.skill2.dmg, postureDmg: weapon.skill2.posture, life: 0.65, castId, pierce: true });
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x + 62, 24), y: p.y, vx: 190, vy: 0, w: 46, h: 82, dmg: weapon.skill2.dmg, postureDmg: weapon.skill2.posture, life: 0.65, castId, pierce: true });
      ev.push({ type: 'slam', x: p.x, y: p.y, stageIndex: g.stageIndex });
      g.freeze = 0.12;
    } else if (g.weaponId === 'dualblades') {
      // Detonate Shadow Marks!
      let totalMarks = 0;
      if (g.bossActive && g.b.marks > 0) {
        totalMarks = g.b.marks;
        const detDmg = weapon.skill2.dmg + totalMarks * 1.1;
        g.b.marks = 0;
        applyDamageToBoss(g, detDmg, weapon.skill2.posture + totalMarks * 5, 'skill2', p.face, ev, 1);
        ev.push({ type: 'markDetonate', x: g.b.x, y: g.b.y - g.b.h * 0.6, dmg: detDmg, marks: totalMarks });
      }
      for (const e of g.enemies) {
        if (e.marks > 0 && e.hp > 0) {
          const c = e.marks;
          totalMarks += c;
          e.marks = 0;
          const detDmg = weapon.skill2.dmg + c * 1.1;
          applyDamageToEnemy(g, e, detDmg, 'skill2', p.face, ev, 1, weapon.skill2.posture + c * 4);
          ev.push({ type: 'markDetonate', x: e.x, y: e.y - e.h * 0.6, dmg: detDmg, marks: c });
        }
      }
      if (totalMarks === 0) doMeleeHit(weapon.range + 28, 68, weapon.skill2.dmg, weapon.skill2.posture, 'skill2');
      g.freeze = 0.09;
    } else if (g.weaponId === 'spear') {
      // Wide knockback sweep both sides
      if (doMeleeHit(186, 72, weapon.skill2.dmg, weapon.skill2.posture, 'skill2', 1, 0)) g.freeze = 0.07;
    } else if (g.weaponId === 'bloodblade') {
      // Bloodblade: Blood Drain Slash (consumes seals, capped heal!)
      const seals = p.bloodSeals;
      p.bloodSeals = 0;
      const connected = doMeleeHit(weapon.range + 22, 74, weapon.skill2.dmg + seals * 0.7, weapon.skill2.posture, 'skill2');
      if (connected && seals > 0) {
        applyCappedHeal(g, Math.min(15, seals * 3), ev, 'blood');
        g.freeze = 0.08;
      }
    } else if (g.weaponId === 'scythe') {
      if (doMeleeHit(144, 74, weapon.skill2.dmg, weapon.skill2.posture, 'skill2', 1, 0)) g.freeze = 0.07;
    } else if (g.weaponId === 'hammer') {
      const castId = g.nextProjId;
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x - 62, 24), y: p.y, vx: -195, vy: 0, w: 48, h: 86, dmg: weapon.skill2.dmg, postureDmg: weapon.skill2.posture, life: 0.65, castId, pierce: true });
      spawnProj(g, { owner: 'player', kind: 'quake', x: clampPlayerX(p.x + 62, 24), y: p.y, vx: 195, vy: 0, w: 48, h: 86, dmg: weapon.skill2.dmg, postureDmg: weapon.skill2.posture, life: 0.65, castId, pierce: true });
      ev.push({ type: 'slam', x: p.x, y: p.y, stageIndex: g.stageIndex });
      g.freeze = 0.12;
    }
  }
  // 3d. Charge Attack release
  else if (
    i.chargeRelease &&
    p.chargeHoldT >= chargeThreshold &&
    p.stunT <= 0 &&
    !p.blocking &&
    p.ultiT <= 0
  ) {
    const targetX = getNearestTargetX(g);
    p.face = targetX >= p.x ? 1 : -1;
    p.chargeHoldT = 0;
    p.chargeReadyEmitted = false;
    p.slashKind = 'charge';
    p.slashT = 0.28;
    p.slashCd = Math.max(0.32, weapon.slashCd * 1.1);
    p.attackLockT = 0.14;
    p.cancelWindowT = 0.14;
    ev.push({ type: 'slash', x: p.x + p.face * 22, y: p.y - 26, dir: p.face, weaponId: g.weaponId, slashKind: 'charge' });
    if (doMeleeHit(weapon.range + 24, 78, weapon.chargeDmg, weapon.chargePosture, 'charge')) {
      g.freeze = Math.max(0.1, weapon.hitstop * 1.45);
    }
    if (mods.chargeWave) {
      spawnProj(g, { owner: 'player', kind: 'kiwave', x: p.x + p.face * 32, y: p.y - 6, vx: p.face * 560, vy: 0, w: 34, h: 48, dmg: 2.2, postureDmg: 10, life: 0.9, pierce: true });
    }
  }
  // 3e. Regular Slash / Execution / Riposte / Air Combo / Dash Thrust
  else if (
    i.slash &&
    p.slashCd <= 0 &&
    p.stunT <= 0 &&
    p.ultiT <= 0 &&
    (!p.blocking || p.riposteT > 0)
  ) {
    if (!inWalkState && tryExecuteTarget(g, ev)) {
      // executed!
    } else {
      const targetX = getNearestTargetX(g);
      p.face = targetX >= p.x ? 1 : -1;
      const airborne = p.y < FLOOR - 4 && !p.onPlatform;
      const dashing = p.dashT > 0;

      // Track player slash spam for Shadow King counter stance weighting (fair, delayed)
      if (g.bossActive && !inWalkState) {
        b.playerSpamCount += 1;
        b.playerSpamResetT = 1.6;
      }

      if (p.riposteT > 0) {
        p.blocking = false;
        p.parryT = 0;
        p.riposteT = 0;
        p.slashKind = 'parryCounter';
        p.slashT = 0.22;
        p.slashCd = Math.max(0.22, weapon.slashCd * 0.85);
        p.attackLockT = 0.08;
        p.cancelWindowT = 0.14;

        const stopOffset = g.bossActive ? b.w * 0.5 + 26 : 38;
        const desiredStop = targetX - p.face * stopOffset;
        const dist = (desiredStop - p.x) * p.face;
        if (dist > 0) p.x = clampPlayerX(p.x + p.face * Math.min(130, dist));

        ev.push({ type: 'slash', x: p.x + p.face * 24, y: p.y - 26, dir: p.face, weaponId: g.weaponId, slashKind: 'parryCounter' });

        const range = Math.max(weapon.range + 48, 120);
        const connected = doMeleeHit(range, 82, weapon.parryCounterDmg, 28, 'parryCounter', weapon.id === 'dualblades' ? 2 : 1);
        if (connected) {
          g.freeze = Math.max(0.11, weapon.hitstop * 1.4);
          if (weapon.parryCounterCharge > 0) p.charge = Math.min(3, p.charge + weapon.parryCounterCharge);
          if (g.bossActive) {
            b.phase = 'stagger';
            b.t = Math.max(b.t, weapon.parryCounterStagger);
          }
        }
      } else {
        let kind: SlashKind;
        let dmg: number;
        let posture: number;
        let range = weapon.range;
        let hitsCount = 1;
        let rear = 0;
        let height = 68;
        let tempo = 1;
        let comboBeat: ComboStep | undefined;

        if (dashing) {
          kind = 'dashThrust';
          dmg = weapon.dashThrustDmg;
          posture = weapon.postureDmg[1];
          range += 24;
        } else if (airborne) {
          if (mods.doubleAirCombo && p.airComboStep === 1) {
            kind = 'air2';
            dmg = weapon.airSlashDmg * 1.2;
            posture = weapon.postureDmg[1];
            p.airComboStep = 2;
            p.vy = Math.min(p.vy, -140);
          } else if (mods.doubleAirCombo && p.airComboStep >= 2) {
            kind = 'airPlunge';
            dmg = weapon.airSlashDmg * 1.55;
            posture = weapon.postureDmg[2];
            p.vy = 520;
            p.airComboStep = 0;
          } else {
            kind = 'air';
            dmg = weapon.airSlashDmg;
            posture = weapon.postureDmg[0];
            p.airComboStep = 1;
            if (!p.airSlashed) {
              p.airSlashed = true;
              p.vy = Math.min(p.vy, -110);
            }
          }
        } else {
          const nextStep = ((p.comboStep % 3) + 1) as ComboStep;
          if (nextStep === 1) p.comboRoute = i.move === p.face ? 'advance' : 'standard';
          comboBeat = nextStep;
          p.comboStep = nextStep;
          p.comboWindowT = COMBO_CHAIN_WINDOW;
          kind = GROUND_SLASHES[nextStep - 1];
          const beat = comboChain(g.weaponId, p.comboRoute)[nextStep - 1];
          dmg = weapon.comboDmg[nextStep - 1] * (beat.damage ?? 1);
          posture = Math.round(weapon.postureDmg[nextStep - 1] * (beat.posture ?? 1));
          range += beat.reach ?? 0;
          height = beat.height ?? height;
          rear = beat.rear ?? 0;
          tempo = beat.tempo ?? 1;
          if (nextStep === 3 && weapon.hit3Double) hitsCount = 2;
          p.vx = p.face * (beat.momentum ?? (nextStep === 3 ? 160 : 90));
        }

        const speedMult = p.windBonusT > 0 && g.equippedRune === 'wind' ? 0.8 : 1.0;
        p.slashKind = kind;
        p.slashT = (kind === 'combo3' ? Math.max(0.18, weapon.slashCd * 0.48) : Math.max(0.12, weapon.slashCd * 0.42)) * tempo;
        p.slashCd = Math.round(weapon.slashCd * speedMult * tempo * 1000) / 1000;
        p.attackLockT = Math.min(0.11, p.slashT * 0.55);

        ev.push({
          type: 'slash', x: p.x + p.face * 18, y: p.y - 26, dir: p.face, weaponId: g.weaponId,
          slashKind: kind, comboBeat, comboRoute: comboBeat ? p.comboRoute : undefined,
        });

        const anyHit = doMeleeHit(range, airborne ? 76 : height, dmg, posture, kind, hitsCount, undefined, rear);
        if (anyHit) {
          p.cancelWindowT = Math.max(0.08, p.slashCd * 0.45);
          const contactPause = Math.max(weapon.hitstop, g.weaponId === 'dualblades' ? .044 : .066);
          g.freeze = kind === 'combo3' ? contactPause * 1.38 : contactPause;
          if (kind === 'combo3' && (hasBoon(g, 'finisher_wave') || mods.finisherShockwave)) {
            spawnProj(g, { owner: 'player', kind: 'kiwave', x: p.x + p.face * 30, y: p.y - 6, vx: p.face * 520, vy: 0, w: 30, h: 42, dmg: hasBoon(g, 'finisher_wave') ? 2.2 : 1.0, postureDmg: 10, life: 0.7, pierce: true });
          }
        } else {
          // Whiff recovery rewards disciplined spacing (especially on Greatsword)
          p.slashCd = Math.max(p.slashCd, Math.round((weapon.slashCd * tempo + weapon.whiffRecovery * 0.45) * 1000) / 1000);
          p.cancelWindowT = 0;
        }
      }
    }
  }

  // Exits and village practice only need projectile travel after player actions.
  if (inWalkState || g.practice) {
    for (const pr of g.projs) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
    }
    g.projs = g.projs.filter((pr) => pr.life > 0 && pr.x > -80 && pr.x < worldWidth + 80);

    if (g.state === 'gate' && g.hazards.length > 0) {
      const pBodyGate = playerBodyBox(g);
      const aliveGate: HazardZone[] = [];
      for (const hz of g.hazards) {
        if (hz.kind !== 'bomb') continue;
        hz.life -= dt;
        if (hz.delay > 0) {
          hz.delay = Math.max(0, hz.delay - dt);
          if (hz.delay <= 0 && !hz.detonated) {
            hz.detonated = true;
            hz.life = Math.min(hz.life, 0.22);
            ev.push({ type: 'eliteExplode', x: hz.x, y: FLOOR - 36, affix: 'explosive' });
          }
        } else {
          hz.tickCd = Math.max(0, hz.tickCd - dt);
        }
        if (hz.delay <= 0 && hz.tickCd <= 0 && overlap(box(hz.x, hz.y, hz.w, hz.h), pBodyGate)) {
          if (p.dashT <= 0 && p.ultiT <= 0 && p.inv <= 0) {
            if (g.mode !== 'training') {
              p.hp = subHp(p.hp, hz.dmg);
              g.hitTakenInStage = true;
              g.hitTakenInSeg = true;
            }
            p.inv = 0.85;
            p.hitFlash = 0.2;
            hz.tickCd = 0.65;
            ev.push({ type: 'hurt', x: p.x, y: p.y - 24, dmg: hz.dmg, stageIndex: g.stageIndex, source: 'hazard', unblockable: true });
            if (p.hp <= 0) handlePlayerDeath(g, ev);
          }
        }
        if (hz.life > 0) aliveGate.push(hz);
      }
      g.hazards = aliveGate;
    }

    if ((g.state === 'gate' || g.state === 'stageClear') && p.x >= GATE_TRIGGER_X) {
      if (g.state === 'stageClear') {
        advanceStage(g);
        ev.push({ type: 'stageTransition', stageIndex: g.stageIndex, segmentIndex: g.segmentIndex });
      } else if (g.mode === 'chronicle' && g.segmentIndex === getSegmentsForMode(g.mode, g.stageIndex).length - 1) {
        g.state = 'won';
        g.over = 0;
        ev.push({ type: 'stageComplete', stageIndex: g.stageIndex });
        ev.push({ type: 'won', stageIndex: g.stageIndex });
      } else {
        advanceSegment(g);
        ev.push({ type: 'segmentTransition', stageIndex: g.stageIndex, segmentIndex: g.segmentIndex });
      }
    }
    p.dashT = Math.max(0, p.dashT - dt);
    if (p.blocking) p.parryT = Math.max(0, p.parryT - dt);
    if (g.noHitstop) g.freeze = 0;
    return ev;
  }

  checkWaveOrBossClear(g, ev);
  if (g.state !== 'play') return ev;

  // 4a. Update Arena Traps
  for (const tr of g.traps) {
    const cycle = Math.max(0.2, tr.cycle);
    const wasActive = tr.active;
    tr.phaseT = (tr.phaseT + dt) % cycle;
    tr.active = tr.phaseT >= cycle - tr.activeDur;
    if (!wasActive && tr.active && tr.kind === 'iceVent') ev.push({ type: 'iceVent', x: tr.x, y: FLOOR, dmg: tr.w });
  }

  // 4b. Update Wave Objectives, Pending Reinforcements, Totems & 9 Regular Enemy AIs
  if (!g.bossActive) {
    // Advance pending reinforcement telegraphs
    if (g.pendingSpawns.length > 0) {
      const stillPending: PendingSpawn[] = [];
      for (const ps of g.pendingSpawns) {
        ps.delay -= dt;
        if (ps.delay <= 0) {
          g.enemies.push(
            makeEnemy(g.nextEnemyId++, ps.kind, ps.x, {
              isMiniBoss: ps.isMiniBoss,
              name: ps.name,
              eliteAffix: ps.eliteAffix,
              ngPlus: g.mode === 'ngPlus',
              customY: ENEMIES[ps.kind].flying ? ps.y : undefined,
              initialDelay: 0.45,
            })
          );
          ev.push({
            type: 'reinforcementSpawn',
            x: ps.x,
            y: ps.y - 24,
            source: ps.kind,
            affix: ps.eliteAffix,
          });
        } else {
          stillPending.push(ps);
        }
      }
      g.pendingSpawns = stillPending;
    }

    if (g.mode !== 'training' && g.state === 'play') {
      if (g.waveObjective === 'survive') {
        g.objectiveTimer = Math.max(0, g.objectiveTimer - dt);
        if (g.pendingSpawns.length === 0 && g.objectiveTimer > 3.5 && g.enemies.length < 5) {
          const threshold = g.reinforcementsLeft === 2 ? g.objectiveDuration * 0.72 : g.objectiveDuration * 0.38;
          if (g.reinforcementsLeft > 0 && (g.enemies.length <= 1 || g.objectiveTimer <= threshold)) {
            triggerReinforcementWave(g, ev, true);
          } else if (g.enemies.length === 0 && g.objectiveTimer > 4.0) {
            triggerReinforcementWave(g, ev, false);
          }
        }
      } else if (g.waveObjective === 'destroyTotem') {
        for (const tm of g.totems) {
          tm.hitFlash = Math.max(0, tm.hitFlash - dt);
          tm.summonT -= dt;
          if (tm.summonT <= 0 && g.pendingSpawns.length === 0 && g.enemies.length < 5) {
            tm.summonT = tm.summonInterval;
            triggerReinforcementWave(g, ev, g.reinforcementsLeft > 0);
          }
        }
      } else if (
        g.pendingSpawns.length === 0 &&
        g.reinforcementsLeft > 0 &&
        (g.enemies.length === 0 || (g.subwaveKills > 0 && g.enemies.length <= 1 && g.segTimer >= 3.0))
      ) {
        triggerReinforcementWave(g, ev, true);
      }
    }

    for (const e of g.enemies) e.shieldedByWarden = false;
    for (const w of g.enemies) {
      if (w.kind === 'warden' && w.hp > 0 && w.phase !== 'stagger') {
        let nearest: Enemy | null = null;
        let bestD = 260;
        for (const ally of g.enemies) {
          if (ally.id === w.id || ally.hp <= 0) continue;
          const d = Math.abs(ally.x - w.x);
          if (d < bestD) {
            bestD = d;
            nearest = ally;
          }
        }
        if (nearest) nearest.shieldedByWarden = true;
      }
    }

    for (const e of g.enemies) {
      const cfg = ENEMIES[e.kind];
      const isFrenzy = e.eliteAffix === 'frenzy';
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shieldBrokenT = Math.max(0, e.shieldBrokenT - dt);
      e.stealthT = Math.max(0, e.stealthT - dt);
      e.leechCd = Math.max(0, e.leechCd - dt);
      if (e.maxPosture > 0 && e.posture > 0 && e.phase !== 'stagger') {
        e.postureDecayT = Math.max(0, e.postureDecayT - dt);
        if (e.postureDecayT <= 0) e.posture = Math.max(0, e.posture - 7 * dt);
      }
      tickStatus(e, dt, elemAmp, g.mode !== 'training');
      const eSpdMult = (e.chillT > 0 ? 0.72 : 1.0) * (isFrenzy ? 1.38 : 1.0);
      const windupMult = (e.chillT > 0 ? 0.72 : 1.0) * (isFrenzy ? 1.32 : 1.0);
      const restDiv = isFrenzy ? 1.45 : 1.0;

      e.x = clampX(e.x + e.recoilVx * dt, Math.max(30, Math.round(e.w * 0.5)));
      e.recoilVx *= Math.pow(0.0005, dt);
      if (Math.abs(e.recoilVx) < 4) e.recoilVx = 0;

      if (g.mode === 'training' && g.trainingMode === 'idle') {
        e.dir = p.x >= e.x ? 1 : -1;
        e.phase = 'idle';
        e.t = 99;
        continue;
      }

      e.t -= dt;
      const dx = p.x - e.x;
      const dist = Math.abs(dx);

      if (e.phase === 'idle') {
        e.dir = dx >= 0 ? 1 : -1;
        if (cfg.flying) e.y = e.baseY + Math.sin(g.time * 3.5 + e.id) * 10;

        if (e.kind === 'archer' || e.kind === 'mage' || e.kind === 'warden' || e.kind === 'iceSeer') {
          if (dist < cfg.preferredMin) e.x = clampX(e.x - e.dir * cfg.speed * eSpdMult * dt, 34);
          else if (dist > cfg.preferredMax) e.x = clampX(e.x + e.dir * cfg.speed * eSpdMult * dt, 34);
          if (e.t <= 0 && dist <= cfg.atkRange) {
            e.phase = 'windup';
            e.t = Math.max(0.28, cfg.windup / windupMult);
            e.windupMax = e.t;
            e.aimY = e.y - 28;
            e.glareEmitted = false;
            e.attackHitDone = false;
            e.unblockable = false;
          }
        } else {
          if (dist > (e.kind === 'dasher' || e.kind === 'frostWolf' || e.kind === 'assassin' || e.kind === 'flyer' ? cfg.atkRange - 36 : cfg.atkRange - 12)) {
            e.x = clampX(e.x + e.dir * cfg.speed * eSpdMult * dt, 34);
          }
          if (e.t <= 0 && dist <= cfg.atkRange) {
            if (e.kind === 'assassin') {
              const oldX = e.x;
              e.x = clampX(p.x - p.face * 74, 34);
              e.dir = p.x >= e.x ? 1 : -1;
              e.stealthT = 0.25;
              ev.push({ type: 'enemyBlink', x: oldX, y: e.y, dir: e.dir, source: 'assassin', affix: e.eliteAffix });
              ev.push({ type: 'enemyBlink', x: e.x, y: e.y, dir: e.dir, source: 'assassin', affix: e.eliteAffix });
            }
            e.phase = 'windup';
            e.t = Math.max(0.28, cfg.windup / windupMult);
            e.windupMax = e.t;
            e.glareEmitted = false;
            e.attackHitDone = false;
            e.unblockable =
              g.mode === 'training' && g.trainingMode === 'unblockable'
                ? true
                : Boolean(cfg.unblockableChance && g.rng() < cfg.unblockableChance);
            if (e.unblockable) ev.push({ type: 'unblockableWarn', x: e.x, y: e.y - e.h - 12, dir: e.dir, source: e.kind });
          }
        }
      } else if (e.phase === 'windup') {
        if (!e.glareEmitted && e.t <= 0.2) {
          e.glareEmitted = true;
          ev.push({ type: 'bossWindup', x: e.x, y: e.y - e.h * 0.72, dir: e.dir, source: e.kind, unblockable: e.unblockable });
        }
        if (e.t <= 0) {
          e.phase = 'attack';
          e.t = cfg.atkDur;
          e.attackHitDone = false;
          ev.push({ type: 'enemyAttack', x: e.x, y: e.y, dir: e.dir, source: e.kind, affix: e.eliteAffix, unblockable: e.unblockable });
          if (e.kind === 'archer') {
            spawnProj(g, { owner: 'boss', kind: 'bolt', x: e.x + e.dir * 20, y: e.aimY + 5, vx: e.dir * cfg.projSpeed, vy: 0, w: 22, h: 10, dmg: cfg.dmg, life: 2.2, sourceEnemyId: e.id });
            ev.push({ type: 'boltShot', x: e.x + e.dir * 18, y: e.aimY, dir: e.dir });
          } else if (e.kind === 'iceSeer') {
            spawnProj(g, { owner: 'boss', kind: 'bolt', x: p.x, y: FLOOR - 155, vx: 0, vy: 310, w: 19, h: 24, dmg: cfg.dmg, life: 0.55, sourceEnemyId: e.id });
          } else if (e.kind === 'mage') {
            spawnProj(g, { owner: 'boss', kind: 'darkorb', x: e.x + e.dir * 18, y: e.aimY, vx: e.dir * cfg.projSpeed, vy: 0, w: 22, h: 22, dmg: cfg.dmg, life: 2.2, sourceEnemyId: e.id });
            spawnHazard(g, { kind: 'curse', owner: 'boss', x: clampX(p.x, 56), y: FLOOR, w: 84, h: 24, life: 2.8, maxLife: 2.8, delay: 0.65, dmg: 12, tickCd: 0, unblockable: false });
          } else if (e.kind === 'warden') {
            spawnProj(g, { owner: 'boss', kind: 'darkorb', x: e.x + e.dir * 18, y: e.y - 26, vx: e.dir * cfg.projSpeed, vy: 0, w: 20, h: 20, dmg: cfg.dmg, life: 2.0, sourceEnemyId: e.id });
          }
        }
      } else if (e.phase === 'attack') {
        if (e.kind === 'dasher' || e.kind === 'frostWolf') {
          const pad = Math.max(30, Math.round(e.w * 0.5));
          e.x += e.dir * cfg.dashSpeed * dt;
          if ((e.dir < 0 && e.x <= pad) || (e.dir > 0 && e.x >= W - pad)) {
            e.x = clampX(e.x, pad);
            e.t = 0;
          }
        } else if (e.kind === 'flyer') {
          e.x = clampX(e.x + e.dir * 260 * dt, 34);
          e.y = Math.min(FLOOR - 22, e.y + 180 * dt);
        }
        if (e.t <= 0) {
          e.phase = 'recover';
          e.t = Math.max(0.28, cfg.recover / restDiv);
          e.unblockable = false;
        }
      } else if (e.phase === 'stagger') {
        if (cfg.flying) e.y = e.baseY;
        if (e.t <= 0) {
          e.canExecute = false;
          e.phase = 'idle';
          e.t = Math.max(0.22, 0.45 / restDiv);
        }
      } else if (e.t <= 0) {
        if (cfg.flying) e.y = e.baseY;
        e.phase = 'idle';
        e.t = Math.max(0.22, (e.kind === 'dasher' ? 0.55 : 0.45) / restDiv);
      }
    }
  } else {
    // 4c. Bespoke 6-Boss Phase-Driven AI
    stepBossAI(
      {
        b,
        playerX: p.x,
        playerFace: p.face,
        floor: FLOOR,
        arenaW: W,
        rng: g.rng,
        stageIndex: g.stageIndex,
        chronicleDuel: g.mode === 'chronicle' && b.id === 'dark_lord',
        spawnProj: (pr) => spawnProj(g, pr),
        spawnHazard: (hz) => spawnHazard(g, hz),
        spawnClone: (cl) => g.bossClones.push({ ...cl, id: g.nextCloneId++ }),
        clearClones: () => {
          g.bossClones = [];
        },
        spawnWisp: (wx, wy) => {
          g.enemies.push(makeEnemy(g.nextEnemyId++, 'flyer', wx, { customY: wy, ngPlus: g.mode === 'ngPlus' }));
        },
        ev,
        enemies: g.enemies,
      },
      dt
    );

    // Update summoned wisps during Dark Lord Phase 2/3
    for (let wi = g.enemies.length - 1; wi >= 0; wi--) {
      const w = g.enemies[wi];
      if (w.hp <= 0) {
        if (g.equippedRune === 'blood') applyCappedHeal(g, 5, ev, 'blood');
        spawnExplosiveBomb(g, w, ev);
        ev.push({ type: 'enemyDead', x: w.x, y: w.y - w.h * 0.5, source: w.kind, affix: w.eliteAffix });
        g.enemies.splice(wi, 1);
        continue;
      }
      w.hitFlash = Math.max(0, w.hitFlash - dt);
      w.leechCd = Math.max(0, w.leechCd - dt);
      w.dir = p.x >= w.x ? 1 : -1;
      w.x = clampX(w.x + w.dir * 95 * dt, 30);
      w.y = w.baseY + Math.sin(g.time * 4 + w.id) * 14;
      w.t -= dt;
      if (w.t <= 0) {
        w.t = 2.4;
        spawnProj(g, { owner: 'boss', kind: 'darkorb', x: w.x, y: w.y, vx: w.dir * 260, vy: 80, w: 18, h: 18, dmg: 12, life: 2.0, sourceEnemyId: w.id });
      }
    }

    // Update Boss Clones (Sword Spirit / Shadow King decoys)
    for (let ci = g.bossClones.length - 1; ci >= 0; ci--) {
      const cl = g.bossClones[ci];
      cl.t -= dt;
      if (cl.t <= 0 && cl.phase === 'windup') {
        cl.phase = 'attack';
        cl.t = 0.25;
        if (cl.attack === 'wave') {
          spawnProj(g, { owner: 'boss', kind: 'kiwave', x: cl.x + cl.dir * 24, y: FLOOR - 8, vx: cl.dir * 290, vy: 0, w: 26, h: 34, dmg: 10, life: 1.4 });
        }
      } else if (cl.t <= 0) {
        g.bossClones.splice(ci, 1);
      }
    }
  }

  // 5. Update Hazards (including Explosive Elite Bombs)
  const aliveHazards: HazardZone[] = [];
  for (const hz of g.hazards) {
    hz.life -= dt;
    if (hz.delay > 0) {
      hz.delay = Math.max(0, hz.delay - dt);
      if (hz.delay <= 0) {
        if (hz.kind === 'bomb' && !hz.detonated) {
          hz.detonated = true;
          hz.life = Math.min(hz.life, 0.22);
          ev.push({ type: 'eliteExplode', x: hz.x, y: FLOOR - 36, affix: 'explosive' });
        } else if (hz.kind !== 'bomb' && hz.kind !== 'warning') {
          ev.push({ type: 'hazardErupt', x: hz.x, y: hz.y, label: hz.kind, unblockable: hz.unblockable });
        }
      }
    } else {
      hz.tickCd = Math.max(0, hz.tickCd - dt);
    }
    if (hz.life > 0) aliveHazards.push(hz);
  }
  g.hazards = aliveHazards;

  // 6. Update Projectiles & Per-Target Deduplication
  const bossRect = bossBodyBox(g);
  const aliveProjs: Projectile[] = [];
  for (const pr of g.projs) {
    const prevX = pr.x;
    pr.x += pr.vx * dt;
    if (pr.kind === 'ember' && !pr.reflected) {
      pr.vy += 420 * dt;
      pr.y = Math.min(FLOOR, pr.y + pr.vy * dt);
    } else {
      pr.y += pr.vy * dt;
    }
    pr.life -= dt;

    if (pr.owner === 'player' && !pr.hit) {
      const left = Math.min(prevX, pr.x) - pr.w * 0.5;
      const right = Math.max(prevX, pr.x) + pr.w * 0.5;
      const swept: Rect = { x: left, y: pr.y - pr.h, w: right - left, h: pr.h };
      let hitAny = false;

      if (g.bossActive) {
        const BOSS_TID = -999;
        if (pr.hitTargetIds.indexOf(BOSS_TID) === -1 && overlap(swept, bossRect)) {
          pr.hitTargetIds.push(BOSS_TID);
          hitAny = true;
          if (!pr.pierce) pr.hit = true;
          if (pr.castId !== undefined) {
            for (const sib of g.projs) if (sib.castId === pr.castId) sib.hit = true;
          }
          applyDamageToBoss(g, pr.dmg, pr.postureDmg ?? 12, 'proj', pr.vx >= 0 ? 1 : -1, ev, 1);
          g.freeze = pr.kind === 'quake' ? 0.1 : 0.06;
          if (pr.reflected && (b.phase === 'idle' || b.phase === 'windup')) {
            b.phase = 'stagger';
            b.t = 0.55;
          }
          if (!pr.pierce && (pr.kind === 'moonwave' || pr.kind === 'bolt' || pr.reflected)) continue;
        }
      }
      if (!pr.hit) {
        for (const e of g.enemies) {
          if (e.hp > 0 && pr.hitTargetIds.indexOf(e.id) === -1 && overlap(swept, box(e.x, e.y, e.w, e.h))) {
            pr.hitTargetIds.push(e.id);
            hitAny = true;
            applyDamageToEnemy(g, e, pr.dmg, 'proj', pr.vx >= 0 ? 1 : -1, ev, 1, pr.postureDmg ?? 12);
            if (pr.kind === 'quake') {
              e.shieldBrokenT = 1.6;
              e.phase = 'stagger';
              e.t = 0.8;
            }
          }
        }
        if (!g.bossActive && g.totems.length > 0) {
          for (const tm of g.totems.slice()) {
            const tTid = -10000 - tm.id;
            if (tm.hp > 0 && pr.hitTargetIds.indexOf(tTid) === -1 && overlap(swept, box(tm.x, tm.y, tm.w, tm.h))) {
              pr.hitTargetIds.push(tTid);
              hitAny = true;
              applyDamageToTotem(g, tm, pr.dmg, 'proj', pr.vx >= 0 ? 1 : -1, ev, 1);
            }
          }
        }
        if (hitAny && !pr.pierce) {
          pr.hit = true;
          if (pr.castId !== undefined) {
            for (const sib of g.projs) if (sib.castId === pr.castId) sib.hit = true;
          }
          if (pr.kind === 'moonwave' || pr.kind === 'bolt' || pr.reflected) continue;
        }
      }
    }

    if (pr.life > 0 && pr.x > -80 && pr.x < worldWidth + 80) aliveProjs.push(pr);
  }
  g.projs = aliveProjs;

  // 7. Hazard Check against Player (Enemy / Boss / Proj / HazardZone / Trap)
  type Hazard = {
    rect: Rect;
    dmg: number;
    source: string;
    unblockable: boolean;
    projRef?: Projectile;
    enemyRef?: Enemy;
    hzRef?: HazardZone;
  };
  const hazards: Hazard[] = [];
  for (const pr of g.projs) {
    if (pr.owner === 'boss') {
      hazards.push({ rect: box(pr.x, pr.y, pr.w, pr.h), dmg: pr.dmg, source: 'proj', unblockable: Boolean(pr.unblockable), projRef: pr });
    }
  }
  for (const hz of g.hazards) {
    if (hz.delay <= 0 && hz.tickCd <= 0) {
      hazards.push({ rect: box(hz.x, hz.y, hz.w, hz.h), dmg: hz.dmg, source: 'hazard', unblockable: hz.unblockable, hzRef: hz });
    }
  }
  for (const tr of g.traps) {
    if (tr.active) {
      hazards.push({ rect: box(tr.x, FLOOR, tr.w, tr.kind === 'iceVent' ? 58 : 26), dmg: tr.dmg, source: 'trap', unblockable: true });
    }
  }
  if (g.bossActive) {
    if (b.phase === 'attack' && !b.attackHitDone && b.shieldStanceT <= 0 && b.counterStanceT <= 0) {
      const mv = getBossMove(b.id, b.moveId);
      if (!mv.rangedOnly && mv.dmg > 0) {
        if (b.attack === 'swipe') hazards.push({ rect: swipeBox(g), dmg: mv.dmg, source: 'swipe', unblockable: b.unblockable });
        else hazards.push({ rect: bossRect, dmg: mv.dmg, source: b.attack, unblockable: b.unblockable });
      }
    }
  }
  for (const e of g.enemies) {
    if (e.hp > 0 && e.phase === 'attack' && !e.attackHitDone && e.kind !== 'archer' && e.kind !== 'mage' && e.kind !== 'warden' && e.kind !== 'iceSeer') {
      hazards.push({
        rect: enemyAttackBox(e),
        dmg: ENEMIES[e.kind].dmg,
        source: e.kind,
        unblockable: e.unblockable,
        enemyRef: e,
      });
    }
  }

  const pBody = playerBodyBox(g);
  const bodyHits = hazards.filter((h) => overlap(h.rect, pBody));
  const canParry = p.dashT <= 0 && p.ultiT <= 0 && p.blocking && p.parryT > 0;
  const parryHits = canParry
    ? hazards.filter((h) => !h.unblockable && overlap(h.rect, parryBox(g)))
    : [];
  const hitHazard = parryHits[0] ?? bodyHits[0];
  const overlapping = parryHits.length > 0 ? parryHits : bodyHits;

  const tryEnemyLeech = (hz: Hazard) => {
    let src: Enemy | undefined = hz.enemyRef;
    if (!src && hz.projRef?.sourceEnemyId !== undefined) {
      const sid = hz.projRef.sourceEnemyId;
      for (let i = 0; i < g.enemies.length; i++) {
        if (g.enemies[i].id === sid) {
          src = g.enemies[i];
          break;
        }
      }
    }
    if (!src || src.eliteAffix !== 'leech' || src.hp <= 0 || src.leechCd > 0) return;
    const healAmt = Math.max(2, Math.round(src.maxHp * 0.14 * 10) / 10);
    const healed = Math.round(Math.min(src.maxHp - src.hp, healAmt) * 10) / 10;
    if (healed <= 0) return;
    src.hp = Math.min(src.maxHp, src.hp + healed);
    src.leechCd = 1.2;
    ev.push({ type: 'enemyHeal', x: src.x, y: src.y - src.h * 0.6, dmg: healed, affix: 'leech' });
  };

  if (hitHazard) {
    if (p.dashT > 0 || p.ultiT > 0) {
      if (p.dashT > 0 && !p.dodged) {
        p.dodged = true;
        p.charge = Math.min(3, p.charge + 1);
        if (mods.perfectDodgeEmpowerMult > 1 || hasBoon(g, 'dodge_empower')) p.dodgeEmpowerT = 1.8;
        ev.push({ type: 'perfect', x: p.x, y: p.y - 24, stageIndex: g.stageIndex });
      }
    } else if (!hitHazard.unblockable && p.blocking && p.parryT > 0) {
      const stage = getCampaignStage(g.stageIndex, g.mode);
      p.guard = Math.min(p.maxGuard, p.guard + mods.parryGuardGain);
      p.blockCd = 0;
      p.didParry = true;
      p.charge = Math.min(3, p.charge + 1);
      p.riposteT = mods.riposteWindow;
      p.parryFlashT = 0.28;
      p.inv = 0.35;
      if (hasBoon(g, 'parry_cd')) {
        p.skill1Cd *= 0.65;
        p.skill2Cd *= 0.65;
      }
      g.parries += 1;
      g.freeze = 0.14;

      let totalReflected = 0;
      if (hitHazard.projRef) {
        for (const h of overlapping) {
          const pr = h.projRef;
          if (!pr) continue;
          pr.owner = 'player';
          pr.reflected = true;
          pr.hit = false;
          pr.hitTargetIds = [];
          const targetX = getNearestTargetX(g);
          pr.vx = (targetX >= pr.x ? 1 : -1) * 640;
          pr.vy = 0;
          pr.dmg = stage.reflectDmg;
          pr.life = 1.6;
          totalReflected += stage.reflectDmg;
        }
      } else if (hitHazard.enemyRef) {
        const e = hitHazard.enemyRef;
        totalReflected = stage.reflectDmg;
        e.hp = g.mode === 'training' ? Math.max(1, subHp(e.hp, stage.reflectDmg)) : subHp(e.hp, stage.reflectDmg);
        addEnemyPosture(g, e, 34 * mods.parryPostureMult, ev);
        e.phase = 'stagger';
        e.t = Math.max(e.t, 1.0);
        e.hitFlash = 0.24;
        e.recoilVx = (e.x >= p.x ? 1 : -1) * 260;
        e.attackHitDone = true;
      } else if (hitHazard.hzRef) {
        hitHazard.hzRef.tickCd = 0.65;
        totalReflected = 0;
      } else if (g.bossActive && hitHazard.source !== 'trap' && hitHazard.source !== 'hazard') {
        totalReflected = stage.reflectDmg;
        b.hp = subHp(b.hp, stage.reflectDmg);
        addBossPosture(g, 32 * mods.parryPostureMult, ev);
        b.phase = 'stagger';
        b.t = Math.max(b.t, 1.0);
        b.y = FLOOR;
        b.hitFlash = 0.24;
        b.recoilVx = (b.x >= p.x ? 1 : -1) * 280;
        b.attackHitDone = true;
      }

      ev.push({
        type: 'parry',
        x: p.x + p.face * 18,
        y: p.y - 28,
        dmg: totalReflected,
        dir: p.face,
        stageIndex: g.stageIndex,
        source: hitHazard.source,
      });
    } else if (!hitHazard.unblockable && p.blocking && p.inv <= 0) {
      const blockRed = Math.min(0.92, skin.blockReduction + g.equipmentBonuses.blockBonus);
      const taken = Math.max(1, Math.round(hitHazard.dmg * (1 - blockRed)));
      if (g.mode !== 'training') p.hp = subHp(p.hp, taken);
      tryEnemyLeech(hitHazard);
      const branchGuardMult = g.weaponBranch === 'defense' ? DEFENSE_BRANCH_GUARD_MULT : 1;
      p.guard = Math.max(0, p.guard - Math.round(32 * mods.blockGuardLossMult * branchGuardMult));
      p.inv = 0.38;
      p.vx = -(hitHazard.rect.x + hitHazard.rect.w / 2 >= p.x ? 1 : -1) * 200;
      g.freeze = 0.06;

      if (hasBoon(g, 'guard_thorns')) {
        if (hitHazard.enemyRef) {
          hitHazard.enemyRef.hp = subHp(hitHazard.enemyRef.hp, 1);
          addEnemyPosture(g, hitHazard.enemyRef, 8, ev);
        } else if (g.bossActive && !hitHazard.projRef) {
          b.hp = subHp(b.hp, 1);
          addBossPosture(g, 8, ev);
        }
      }

      if (hitHazard.projRef) g.projs = g.projs.filter((pr) => pr !== hitHazard.projRef);
      else if (hitHazard.enemyRef) hitHazard.enemyRef.attackHitDone = true;
      else if (hitHazard.hzRef) hitHazard.hzRef.tickCd = 0.65;
      else if (g.bossActive && hitHazard.source !== 'trap') b.attackHitDone = true;

      ev.push({ type: 'block', x: p.x + p.face * 14, y: p.y - 24, dmg: taken, dir: p.face, stageIndex: g.stageIndex, source: hitHazard.source });

      if (p.guard <= 0) {
        p.blocking = false;
        p.parryT = 0;
        p.didParry = false;
        p.blockCd = 1.0;
        p.stunT = 0.45;
        ev.push({ type: 'guardBreak', x: p.x, y: p.y - 30, stageIndex: g.stageIndex });
      }
      if (p.hp <= 0) handlePlayerDeath(g, ev);
    } else if (p.inv <= 0) {
      const hyperArmor = p.slashT > 0 && p.slashKind === 'combo3' && weapon.hit3HyperArmor > 0 && !hitHazard.unblockable;
      const armorRed = g.equipmentBonuses.dmgReduceBonus;
      const rawAfterHyper = hyperArmor ? hitHazard.dmg * (1 - weapon.hit3HyperArmor) : hitHazard.dmg;
      const dmg =
        hyperArmor || armorRed > 0
          ? Math.max(1, Math.round(rawAfterHyper * (1 - armorRed)))
          : hitHazard.dmg;

      if (g.mode !== 'training') {
        p.hp = subHp(p.hp, dmg);
        g.hitTakenInStage = true;
        g.hitTakenInSeg = true;
      }
      tryEnemyLeech(hitHazard);
      p.inv = 0.85;
      p.hitFlash = 0.2;
      p.vx = -(hitHazard.rect.x + hitHazard.rect.w / 2 >= p.x ? 1 : -1) * (hyperArmor ? 110 : 250);
      g.freeze = hyperArmor ? 0.06 : 0.11;
      if (hitHazard.unblockable && p.blocking) {
        p.blocking = false;
        p.parryT = 0;
        p.guard = 0;
        p.stunT = 0.4;
        ev.push({ type: 'guardBreak', x: p.x, y: p.y - 30, stageIndex: g.stageIndex });
      }
      if (!hyperArmor) {
        g.comboHits = 0;
        g.comboTimer = 0;
      }

      if (hitHazard.projRef) g.projs = g.projs.filter((pr) => pr !== hitHazard.projRef);
      else if (hitHazard.enemyRef) hitHazard.enemyRef.attackHitDone = true;
      else if (hitHazard.hzRef) hitHazard.hzRef.tickCd = 0.65;
      else if (g.bossActive && hitHazard.source !== 'trap') b.attackHitDone = true;

      ev.push({
        type: 'hurt',
        x: p.x,
        y: p.y - 24,
        dmg,
        stageIndex: g.stageIndex,
        source: hitHazard.source,
        hyperArmor,
        unblockable: hitHazard.unblockable,
      });
      if (p.hp <= 0) handlePlayerDeath(g, ev);
    }
  }

  p.dashT = Math.max(0, p.dashT - dt);
  if (p.blocking) p.parryT = Math.max(0, p.parryT - dt);

  checkWaveOrBossClear(g, ev);
  if (g.noHitstop) g.freeze = 0;
  return ev;
}
