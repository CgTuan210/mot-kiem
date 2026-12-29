import type Phaser from 'phaser';
import {
  bendJoint, figureFrame, shoulderPoints, supportingGrip, TRAIL_END, TRAIL_START,
  type Facing, type FigureMotion, type Point,
} from './figure-motion';
import type { SkinId, WeaponId } from './types';

type Image = Phaser.GameObjects.Image;
type Body = Image | Phaser.GameObjects.Sprite;
type Graphics = Phaser.GameObjects.Graphics;
type Ramp = readonly [shadow: number, base: number, light: number];

const CLOTH: Record<SkinId, Ramp> = {
  knight: [0x4e5269, 0x777c91, 0xa6a8b7],
  rogue: [0x2c233b, 0x51445d, 0x766284],
  ironclad: [0x4a3430, 0x826146, 0xb58558],
};
const ARMOR: Record<SkinId, Ramp> = {
  knight: [0x6d738d, 0xb6b9c9, 0xf0edf1],
  rogue: [0x3e304b, 0x655370, 0x9a7ca7],
  ironclad: [0x7e4935, 0xbc8150, 0xeebc77],
};

const GRIP: Record<WeaponId, { handle: Point; tip: Point; length: number }> = {
  sword: { handle: [.19,.72], tip: [.98,.03], length: 103 },
  greatsword: { handle: [.19,.75], tip: [.98,.10], length: 128 },
  dualblades: { handle: [.27,.23], tip: [.98,.98], length: 60 },
  spear: { handle: [.41,.65], tip: [.98,.04], length: 155 },
  bloodblade: { handle: [.19,.69], tip: [.98,.05], length: 99 },
  scythe: { handle: [10/60,45/60], tip: [.96,.48], length: 126 },
  hammer: { handle: [11/46,39/49], tip: [.85,.09], length: 116 },
};

export interface FigureLook {
  motion?: FigureMotion;
  phase?: number;
  trailColor?: number;
  trailTier?: number;
}

interface Limbs {
  rear: Graphics;
  front: Graphics;
  hands: Graphics;
  sweep: Graphics;
  offhand?: Image;
}

const layers = new WeakMap<Image, Limbs>();
const edge = 0x171622;
const radians = Math.PI / 180;
const point = (x: number, y: number) => ({ x, y });
const dualGrip = ([x, y]: Point): Point => [-x * .57 - 8, y * .66 - 19];
const offhandAngle = (angle: number) => 142 - angle;

function addGraphic(body: Body, weapon: Image, where: 'under' | 'over' | 'overBlade') {
  const offset = where === 'under' ? -0.2 : where === 'over' ? 0.15 : 0.3;
  const gfx = body.scene.add.graphics().setDepth(where === 'overBlade' ? weapon.depth + offset : body.depth + offset);
  const parent = body.parentContainer;
  if (parent) {
    const before = where === 'under' ? body : weapon;
    parent.addAt(gfx, parent.getIndex(before) + (where === 'overBlade' ? 1 : 0));
  }
  return gfx;
}

function getLimbs(body: Body, weapon: Image) {
  let set = layers.get(weapon);
  if (set) return set;
  set = {
    rear: addGraphic(body, weapon, 'under'),
    front: addGraphic(body, weapon, 'over'),
    sweep: addGraphic(body, weapon, 'over'),
    hands: addGraphic(body, weapon, 'overBlade'),
  };
  layers.set(weapon, set);
  weapon.once('destroy', () => {
    set.rear.destroy();
    set.front.destroy();
    set.sweep.destroy();
    set.hands.destroy();
    set.offhand?.destroy();
  });
  return set;
}

function resetGraphics(g: Graphics, weapon: Image, visible: boolean, alpha: number) {
  g.cameraFilter = weapon.cameraFilter;
  return g.clear().setVisible(visible).setAlpha(alpha);
}

