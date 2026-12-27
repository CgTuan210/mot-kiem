import { ENEMIES, type EnemyKind } from './enemies';
import type { SavedCheckpoint } from './progress';
import { SKINS, type SkinId } from './skins';
import { STAGES, getStageConfig } from './stages';
import { WEAPONS, type WeaponId } from './weapons';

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

export type Input = {
  move: -1 | 0 | 1;
  jump: boolean;
  dash: -1 | 0 | 1;
  slash: boolean;
  block: boolean;
};

export type GameState = 'play' | 'gate' | 'stageClear' | 'respawn' | 'won' | 'lost';
export type Phase = 'idle' | 'windup' | 'attack' | 'recover' | 'stagger';
export type Attack = 'charge' | 'slam' | 'swipe';
export type SlashKind =
  | 'combo1'
  | 'combo2'
  | 'combo3'
  | 'air'
  | 'dashThrust'
  | 'ulti'
  | 'parryCounter';

export type ProjectileKind =
  | 'moonwave'
  | 'quake'
  | 'ember'
  | 'ironwave'
  | 'lavawave'
  | 'purplewave'
  | 'bolt';

export type Projectile = {
  id: number;
  owner: 'player' | 'boss';
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  dmg: number;
  life: number;
  hit: boolean;
  reflected: boolean;
  castId?: number;
};

export type Enemy = {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  w: number;
  h: number;
  dir: -1 | 1;
  phase: Phase;
  t: number;
  windupMax: number;
  hitFlash: number;
  recoilVx: number;
  shieldBrokenT: number;
  attackHitDone: boolean;
  glareEmitted: boolean;
  aimY: number;
};

export type SavepointState = {
  x: number;
  activated: boolean;
};

export type EvType =
  | 'slash'
  | 'hit'
  | 'ulti'
  | 'parry'
  | 'parryCounter'
  | 'block'
  | 'guardBreak'
  | 'perfect'
  | 'hurt'
  | 'slam'
  | 'bossWindup'
  | 'projHit'
  | 'boltShot'
  | 'shieldBlocked'
  | 'shieldBreak'
  | 'enemyDead'
  | 'checkpoint'
  | 'respawnStart'
  | 'respawned'
  | 'gateOpen'
  | 'segmentTransition'
  | 'stageComplete'
  | 'stageTransition'
  | 'won'
  | 'lost';

export type GameEvent = {
  type: EvType;
  x?: number;
  y?: number;
  dmg?: number;
  dir?: number;
  stageIndex?: number;
  segmentIndex?: number;
  weaponId?: WeaponId;
  slashKind?: SlashKind;
  source?: Attack | 'proj' | EnemyKind;
  hits?: number;
  hyperArmor?: boolean;
  backstab?: boolean;
};

export type Rect = { x: number; y: number; w: number; h: number };

export interface NewGameOptions {
  weapon?: WeaponId;
  skin?: SkinId;
  stageIndex?: number;
  segmentIndex?: number;
  checkpoint?: SavedCheckpoint | null;
  rng?: () => number;
}

const subHp = (hp: number, dmg: number) => Math.max(0, Math.round((hp - dmg) * 100) / 100);
const addHp = (hp: number, heal: number, maxHp: number) =>
  Math.min(maxHp, Math.round((hp + heal) * 100) / 100);

function makePlayer(skinId: SkinId, startX = 110) {
  const skin = SKINS[skinId];
  return {
    x: startX,
    y: FLOOR,
    vx: 0,
    vy: 0,
    face: 1 as -1 | 1,
    hp: skin.maxHp,
    maxHp: skin.maxHp,
    guard: 100,
    maxGuard: 100,
    dashT: 0,
    dashDir: 1 as -1 | 1,
    dashCd: 0,
    slashT: 0,
    slashCd: 0,
    slashKind: 'combo1' as SlashKind,
    comboStep: 0 as 0 | 1 | 2 | 3,
    comboWindowT: 0,
    airSlashed: false,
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
  };
}

function makeBoss(stageIndex: number) {
  const cfg = getStageConfig(stageIndex);
  return {
    x: 615,
    y: FLOOR,
    hp: cfg.bossHp,
    maxHp: cfg.bossHp,
    w: cfg.bossHitW,
    h: cfg.bossHitH,
    chargeH: cfg.chargeHitH,
    phase: 'idle' as Phase,
    attack: 'swipe' as Attack,
    comboLeft: 0,
    t: 1.0,
    windupMax: 0.5,
    dir: -1 as -1 | 1,
    fromX: 615,
    toX: 200,
    hitFlash: 0,
    recoilVx: 0,
    glareEmitted: false,
    attackHitDone: false,
  };
}

function makeEnemy(id: number, kind: EnemyKind, x: number): Enemy {
  const cfg = ENEMIES[kind];
  return {
    id,
    kind,
    x,
    y: FLOOR,
    hp: cfg.hp,
    maxHp: cfg.hp,
    w: cfg.w,
    h: cfg.h,
    dir: -1,
    phase: 'idle',
    t: 0.35 + (id % 3) * 0.18,
    windupMax: cfg.windup,
    hitFlash: 0,
    recoilVx: 0,
    shieldBrokenT: 0,
    attackHitDone: false,
    glareEmitted: false,
    aimY: FLOOR - 28,
  };
}

