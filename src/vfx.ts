import Phaser from 'phaser';
import { FLOOR, H, W, type SlashKind } from './logic';
import { ATLAS_KEY } from './sprites';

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

interface SlashArc {
  x: number;
  y: number;
  dir: number;
  combo: 0 | 1;
  stage: number;
  kind: SlashKind;
  life: number;
  maxLife: number;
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

interface ReflectBolt {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
  color: number;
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

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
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

const MAX_SPARKS = 90;
const GHOST_POOL_SIZE = 16;
const TEXT_POOL_SIZE = 12;
const ARC_STEPS = 16;

const SLASH_COLORS: Record<number, { outer: number; mid: number; core: number; spark: number }> = {
  1: { outer: 0x6f7c91, mid: 0xc8d2e0, core: 0xffffff, spark: 0xe6ecf5 },
  2: { outer: 0x1c7ed6, mid: 0x66d9e8, core: 0xf0fcff, spark: 0x74e6ff },
  3: { outer: 0xc92a2a, mid: 0xff6b35, core: 0xfff3bf, spark: 0xff922b },
  4: { outer: 0xe67700, mid: 0xffd43b, core: 0xffffff, spark: 0xffe066 },
  5: { outer: 0x7048e8, mid: 0xe599f7, core: 0xffffff, spark: 0xffe066 },
};

const STAGE_THEME: Record<
  number,
  {
    sky: number[];
    moonX: number;
    moonY: number;
    moonR: number;
    moonColor: number;
    moonHalo: number;
    eclipse: boolean;
    farHill: number;
    nearHill: number;
    floorTop: number;
    floorBody: number;
    floorTrim: number;
    moteColor: number;
  }
> = {
  1: {
    sky: [0x10172b, 0x17213d, 0x202f54, 0x2b3f6b],
    moonX: 620,
    moonY: 112,
    moonR: 48,
    moonColor: 0xf3e9d2,
    moonHalo: 0xf3e9d2,
    eclipse: false,
    farHill: 0x18233e,
    nearHill: 0x11182c,
    floorTop: 0x3b486b,
    floorBody: 0x0f1526,
    floorTrim: 0x6b7c9e,
    moteColor: 0xcfdbf0,
  },
  2: {
    sky: [0x1b0c18, 0x2d1122, 0x45192a, 0x632231],
    moonX: 600,
    moonY: 108,
    moonR: 54,
    moonColor: 0xff5e57,
    moonHalo: 0xff3b30,
    eclipse: false,
    farHill: 0x2e121f,
    nearHill: 0x1c0b14,
    floorTop: 0x522129,
    floorBody: 0x160a10,
    floorTrim: 0xa63c48,
    moteColor: 0xff8787,
  },
  3: {
    sky: [0x090f24, 0x121d42, 0x1c2f63, 0x294485],
    moonX: 400,
    moonY: 102,
    moonR: 56,
    moonColor: 0x99e9f2,
    moonHalo: 0x4dabf7,
    eclipse: false,
    farHill: 0x152247,
    nearHill: 0x0d152e,
    floorTop: 0x2d467a,
    floorBody: 0x0a1021,
    floorTrim: 0x74c0fc,
    moteColor: 0xa5d8ff,
  },
  4: {
    sky: [0x170907, 0x2b100b, 0x4a1910, 0x752614],
    moonX: 400,
    moonY: 118,
    moonR: 60,
    moonColor: 0xffa94d,
    moonHalo: 0xff6b35,
    eclipse: false,
    farHill: 0x2e110c,
    nearHill: 0x1c0a07,
    floorTop: 0x5e2514,
    floorBody: 0x140806,
    floorTrim: 0xff7b36,
    moteColor: 0xffd43b,
  },
  5: {
    sky: [0x090514, 0x170b2e, 0x28124d, 0x3b1766],
    moonX: 400,
    moonY: 112,
    moonR: 64,
    moonColor: 0x0d071c,
    moonHalo: 0xd0bfff,
    eclipse: true,
    farHill: 0x1c0f38,
    nearHill: 0x110924,
    floorTop: 0x4b2a7d,
    floorBody: 0x0a0514,
    floorTrim: 0xe599f7,
    moteColor: 0xffe066,
  },
};

function parseColor(c: string | number): number {
  if (typeof c === 'number') return c;
  return parseInt(c.replace('#', ''), 16) || 0xffffff;
}

export class VfxManager {
  private bgGfx: Phaser.GameObjects.Graphics;
  private vfxGfx: Phaser.GameObjects.Graphics;
  private flashRect: Phaser.GameObjects.Rectangle;

