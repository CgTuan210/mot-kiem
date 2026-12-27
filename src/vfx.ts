import Phaser from 'phaser';
import { FLOOR, H, W, type SlashKind } from './logic';
import type { SkinConfig } from './skins';
import { ATLAS_KEY } from './sprites';
import type { BiomeId } from './stages';
import { WEAPONS, type WeaponId } from './weapons';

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

interface SlashArc {
  x: number;
  y: number;
  dir: number;
  weapon: WeaponId;
  kind: SlashKind;
  outer: number;
  mid: number;
  core: number;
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

interface GroundCrack {
  x: number;
  y: number;
  w: number;
  life: number;
  maxLife: number;
  color: number;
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
  fg: boolean;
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
const GHOST_POOL_SIZE = 18;
const TEXT_POOL_SIZE = 16;
const ARC_STEPS = 18;

export class VfxManager {
  private bgGfx: Phaser.GameObjects.Graphics;
  private bgAddGfx: Phaser.GameObjects.Graphics;
  private vfxGfx: Phaser.GameObjects.Graphics;
  private addGfx: Phaser.GameObjects.Graphics;
  private fgGfx: Phaser.GameObjects.Graphics;
  private flashRect: Phaser.GameObjects.Rectangle;
  private wipeRect: Phaser.GameObjects.Rectangle;
  private portalLabel: Phaser.GameObjects.Text;

  private sparks: Spark[] = [];
  private rings: Ring[] = [];
  private slashes: SlashArc[] = [];
  private bursts: Starburst[] = [];
  private cutLines: CutLine[] = [];
  private cracks: GroundCrack[] = [];
  private dynamicLights: LightPool[] = [];
  private motes: Mote[] = [];

  private ghostPool: Ghost[] = [];
  private ghostCursor = 0;
  private textPool: FloatingText[] = [];
  private textCursor = 0;

  private outerX = new Float32Array(ARC_STEPS + 1);
  private outerY = new Float32Array(ARC_STEPS + 1);
  private innerX = new Float32Array(ARC_STEPS + 1);
  private innerY = new Float32Array(ARC_STEPS + 1);

  private currentBiome: BiomeId = 'forest';
  private flashAlpha = 0;
  private flashColor = 0xffffff;
  private transitionT = 0;
  private lightningAlpha = 0;

  private shakeTrauma = 0;
  private punchX = 0;
  private punchY = 0;
  private zoomPulse = 0;
  private elapsed = 0;