function loadSegment(g: Game, segIdx: number, isRespawn = false) {
  const stage = getStageConfig(g.stageIndex);
  const clamped = Math.max(0, Math.min(stage.segments.length - 1, segIdx));
  const seg = stage.segments[clamped];

  g.segmentIndex = clamped;
  g.projs = [];
  g.enemies = [];
  g.state = 'play';
  g.over = 0;
  g.freeze = 0;
  g.savepoint = seg.hasSavepoint ? { x: SAVEPOINT_X, activated: isRespawn } : null;

  if (seg.kind === 'wave') {
    g.bossActive = false;
    g.b = makeBoss(g.stageIndex);
    for (const sp of seg.spawns) {
      g.enemies.push(makeEnemy(g.nextEnemyId++, sp.kind, sp.x));
    }
  } else {
    g.bossActive = true;
    g.b = makeBoss(g.stageIndex);
  }
}

export function newGame(opts: NewGameOptions = {}) {
  const cp = opts.checkpoint ?? null;
  const rawWeapon = opts.weapon ?? cp?.weaponId ?? 'sword';
  const rawSkin = opts.skin ?? cp?.skinId ?? 'knight';
  const weaponId: WeaponId = Object.prototype.hasOwnProperty.call(WEAPONS, rawWeapon)
    ? rawWeapon
    : 'sword';
  const skinId: SkinId = Object.prototype.hasOwnProperty.call(SKINS, rawSkin)
    ? rawSkin
    : 'knight';
  const rawStage = opts.stageIndex ?? cp?.stageIndex ?? 0;
  const stageIndex = Number.isFinite(rawStage)
    ? Math.max(0, Math.min(STAGES.length - 1, Math.floor(rawStage)))
    : 0;
  const rawSeg = opts.segmentIndex ?? cp?.segmentIndex ?? 0;
  const segmentIndex = Number.isFinite(rawSeg) ? Math.floor(rawSeg) : 0;
  const startX =
    cp && Number.isFinite(cp.x) ? Math.max(26, Math.min(W - 26, cp.x)) : 110;
  const rng = opts.rng ?? Math.random;

  const safeCp: SavedCheckpoint | null = cp
    ? {
        stageIndex,
        segmentIndex: Math.max(
          0,
          Math.min(getStageConfig(stageIndex).segments.length - 1, segmentIndex)
        ),
        x: startX,
        weaponId,
        skinId,
      }
    : null;

  const g = {
    rng,
    weaponId,
    skinId,
    stageIndex,
    segmentIndex: 0,
    bossActive: false,
    state: 'play' as GameState,
    time: 0,
    stageTime: 0,
    over: 0,
    freeze: 0,
    respawnT: 0,
    deaths: 0,
    comboHits: 0,
    comboTimer: 0,
    maxCombo: 0,
    parries: 0,
    nextProjId: 1,
    nextEnemyId: 1,
    savepoint: null as SavepointState | null,
    checkpoint: safeCp,
    p: makePlayer(skinId, startX),
    b: makeBoss(stageIndex),
    enemies: [] as Enemy[],
    projs: [] as Projectile[],
  };

  loadSegment(g, segmentIndex, Boolean(safeCp));
  return g;
}

export type Game = ReturnType<typeof newGame>;

export function advanceSegment(g: Game): Game {
  const stage = getStageConfig(g.stageIndex);
  const nextIdx = g.segmentIndex + 1;
  if (nextIdx >= stage.segments.length) {
    return advanceStage(g);
  }
  const prevHp = g.p.hp;
  const prevCharge = g.p.charge;
  g.p = makePlayer(g.skinId, 86);
  g.p.hp = prevHp;
  g.p.charge = prevCharge;
  loadSegment(g, nextIdx, false);
  return g;
}

export function advanceStage(g: Game): Game {
  const skin = SKINS[g.skinId];
  g.stageIndex = Math.min(STAGES.length - 1, g.stageIndex + 1);
  g.stageTime = 0;
  g.checkpoint = null;
  const prevHp = g.p.hp;
  const prevCharge = g.p.charge;
  g.p = makePlayer(g.skinId, 86);
  g.p.hp = addHp(prevHp, skin.healOnStage, g.p.maxHp);
  g.p.charge = prevCharge;
  loadSegment(g, 0, false);
  return g;
}

export function respawnAtCheckpoint(g: Game): Game {
  if (!g.checkpoint) return retryStage(g);
  const prevCharge = Math.min(g.p.charge, 1);
  g.p = makePlayer(g.skinId, g.checkpoint.x);
  g.p.charge = prevCharge;
  g.p.inv = 1.0;
  g.comboHits = 0;
  g.comboTimer = 0;
  g.respawnT = 0;
  loadSegment(g, g.checkpoint.segmentIndex, true);
  return g;
}

export function retryStage(g: Game): Game {
  g.stageTime = 0;
  g.comboHits = 0;
  g.comboTimer = 0;
  g.checkpoint = null;
  g.respawnT = 0;
  g.deaths = 0;
  g.p = makePlayer(g.skinId, 110);
  loadSegment(g, 0, false);
  return g;
}

// Hộp tính từ chân nhân vật (x giữa, y đáy)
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
  if (e.kind === 'dasher') return box(e.x, e.y, e.w + 10, e.h - 4);
  const range = e.kind === 'brute' ? 76 : 52;
  const h = e.kind === 'brute' ? 62 : 46;
  return box(e.x + e.dir * (e.w * 0.35 + range * 0.4), FLOOR, range, h);
};

function spawnProj(
  g: Game,
  p: Omit<Projectile, 'id' | 'hit' | 'reflected'>
): Projectile {
  const proj: Projectile = {
    ...p,
    id: g.nextProjId++,
    hit: false,
    reflected: false,
  };
  g.projs.push(proj);
  return proj;
}

function registerPlayerComboHit(g: Game, hits: number) {
  g.comboHits += hits;
  g.comboTimer = COMBO_RESET_TIME;
  if (g.comboHits > g.maxCombo) g.maxCombo = g.comboHits;
}