type Project = (position: Point) => { x: number; y: number };
function segment(g: Graphics, project: Project, a: Point, b: Point, radius: number, ramp: Ramp, bright: boolean) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const distance = Math.max(.01, Math.hypot(dx, dy));
  const nx = -dy / distance, ny = dx / distance;
  const polygon = (r1: number, r2: number, end: number, off: number, color: number) => {
    const bx = a[0] + dx * end, by = a[1] + dy * end;
    g.fillStyle(color).fillPoints([
      project([a[0] + nx * (r1 + off), a[1] + ny * (r1 + off)]),
      project([bx + nx * (r2 + off), by + ny * (r2 + off)]),
      project([bx + nx * (-r2 + off), by + ny * (-r2 + off)]),
      project([a[0] + nx * (-r1 + off), a[1] + ny * (-r1 + off)]),
    ], true);
  };
  polygon(radius + 2.5, radius * .72 + 2.5, 1.1, 0, edge);
  polygon(radius, radius * .72, 1, 0, bright ? ramp[1] : ramp[0]);
  if (bright) polygon(radius * .32, radius * .23, .73, radius * .5, ramp[2]);
}

function hand(g: Graphics, project: Project, grip: Point, color: Ramp, size: number, scale: number) {
  const { x, y } = project(grip);
  const r = Math.max(1, Math.round(size * scale));
  g.fillStyle(edge).fillRoundedRect(x - r - 1, y - r - 1, 2 * r + 2, 2 * r + 2, Math.max(1, r * .45));
  g.fillStyle(color[1]).fillRoundedRect(x - r, y - r, 2 * r, 2 * r, Math.max(1, r * .4));
  g.fillStyle(color[2]).fillRect(x - Math.floor(r * .5), y - Math.floor(r * .55), Math.max(1, r), Math.max(1, r * .42));
}

function arm(g: Graphics, project: Project, shoulder: Point, wrist: Point, width: number, skin: SkinId, bright: boolean, bend: Facing) {
  const elbow = bendJoint(shoulder, wrist, 34, 32, bend);
  segment(g, project, shoulder, elbow, width, CLOTH[skin], bright);
  segment(g, project, elbow, wrist, width * .82, ARMOR[skin], bright);
}

function weaponAtlas(id: WeaponId) {
  return id === 'scythe' || id === 'hammer' ? `weapon_${id}` : `held-${id}`;
}

function setBlade(image: Image, body: Body, face: Facing, angle: number, pivot: { x: number; y: number }, id: WeaponId) {
  const { handle, tip, length } = GRIP[id];
  const base = Math.atan2((tip[1] - handle[1]) * image.height, (tip[0] - handle[0]) * image.width);
  const scale = length * body.scaleY / Math.max(image.width, image.height);
  image.setOrigin(face < 0 ? 1 - handle[0] : handle[0], handle[1]).setFlipX(face < 0)
    .setPosition(pivot.x, pivot.y).setRotation(body.rotation + face * (angle * radians - base))
    .setScale(scale).setAlpha(body.alpha).setVisible(true);
  return Math.hypot((tip[1] - handle[1]) * image.height, (tip[0] - handle[0]) * image.width) * scale / body.scaleY;
}

function trail(
  g: Graphics, project: Project, motion: FigureMotion, phase: number, weapon: WeaponId,
  bladeLength: number, color: number, tier = 0, offhand = false,
) {
  if (phase < TRAIL_START || phase > .89) return;
  const front = Math.min(TRAIL_END, phase);
  const back = Math.max(TRAIL_START, front - (.22 + tier * .025));
  const alpha = Math.min(1, (.89 - phase) / .16);
  let previous: { outer: ReturnType<Project>; inner: ReturnType<Project>; edge: ReturnType<Project> } | undefined;
  for (let i = 0; i <= 10; i++) {
    const progress = i / 10;
    const sample = figureFrame(weapon, motion, back + (front - back) * progress);
    const angle = (offhand ? offhandAngle(sample.tipAngle) : sample.tipAngle) * radians;
    const grip = offhand ? dualGrip(sample.hand) : sample.hand;
    const dx = Math.cos(angle) * bladeLength, dy = Math.sin(angle) * bladeLength;
    const tipAt = (radius: number) => project([grip[0] + dx * radius, grip[1] + dy * radius]);
    const current = { outer: tipAt(1.04), edge: tipAt(.99 - tier * .014), inner: tipAt(1 - progress * (.14 + tier * .045)) };
    if (previous) {
      const a = opacityStep(alpha * progress);
      g.fillStyle(color, a * .64).fillPoints([previous.inner,current.inner,current.outer,previous.outer], true);
      g.fillStyle(tier >= 2 ? 0xfff4d5 : 0xf6fafa, a * .96)
        .fillPoints([previous.edge,current.edge,current.outer,previous.outer], true);
    }
    previous = current;
  }
}