  constructor(scene: Phaser.Scene) {
    this.bgGfx = scene.add.graphics().setDepth(0);
    this.bgAddGfx = scene.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
    this.vfxGfx = scene.add.graphics().setDepth(30);
    this.addGfx = scene.add.graphics().setDepth(32).setBlendMode(Phaser.BlendModes.ADD);
    this.fgGfx = scene.add.graphics().setDepth(36);

    this.flashRect = scene.add
      .rectangle(W / 2, H / 2, W + 80, H + 80, 0xffffff, 0)
      .setDepth(28)
      .setScrollFactor(0);
    this.wipeRect = scene.add
      .rectangle(-W, H / 2, W + 80, H + 40, 0x090b14, 1)
      .setDepth(85)
      .setScrollFactor(0)
      .setVisible(false);

    this.portalLabel = scene.add
      .text(W - 64, FLOOR - 118, 'TIẾP ▶', {
        fontFamily: 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(38)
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
          fontFamily: 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif',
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

    this.initMotes('forest');
  }

  private initMotes(biome: BiomeId) {
    this.motes.length = 0;
    const count = biome === 'temple' ? 42 : biome === 'forest' ? 36 : 30;
    for (let i = 0; i < count; i++) {
      const fg = i % 4 === 0;
      this.motes.push({
        x: Math.random() * W,
        y: Math.random() * (fg ? H : FLOOR),
        vx: biome === 'temple' ? (Math.random() - 0.5) * (fg ? 46 : 26) : (fg ? -28 : -14) - Math.random() * 18,
        vy:
          biome === 'temple'
            ? (-34 - Math.random() * 44) * (fg ? 1.25 : 1)
            : biome === 'forest'
              ? Math.sin(i) * 8
              : 10 + Math.random() * 20,
        size: fg ? 5 + (i % 3) * 2 : Math.random() < 0.35 ? 3 : 2,
        alpha: fg ? 0.14 + Math.random() * 0.14 : biome === 'forest' ? 0.4 + Math.random() * 0.5 : 0.28 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        fg,
      });
    }
  }

  resetStage(biome: BiomeId) {
    this.currentBiome = biome;
    this.initMotes(biome);
  }

  clearTransient() {
    this.sparks.length = 0;
    this.rings.length = 0;
    this.slashes.length = 0;
    this.bursts.length = 0;
    this.cutLines.length = 0;
    this.cracks.length = 0;
    this.dynamicLights.length = 0;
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
    this.portalLabel.setVisible(false);
  }

  /** Queue an additive dynamic light pool for the current frame. */
  queueLightPool(x: number, y: number, rx: number, ry: number, color: number, alpha: number) {
    this.dynamicLights.push({ x, y, rx, ry, color, alpha });
  }

  triggerTransition() {
    this.transitionT = 0.46;
  }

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

  spawnSlash(x: number, y: number, dir: number, weapon: WeaponId, kind: SlashKind, skin: SkinConfig) {
    const dur =
      kind === 'ulti' || kind === 'parryCounter'
        ? 0.28
        : weapon === 'greatsword'
          ? 0.29
          : weapon === 'dualblades'
            ? 0.16
            : 0.21;

    // Weapon-signature outer/mid colors mixed with skin tint for ultra clear readability
    let outer = skin.slashOuterNum;
    let mid = skin.slashMidNum;
    let core = skin.slashCoreNum;
    if (weapon === 'greatsword') {
      outer = 0xc92a2a;
      mid = 0xffa94d;
      core = 0xfff9db;
    } else if (weapon === 'dualblades') {
      outer = 0x7048e8;
      mid = 0x66d9e8;
      core = 0xffffff;
    } else if (kind === 'parryCounter') {
      outer = 0x1098ad;
      mid = 0xffe066;
      core = 0xffffff;
    }

    this.slashes.push({ x, y, dir, weapon, kind, outer, mid, core, life: dur, maxLife: dur });

    if (weapon === 'greatsword' && (kind === 'combo3' || kind === 'ulti' || kind === 'parryCounter')) {
      this.spawnGroundCrack(x + dir * 48, FLOOR, kind === 'ulti' ? 116 : 74, 0xff922b);
      this.spawnHitSparks(x + dir * 44, FLOOR - 6, dir, 14, 0xffd43b, true);
    }
  }

  spawnGroundCrack(x: number, y: number, w: number, color = 0xff922b) {
    this.cracks.push({ x, y, w, life: 0.55, maxLife: 0.55, color });
  }

  spawnSavepointBurst(x: number, y: number) {
    this.spawnRing(x, y, 96, 0x5ef2ff, 5, 0.45);
    this.spawnRing(x, y, 64, 0xffe066, 3.5, 0.35);
    this.spawnStarburst(x, y, 48, 0xffe066, 0xffffff, 8);
    for (let i = 0; i < 20; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const spd = 80 + Math.random() * 190;
      const life = 0.35 + Math.random() * 0.35;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life,
        maxLife: life,
        size: i % 3 === 0 ? 4 : 3,
        color: i % 2 === 0 ? 0xffe066 : 0x5ef2ff,
        gravity: -40,
        bounce: false,
        addGlow: true,
      });
    }
  }