function getNearestTargetX(g: Game): number {
  if (g.bossActive) return g.b.x;
  const tgt = getNearestLivingEnemy(g);
  return tgt ? tgt.x : g.p.x + g.p.face * 100;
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

function handlePlayerDeath(g: Game, ev: GameEvent[]) {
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

function applyDamageToEnemy(
  g: Game,
  e: Enemy,
  rawDmg: number,
  kind: SlashKind | 'proj',
  dir: number,
  ev: GameEvent[],
  hitsCount = 1
): boolean {
  const fromFront = (g.p.x < e.x && e.dir === -1) || (g.p.x > e.x && e.dir === 1);
  const armorBreak =
    g.weaponId === 'greatsword' || kind === 'ulti' || kind === 'parryCounter';

  let dmg = rawDmg;
  let backstab = false;

  if (e.kind === 'shield' && e.shieldBrokenT <= 0 && fromFront && kind !== 'proj') {
    if (armorBreak) {
      e.shieldBrokenT = 1.6;
      e.phase = 'stagger';
      e.t = 0.8;
      ev.push({ type: 'shieldBreak', x: e.x + e.dir * 16, y: e.y - 28, dir });
    } else {
      dmg = Math.round(rawDmg * 0.25 * 100) / 100;
      e.hp = subHp(e.hp, dmg);
      e.hitFlash = 0.1;
      e.recoilVx = dir * 60;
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
  } else if (e.kind === 'shield' && !fromFront) {
    backstab = true;
  }

  e.hp = subHp(e.hp, dmg);
  e.hitFlash = kind === 'combo3' || kind === 'ulti' ? 0.18 : 0.12;
  const cfg = ENEMIES[e.kind];
  e.recoilVx = dir * (g.weaponId === 'greatsword' ? 190 : 115) * cfg.recoilMult;
  registerPlayerComboHit(g, hitsCount);
  ev.push({
    type: kind === 'proj' ? 'projHit' : 'hit',
    x: e.x,
    y: e.y - e.h * 0.55,
    dmg,
    dir,
    stageIndex: g.stageIndex,
    weaponId: g.weaponId,
    slashKind: kind === 'proj' ? undefined : kind,
    hits: hitsCount,
    backstab,
  });
  return true;
}

function checkWaveOrBossClear(g: Game, ev: GameEvent[]) {
  if (g.state !== 'play') return;

  if (!g.bossActive) {
    const alive: Enemy[] = [];
    for (const e of g.enemies) {
      if (e.hp <= 0) {
        ev.push({ type: 'enemyDead', x: e.x, y: e.y - e.h * 0.5, source: e.kind });
      } else {
        alive.push(e);
      }
    }
    g.enemies = alive;
    if (g.enemies.length === 0) {
      g.state = 'gate';
      g.projs = g.projs.filter((pr) => pr.owner === 'player');
      g.over = 0;
      ev.push({
        type: 'gateOpen',
        x: W - 40,
        y: FLOOR - 60,
        stageIndex: g.stageIndex,
        segmentIndex: g.segmentIndex,
      });
    }
    return;
  }

  if (g.b.hp <= 0) {
    g.b.hp = 0;
    g.projs = g.projs.filter((pr) => pr.owner === 'player');
    g.over = 0;
    ev.push({
      type: 'stageComplete',
      x: g.b.x,
      y: g.b.y - g.b.h * 0.55,
      stageIndex: g.stageIndex,
    });
    if (g.stageIndex < STAGES.length - 1) {
      g.state = 'stageClear';
      ev.push({ type: 'gateOpen', x: W - 40, y: FLOOR - 60, stageIndex: g.stageIndex });
    } else {
      g.state = 'won';
      ev.push({ type: 'won', x: g.b.x, y: g.b.y - g.b.h * 0.55, stageIndex: g.stageIndex });
    }
  }
}

export function step(g: Game, i: Input, dt: number): GameEvent[] {
  const ev: GameEvent[] = [];
  if (!Number.isFinite(dt) || dt < 0) return ev;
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
  if (g.freeze > 0) {
    g.freeze -= dt;
    return ev;
  }

  const weapon = WEAPONS[g.weaponId];
  const skin = SKINS[g.skinId];
  const stage = getStageConfig(g.stageIndex);
  const { p, b } = g;
  const inWalkState = g.state === 'gate' || g.state === 'stageClear';

  g.time += dt;
  g.stageTime += dt;

  p.dashCd = Math.max(0, p.dashCd - dt);
  p.slashCd = Math.max(0, p.slashCd - dt);
  p.slashT = Math.max(0, p.slashT - dt);
  p.inv = Math.max(0, p.inv - dt);
  p.blockCd = Math.max(0, p.blockCd - dt);
  p.stunT = Math.max(0, p.stunT - dt);
  p.riposteT = Math.max(0, p.riposteT - dt);
  p.parryFlashT = Math.max(0, p.parryFlashT - dt);
  p.hitFlash = Math.max(0, p.hitFlash - dt);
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

  // 1. Block & Parry
  const risingBlock = i.block && !p.blockingPrev;
  p.blockingPrev = i.block;

  if (
    risingBlock &&
    p.blockCd <= 0 &&
    p.guard > 0 &&
    p.stunT <= 0 &&
    p.dashT <= 0 &&
    p.ultiT <= 0
  ) {
    p.blocking = true;
    p.didParry = false;
    p.parryT = BASE_PARRY_WINDOW + weapon.parryWindowBonus + skin.parryWindowBonus;
    if (!inWalkState) p.face = getNearestTargetX(g) >= p.x ? 1 : -1;
  } else if (!i.block && p.blocking) {
    p.blocking = false;
    p.parryT = 0;
    p.blockCd = p.didParry ? 0 : 0.24;
    p.didParry = false;
  }

  if (!p.blocking && p.stunT <= 0) {
    p.guard = Math.min(p.maxGuard, p.guard + 28 * dt);
  }

  // 2. Movement, Dash & Jump
  if (p.stunT <= 0 && !p.blocking && p.ultiT <= 0 && i.move) p.face = i.move;
  if (p.blocking && !inWalkState) p.face = getNearestTargetX(g) >= p.x ? 1 : -1;

  if (i.dash && p.dashCd <= 0 && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    p.dashT = weapon.dashDur;
    p.dashCd = Math.round(weapon.dashCd * skin.dashCdMult * 1000) / 1000;
    p.dashDir = i.dash;
    p.face = i.dash;
    p.dodged = false;
  }

  if (i.jump && p.y >= FLOOR && p.stunT <= 0 && !p.blocking && p.ultiT <= 0) {
    p.vy = JUMP_VY;
    p.airSlashed = false;
  }

  if (p.ultiT > 0) {
    // Dualblades Ảo Ảnh Trảm dashes invulnerably across targets dealing 3 x 1.5 dmg
    p.ultiT = Math.max(0, p.ultiT - dt);
    p.x = clampX(p.x + p.ultiDir * 900 * dt, 26);
    p.vy = 0;
    p.vx = 0;
    p.ultiNextHitT -= dt;
    while (p.ultiHitsLeft > 0 && p.ultiNextHitT <= 0 && !inWalkState) {
      p.ultiHitsLeft -= 1;
      p.ultiNextHitT += 0.08;
      if (g.bossActive) {
        b.hp = subHp(b.hp, 1.5);
        b.hitFlash = 0.14;
        registerPlayerComboHit(g, 1);
        ev.push({
          type: 'hit',
          x: b.x + (p.ultiHitsLeft - 1) * 14,
          y: b.y - b.h * 0.55 + (p.ultiHitsLeft - 1) * 8,
          dmg: 1.5,
          dir: p.ultiDir,
          stageIndex: g.stageIndex,
          weaponId: g.weaponId,
          slashKind: 'ulti',
        });
      } else if (g.enemies.length > 0) {
        const tgt = getNearestLivingEnemy(g);
        if (tgt) applyDamageToEnemy(g, tgt, 1.5, 'ulti', p.ultiDir, ev, 1);
      }
    }
  } else if (p.dashT > 0) {
    p.x = clampX(p.x + p.dashDir * weapon.dashSpeed * skin.dashSpeedMult * dt);
    p.vy = 0;
    p.vx = 0;
  } else {
    const moveSpeed = p.stunT > 0 ? 0 : p.blocking ? 60 : weapon.moveSpeed;
    p.x = clampX(p.x + (i.move * moveSpeed + p.vx) * dt, inWalkState ? 24 : 26);
    p.vx *= Math.pow(0.001, dt);
    if (Math.abs(p.vx) < 4) p.vx = 0;

    p.vy += GRAVITY * dt;
    p.y = Math.min(FLOOR, p.y + p.vy * dt);
    if (p.y >= FLOOR) {
      p.vy = 0;
      p.airSlashed = false;
    }
  }

  // Savepoint activation check (works during play, gate, or stageClear!)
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

  // Walk-through Gate Transition
  if (inWalkState) {
    for (const pr of g.projs) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
    }
    g.projs = g.projs.filter((pr) => pr.life > 0 && pr.x > -80 && pr.x < W + 80);

    if (p.x >= GATE_TRIGGER_X) {
      if (g.state === 'stageClear') {
        advanceStage(g);
        ev.push({ type: 'stageTransition', stageIndex: g.stageIndex, segmentIndex: g.segmentIndex });
      } else {
        advanceSegment(g);
        ev.push({ type: 'segmentTransition', stageIndex: g.stageIndex, segmentIndex: g.segmentIndex });
      }
    }
    p.dashT = Math.max(0, p.dashT - dt);
    if (p.blocking) p.parryT = Math.max(0, p.parryT - dt);
    return ev;
  }

  // 3. Player Attacks (Combo 1-2-3, Air Slash, Dash Thrust, Parry Counter, 3/3 Ulti)
  const canSlash =
    i.slash && p.slashCd <= 0 && p.stunT <= 0 && p.ultiT <= 0 && (!p.blocking || p.riposteT > 0);
  if (canSlash) {
    const targetX = getNearestTargetX(g);
    p.face = targetX >= p.x ? 1 : -1;
    const airborne = p.y < FLOOR - 4;
    const dashing = p.dashT > 0;

    if (p.riposteT > 0) {
      p.blocking = false;
      p.parryT = 0;
      p.riposteT = 0;
      p.slashKind = 'parryCounter';
      p.slashT = 0.22;
      p.slashCd = Math.max(0.22, weapon.slashCd * 0.85);

      const stopOffset = g.bossActive ? b.w * 0.5 + 26 : 38;
      const desiredStop = targetX - p.face * stopOffset;
      const dist = (desiredStop - p.x) * p.face;
      if (dist > 0) p.x = clampX(p.x + p.face * Math.min(130, dist));

      ev.push({
        type: 'slash',
        x: p.x + p.face * 24,
        y: p.y - 26,
        dir: p.face,
        weaponId: g.weaponId,
        slashKind: 'parryCounter',
      });

      const range = Math.max(weapon.range + 48, 120);
      const hitRect = box(p.x + p.face * (range * 0.5), p.y + 6, range, 82);
      let connected = false;
      if (g.bossActive) {
        if (overlap(hitRect, bossBodyBox(g))) {
          connected = true;
          b.hp = subHp(b.hp, weapon.parryCounterDmg);
          b.hitFlash = 0.22;
          b.recoilVx = p.face * 240;
          b.phase = 'stagger';
          b.t = Math.max(b.t, weapon.parryCounterStagger);
          registerPlayerComboHit(g, weapon.id === 'dualblades' ? 2 : 1);
          ev.push({
            type: 'parryCounter',
            x: b.x - p.face * (b.w * 0.25),
            y: Math.min(FLOOR - 24, Math.max(b.y - b.h + 16, p.y - 28)),
            dmg: weapon.parryCounterDmg,
            dir: p.face,
            stageIndex: g.stageIndex,
            weaponId: g.weaponId,
            slashKind: 'parryCounter',
          });
        }
      } else {
        for (const e of g.enemies) {
          if (overlap(hitRect, box(e.x, e.y, e.w, e.h))) {
            connected = true;
            applyDamageToEnemy(
              g,
              e,
              weapon.parryCounterDmg,
              'parryCounter',
              p.face,
              ev,
              weapon.id === 'dualblades' ? 2 : 1
            );
            e.phase = 'stagger';
            e.t = Math.max(e.t, weapon.parryCounterStagger);
          }
        }
      }
      if (connected) {
        g.freeze = Math.max(0.11, weapon.hitstop * 1.4);
        if (weapon.parryCounterCharge > 0) {
          p.charge = Math.min(3, p.charge + weapon.parryCounterCharge);
        }
      }
    } else if (p.charge >= 3 && !airborne) {
      p.charge = 0;
      p.slashKind = 'ulti';
      p.slashT = 0.24;
      p.slashCd = Math.max(0.32, weapon.slashCd);
      p.comboStep = 0;
      p.comboWindowT = 0;

      ev.push({
        type: 'ulti',
        x: p.x + p.face * 28,
        y: p.y - 30,
        dir: p.face,
        weaponId: g.weaponId,
        slashKind: 'ulti',
      });

      if (g.weaponId === 'sword') {
        spawnProj(g, {
          owner: 'player',
          kind: 'moonwave',
          x: p.x + p.face * 34,
          y: FLOOR,
          vx: p.face * 620,
          vy: 0,
          w: 44,
          h: 64,
          dmg: weapon.ultiDmg,
          life: 1.35,
        });
        g.freeze = 0.08;
      } else if (g.weaponId === 'greatsword') {
        const castId = g.nextProjId;
        spawnProj(g, {
          owner: 'player',
          kind: 'quake',
          x: clampX(p.x - 62, 24),
          y: FLOOR,
          vx: -190,
          vy: 0,
          w: 46,
          h: 82,
          dmg: weapon.ultiDmg,
          life: 0.65,
          castId,
        });
        spawnProj(g, {
          owner: 'player',
          kind: 'quake',
          x: clampX(p.x + 62, 24),
          y: FLOOR,
          vx: 190,
          vy: 0,
          w: 46,
          h: 82,
          dmg: weapon.ultiDmg,
          life: 0.65,
          castId,
        });
        g.freeze = 0.13;
        ev.push({ type: 'slam', x: p.x, y: FLOOR, stageIndex: g.stageIndex });
      } else {
        p.ultiDir = targetX >= p.x ? 1 : -1;
        p.face = p.ultiDir;
        p.ultiT = 0.24;
        p.inv = Math.max(p.inv, 0.34);
        p.ultiHitsLeft = 3;
        p.ultiNextHitT = 0;
        g.freeze = 0.07;

        if (Math.abs(targetX - p.x) <= 280) {
          p.ultiHitsLeft = 2;
          p.ultiNextHitT = 0.08;
          if (g.bossActive) {
            b.hp = subHp(b.hp, 1.5);
            b.hitFlash = 0.14;
            registerPlayerComboHit(g, 1);
            ev.push({
              type: 'hit',
              x: b.x - 14,
              y: b.y - b.h * 0.55,
              dmg: 1.5,
              dir: p.ultiDir,
              stageIndex: g.stageIndex,
              weaponId: g.weaponId,
              slashKind: 'ulti',
            });
          } else {
            const tgt = getNearestLivingEnemy(g);
            if (tgt) applyDamageToEnemy(g, tgt, 1.5, 'ulti', p.ultiDir, ev, 1);
          }
        }
      }
    } else {
      let kind: SlashKind;
      let dmg: number;
      let range = weapon.range;
      let hitsCount = 1;

      if (dashing) {
        kind = 'dashThrust';
        dmg = weapon.dashThrustDmg;
        range += 24;
      } else if (airborne) {
        kind = 'air';
        dmg = weapon.airSlashDmg;
        if (!p.airSlashed) {
          p.airSlashed = true;
          p.vy = Math.min(p.vy, -110);
        }
      } else {
        const nextStep = ((p.comboStep % 3) + 1) as 1 | 2 | 3;
        p.comboStep = nextStep;
        p.comboWindowT = COMBO_CHAIN_WINDOW;
        kind = nextStep === 1 ? 'combo1' : nextStep === 2 ? 'combo2' : 'combo3';
        dmg = weapon.comboDmg[nextStep - 1];
        if (nextStep === 3 && weapon.hit3Double) hitsCount = 2;
        p.vx = p.face * (nextStep === 3 ? 160 : 90);
      }

      p.slashKind = kind;
      p.slashT = kind === 'combo3' ? Math.max(0.18, weapon.slashCd * 0.48) : Math.max(0.12, weapon.slashCd * 0.42);
      p.slashCd = weapon.slashCd;

      ev.push({
        type: 'slash',
        x: p.x + p.face * 18,
        y: p.y - 26,
        dir: p.face,
        weaponId: g.weaponId,
        slashKind: kind,
      });

      const hitRect = box(p.x + p.face * (range * 0.5), p.y + 6, range, kind === 'air' ? 76 : 68);
      let anyHit = false;
      if (g.bossActive) {
        if (overlap(hitRect, bossBodyBox(g))) {
          anyHit = true;
          b.hp = subHp(b.hp, dmg);
          b.hitFlash = kind === 'combo3' ? 0.18 : 0.12;
          if (!(b.phase === 'attack' && (b.attack === 'charge' || b.attack === 'slam'))) {
            b.recoilVx = p.face * (weapon.id === 'greatsword' ? 180 : weapon.id === 'sword' ? 105 : 65);
          }
          registerPlayerComboHit(g, hitsCount);
          ev.push({
            type: 'hit',
            x: b.x - p.face * (b.w * 0.25),
            y: Math.min(FLOOR - 22, Math.max(b.y - b.h + 16, p.y - 28)),
            dmg,
            dir: p.face,
            stageIndex: g.stageIndex,
            weaponId: g.weaponId,
            slashKind: kind,
            hits: hitsCount,
          });
        }
      } else {
        for (const e of g.enemies) {
          if (overlap(hitRect, box(e.x, e.y, e.w, e.h))) {
            anyHit = true;
            applyDamageToEnemy(g, e, dmg, kind, p.face, ev, hitsCount);
          }
        }
      }
      if (anyHit) {
        g.freeze = kind === 'combo3' ? weapon.hitstop * 1.35 : weapon.hitstop;
      }
    }
  }

  checkWaveOrBossClear(g, ev);
  if (g.state !== 'play') return ev;

  // 4a. Update 5 Regular Enemy AIs
  if (!g.bossActive) {
    for (const e of g.enemies) {
      const cfg = ENEMIES[e.kind];
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.shieldBrokenT = Math.max(0, e.shieldBrokenT - dt);
      e.x = clampX(e.x + e.recoilVx * dt, Math.max(30, Math.round(e.w * 0.5)));
      e.recoilVx *= Math.pow(0.0005, dt);
      if (Math.abs(e.recoilVx) < 4) e.recoilVx = 0;

      e.t -= dt;
      const dx = p.x - e.x;
      const dist = Math.abs(dx);

      if (e.phase === 'idle') {
        e.dir = dx >= 0 ? 1 : -1;
        if (e.kind === 'archer') {
          if (dist < cfg.preferredMin) {
            e.x = clampX(e.x - e.dir * cfg.speed * dt, 34);
          } else if (dist > cfg.preferredMax) {
            e.x = clampX(e.x + e.dir * cfg.speed * dt, 34);
          }
          if (e.t <= 0 && dist <= cfg.atkRange) {
            e.phase = 'windup';
            e.t = cfg.windup;
            e.windupMax = cfg.windup;
            e.aimY = FLOOR - 28;
            e.glareEmitted = false;
            e.attackHitDone = false;
          }
        } else {
          if (dist > (e.kind === 'dasher' ? cfg.atkRange - 40 : cfg.atkRange - 12)) {
            e.x = clampX(e.x + e.dir * cfg.speed * dt, 34);
          }
          if (e.t <= 0 && dist <= cfg.atkRange) {
            e.phase = 'windup';
            e.t = cfg.windup;
            e.windupMax = cfg.windup;
            e.glareEmitted = false;
            e.attackHitDone = false;
          }
        }
      } else if (e.phase === 'windup') {
        if (!e.glareEmitted && e.t <= 0.18) {
          e.glareEmitted = true;
          ev.push({ type: 'bossWindup', x: e.x, y: e.y - e.h * 0.72, dir: e.dir, source: e.kind });
        }
        if (e.t <= 0) {
          e.phase = 'attack';
          e.t = cfg.atkDur;
          e.attackHitDone = false;
          if (e.kind === 'archer') {
            spawnProj(g, {
              owner: 'boss',
              kind: 'bolt',
              x: e.x + e.dir * 20,
              y: e.aimY + 5,
              vx: e.dir * cfg.projSpeed,
              vy: 0,
              w: 22,
              h: 10,
              dmg: cfg.dmg,
              life: 2.2,
            });
            ev.push({ type: 'boltShot', x: e.x + e.dir * 18, y: e.aimY, dir: e.dir });
          }
        }
      } else if (e.phase === 'attack') {
        if (e.kind === 'dasher') {
          const pad = Math.max(30, Math.round(e.w * 0.5));
          e.x += e.dir * cfg.dashSpeed * dt;
          if ((e.dir < 0 && e.x <= pad) || (e.dir > 0 && e.x >= W - pad)) {
            e.x = clampX(e.x, pad);
            e.t = 0;
          }
        }
        if (e.t <= 0) {
          e.phase = 'recover';
          e.t = cfg.recover;
        }
      } else if (e.t <= 0) {
        e.phase = 'idle';
        e.t = e.kind === 'dasher' ? 0.55 : 0.45;
      }
    }
  } else {
    // 4b. Boss movement, recoil & biome AI
    const edge = bossEdgePad(b.w);
    b.x = clampX(b.x + b.recoilVx * dt, edge);
    b.recoilVx *= Math.pow(0.0005, dt);
    if (Math.abs(b.recoilVx) < 4) b.recoilVx = 0;

    const rage = b.hp <= b.maxHp * stage.rageThreshold;
    const speedFactor = stage.speedMult * (rage ? 1.18 : 1.0);
    b.t -= dt;

    if (b.phase === 'idle') {
      b.dir = p.x >= b.x ? 1 : -1;
      if (Math.abs(p.x - b.x) > b.w * 0.5 + 48) {
        b.x = clampX(b.x + b.dir * (66 * speedFactor) * dt, edge);
      }
      if (b.t <= 0) {
        const near = Math.abs(p.x - b.x) < b.w * 0.5 + 104;
        b.attack = g.rng() < 0.62 ? (near ? 'swipe' : 'charge') : 'slam';
        b.phase = 'windup';
        const baseWindup = { swipe: 0.48, charge: 0.62, slam: 0.56 }[b.attack];
        b.t = baseWindup / speedFactor;
        b.windupMax = b.t;
        b.toX = clampX(p.x, edge);
        b.glareEmitted = false;
        b.attackHitDone = false;

        if (b.attack === 'swipe') {
          if (stage.biome === 'forest') b.comboLeft = rage ? 1 : 0;
          else if (stage.biome === 'temple') b.comboLeft = 1;
          else b.comboLeft = rage ? 2 : 1;
        } else b.comboLeft = 0;
      }
    } else if (b.phase === 'windup') {
      if (!b.glareEmitted && b.t <= 0.18) {
        b.glareEmitted = true;
        ev.push({ type: 'bossWindup', x: b.x, y: b.y - b.h * 0.68, dir: b.dir, source: b.attack, stageIndex: g.stageIndex });
      }
      if (b.t <= 0) {
        b.phase = 'attack';
        b.fromX = b.x;
        b.attackHitDone = false;
        b.t = { swipe: 0.2, charge: 1.8, slam: stage.biome === 'citadel' ? 0.66 : 0.58 }[b.attack];

        if (stage.biome === 'temple' && b.attack === 'swipe') {
          spawnProj(g, {
            owner: 'boss',
            kind: 'ember',
            x: b.x + b.dir * (b.w * 0.45),
            y: FLOOR - 28,
            vx: b.dir * 320,
            vy: -120,
            w: 22,
            h: 22,
            dmg: stage.atkDmg.proj,
            life: 1.6,
          });
        }
      }
    } else if (b.phase === 'attack') {
      let done = false;
      if (b.attack === 'charge') {
        const chargeSpeed = stage.biome === 'citadel' ? 680 : stage.biome === 'temple' ? 610 : 560;
        b.x += b.dir * chargeSpeed * dt;
        if ((b.dir < 0 && b.x <= edge) || (b.dir > 0 && b.x >= W - edge)) {
          b.x = Math.max(edge, Math.min(W - edge, b.x));
          done = true;
        } else if (b.t <= 0) done = true;
      } else if (b.attack === 'slam') {
        const dur = stage.biome === 'citadel' ? 0.66 : 0.58;
        const f = Math.min(1, 1 - b.t / dur);
        b.x = b.fromX + (b.toX - b.fromX) * f;
        b.y = FLOOR - Math.sin(Math.PI * f) * stage.slamHeight;
        if (f >= 1) {
          b.y = FLOOR;
          const wk: ProjectileKind =
            stage.biome === 'citadel' ? 'purplewave' : stage.biome === 'temple' ? 'lavawave' : 'ironwave';
          const wh = stage.biome === 'citadel' ? 42 : 30;
          spawnProj(g, { owner: 'boss', kind: wk, x: b.x - 18, y: FLOOR, vx: -stage.waveSpeed, vy: 0, w: 28, h: wh, dmg: stage.atkDmg.proj, life: 2.2 });
          spawnProj(g, { owner: 'boss', kind: wk, x: b.x + 18, y: FLOOR, vx: stage.waveSpeed, vy: 0, w: 28, h: wh, dmg: stage.atkDmg.proj, life: 2.2 });
          ev.push({ type: 'slam', x: b.x, y: FLOOR, stageIndex: g.stageIndex });
          done = true;
        }
      } else {
        if (stage.biome !== 'forest') b.x = clampX(b.x + b.dir * 120 * dt, edge);
        done = b.t <= 0;
      }

      if (done) {
        if (b.attack === 'swipe' && b.comboLeft > 0) {
          b.comboLeft -= 1;
          b.dir = p.x >= b.x ? 1 : -1;
          b.phase = 'windup';
          b.t = 0.28 / speedFactor;
          b.windupMax = b.t;
          b.glareEmitted = false;
          b.attackHitDone = false;
        } else {
          b.phase = 'recover';
          b.t = (b.attack === 'swipe' ? 0.52 : 0.78) / speedFactor;
        }
      }
    } else if (b.phase === 'stagger') {
      b.y = FLOOR;
      if (b.t <= 0) {
        b.phase = 'idle';
        b.t = 0.42 / speedFactor;
      }
    } else if (b.t <= 0) {
      b.phase = 'idle';
      b.t = 0.5 / speedFactor;
    }
  }

  // 5. Update projectiles & swept player-owned projectile hits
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

      if (g.bossActive) {
        if (overlap(swept, bossRect)) {
          pr.hit = true;
          if (pr.castId !== undefined) {
            for (const sib of g.projs) if (sib.castId === pr.castId) sib.hit = true;
          }
          b.hp = subHp(b.hp, pr.dmg);
          b.hitFlash = 0.2;
          g.freeze = pr.kind === 'quake' ? 0.12 : 0.08;
          b.recoilVx = (pr.vx >= 0 ? 1 : -1) * 200;
          if (pr.reflected && (b.phase === 'idle' || b.phase === 'windup')) {
            b.phase = 'stagger';
            b.t = 0.55;
          }
          registerPlayerComboHit(g, 1);
          ev.push({ type: 'projHit', x: pr.x, y: pr.y - pr.h * 0.5, dmg: pr.dmg, dir: pr.vx >= 0 ? 1 : -1, stageIndex: g.stageIndex });
          if (pr.kind === 'moonwave' || pr.kind === 'bolt' || pr.reflected) continue;
        }
      } else {
        let hitAny = false;
        for (const e of g.enemies) {
          if (overlap(swept, box(e.x, e.y, e.w, e.h))) {
            hitAny = true;
            applyDamageToEnemy(g, e, pr.dmg, 'proj', pr.vx >= 0 ? 1 : -1, ev, 1);
            if (pr.kind === 'quake') {
              e.shieldBrokenT = 1.6;
              e.phase = 'stagger';
              e.t = 0.8;
            }
          }
        }
        if (hitAny) {
          pr.hit = true;
          if (pr.castId !== undefined) {
            for (const sib of g.projs) if (sib.castId === pr.castId) sib.hit = true;
          }
          if (pr.kind === 'moonwave' || pr.kind === 'bolt' || pr.reflected) continue;
        }
      }
    }

    if (pr.life > 0 && pr.x > -80 && pr.x < W + 80) aliveProjs.push(pr);
  }
  g.projs = aliveProjs;

  // 6. Enemy / Boss / Projectile hazard check against player
  type Hazard = {
    rect: Rect;
    dmg: number;
    source: Attack | 'proj' | EnemyKind;
    projRef?: Projectile;
    enemyRef?: Enemy;
  };
  const hazards: Hazard[] = [];
  for (const pr of g.projs) {
    if (pr.owner === 'boss') {
      hazards.push({ rect: box(pr.x, pr.y, pr.w, pr.h), dmg: pr.dmg, source: 'proj', projRef: pr });
    }
  }
  if (g.bossActive) {
    if (b.phase === 'attack' && !b.attackHitDone) {
      if (b.attack === 'swipe') hazards.push({ rect: swipeBox(g), dmg: stage.atkDmg.swipe, source: 'swipe' });
      else hazards.push({ rect: bossRect, dmg: stage.atkDmg[b.attack], source: b.attack });
    }
  } else {
    for (const e of g.enemies) {
      if (e.phase === 'attack' && !e.attackHitDone && e.kind !== 'archer') {
        hazards.push({
          rect: enemyAttackBox(e),
          dmg: ENEMIES[e.kind].dmg,
          source: e.kind,
          enemyRef: e,
        });
      }
    }
  }

  const pBody = box(p.x, p.y, 24, 46);
  const overlapping = hazards.filter((h) => overlap(h.rect, pBody));
  const hitHazard = overlapping[0];

  if (hitHazard) {
    if (p.dashT > 0 || p.ultiT > 0) {
      if (p.dashT > 0 && !p.dodged) {
        p.dodged = true;
        p.charge = Math.min(3, p.charge + 1);
        ev.push({ type: 'perfect', x: p.x, y: p.y - 24, stageIndex: g.stageIndex });
      }
    } else if (p.blocking && p.parryT > 0) {
      p.guard = Math.min(p.maxGuard, p.guard + 25);
      p.blockCd = 0;
      p.didParry = true;
      p.charge = Math.min(3, p.charge + 1);
      p.riposteT = 0.85;
      p.parryFlashT = 0.28;
      p.inv = 0.35;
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
        e.hp = subHp(e.hp, stage.reflectDmg);
        e.phase = 'stagger';
        e.t = 1.0;
        e.hitFlash = 0.24;
        e.recoilVx = (e.x >= p.x ? 1 : -1) * 260;
        e.attackHitDone = true;
      } else {
        totalReflected = stage.reflectDmg;
        b.hp = subHp(b.hp, stage.reflectDmg);
        b.phase = 'stagger';
        b.t = 1.0;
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
    } else if (p.blocking && p.inv <= 0) {
      const taken = Math.max(1, Math.round(hitHazard.dmg * (1 - skin.blockReduction)));
      p.hp = subHp(p.hp, taken);
      p.guard = Math.max(0, p.guard - 32);
      p.inv = 0.38;
      p.vx = -(hitHazard.rect.x + hitHazard.rect.w / 2 >= p.x ? 1 : -1) * 200;
      g.freeze = 0.06;

      if (hitHazard.projRef) g.projs = g.projs.filter((pr) => pr !== hitHazard.projRef);
      else if (hitHazard.enemyRef) hitHazard.enemyRef.attackHitDone = true;
      else b.attackHitDone = true;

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
      const hyperArmor = p.slashT > 0 && p.slashKind === 'combo3' && weapon.hit3HyperArmor > 0;
      const dmg = hyperArmor ? Math.max(1, Math.round(hitHazard.dmg * (1 - weapon.hit3HyperArmor))) : hitHazard.dmg;

      p.hp = subHp(p.hp, dmg);
      p.inv = 0.85;
      p.hitFlash = 0.2;
      p.vx = -(hitHazard.rect.x + hitHazard.rect.w / 2 >= p.x ? 1 : -1) * (hyperArmor ? 110 : 250);
      g.freeze = hyperArmor ? 0.06 : 0.11;
      if (!hyperArmor) {
        g.comboHits = 0;
        g.comboTimer = 0;
      }

      if (hitHazard.projRef) g.projs = g.projs.filter((pr) => pr !== hitHazard.projRef);
      else if (hitHazard.enemyRef) hitHazard.enemyRef.attackHitDone = true;
      else b.attackHitDone = true;

      ev.push({ type: 'hurt', x: p.x, y: p.y - 24, dmg, stageIndex: g.stageIndex, source: hitHazard.source, hyperArmor });
      if (p.hp <= 0) handlePlayerDeath(g, ev);
    }
  }

  p.dashT = Math.max(0, p.dashT - dt);
  if (p.blocking) p.parryT = Math.max(0, p.parryT - dt);

  checkWaveOrBossClear(g, ev);
  return ev;
}