  private sparks: Spark[] = [];
  private rings: Ring[] = [];
  private slashes: SlashArc[] = [];
  private bursts: Starburst[] = [];
  private bolts: ReflectBolt[] = [];
  private cutLines: CutLine[] = [];
  private motes: Mote[] = [];

  // Fixed object pools for zero runtime GC churn on iOS
  private ghostPool: Ghost[] = [];
  private ghostCursor = 0;
  private textPool: FloatingText[] = [];
  private textCursor = 0;

  // Reusable scratch buffers for slash crescent ribbons
  private outerX = new Float32Array(ARC_STEPS + 1);
  private outerY = new Float32Array(ARC_STEPS + 1);
  private innerX = new Float32Array(ARC_STEPS + 1);
  private innerY = new Float32Array(ARC_STEPS + 1);

  private bgStage = -1;
  private flashAlpha = 0;
  private flashColor = 0xffffff;

  // Smooth spring camera state
  private shakeTrauma = 0;
  private punchX = 0;
  private punchY = 0;
  private zoomPulse = 0;
  private elapsed = 0;
  private lightningAlpha = 0;

  constructor(scene: Phaser.Scene) {
    this.bgGfx = scene.add.graphics().setDepth(0);
    this.vfxGfx = scene.add.graphics().setDepth(30);
    this.flashRect = scene.add
      .rectangle(W / 2, H / 2, W + 80, H + 80, 0xffffff, 0)
      .setDepth(28)
      .setScrollFactor(0);

    // Pre-allocate ghost pool backed by the single packed sprite atlas
    for (let i = 0; i < GHOST_POOL_SIZE; i++) {
      const sprite = scene.add
        .image(0, 0, ATLAS_KEY, 'p_t1_idle0')
        .setVisible(false)
        .setActive(false);
      this.ghostPool.push({ sprite, active: false, life: 0, maxLife: 1, startAlpha: 0.4 });
    }

    // Pre-allocate floating combat text pool
    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      const text = scene.add
        .text(0, 0, '', {
          fontFamily: 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#090912',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(40)
        .setVisible(false)
        .setActive(false);
      this.textPool.push({ text, active: false, vy: -40, life: 0, maxLife: 1, pop: false });
    }

    this.initMotes(1);
  }

  private initMotes(stage: number) {
    this.motes.length = 0;
    const count = 20 + stage * 4;
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * W,
        y: Math.random() * FLOOR,
        vx: stage === 4 ? (Math.random() - 0.5) * 28 : -16 - Math.random() * 24,
        vy: stage === 4 ? -28 - Math.random() * 44 : 8 + Math.random() * 18,
        size: Math.random() < 0.35 ? 3 : 2,
        alpha: 0.25 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  clearTransient() {
    this.sparks.length = 0;
    this.rings.length = 0;
    this.slashes.length = 0;
    this.bursts.length = 0;
    this.bolts.length = 0;
    this.cutLines.length = 0;
    for (const g of this.ghostPool) {
      g.active = false;
      g.sprite.setVisible(false).setActive(false);
    }
    for (const t of this.textPool) {
      t.active = false;
      t.text.setVisible(false).setActive(false);
    }
    this.flashAlpha = 0;
    this.shakeTrauma = 0;
    this.punchX = 0;
    this.punchY = 0;
    this.zoomPulse = 0;
  }

  resetStage(stage: number) {
    this.bgStage = stage;
    this.initMotes(stage);
    this.drawBackdrop(stage);
  }

  // ---- Trigger helpers ----

  addCameraPunch(dx: number, dy: number, trauma: number, zoom = 0) {
    this.punchX = Math.max(-18, Math.min(18, this.punchX + dx));
    this.punchY = Math.max(-12, Math.min(12, this.punchY + dy));
    this.shakeTrauma = Math.min(1, this.shakeTrauma + trauma);
    this.zoomPulse = Math.max(this.zoomPulse, zoom);
  }

  flashScreen(color: number, alpha: number) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  spawnSlash(x: number, y: number, dir: number, combo: 0 | 1, stage: number, kind: SlashKind) {
    const dur = kind === 'parry' ? 0.26 : kind === 'big' ? 0.24 : 0.18 + stage * 0.015;
    this.slashes.push({ x, y, dir, combo, stage, kind, life: dur, maxLife: dur });
  }

  spawnHitSparks(x: number, y: number, dir: number, stage: number, count: number, color?: string | number) {
    const baseCol = color !== undefined ? parseColor(color) : SLASH_COLORS[stage]?.spark ?? 0xffffff;
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) {
        this.sparks.shift();
      }
      const spread = (Math.random() - 0.5) * (stage >= 4 ? 2.4 : 1.7);
      const angle = (dir >= 0 ? 0 : Math.PI) + spread;
      const spd = 140 + Math.random() * (220 + stage * 70);
      const life = 0.18 + Math.random() * (0.2 + stage * 0.03);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 60,
        life,
        maxLife: life,
        size: Math.random() < 0.35 ? 4 + (stage >= 4 ? 1 : 0) : 2 + (stage >= 3 ? 1 : 0),
        color: i % 4 === 0 ? 0xffffff : baseCol,
        gravity: 680,
        bounce: true,
      });
    }
  }