  spawnHitSparks(x: number, y: number, dir: number, count: number, color: number, addGlow = true) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const spread = (Math.random() - 0.5) * 2.1;
      const angle = (dir >= 0 ? 0 : Math.PI) + spread;
      const spd = 140 + Math.random() * 300;
      const life = 0.18 + Math.random() * 0.24;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 65,
        life,
        maxLife: life,
        size: Math.random() < 0.35 ? 4 : 2.5,
        color: i % 4 === 0 ? 0xffffff : color,
        gravity: 660,
        bounce: true,
        addGlow,
      });
    }
  }

  spawnDust(x: number, y: number, count = 8, dir = 0) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
      const vx = dir * (40 + Math.random() * 80) + (Math.random() - 0.5) * 140;
      const vy = -30 - Math.random() * 90;
      const life = 0.2 + Math.random() * 0.2;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 22,
        y: y - 2,
        vx,
        vy,
        life,
        maxLife: life,
        size: Math.random() < 0.5 ? 4.5 : 3,
        color: 0xaab4cc,
        gravity: 210,
        bounce: false,
        addGlow: false,
      });
    }
  }

  spawnRing(x: number, y: number, maxR: number, color: number, lineW = 4, dur = 0.28) {
    this.rings.push({ x, y, r: 6, maxR, life: dur, maxLife: dur, color, lineW });
  }

  spawnStarburst(x: number, y: number, radius: number, color: number, core = 0xffffff, rays = 8) {
    this.bursts.push({ x, y, life: 0.28, maxLife: 0.28, radius, color, core, rays });
  }

  spawnCutLine(x: number, y: number, angle: number, len: number, color: number, core = 0xffffff) {
    this.cutLines.push({ x, y, angle, len, life: 0.26, maxLife: 0.26, color, core });
  }

  spawnGhost(src: Phaser.GameObjects.Sprite, tint = 0x5ac8be, startAlpha = 0.45, dur = 0.18) {
    if (!src.frame) return;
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
    dur = 0.72
  ) {
    const slot = this.textPool[this.textCursor];
    this.textCursor = (this.textCursor + 1) % TEXT_POOL_SIZE;
    slot.active = true;
    slot.vy = pop ? -60 : -38;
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

  update(
    dt: number,
    biome: BiomeId,
    cam: Phaser.Cameras.Scene2D.Camera,
    playerX: number,
    gateOpen: boolean,
    portalText = 'TIẾP ▶'
  ) {
    this.elapsed += dt;
    if (this.currentBiome !== biome) this.resetStage(biome);

    if (biome === 'citadel' && Math.random() < dt * 0.24) {
      this.lightningAlpha = 0.36;
    }
    this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.9);

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      if (biome === 'forest') {
        m.x += Math.sin(this.elapsed * 0.9 + m.phase) * (m.fg ? 20 : 14) * dt;
        m.y += Math.cos(this.elapsed * 1.3 + m.phase) * (m.fg ? 14 : 10) * dt;
        if (!m.fg) m.alpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(this.elapsed * 3.4 + m.phase));
      } else {
        m.x += (m.vx + Math.sin(this.elapsed * 1.5 + m.phase) * 10) * dt;
        m.y += m.vy * dt;
      }
      if (m.x < -16) m.x = W + 16;
      if (m.x > W + 16) m.x = -16;
      if (m.y > (m.fg ? H + 12 : FLOOR)) {
        m.y = -8;
        m.x = Math.random() * W;
      }
      if (m.y < -12) {
        m.y = m.fg ? H + 4 : FLOOR - 4;
        m.x = Math.random() * W;
      }
    }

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

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].life -= dt;
      if (this.bursts[i].life <= 0) this.bursts.splice(i, 1);
    }
    for (let i = this.cutLines.length - 1; i >= 0; i--) {
      this.cutLines[i].life -= dt;
      if (this.cutLines[i].life <= 0) this.cutLines.splice(i, 1);
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      this.cracks[i].life -= dt;
      if (this.cracks[i].life <= 0) this.cracks.splice(i, 1);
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
    this.flashRect.setFillStyle(this.flashColor, this.flashAlpha);

    if (this.transitionT > 0) {
      this.transitionT = Math.max(0, this.transitionT - dt);
      const u = 1 - this.transitionT / 0.46;
      this.wipeRect.setVisible(true).setX(-W / 2 + u * (W * 2 + 80));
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
    cam.setScroll(this.punchX + sx, this.punchY + sy);
    cam.setZoom(1 + this.zoomPulse);

    this.drawParallaxBackdrop(biome, playerX - W / 2, gateOpen, portalText);
    this.drawDynamicVfx(biome);
    this.dynamicLights.length = 0;
  }

  private drawParallaxBackdrop(biome: BiomeId, shift: number, gateOpen: boolean, portalText: string) {
    const g = this.bgGfx;
    const ba = this.bgAddGfx;
    g.clear();
    ba.clear();
    const farShift = -shift * 0.04;
    const midShift = -shift * 0.1;
    const nearShift = -shift * 0.18;
    const t = this.elapsed;

    if (biome === 'forest') {
      // HD-2D Rừng Trăng Xám: layered sky, moon halo, volumetric god rays, mist bands, pines, tombstones
      const bands = [0x09101d, 0x10192e, 0x172540, 0x1f3252, 0x263c5e];
      for (let i = 0; i < 5; i++) g.fillStyle(bands[i]).fillRect(0, i * 80, W, 82);
      const mx = 610 + farShift;
      ba.fillStyle(0x74c0fc, 0.09).fillCircle(mx, 102, 118);
      ba.fillStyle(0xdde7f5, 0.14).fillCircle(mx, 102, 72);
      g.fillStyle(0xeef5fc, 0.96).fillCircle(mx, 102, 42);
      g.fillStyle(0x10192e).fillCircle(mx + 15, 94, 36);

      // Slanted volumetric moonlight god rays
      for (let i = 0; i < 4; i++) {
        const rx = mx - 180 + i * 115 + Math.sin(t * 0.4 + i) * 14;
        const ra = 0.032 + 0.015 * Math.sin(t * 0.7 + i * 1.3);
        ba.fillStyle(0xa5f3fc, ra).fillTriangle(rx + 60, 0, rx - 140, FLOOR, rx - 70, FLOOR);
      }

      // Drifting layered clouds
      g.fillStyle(0x2a3c5e, 0.42);
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 240 + t * (8 + i * 2.5)) % (W + 180)) - 90;
        const cy = 62 + (i % 2) * 44;
        g.fillRoundedRect(cx, cy, 94 + (i % 2) * 32, 14, 7);
        g.fillRoundedRect(cx + 18, cy - 8, 52, 12, 6);
      }

      // Far pine ridge + soft horizon fog gradient
      g.fillStyle(0x121d30);
      for (let x = -40; x < W + 80; x += 48) {
        const px = x + midShift;
        g.fillTriangle(px, FLOOR, px + 26, 208 + (Math.abs(x) % 3) * 18, px + 52, FLOOR);
      }
      g.fillStyle(0x3a5478, 0.14).fillRect(0, FLOOR - 110, W, 110);
      g.fillStyle(0x527599, 0.12).fillRect(0, FLOOR - 54, W, 54);

      // Near pine ridge
      g.fillStyle(0x0c1522);
      for (let x = -60; x < W + 100; x += 62) {
        const px = x + nearShift;
        g.fillTriangle(px, FLOOR, px + 34, 240 + (Math.abs(x) % 4) * 14, px + 68, FLOOR);
      }
      // Mossy tombstones w/ moonlight top highlight
      for (const tx of [140, 320, 520, 680]) {
        const x = tx + nearShift;
        g.fillStyle(0x384559).fillRect(x, FLOOR - 36, 24, 36);
        g.fillRect(x + 4, FLOOR - 44, 16, 8);
        g.fillStyle(0x748ca8, 0.55).fillRect(x + 4, FLOOR - 44, 16, 2);
        g.fillStyle(0x4f7d46).fillRect(x, FLOOR - 36, 11, 5);
        g.fillRect(x + 12, FLOOR - 18, 12, 4);
      }
      // Forest ground w/ rim specular strip
      g.fillStyle(0x101720).fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle(0x233b30).fillRect(0, FLOOR, W, 12);
      g.fillStyle(0x4b7a58).fillRect(0, FLOOR, W, 3);
      ba.fillStyle(0x74c0fc, 0.08).fillRect(0, FLOOR - 4, W, 8);
      g.lineStyle(2, 0x67a86f, 0.85);
      for (let gx = 16; gx < W; gx += 34) {
        const sway = Math.sin(t * 2.4 + gx * 0.1) * 4;
        g.lineBetween(gx, FLOOR + 1, gx + sway, FLOOR - 10);
        g.lineBetween(gx + 6, FLOOR + 1, gx + 6 + sway * 0.8, FLOOR - 6);
      }
    } else if (biome === 'temple') {
      // HD-2D Đền Lửa Cổ: ember sun, drifting volumetric fire glow, rune arches, braziers w/ floor lights
      const bands = [0x120605, 0x220a08, 0x36110c, 0x521a10, 0x6b2214];
      for (let i = 0; i < 5; i++) g.fillStyle(bands[i]).fillRect(0, i * 80, W, 82);
      const mx = 400 + farShift;
      ba.fillStyle(0xff6b35, 0.18).fillCircle(mx, 128, 148);
      ba.fillStyle(0xff922b, 0.25).fillCircle(mx, 128, 86);

      // Slanted warm ash/light rays
      for (let i = 0; i < 4; i++) {
        const rx = 140 + i * 190;
        const ra = 0.04 + 0.02 * Math.sin(t * 2.2 + i);
        ba.fillStyle(0xff922b, ra).fillTriangle(rx - 40, 0, rx - 100, FLOOR, rx + 70, FLOOR);
      }

      // Ruined temple archways w/ glowing carved runes
      g.fillStyle(0x260f0c);
      for (const ax of [120, 400, 680]) {
        const x = ax + midShift;
        g.fillRect(x - 64, 150, 24, FLOOR - 150);
        g.fillRect(x + 40, 150, 24, FLOOR - 150);
        g.fillRect(x - 74, 138, 148, 18);
        const rp = 0.5 + 0.35 * Math.sin(t * 3 + ax);
        ba.fillStyle(0xff6b35, rp).fillRect(x - 54, 206, 5, 22);
        ba.fillStyle(0xffe066, rp * 0.7).fillRect(x - 53, 210, 3, 14);
        ba.fillStyle(0xff6b35, rp).fillRect(x + 49, 246, 5, 22);
        ba.fillStyle(0xffe066, rp * 0.7).fillRect(x + 50, 250, 3, 14);
        g.fillStyle(0x260f0c);
      }
      g.fillStyle(0xff6b35, 0.08).fillRect(0, FLOOR - 74, W, 74);

      // Flickering braziers casting dynamic orange floor pools!
      for (const bx of [190, 610]) {
        const x = bx + nearShift;
        const flick = 0.85 + 0.15 * Math.sin(t * 16 + bx);
        g.fillStyle(0x3a201b).fillRect(x - 10, FLOOR - 54, 20, 54);
        g.fillStyle(0x633224).fillRect(x - 16, FLOOR - 60, 32, 10);
        const fh = 20 + Math.sin(t * 14 + bx) * 6;
        ba.fillStyle(0xff6b35, 0.24 * flick).fillCircle(x, FLOOR - 62, 72);
        ba.fillStyle(0xff922b, 0.2 * flick).fillEllipse(x, FLOOR + 2, 128, 22);
        g.fillStyle(0xff6b35, 0.9).fillTriangle(x - 12, FLOOR - 60, x, FLOOR - 60 - fh, x + 12, FLOOR - 60);
        g.fillStyle(0xffe066, 0.95).fillTriangle(x - 6, FLOOR - 60, x, FLOOR - 60 - fh * 0.65, x + 6, FLOOR - 60);
      }
      g.fillStyle(0x160907).fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle(0x4d1d14).fillRect(0, FLOOR, W, 12);
      ba.fillStyle(0xff6b35, 0.5 + 0.2 * Math.sin(t * 4)).fillRect(0, FLOOR, W, 4);
      for (let x = 24; x < W; x += 96) {
        g.fillStyle(0xff6b35, 0.72).fillRect(x, FLOOR + 15, 42, 4);
        ba.fillStyle(0xffe066, 0.65).fillRect(x + 8, FLOOR + 15, 24, 3);
      }
    } else {
      // HD-2D Thành Hắc Ám: blood moon, lightning god rays, gothic spires, swinging chains
      const bands = [0x080410, 0x130721, 0x210b33, 0x301040, 0x3d144a];
      for (let i = 0; i < 5; i++) g.fillStyle(bands[i]).fillRect(0, i * 80, W, 82);
      if (this.lightningAlpha > 0.02) {
        ba.fillStyle(0xf3d9fa, this.lightningAlpha).fillRect(0, 0, W, FLOOR);
      }
      const mx = 400 + farShift;
      ba.fillStyle(0xc92a2a, 0.22).fillCircle(mx, 108, 134);
      g.fillStyle(0xe03131, 0.92).fillCircle(mx, 108, 52);
      // Crimson volumetric beams
      for (let i = 0; i < 3; i++) {
        const rx = mx - 120 + i * 120;
        ba.fillStyle(0xe03131, 0.036).fillTriangle(rx + 40, 0, rx - 120, FLOOR, rx + 20, FLOOR);
      }
      g.fillStyle(0x11061c);
      for (const sx of [60, 175, 310, 490, 625, 740]) {
        const x = sx + midShift;
        const top = sx === 310 || sx === 490 ? 112 : 168;
        g.fillRect(x - 24, top + 40, 48, FLOOR - top - 40);
        g.fillTriangle(x - 28, top + 40, x, top, x + 28, top + 40);
        ba.fillStyle(0xd6336c, 0.45).fillRect(x - 5, top + 72, 10, 28);
        g.fillStyle(0x11061c);
      }
      g.fillStyle(0x5c2b82, 0.12).fillRect(0, FLOOR - 80, W, 80);
      for (const cx of [140, 320, 500, 670]) {
        const x = cx + nearShift;
        const sway = Math.sin(t * 1.4 + cx * 0.02) * 14;
        g.lineStyle(3, 0x524f69, 0.78);
        g.lineBetween(x, 0, x + sway, 190 + (cx % 3) * 32);
        g.fillStyle(0x787499).fillCircle(x + sway, 190 + (cx % 3) * 32, 4);
      }
      g.fillStyle(0x0b0512).fillRect(0, FLOOR, W, H - FLOOR);
      g.fillStyle(0x3a1d54).fillRect(0, FLOOR, W, 12);
      ba.fillStyle(0xda77f2, 0.42).fillRect(0, FLOOR, W, 3);
      for (let x = 0; x < W; x += 48) {
        ba.fillStyle(0x9c36b5, 0.25).fillRect(x + 6, FLOOR + 16, 30, 3);
      }
    }

    // Dynamic floor lights (Savepoints, player slashes, projectiles, boss aura)
    for (let i = 0; i < this.dynamicLights.length; i++) {
      const lp = this.dynamicLights[i];
      ba.fillStyle(lp.color, lp.alpha).fillEllipse(lp.x, lp.y, lp.rx, lp.ry);
    }

    // Walk-through glowing portal on right edge when wave cleared or boss defeated
    if (gateOpen) {
      const pulse = 0.65 + 0.35 * Math.sin(t * 8);
      ba.fillStyle(0xffe066, 0.22 * pulse).fillEllipse(W - 22, FLOOR - 56, 74, 148);
      ba.fillStyle(0x5ef2ff, 0.32 * pulse).fillEllipse(W - 20, FLOOR - 56, 38, 112);
      ba.fillStyle(0x5ef2ff, 0.24 * pulse).fillEllipse(W - 24, FLOOR + 2, 92, 18);
      g.lineStyle(3, 0xffe066, 0.92 * pulse).strokeEllipse(W - 22, FLOOR - 56, 34, 104);
      this.portalLabel
        .setText(portalText)
        .setVisible(true)
        .setY(FLOOR - 120 + Math.sin(t * 6) * 5);
    } else {
      this.portalLabel.setVisible(false);
    }
  }

  private drawCrescentArc(
    g: Phaser.GameObjects.Graphics,
    s: SlashArc,
    startAngle: number,
    endAngle: number,
    radius: number,
    thick: number,
    widthMult: number,
    squashY: number,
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
      // Tapered crescent: thick near leading front tip (u ~ 0.7), razor needle at tail (u -> 0) and point (u -> 1)
      const leadBias = Math.pow(Math.sin(Math.PI * u), 0.75) * (0.42 + 0.85 * u);
      const curR = radius + Math.sin(Math.PI * u) * 10;
      const curW = thick * widthMult * leadBias;
      const cosA = Math.cos(a) * s.dir;
      const sinA = Math.sin(a) * squashY;
      ox[k] = s.x + cosA * curR;
      oy[k] = s.y + sinA * curR;
      ix[k] = s.x + cosA * Math.max(6, curR - curW);
      iy[k] = s.y + sinA * Math.max(6, curR - curW);
    }
    g.fillStyle(color, passAlpha);
    g.beginPath();
    g.moveTo(ox[0], oy[0]);
    for (let k = 1; k <= ARC_STEPS; k++) g.lineTo(ox[k], oy[k]);
    for (let k = ARC_STEPS; k >= 0; k--) g.lineTo(ix[k], iy[k]);
    g.closePath();
    g.fillPath();
  }

  private drawDynamicVfx(biome: BiomeId) {
    const g = this.vfxGfx;
    const ag = this.addGfx;
    const fg = this.fgGfx;
    g.clear();
    ag.clear();
    fg.clear();

    // Ground cracks from heavy greatsword slams
    for (let i = 0; i < this.cracks.length; i++) {
      const c = this.cracks[i];
      const a = Math.max(0, c.life / c.maxLife);
      g.lineStyle(3, 0x0b080a, a * 0.9).lineBetween(c.x - c.w * 0.5, c.y + 2, c.x + c.w * 0.5, c.y + 2);
      ag.lineStyle(2, c.color, a * 0.85).lineBetween(c.x - c.w * 0.42, c.y + 1, c.x + c.w * 0.42, c.y + 1);
      g.lineStyle(2, 0xffe066, a * 0.7).lineBetween(c.x - 16, c.y + 2, c.x - 32, c.y - 8);
      g.lineBetween(c.x + 12, c.y + 2, c.x + 30, c.y - 9);
    }

    // Background motes + soft foreground bokeh motes for HD-2D parallax depth
    const moteColor = biome === 'forest' ? 0xbef574 : biome === 'temple' ? 0xff922b : 0xda77f2;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      if (m.fg) {
        fg.fillStyle(moteColor, m.alpha * 0.7).fillCircle(m.x, m.y, m.size);
        fg.fillStyle(0xffffff, m.alpha * 0.35).fillCircle(m.x - 1, m.y - 1, m.size * 0.45);
      } else {
        ag.fillStyle(moteColor, m.alpha).fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
      }
    }

    // Multi-layered Tapered Crescent Slash VFX with 5-frame smear fade-out trails!
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      const prog = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - prog * prog);
      const wScale = WEAPONS[s.weapon].slashScale;
      const mult = s.kind === 'ulti' || s.kind === 'parryCounter' ? 1.38 : s.kind === 'combo3' ? 1.2 : 1.0;

      if (s.kind === 'dashThrust') {
        // Piercing wind-spear thrust + slipstream lines
        const len = (118 * wScale) * (0.65 + Math.min(0.45, prog * 0.9));
        const tx = s.x + s.dir * len;
        const h = (14 + (1 - prog) * 10) * wScale;
        ag.fillStyle(s.outer, alpha * 0.5).fillTriangle(s.x - s.dir * 8, s.y - h, s.x - s.dir * 8, s.y + h, tx, s.y);
        ag.fillStyle(s.mid, alpha * 0.85).fillTriangle(s.x, s.y - h * 0.65, s.x, s.y + h * 0.65, tx + s.dir * 12, s.y);
        ag.fillStyle(s.core, alpha).fillTriangle(s.x + s.dir * 6, s.y - h * 0.25, s.x + s.dir * 6, s.y + h * 0.25, tx + s.dir * 18, s.y);
        ag.lineStyle(2, s.core, alpha * 0.7).lineBetween(s.x - s.dir * 24, s.y - 11, tx - s.dir * 18, s.y - 7);
        ag.lineBetween(s.x - s.dir * 24, s.y + 11, tx - s.dir * 18, s.y + 7);
        continue;
      }

      const radius = 56 * wScale * mult;
      const thick = (s.weapon === 'greatsword' ? 26 : s.weapon === 'dualblades' ? 12 : 16) * mult * (1 - prog * 0.42);
      let startBase = -1.6;
      let endBase = 1.25;
      let squashY = 0.72;
      if (s.kind === 'combo2') {
        startBase = 1.35;
        endBase = -1.65;
        squashY = 0.86;
      } else if (s.kind === 'combo3' || s.kind === 'ulti') {
        startBase = -2.15;
        endBase = 1.22;
        squashY = 0.94;
      } else if (s.kind === 'air') {
        startBase = -0.8;
        endBase = 2.05;
        squashY = 0.9;
      }

      // Sweep front head dynamically & leave 5 receding smear trail segments
      const headU = Math.min(1, 0.42 + prog * 0.95);
      for (let tr = 4; tr >= 0; tr--) {
        const lag = tr * 0.08;
        const localStart = startBase + (endBase - startBase) * Math.max(0, headU - 0.78 - lag);
        const localEnd = startBase + (endBase - startBase) * Math.max(0.05, headU - lag * 0.55);
        const trAlpha = alpha * (tr === 0 ? 1.0 : 0.46 - tr * 0.09);
        const trThick = thick * (1 - tr * 0.14);
        if (trAlpha <= 0.02) continue;

        if (tr === 0) {
          // Primary glowing crescent (outer aura -> mid gradient body -> bright white core)
          this.drawCrescentArc(g, s, localStart, localEnd, radius, trThick, 1.35, squashY, s.outer, trAlpha * 0.45);
          this.drawCrescentArc(ag, s, localStart, localEnd, radius, trThick, 1.65, squashY, s.outer, trAlpha * 0.45);
          this.drawCrescentArc(ag, s, localStart, localEnd, radius, trThick, 1.0, squashY, s.mid, trAlpha * 0.88);
          this.drawCrescentArc(ag, s, localStart, localEnd, radius, trThick, 0.36, squashY, s.core, trAlpha);
        } else {
          this.drawCrescentArc(ag, s, localStart, localEnd, radius - tr * 2.5, trThick, 0.88, squashY, tr % 2 === 0 ? s.mid : s.outer, trAlpha);
        }
      }

      // Dualblades signature crossed X-Slash second opposing crescent!
      if (s.weapon === 'dualblades') {
        const xScale = s.kind === 'combo3' || s.kind === 'parryCounter' || s.kind === 'ulti' ? 1.0 : 0.86;
        this.drawCrescentArc(ag, s, -startBase * 0.9, -endBase * 0.9, radius * xScale, thick * 0.9, 1.2, 0.86, s.mid, alpha * 0.72);
        this.drawCrescentArc(ag, s, -startBase * 0.9, -endBase * 0.9, radius * xScale, thick * 0.9, 0.32, 0.86, s.core, alpha * 0.86);
      }

      // Subtle illumination on floor beneath slash arc
      ag.fillStyle(s.mid, alpha * 0.16).fillEllipse(s.x + s.dir * 38, FLOOR + 2, radius * 1.4, 22);
    }

    // Impact Cut Lines
    for (let i = 0; i < this.cutLines.length; i++) {
      const c = this.cutLines[i];
      const a = Math.max(0, c.life / c.maxLife);
      const dx = Math.cos(c.angle) * (c.len * 0.5);
      const dy = Math.sin(c.angle) * (c.len * 0.5);
      ag.lineStyle(Math.max(2, 16 * a), c.color, a * 0.75).lineBetween(c.x - dx, c.y - dy, c.x + dx, c.y + dy);
      ag.lineStyle(Math.max(1, 5 * a), c.core, a).lineBetween(c.x - dx * 1.12, c.y - dy * 1.12, c.x + dx * 1.12, c.y + dy * 1.12);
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