function opacityStep(value: number) {
  return Math.round(value * 8) / 8;
}

export function drawArmedFigure(weapon: Image, body: Body, skin: SkinId, id: WeaponId, look: FigureLook = {}) {
  if (!body.visible) {
    hideArmedFigure(weapon);
    return;
  }

  const list = getLimbs(body, weapon);
  for (const gfx of [list.rear, list.front, list.hands, list.sweep]) resetGraphics(gfx, weapon, true, body.alpha);
  const key = weaponAtlas(id);
  if (weapon.texture.key !== key) weapon.setTexture(key);
  const face: Facing = body.flipX ? -1 : 1;
  const motion = look.motion ?? 'idle';
  const phase = look.phase ?? 0;
  const pose = figureFrame(id, motion, phase);
  const { right, left } = shoulderPoints(face, pose.brace);
  const sx = body.scaleX, sy = body.scaleY;
  const cos = Math.cos(body.rotation), sin = Math.sin(body.rotation);
  const grid = Math.max(1, sy);
  const project: Project = ([x, y]) => {
    const px = x * sx * face, py = y * sy;
    return point(Math.round((body.x + px * cos - py * sin) / grid) * grid,
      Math.round((body.y + px * sin + py * cos) / grid) * grid);
  };
  const rightHand = pose.hand;
  const secondary = supportingGrip(id);
  const tip = pose.tipAngle * radians;
  const leftHand: Point = secondary !== null
    ? [rightHand[0] + Math.cos(tip) * secondary, rightHand[1] + Math.sin(tip) * secondary]
    : id === 'dualblades'
      ? dualGrip(rightHand)
      : [-19 * face - Math.max(0, rightHand[0]) * .25, -56 + pose.brace * .5];
  const nearRight = face === 1;
  const width = skin === 'rogue' ? 7 : skin === 'ironclad' ? 11 : 9;

  for (const [foot, side] of [[pose.rightFoot, -1], [pose.leftFoot, 1]] as const) {
    const layer = nearRight === (side < 0) ? list.front : list.rear;
    const hip: Point = [side * 12, -41 + pose.brace * .25];
    const ankle: Point = [foot[0], foot[1] - 5];
    const knee = bendJoint(hip, ankle, 24, 22, -1);
    segment(layer, project, hip, knee, width, CLOTH[skin], layer === list.front);
    segment(layer, project, knee, ankle, width * .79, ARMOR[skin], layer === list.front);
    segment(layer, project, [foot[0] - 6, foot[1] - 5], [foot[0] + 7, foot[1] - 4], width * .58, ARMOR[skin], layer === list.front);
  }

  arm(nearRight ? list.front : list.rear, project, right, rightHand, width, skin, nearRight, 1);
  arm(nearRight ? list.rear : list.front, project, left, leftHand, width * .84, skin, !nearRight, 1);
  const bladeLength = setBlade(weapon, body, face, pose.tipAngle, project(rightHand), id);
  hand(list.hands, project, rightHand, ARMOR[skin], width * .57, sy);
  const leftLayer = nearRight && secondary === null && id !== 'dualblades' ? list.rear : list.hands;
  hand(leftLayer, project, leftHand, nearRight ? CLOTH[skin] : ARMOR[skin], width * .49, sy);
  if (id === 'dualblades') {
    if (!list.offhand) {
      list.offhand = body.scene.add.image(0, 0, key).setDepth(weapon.depth - .05);
      const parent = weapon.parentContainer;
      if (parent) parent.addAt(list.offhand, parent.getIndex(weapon));
    }
    list.offhand.cameraFilter = weapon.cameraFilter;
    const offhandLength = setBlade(list.offhand, body, face, offhandAngle(pose.tipAngle), project(leftHand), id);
    if (look.trailColor !== undefined) {
      trail(list.sweep, project, motion, phase, id, offhandLength, look.trailColor, look.trailTier, true);
    }
  } else list.offhand?.setVisible(false);
  if (look.trailColor !== undefined) trail(list.sweep, project, motion, phase, id, bladeLength, look.trailColor, look.trailTier);
}

export function hideArmedFigure(weapon: Image) {
  weapon.setVisible(false);
  const set = layers.get(weapon);
  if (!set) return;
  for (const gfx of [set.rear, set.front, set.sweep, set.hands]) gfx.setVisible(false);
  set.offhand?.setVisible(false);
}