  spawnDust(x: number, y: number, count = 8, dir = 0) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) {
        this.sparks.shift();
      }
      const vx = dir * (40 + Math.random() * 80) + (Math.random() - 0.5) * 140;
      const vy = -30 - Math.random() * 90;
      const life = 0.22 + Math.random() * 0.18;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y - 2,
        vx,
        vy,
        life,
        maxLife: life,
        size: Math.random() < 0.5 ? 4 : 3,
        color: 0xb8c0d4,
        gravity: 220,
        bounce: false,
      });
    }
  }

  spawnRing(x: number, y: number, maxR: number, color: string | number, lineW = 4, dur = 0.26) {
    this.rings.push({ x, y, r: 6, maxR, life: dur, maxLife: dur, color: parseColor(color), lineW });
  }

  spawnStarburst(x: number, y: number, radius: number, color: string | number, core: string | number = 0xffffff, rays = 8) {
    this.bursts.push({
      x,
      y,
      life: 0.28,
      maxLife: 0.28,
      radius,
      color: parseColor(color),
      core: parseColor(core),
      rays,
    });
  }

  spawnReflectBolt(x0: number, y0: number, x1: number, y1: number, color: string | number = 0x5ef2ff) {
    this.bolts.push({ x0, y0, x1, y1, life: 0.28, maxLife: 0.28, color: parseColor(color) });
  }

  spawnCutLine(x: number, y: number, angle: number, len: number, color: string | number, core: string | number = 0xffffff) {
    this.cutLines.push({
      x,
      y,
      angle,
      len,
      life: 0.28,
      maxLife: 0.28,
      color: parseColor(color),
      core: parseColor(core),
    });
  }

  spawnGhost(src: Phaser.GameObjects.Sprite, tint = 0x5ac8be, startAlpha = 0.45, dur = 0.18) {
    const slot = this.ghostPool[this.ghostCursor];
    this.ghostCursor = (this.ghostCursor + 1) % GHOST_POOL_SIZE;
    slot.active = true;
    slot.life = dur;
    slot.maxLife = dur;
    slot.startAlpha = startAlpha;
    slot.sprite
      .setTexture(ATLAS_KEY, src.frame.name)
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
    dur = 0.75
  ) {
    const slot = this.textPool[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    slot.active = true;
    slot.vy = pop ? -62 : -40;
    slot.life = dur;
    slot.maxLife = dur;
    slot.pop = pop;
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

  // ---- Per-frame update & draw ----

  update(dt: number, stage: number, cam: Phaser.Cameras.Scene2D.Camera, _bossX: number, _bossY: number) {
    this.elapsed += dt;

    if (this.bgStage !== stage) {
      this.resetStage(stage);
    }

    // Periodic lightning sky flicker in Stage 3
    if (stage === 3 && Math.random() < dt * 0.28) {
      this.lightningAlpha = 0.32;
    }
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.8);

    // Update ambient motes
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += (m.vx + Math.sin(this.elapsed * 1.5 + m.phase) * 10) * dt;
      m.y += m.vy * dt;
      if (m.x < -10) m.x = W + 10;
      if (m.x > W + 10) m.x = -10;
      if (m.y > FLOOR) {
        m.y = -6;
        m.x = Math.random() * W;
      }
      if (m.y < -10) {
        m.y = FLOOR - 4;
        m.x = Math.random() * W;
      }
    }

    // Update sparks
    const drag = Math.pow(0.18, dt);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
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

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - prog, 3);
      r.r = 8 + (r.maxR - 8) * eased;
    }

    // Update slashes
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    // Update bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].life -= dt;
      if (this.bursts[i].life <= 0) this.bursts.splice(i, 1);
    }

    // Update bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) this.bolts.splice(i, 1);
    }

    // Update cutLines
    for (let i = this.cutLines.length - 1; i >= 0; i--) {
      this.cutLines[i].life -= dt;
      if (this.cutLines[i].life <= 0) this.cutLines.splice(i, 1);
    }

    // Update pooled afterimage ghosts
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

    // Update pooled floating texts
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

    // Screen flash decay
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);
    this.flashRect.setFillStyle(this.flashColor, this.flashAlpha);

    // Smooth camera spring decay
    const damp = Math.pow(0.0008, dt);
    this.punchX *= damp;
    this.punchY *= damp;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 3.1);
    this.zoomPulse = Math.max(0, this.zoomPulse - dt * 0.24);

    const shake = this.shakeTrauma * this.shakeTrauma;
    const sx = (Math.random() * 2 - 1) * 14 * shake;
    const sy = (Math.random() * 2 - 1) * 9 * shake;
    cam.setScroll(this.punchX + sx, this.punchY + sy);
    cam.setZoom(1 + this.zoomPulse);

    this.drawDynamicVfx(stage);
  }

  private drawBackdrop(stage: number) {
    const t = STAGE_THEME[stage] ?? STAGE_THEME[1];
    const g = this.bgGfx;
    g.clear();

    const bands = 16;
    const bh = Math.ceil(FLOOR / bands);
    for (let i = 0; i < bands; i++) {
      const idx = Math.min(t.sky.length - 1, Math.floor((i / bands) * t.sky.length));
      g.fillStyle(t.sky[idx]).fillRect(0, i * bh, W, bh + 1);
      if (i % 4 === 3 && idx + 1 < t.sky.length) {
        g.fillStyle(t.sky[idx + 1]);
        for (let x = 0; x < W; x += 8) {
          g.fillRect(x, i * bh + bh - 3, 4, 2);
          g.fillRect(x + 4, i * bh + bh - 1, 4, 2);
        }
      }
    }

    g.fillStyle(t.moonHalo, 0.08).fillCircle(t.moonX, t.moonY, t.moonR + 46);
    g.fillStyle(t.moonHalo, 0.14).fillCircle(t.moonX, t.moonY, t.moonR + 22);
    if (t.eclipse) {
      g.fillStyle(0xffd43b, 0.85).fillCircle(t.moonX, t.moonY, t.moonR + 5);
      g.fillStyle(0xe599f7, 0.5).fillCircle(t.moonX, t.moonY, t.moonR + 10);
      g.fillStyle(t.moonColor, 1).fillCircle(t.moonX, t.moonY, t.moonR);
    } else {
      g.fillStyle(t.moonColor, 0.92).fillCircle(t.moonX, t.moonY, t.moonR);
    }

    g.fillStyle(t.farHill);
    g.beginPath();
    g.moveTo(0, FLOOR);
    const farPts = [
      [0, 290],
      [90, 250],
      [180, 285],
      [290, 225],
      [410, 275],
      [520, 215],
      [640, 270],
      [740, 235],
      [800, 265],
    ];
    for (const [px, py] of farPts) g.lineTo(px, py);
    g.lineTo(W, FLOOR);
    g.closePath();
    g.fillPath();

    g.fillStyle(t.nearHill);
    if (stage === 1) {
      g.fillRect(140, 268, 12, 122);
      g.fillRect(230, 268, 12, 122);
      g.fillRect(120, 264, 142, 10);
      g.fillRect(130, 284, 122, 7);
      for (let x = 580; x < 790; x += 38) {
        g.fillTriangle(x, 390, x + 18, 285 + (x % 3) * 14, x + 36, 390);
      }
    } else if (stage === 2) {
      g.fillRect(40, 260, 180, 130);
      g.fillRect(580, 250, 190, 140);
      for (let x = 40; x < 220; x += 24) g.fillRect(x, 246, 14, 16);
      for (let x = 580; x < 770; x += 24) g.fillRect(x, 236, 14, 16);
      g.fillStyle(0x7a1c28);
      g.fillRect(110, 280, 16, 56);
      g.fillRect(670, 270, 16, 58);
    } else if (stage === 3) {
      const px = 400;
      g.fillRect(px - 28, 240, 56, 150);
      g.fillRect(px - 52, 240, 104, 12);
      g.fillRect(px - 22, 200, 44, 42);
      g.fillRect(px - 44, 200, 88, 10);
      g.fillRect(px - 15, 168, 30, 32);
      g.fillRect(px - 32, 168, 64, 9);
      g.fillRect(px - 3, 134, 6, 36);
      g.fillStyle(0x4dabf7, 0.25);
      g.fillRect(px - 8, 262, 16, 22);
      g.fillRect(px - 6, 214, 12, 16);
    } else if (stage === 4) {
      g.fillTriangle(40, FLOOR, 105, 195, 175, FLOOR);
      g.fillTriangle(610, FLOOR, 695, 180, 770, FLOOR);
      g.fillTriangle(210, FLOOR, 260, 260, 310, FLOOR);
      g.fillTriangle(490, FLOOR, 545, 250, 600, FLOOR);
      g.fillStyle(0xff6b35, 0.22);
      g.fillRect(0, FLOOR - 6, W, 6);
    } else {
      g.fillRect(90, 175, 28, 120);
      g.fillRect(90, 315, 28, 75);
      g.fillRect(682, 155, 30, 110);
      g.fillRect(682, 290, 30, 100);
      g.fillRect(240, 135, 18, 65);
      g.fillRect(540, 125, 18, 75);
      g.fillStyle(0xe599f7, 0.35);
      g.fillRect(98, 295, 12, 2);
      g.fillRect(690, 268, 14, 2);
    }

    g.fillStyle(t.floorBody).fillRect(0, FLOOR, W, H - FLOOR);
    g.fillStyle(t.floorTop).fillRect(0, FLOOR, W, 10);
    g.fillStyle(t.floorTrim, 0.65).fillRect(0, FLOOR, W, 2);
    for (let x = 0; x < W; x += 48) {
      g.fillStyle(0x000000, 0.28).fillRect(x, FLOOR + 2, 2, 10);
      g.fillStyle(t.floorTrim, 0.14).fillRect(x + 4, FLOOR + 18, 36, 4);
      if (stage === 4) {
        g.fillStyle(0xff6b35, 0.28).fillRect(x + 12, FLOOR + 14, 20, 2);
      }
      if (stage === 5) {
        g.fillStyle(0xd0bfff, 0.22).fillRect(x + 8, FLOOR + 16, 24, 2);
      }
    }
  }

  private drawArcPass(
    g: Phaser.GameObjects.Graphics,
    s: SlashArc,
    startAngle: number,
    endAngle: number,
    radius: number,
    thick: number,
    widthMult: number,
    color: number,
    passAlpha: number
  ) {
    const ox = this.outerX;
    const oy = this.outerY;
    const ix = this.innerX;
    const iy = this.innerY;
    for (let k = 0; k <= ARC_STEPS; k++) {
      const u = k / ARC_STEPS;
      const a = startAngle + (endAngle - startAngle) * u;
      const taper = Math.sin(Math.PI * u);
      const curR = radius + taper * (6 + s.stage * 2);
      const curW = thick * widthMult * taper;
      const cosA = Math.cos(a) * s.dir;
      const sinA = Math.sin(a) * 0.78;
      ox[k] = s.x + cosA * curR;
      oy[k] = s.y + sinA * curR;
      ix[k] = s.x + cosA * (curR - curW);
      iy[k] = s.y + sinA * (curR - curW);
    }
    g.fillStyle(color, passAlpha);
    g.beginPath();
    g.moveTo(ox[0], oy[0]);
    for (let k = 1; k <= ARC_STEPS; k++) g.lineTo(ox[k], oy[k]);
    for (let k = ARC_STEPS; k >= 0; k--) g.lineTo(ix[k], iy[k]);
    g.closePath();
    g.fillPath();
  }

  private drawDynamicVfx(stage: number) {
    const g = this.vfxGfx;
    const t = STAGE_THEME[stage] ?? STAGE_THEME[1];
    g.clear();

    if (this.lightningAlpha > 0.01) {
      g.fillStyle(0xc5f6fa, this.lightningAlpha).fillRect(0, 0, W, FLOOR);
    }

    // Ambient pixel motes
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      g.fillStyle(t.moteColor, m.alpha).fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
    }

    // Tapered Slash Arcs escalating with stage 1..5
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      const prog = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - prog * prog);
      const pal = SLASH_COLORS[s.stage] ?? SLASH_COLORS[1];
      const mult = s.kind === 'parry' ? 1.38 : s.kind === 'big' ? 1.3 : 1;
      const radius = (42 + s.stage * 11) * mult;
      const thick = (7 + s.stage * 3.8) * mult * (1 - prog * 0.45);
      const startAngle = s.combo === 0 ? -1.45 : 1.05;
      const endAngle = s.combo === 0 ? 1.15 : -1.55;

      this.drawArcPass(g, s, startAngle, endAngle, radius, thick, 1.45, s.kind === 'parry' ? 0x3bc9db : pal.outer, alpha * 0.55);
      this.drawArcPass(g, s, startAngle, endAngle, radius, thick, 1.0, s.kind === 'parry' ? 0xffe066 : pal.mid, alpha * 0.85);
      this.drawArcPass(g, s, startAngle, endAngle, radius, thick, 0.42, pal.core, alpha * 0.98);

      if (s.stage >= 4 || s.kind === 'big' || s.kind === 'parry') {
        const edgeColor = s.kind === 'parry' ? 0xffffff : pal.core;
        g.lineStyle(2, edgeColor, alpha * 0.85);
        g.beginPath();
        for (let k = 0; k <= 8; k++) {
          const u = k / 8;
          const a = startAngle + (endAngle - startAngle) * u;
          const jit = k % 2 === 0 ? 14 : -4;
          const rx = s.x + Math.cos(a) * (radius + 10 + jit) * s.dir;
          const ry = s.y + Math.sin(a) * (radius + 8 + jit * 0.5) * 0.78;
          if (k === 0) g.moveTo(rx, ry);
          else g.lineTo(rx, ry);
        }
        g.strokePath();
      }
    }

    // "Nhất Kiếm" diagonal flash cut lines
    for (let i = 0; i < this.cutLines.length; i++) {
      const c = this.cutLines[i];
      const a = Math.max(0, c.life / c.maxLife);
      const dx = Math.cos(c.angle) * (c.len * 0.5);
      const dy = Math.sin(c.angle) * (c.len * 0.5);
      g.lineStyle(Math.max(2, 16 * a), c.color, a * 0.75);
      g.lineBetween(c.x - dx, c.y - dy, c.x + dx, c.y + dy);
      g.lineStyle(Math.max(1, 5 * a), c.core, a);
      g.lineBetween(c.x - dx * 1.15, c.y - dy * 1.15, c.x + dx * 1.15, c.y + dy * 1.15);
    }

    // Expanding shockwave rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const a = Math.max(0, r.life / r.maxLife);
      g.lineStyle(Math.max(1, r.lineW * a), r.color, a * 0.9);
      g.strokeCircle(r.x, r.y, r.r);
    }

    // Instant Perfect-Block 100% Reflect energy bolt
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      const a = Math.max(0, b.life / b.maxLife);
      g.lineStyle(Math.max(2, 10 * a), b.color, a * 0.65);
      g.beginPath();
      g.moveTo(b.x0, b.y0);
      const segs = 6;
      for (let k = 1; k < segs; k++) {
        const u = k / segs;
        const j = (Math.random() - 0.5) * 26 * a;
        g.lineTo(b.x0 + (b.x1 - b.x0) * u, b.y0 + (b.y1 - b.y0) * u + j);
      }
      g.lineTo(b.x1, b.y1);
      g.strokePath();
      g.lineStyle(Math.max(1, 4 * a), 0xffffff, a);
      g.lineBetween(b.x0, b.y0, b.x1, b.y1);
    }

    // Starbursts (Perfect Block clash & Boss parry glint)
    for (let i = 0; i < this.bursts.length; i++) {
      const st = this.bursts[i];
      const p = 1 - st.life / st.maxLife;
      const a = Math.max(0, 1 - p);
      const len = st.radius * (0.45 + p * 0.9);
      for (let k = 0; k < st.rays; k++) {
        const ang = (k / st.rays) * Math.PI * 2 + (st.rays === 4 ? 0 : 0.2);
        const rLen = k % 2 === 0 ? len : len * 0.6;
        g.lineStyle(Math.max(1, 4 * a), st.color, a * 0.9);
        g.lineBetween(
          st.x + Math.cos(ang) * 4,
          st.y + Math.sin(ang) * 4,
          st.x + Math.cos(ang) * rLen,
          st.y + Math.sin(ang) * rLen
        );
      }
      g.fillStyle(st.core, a).fillCircle(st.x, st.y, Math.max(2, 10 * a));
    }

    // Directional pixel hit sparks
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      const a = Math.max(0, s.life / s.maxLife);
      g.fillStyle(s.color, a).fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
  }
}
