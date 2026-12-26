export const W = 800;
export const H = 450;
export const FLOOR = 390;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_GUARD = 100;
export const PERFECT_BLOCK_WINDOW = 0.22;

export type StageConfig = {
  stage: number;
  bossName: string;
  tierName: string;
  bossHp: number;
  bossW: number;
  bossH: number;
  speedMult: number;
  rageThreshold: number;
  atkDmg: { swipe: number; charge: number; slam: number; wave: number };
  playerDmg: number;
  playerRange: number;
  playerLunge: number;
  hitstop: number;
  recoil: number;
  slashWeight: number;
};

export const STAGES: StageConfig[] = [
  {
    stage: 1,
    bossName: 'Lãng Nhân Hắc Thiết',
    tierName: 'Kiếm Sắt Thô',
    bossHp: 50,
    bossW: 72,
    bossH: 90,
    speedMult: 1.0,
    rageThreshold: 0.5,
    atkDmg: { swipe: 12, charge: 18, slam: 20, wave: 10 },
    playerDmg: 4,
    playerRange: 72,
    playerLunge: 8,
    hitstop: 0.03,
    recoil: 5,
    slashWeight: 1,
  },
  {
    stage: 2,
    bossName: 'Hộ Vệ Huyết Giáp',
    tierName: 'Cương Lam Kiếm',
    bossHp: 95,
    bossW: 84,
    bossH: 102,
    speedMult: 1.12,
    rageThreshold: 0.5,
    atkDmg: { swipe: 16, charge: 24, slam: 28, wave: 14 },
    playerDmg: 7,
    playerRange: 82,
    playerLunge: 12,
    hitstop: 0.048,
    recoil: 10,
    slashWeight: 2,
  },
  {
    stage: 3,
    bossName: 'Dạ Xoa Lôi Trụ',
    tierName: 'Xích Diễm Kiếm',
    bossHp: 155,
    bossW: 96,
    bossH: 114,
    speedMult: 1.24,
    rageThreshold: 0.5,
    atkDmg: { swipe: 22, charge: 32, slam: 36, wave: 18 },
    playerDmg: 11,
    playerRange: 92,
    playerLunge: 16,
    hitstop: 0.068,
    recoil: 16,
    slashWeight: 3,
  },
  {
    stage: 4,
    bossName: 'Hỏa Ngục Tướng Quân',
    tierName: 'Kim Lôi Kiếm',
    bossHp: 235,
    bossW: 106,
    bossH: 126,
    speedMult: 1.35,
    rageThreshold: 0.55,
    atkDmg: { swipe: 28, charge: 40, slam: 45, wave: 22 },
    playerDmg: 16,
    playerRange: 102,
    playerLunge: 21,
    hitstop: 0.088,
    recoil: 22,
    slashWeight: 4,
  },
  {
    stage: 5,
    bossName: 'Thiên Ma Kiếm Đế',
    tierName: 'Thiên Kiếm',
    bossHp: 340,
    bossW: 116,
    bossH: 138,
    speedMult: 1.48,
    rageThreshold: 0.55,
    atkDmg: { swipe: 35, charge: 50, slam: 55, wave: 28 },
    playerDmg: 23,
    playerRange: 114,
    playerLunge: 26,
    hitstop: 0.11,
    recoil: 30,
    slashWeight: 5,
  },
];

export const BOSS_HP = STAGES[0].bossHp;

export function getStageConfig(stage: number): StageConfig {
  const idx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(stage) - 1));
  return STAGES[idx];
}

export type Input = {
  move: -1 | 0 | 1;
  jump: boolean;
  dash: -1 | 0 | 1;
  slash: boolean;
  block: boolean;
};

export type Phase = 'idle' | 'windup' | 'attack' | 'recover' | 'stagger';
export type Attack = 'charge' | 'slam' | 'swipe';
export type SlashKind = 'normal' | 'big' | 'parry';
export type EvType =
  | 'slash'
  | 'hit'
  | 'big'
  | 'parry'
  | 'block'
  | 'perfectBlock'
  | 'reflectHit'
  | 'guardBreak'
  | 'perfect'
  | 'hurt'
  | 'slam'
  | 'bossWindup'
  | 'stageClear'
  | 'won'
  | 'lost';

