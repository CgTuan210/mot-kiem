import type Phaser from 'phaser';
import { weaponAngle, TRAIL_END, TRAIL_START, type FigureMotion } from './figure-motion';
import type { SkinId, WeaponId } from './types';

type Image = Phaser.GameObjects.Image;
type Body = Image | Phaser.GameObjects.Sprite;
type Graphics = Phaser.GameObjects.Graphics;
type Point = readonly [number, number];

const GRIP: Record<WeaponId, { handle: Point; tip: Point; length: number }> = {
  sword: { handle: [.19,.72], tip: [.98,.03], length: 103 },
  greatsword: { handle: [.19,.75], tip: [.98,.10], length: 128 },
  dualblades: { handle: [.27,.23], tip: [.98,.98], length: 60 },
  spear: { handle: [.41,.65], tip: [.98,.04], length: 155 },
  bloodblade: { handle: [.19,.69], tip: [.98,.05], length: 99 },
  scythe: { handle: [10/60,45/60], tip: [.96,.48], length: 126 },
  hammer: { handle: [11/46,39/49], tip: [.85,.09], length: 116 },
};

// Pixel coordinates on the original, complete 144 px character sprites.
const HANDS: Record<SkinId, { main: Point; off: Point }> = {
  knight: { main: [83,103], off: [57,105] },
  rogue: { main: [113,96], off: [27,96] },
  ironclad: { main: [68,104], off: [42,101] },
};

interface FigureLook {
  motion?: FigureMotion;
  phase?: number;
  trailColor?: number;
  trailTier?: number;
}

const overlays = new WeakMap<Image, { sweep?: Graphics; offhand?: Image }>();
const radians = Math.PI / 180;

function anchorWeapon(image: Image, body: Body, grip: Point, id: WeaponId, angle: number, mirroredBlade: boolean) {
  const face = body.flipX ? -1 : 1;
  const config = GRIP[id];
  const flip = mirroredBlade ? face > 0 : face < 0;
  const nativeX = (config.tip[0] - config.handle[0]) * image.width;
  const nativeY = (config.tip[1] - config.handle[1]) * image.height;
  const nativeAngle = Math.atan2(nativeY, flip ? -nativeX : nativeX);
  const scale = config.length * body.scaleY / Math.max(image.width, image.height);
  const dx = (grip[0] - body.displayOriginX) * body.scaleX * face;
  const dy = (grip[1] - body.displayOriginY) * body.scaleY;
  const cos = Math.cos(body.rotation), sin = Math.sin(body.rotation);

  image.setOrigin(flip ? 1 - config.handle[0] : config.handle[0], config.handle[1])
    .setFlipX(flip).setScale(scale).setAlpha(body.alpha).setVisible(true)
    .setPosition(body.x + dx * cos - dy * sin, body.y + dx * sin + dy * cos)
    .setRotation(body.rotation + (face < 0 ? Math.PI : 0) + face * angle * radians - nativeAngle);
  return Math.hypot(nativeX, nativeY) * scale;
}

function drawTrail(
  gfx: Graphics, image: Image, angleAt: (phase: number) => number,
  body: Body, phase: number, length: number, color: number, tier: number,
) {
  const front = Math.min(TRAIL_END, phase);
  const back = Math.max(TRAIL_START, front - (.22 + tier * .025));
  const alpha = Math.min(1, (.89 - phase) / .16);
  const offset = body.rotation + (body.flipX ? Math.PI : 0);
  const face = body.flipX ? -1 : 1;
  const point = (angle: number, radius: number) => ({
    x: Math.round(image.x + Math.cos(angle) * radius * length),
    y: Math.round(image.y + Math.sin(angle) * radius * length),
  });
  let previous: { outer: ReturnType<typeof point>; inner: ReturnType<typeof point>; lip: ReturnType<typeof point> } | undefined;
  for (let n = 0; n <= 10; n++) {
    const weight = n / 10;
    const angle = offset + face * angleAt(back + (front - back) * weight) * radians;
    const current = { outer: point(angle, 1.04), lip: point(angle, .98), inner: point(angle, 1 - weight * (.15 + tier * .04)) };
    if (previous) {
      gfx.fillStyle(color, alpha * weight * .64).fillPoints([previous.inner, current.inner, current.outer, previous.outer], true);
      gfx.fillStyle(0xfffbef, alpha * weight * .88).fillPoints([previous.lip, current.lip, current.outer, previous.outer], true);
    }
    previous = current;
  }
}

export function placeHeldWeapon(weapon: Image, body: Body, skin: SkinId, id: WeaponId, look: FigureLook = {}) {
  if (!body.visible) {
    hideHeldWeapon(weapon);
    return;
  }
  let overlay = overlays.get(weapon);
  if (!overlay) {
    const state: { sweep?: Graphics; offhand?: Image } = {};
    overlays.set(weapon, state);
    weapon.once('destroy', () => {
      state.sweep?.destroy();
      state.offhand?.destroy();
    });
    overlay = state;
  }

  const key = id === 'scythe' || id === 'hammer' ? `weapon_${id}` : `held-${id}`;
  if (weapon.texture.key !== key) weapon.setTexture(key);
  const motion = look.motion ?? 'idle';
  const phase = look.phase ?? 0;
  const angleAt = (time: number) => weaponAngle(id, motion, time);
  const otherAngleAt = (time: number) => 142 - angleAt(time);
  const length = anchorWeapon(weapon, body, HANDS[skin].main, id, angleAt(phase), false);

  let offhandLength = 0;
  if (id === 'dualblades') {
    if (!overlay.offhand) {
      overlay.offhand = body.scene.add.image(0, 0, key).setDepth(weapon.depth - .05);
      const parent = weapon.parentContainer;
      if (parent) parent.addAt(overlay.offhand, parent.getIndex(weapon));
    }
    overlay.offhand.cameraFilter = weapon.cameraFilter;
    offhandLength = anchorWeapon(overlay.offhand, body, HANDS[skin].off, id, otherAngleAt(phase), true);
  } else overlay.offhand?.setVisible(false);

  if (look.trailColor === undefined || phase < TRAIL_START || phase >= .89 || motion === 'thrust') {
    overlay.sweep?.setVisible(false);
    return;
  }
  if (!overlay.sweep) {
    overlay.sweep = body.scene.add.graphics().setDepth(weapon.depth - .1);
    const parent = weapon.parentContainer;
    if (parent) parent.addAt(overlay.sweep, parent.getIndex(weapon));
  }
  overlay.sweep.cameraFilter = weapon.cameraFilter;
  overlay.sweep.clear().setVisible(true).setAlpha(body.alpha);
  const tier = look.trailTier ?? 0;
  drawTrail(overlay.sweep, weapon, angleAt, body, phase, length, look.trailColor, tier);
  if (id === 'dualblades' && overlay.offhand) {
    drawTrail(overlay.sweep, overlay.offhand, otherAngleAt, body, phase, offhandLength, look.trailColor, tier);
  }
}

export function hideHeldWeapon(weapon: Image) {
  weapon.setVisible(false);
  const overlay = overlays.get(weapon);
  overlay?.sweep?.setVisible(false);
  overlay?.offhand?.setVisible(false);
}