export type GameEvent = {
  type: EvType;
  x?: number;
  y?: number;
  dmg?: number;
  dir?: number;
  stage?: number;
  source?: Attack | 'wave';
};

export type Rect = { x: number; y: number; w: number; h: number };
export type Wave = { x: number; dir: number; dmg: number; speed: number; reflected: boolean };

function makePlayer() {
  return {
    x: 190,
    y: FLOOR,
    vx: 0,
    vy: 0,
    face: 1 as -1 | 1,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    guard: PLAYER_MAX_GUARD,
    maxGuard: PLAYER_MAX_GUARD,
    dashT: 0,
    dashDir: 1 as -1 | 1,
    dashCd: 0,
    slashT: 0,
    slashCd: 0,
    slashKind: 'normal' as SlashKind,
    combo: 0 as 0 | 1,
    blocking: false,
    blockingPrev: false,
    didPerfectBlock: false,
    perfectBlockT: 0,
    blockCd: 0,
    stunT: 0,
    riposteT: 0,
    parryFlashT: 0,
    inv: 0,
    charge: 0,
    dodged: false,
    hitFlash: 0,
  };
}

function makeBoss(cfg: StageConfig) {
  return {
    x: 610,
    y: FLOOR,
    hp: cfg.bossHp,
    maxHp: cfg.bossHp,
    w: cfg.bossW,
    h: cfg.bossH,
    phase: 'idle' as Phase,
    attack: 'swipe' as Attack,
    t: 1.05,
    windupMax: 0.5,
    dir: -1 as -1 | 1,
    fromX: 610,
    toX: 200,
    hitFlash: 0,
    recoilVx: 0,
    glareEmitted: false,
    attackHitDone: false,
  };
}

export function newGame(rng: () => number = Math.random, startStage = 1) {
  const cfg = getStageConfig(startStage);
  return {
    rng,
    stage: cfg.stage,
    state: 'play' as 'play' | 'stageClear' | 'won' | 'lost',
    time: 0,
    stageTime: 0,
    over: 0,
    freeze: 0,
    parries: 0,
    perfectBlocks: 0,
    p: makePlayer(),
    b: makeBoss(cfg),
    waves: [] as Wave[],
  };
}

export type Game = ReturnType<typeof newGame>;

export function nextStage(g: Game): Game {
  const cfg = getStageConfig(g.stage + 1);
  g.stage = cfg.stage;
  g.state = 'play';
  g.stageTime = 0;
  g.over = 0;
  g.freeze = 0;
  g.p = makePlayer();
  g.b = makeBoss(cfg);
  g.waves = [];
  return g;
}

export function retryStage(g: Game): Game {
  const cfg = getStageConfig(g.stage);
  g.state = 'play';
  g.stageTime = 0;
  g.over = 0;
  g.freeze = 0;
  g.p = makePlayer();
  g.b = makeBoss(cfg);
  g.waves = [];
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

export const swipeBox = (g: Game): Rect => {
  const sw = Math.round(g.b.w * 1.55);
  const sh = Math.round(g.b.h * 0.9);
  const offset = Math.round(g.b.w * 0.3 + sw * 0.5);
  return box(g.b.x + g.b.dir * offset, FLOOR, sw, sh);
};

function checkBossDefeat(g: Game, ev: GameEvent[]) {
  if (g.b.hp <= 0 && g.state === 'play') {
    g.b.hp = 0;
    g.waves = [];
    g.over = 0;
    if (g.stage < STAGES.length) {
      g.state = 'stageClear';
      ev.push({
        type: 'stageClear',
        x: g.b.x,
        y: g.b.y - g.b.h * 0.55,
        stage: g.stage,
      });
    } else {
      g.state = 'won';
      ev.push({
        type: 'won',
        x: g.b.x,
        y: g.b.y - g.b.h * 0.55,
        stage: g.stage,
      });
    }
  }
}

export function step(g: Game, i: Input, dt: number): GameEvent[] {
  const ev: GameEvent[] = [];
  if (g.state !== 'play') {
    g.over += dt;
    return ev;
  }
  if (g.freeze > 0) {
    g.freeze -= dt;
    return ev;
  }

  const cfg = getStageConfig(g.stage);
  const { p, b } = g;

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
  b.hitFlash = Math.max(0, b.hitFlash - dt);

  // 1. Block & Perfect Block state transitions
  const risingBlock = i.block && !p.blockingPrev;
  p.blockingPrev = i.block;

  if (risingBlock && p.blockCd <= 0 && p.guard > 0 && p.stunT <= 0 && p.dashT <= 0) {
    p.blocking = true;
    p.didPerfectBlock = false;
    p.perfectBlockT = PERFECT_BLOCK_WINDOW;
    p.face = b.x >= p.x ? 1 : -1;
  } else if (!i.block && p.blocking) {
    p.blocking = false;
    p.perfectBlockT = 0;
    p.blockCd = p.didPerfectBlock ? 0 : 0.24;
    p.didPerfectBlock = false;
  }

  if (!p.blocking && p.stunT <= 0) {
    p.guard = Math.min(p.maxGuard, p.guard + 28 * dt);
  }

  // 2. Movement, Dash & Jump
  if (p.stunT <= 0 && !p.blocking && i.move) {
    p.face = i.move;
  }
  if (p.blocking) {
    p.face = b.x >= p.x ? 1 : -1;
  }

  if (i.dash && p.dashCd <= 0 && p.stunT <= 0 && !p.blocking) {
    p.dashT = 0.18;
    p.dashCd = 0.44;
    p.dashDir = i.dash;
    p.face = i.dash;
    p.dodged = false;
  }

  if (i.jump && p.y >= FLOOR && p.stunT <= 0 && !p.blocking) {
    p.vy = -640;
  }

  if (p.dashT > 0) {
    p.x = clampX(p.x + p.dashDir * 720 * dt);
    p.vy = 0;
    p.vx = 0;
  } else {
    const moveSpeed = p.stunT > 0 ? 0 : p.blocking ? 65 : 265;
    p.x = clampX(p.x + (i.move * moveSpeed + p.vx) * dt);
    p.vx *= Math.pow(0.001, dt);
    if (Math.abs(p.vx) < 4) p.vx = 0;

    p.vy += 1850 * dt;
    p.y = Math.min(FLOOR, p.y + p.vy * dt);
    if (p.y >= FLOOR) p.vy = 0;
  }

  // 3. Player Slash, Charged Slash & Parry Riposte
  const canSlash = i.slash && p.slashCd <= 0 && p.stunT <= 0 && (!p.blocking || p.riposteT > 0);
  if (canSlash) {
    p.face = b.x >= p.x ? 1 : -1;
    p.combo = p.combo === 0 ? 1 : 0;

    const bossBox = box(b.x, b.y, b.w, b.h);

    if (p.riposteT > 0) {
      p.blocking = false;
      p.perfectBlockT = 0;
      p.riposteT = 0;
      p.slashKind = 'parry';
      p.slashT = 0.2;
      p.slashCd = 0.26;

      // Dash-step into riposte range without clipping through boss center
      const desiredStop = b.x - p.face * (b.w * 0.5 + 26);
      const dist = (desiredStop - p.x) * p.face;
      if (dist > 0) {
        p.x = clampX(p.x + p.face * Math.min(130, dist));
      }

      ev.push({ type: 'slash', x: p.x + p.face * 24, y: p.y - 26, dir: p.face, stage: g.stage });

      const riposteRange = Math.max(cfg.playerRange + 46, 128);
      const hitRect = box(p.x + p.face * (riposteRange * 0.5), p.y + 6, riposteRange, 80);
      if (overlap(hitRect, bossBox)) {
        const dmg = Math.round(cfg.playerDmg * 2.5);
        b.hp -= dmg;
        b.hitFlash = 0.22;
        g.freeze = 0.14;
        g.parries += 1;
        b.recoilVx = p.face * (cfg.recoil * 16);
        const hitX = b.x - p.face * (b.w * 0.25);
        const hitY = Math.min(FLOOR - 24, Math.max(b.y - b.h + 16, p.y - 28));
        ev.push({ type: 'parry', x: hitX, y: hitY, dmg, dir: p.face, stage: g.stage });
      }
    } else {
      const big = p.charge >= 3;
      p.slashKind = big ? 'big' : 'normal';
      p.slashT = big ? 0.18 : 0.12;
      p.slashCd = big ? 0.34 : 0.28;
      p.vx = p.face * (cfg.playerLunge * 12);

      ev.push({ type: 'slash', x: p.x + p.face * 20, y: p.y - 24, dir: p.face, stage: g.stage });

      const range = cfg.playerRange + (big ? 26 : 0);
      const hitRect = box(p.x + p.face * (range * 0.52), p.y + 6, range, big ? 76 : 64);
      if (overlap(hitRect, bossBox)) {
        const dmg = big ? cfg.playerDmg * 4 : cfg.playerDmg;
        b.hp -= dmg;
        if (big) p.charge = 0;
        g.freeze = big ? Math.max(0.14, cfg.hitstop * 1.8) : cfg.hitstop;
        b.hitFlash = big ? 0.2 : 0.12;
        if (!(b.phase === 'attack' && (b.attack === 'charge' || b.attack === 'slam'))) {
          b.recoilVx = p.face * (big ? cfg.recoil * 15 : cfg.recoil * 9);
        }
        const hitX = b.x - p.face * (b.w * 0.28);
        const hitY = Math.min(FLOOR - 22, Math.max(b.y - b.h + 18, p.y - 26));
        ev.push({ type: big ? 'big' : 'hit', x: hitX, y: hitY, dmg, dir: p.face, stage: g.stage });
      }
    }
  }

  checkBossDefeat(g, ev);
  if (g.state !== 'play') return ev;

  // 4. Boss movement, recoil & AI
  const edge = bossEdgePad(b.w);
  b.x = clampX(b.x + b.recoilVx * dt, edge);
  b.recoilVx *= Math.pow(0.0005, dt);
  if (Math.abs(b.recoilVx) < 4) b.recoilVx = 0;

  const rage = b.hp <= b.maxHp * cfg.rageThreshold ? 0.78 : 1.0;
  const waveSpeed = 340 + g.stage * 28;
  b.t -= dt;

  if (b.phase === 'idle') {
    b.dir = p.x >= b.x ? 1 : -1;
    if (Math.abs(p.x - b.x) > b.w * 0.5 + 48) {
      b.x = clampX(b.x + b.dir * (62 + g.stage * 10) * dt, edge);
    }
    if (b.t <= 0) {
      const near = Math.abs(p.x - b.x) < b.w * 0.5 + 100;
      b.attack = g.rng() < 0.62 ? (near ? 'swipe' : 'charge') : 'slam';
      b.phase = 'windup';
      const baseWindup = { swipe: 0.48, charge: 0.64, slam: 0.58 }[b.attack];
      b.t = (baseWindup * rage) / cfg.speedMult;
      b.windupMax = b.t;
      b.toX = clampX(p.x, edge);
      b.glareEmitted = false;
      b.attackHitDone = false;
    }
  } else if (b.phase === 'windup') {
    if (!b.glareEmitted && b.t <= 0.18) {
      b.glareEmitted = true;
      ev.push({
        type: 'bossWindup',
        x: b.x,
        y: b.y - b.h * 0.68,
        dir: b.dir,
        source: b.attack,
        stage: g.stage,
      });
    }
    if (b.t <= 0) {
      b.phase = 'attack';
      b.fromX = b.x;
      b.attackHitDone = false;
      b.t = { swipe: 0.2, charge: 1.9, slam: 0.6 }[b.attack];
      if (g.stage >= 5 && b.attack === 'swipe') {
        g.waves.push({
          x: b.x + b.dir * (b.w * 0.5 + 16),
          dir: b.dir,
          dmg: cfg.atkDmg.wave,
          speed: waveSpeed,
          reflected: false,
        });
      }
    }
  } else if (b.phase === 'attack') {
    let done = false;
    if (b.attack === 'charge') {
      b.x += b.dir * (620 + g.stage * 35) * dt;
      if ((b.dir < 0 && b.x <= edge) || (b.dir > 0 && b.x >= W - edge)) {
        b.x = Math.max(edge, Math.min(W - edge, b.x));
        done = true;
      } else if (b.t <= 0) {
        done = true;
      }
    } else if (b.attack === 'slam') {
      const f = Math.min(1, 1 - b.t / 0.6);
      b.x = b.fromX + (b.toX - b.fromX) * f;
      b.y = FLOOR - Math.sin(Math.PI * f) * (200 + g.stage * 10);
      if (f >= 1) {
        b.y = FLOOR;
        g.waves.push(
          { x: b.x - 16, dir: -1, dmg: cfg.atkDmg.wave, speed: waveSpeed, reflected: false },
          { x: b.x + 16, dir: 1, dmg: cfg.atkDmg.wave, speed: waveSpeed, reflected: false }
        );
        if (g.stage >= 3 && b.hp <= b.maxHp * cfg.rageThreshold) {
          g.waves.push(
            {
              x: b.x - 36,
              dir: -1,
              dmg: cfg.atkDmg.wave,
              speed: Math.round(waveSpeed * 0.72),
              reflected: false,
            },
            {
              x: b.x + 36,
              dir: 1,
              dmg: cfg.atkDmg.wave,
              speed: Math.round(waveSpeed * 0.72),
              reflected: false,
            }
          );
        }
        ev.push({ type: 'slam', x: b.x, y: FLOOR, stage: g.stage });
        done = true;
      }
    } else {
      done = b.t <= 0;
    }

    if (done) {
      b.phase = 'recover';
      b.t = ((b.attack === 'swipe' ? 0.5 : 0.78) * rage) / cfg.speedMult;
    }
  } else if (b.phase === 'stagger') {
    b.y = FLOOR;
    if (b.t <= 0) {
      b.phase = 'idle';
      b.t = 0.42 * rage;
    }
  } else if (b.t <= 0) {
    b.phase = 'idle';
    b.t = (0.48 * rage) / cfg.speedMult;
  }

  // 5. Update waves & resolve reflected waves hitting boss (swept anti-tunneling)
  const bossHitBox = box(b.x, b.y, b.w, b.h);
  const survivingWaves: Wave[] = [];
  for (const w of g.waves) {
    const prevX = w.x;
    w.x += w.dir * w.speed * dt;
    if (w.reflected) {
      const left = Math.min(prevX, w.x) - 14;
      const right = Math.max(prevX, w.x) + 14;
      const sweptRect: Rect = { x: left, y: FLOOR - 34, w: right - left, h: 34 };
      if (overlap(sweptRect, bossHitBox)) {
        b.hp -= w.dmg;
        b.hitFlash = 0.2;
        g.freeze = 0.1;
        b.recoilVx = w.dir * 260;
        if (b.phase === 'idle' || b.phase === 'windup') {
          b.phase = 'stagger';
          b.t = 0.55;
        }
        ev.push({
          type: 'reflectHit',
          x: w.x,
          y: FLOOR - 26,
          dmg: w.dmg,
          dir: w.dir,
          stage: g.stage,
          source: 'wave',
        });
        continue;
      }
    }
    if (w.x > -40 && w.x < W + 40) {
      survivingWaves.push(w);
    }
  }
  g.waves = survivingWaves;

  // 6. Enemy hazard check against player
  type Hazard = { rect: Rect; dmg: number; source: Attack | 'wave'; waveRef?: Wave };
  const hazards: Hazard[] = [];
  for (const w of g.waves) {
    if (!w.reflected) {
      hazards.push({ rect: box(w.x, FLOOR, 26, 30), dmg: w.dmg, source: 'wave', waveRef: w });
    }
  }
  if (b.phase === 'attack' && !b.attackHitDone) {
    if (b.attack === 'swipe') {
      hazards.push({ rect: swipeBox(g), dmg: cfg.atkDmg.swipe, source: 'swipe' });
    } else {
      hazards.push({ rect: box(b.x, b.y, b.w, b.h), dmg: cfg.atkDmg[b.attack], source: b.attack });
    }
  }

  const body = box(p.x, p.y, 24, 46);
  const overlapping = hazards.filter((h) => overlap(h.rect, body));
  const hitHazard = overlapping[0];

  if (hitHazard) {
    if (p.dashT > 0) {
      if (!p.dodged) {
        p.dodged = true;
        p.charge = Math.min(3, p.charge + 1);
        ev.push({ type: 'perfect', x: p.x, y: p.y - 24, stage: g.stage });
      }
    } else if (p.blocking && p.perfectBlockT > 0) {
      // PERFECT BLOCK: 0 damage taken, 100% reflected!
      p.guard = Math.min(p.maxGuard, p.guard + 25);
      p.blockCd = 0;
      p.didPerfectBlock = true;
      p.charge = Math.min(3, p.charge + 1);
      p.riposteT = 0.78;
      p.parryFlashT = 0.25;
      p.inv = 0.35;
      g.perfectBlocks += 1;
      g.freeze = 0.16;

      let totalReflected = 0;
      if (hitHazard.waveRef) {
        const overlappingWaves = overlapping.filter((h) => h.waveRef);
        for (const wh of overlappingWaves) {
          const w = wh.waveRef!;
          w.reflected = true;
          w.dir = b.x >= w.x ? 1 : -1;
          w.speed = 640;
          totalReflected += w.dmg;
        }
      } else {
        totalReflected = hitHazard.dmg;
        b.hp -= hitHazard.dmg;
        b.phase = 'stagger';
        b.t = 1.05;
        b.y = FLOOR;
        b.hitFlash = 0.24;
        b.recoilVx = (b.x >= p.x ? 1 : -1) * 320;
        b.attackHitDone = true;
      }

      ev.push({
        type: 'perfectBlock',
        x: p.x + p.face * 18,
        y: p.y - 26,
        dmg: totalReflected,
        dir: p.face,
        stage: g.stage,
        source: hitHazard.source,
      });
    } else if (p.blocking && p.inv <= 0) {
      // Normal block: 75% absorbed, 25% chip damage
      const chip = Math.max(1, Math.round(hitHazard.dmg * 0.25));
      p.hp = Math.max(0, p.hp - chip);
      p.guard = Math.max(0, p.guard - 35);
      p.inv = 0.4;
      p.vx = -(b.x >= p.x ? 1 : -1) * 220;
      g.freeze = 0.06;

      if (hitHazard.waveRef) {
        g.waves = g.waves.filter((w) => w !== hitHazard.waveRef);
      } else {
        b.attackHitDone = true;
      }

      ev.push({
        type: 'block',
        x: p.x + p.face * 14,
        y: p.y - 24,
        dmg: chip,
        dir: p.face,
        stage: g.stage,
        source: hitHazard.source,
      });

      if (p.guard <= 0) {
        p.blocking = false;
        p.perfectBlockT = 0;
        p.didPerfectBlock = false;
        p.blockCd = 1.0;
        p.stunT = 0.45;
        ev.push({ type: 'guardBreak', x: p.x, y: p.y - 30, stage: g.stage });
      }
      if (p.hp <= 0) {
        g.state = 'lost';
        g.over = 0;
        ev.push({ type: 'lost', x: p.x, y: p.y - 24, stage: g.stage });
      }
    } else if (p.inv <= 0) {
      p.hp = Math.max(0, p.hp - hitHazard.dmg);
      p.inv = 0.9;
      p.hitFlash = 0.2;
      p.vx = -(b.x >= p.x ? 1 : -1) * 260;
      g.freeze = 0.11;

      if (hitHazard.waveRef) {
        g.waves = g.waves.filter((w) => w !== hitHazard.waveRef);
      } else {
        b.attackHitDone = true;
      }

      ev.push({
        type: 'hurt',
        x: p.x,
        y: p.y - 24,
        dmg: hitHazard.dmg,
        stage: g.stage,
        source: hitHazard.source,
      });

      if (p.hp <= 0) {
        g.state = 'lost';
        g.over = 0;
        ev.push({ type: 'lost', x: p.x, y: p.y - 24, stage: g.stage });
      }
    }
  }

  p.dashT = Math.max(0, p.dashT - dt);
  if (p.blocking) {
    p.perfectBlockT = Math.max(0, p.perfectBlockT - dt);
  }

  checkBossDefeat(g, ev);
  return ev;
}
