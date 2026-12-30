import type Phaser from 'phaser';
import { applyCharacterFrame, characterFrameHeight, heroFrame } from './character-frames';
import { weaponAngle, TRAIL_END, TRAIL_START, type FigureMotion } from './figure-motion';
import weaponPixels from './weapon-pixels.json';
import type { SkinId, WeaponId } from './types';

type Image = Phaser.GameObjects.Image;
type Body = Image | Phaser.GameObjects.Sprite;
type Graphics = Phaser.GameObjects.Graphics;
type Point = readonly [number, number];

interface FigureLook {
  motion?: FigureMotion;
  phase?: number;
  trailColor?: number;
  trailTier?: number;
}

const overlays = new WeakMap<Image, { sweep?: Graphics; offhand?: Image }>();
const degrees = 180 / Math.PI;
const SHOULDER_CARRY = new Set<WeaponId>(['greatsword','hammer','scythe']);

function projectSocket(body: Body, grip: Point) {
  const dx = (grip[0] - body.displayOriginX) * body.scaleX * (body.flipX ? -1 : 1);
  const dy = (grip[1] - body.displayOriginY) * body.scaleY;
  const cos = Math.cos(body.rotation), sin = Math.sin(body.rotation);
  return { x: body.x + dx * cos - dy * sin, y: body.y + dx * sin + dy * cos };
}

function bladeFrame(angle: number) {
  const index = Math.round(angle * weaponPixels.angles / 360) % weaponPixels.angles;
  return (index + weaponPixels.angles) % weaponPixels.angles;
}

function bladeScale(body: Body, height: number) {
  return Math.sqrt(body.scaleX * body.scaleY) * height / 70;
}

function facingAngle(body: Body, angle: number) {
  return body.rotation * degrees + (body.flipX ? 180 - angle : angle);
}

function paintBlade(
  image: Image, body: Body, grip: Point, id: WeaponId, angle: number, scale: number,
) {
  const frame = `${id}/${bladeFrame(facingAngle(body, angle))}`;
  if (image.texture.key !== 'forged-weapons' || image.frame.name !== frame) {
    image.setTexture('forged-weapons', frame).setOrigin(.5, .5);
  }
  const pivot = projectSocket(body, grip);
  image.setFlipX(false).setScale(scale).setAlpha(body.alpha).setVisible(true)
    .setPosition(Math.round(pivot.x), Math.round(pivot.y)).setRotation(0);
}

function drawTrail(
  gfx: Graphics, socketAt: (phase: number) => Point, angleAt: (phase: number) => number,
  body: Body, weapon: WeaponId, phase: number, scale: number, color: number, tier: number,
) {
  const front = Math.min(TRAIL_END, phase);
  const back = Math.max(TRAIL_START, front - (.23 + tier * .018));
  const alpha = Math.min(1, (.86 - phase) / .17);
  let previous: { outer: { x: number; y: number }; inner: { x: number; y: number } } | undefined;
  for (let n = 0; n <= 12; n++) {
    const weight = n / 12;
    const time = back + (front - back) * weight;
    const frame = bladeFrame(facingAngle(body, angleAt(time)));
    const [tipX, tipY] = weaponPixels.tips[weapon][frame];
    const pivot = projectSocket(body, socketAt(time));
    const point = (radius: number) => ({
      x: Math.round(pivot.x + tipX * scale * radius),
      y: Math.round(pivot.y + tipY * scale * radius),
    });
    const current = { outer: point(1.01), inner: point(1 - weight * (.2 + tier * .032)) };
    if (previous) {
      gfx.fillStyle(color, alpha * weight * .68)
        .fillPoints([previous.inner, current.inner, current.outer, previous.outer], true);
      gfx.lineStyle(1.5, 0xfff1cb, alpha * weight * .9)
        .lineBetween(previous.outer.x, previous.outer.y, current.outer.x, current.outer.y);
    }
    previous = current;
  }
}

function layerWeapon(weapon: Image, body: Body, behind: boolean) {
  const parent = weapon.parentContainer;
  if (!parent || parent !== body.parentContainer) {
    weapon.setDepth(body.depth + (behind ? -.05 : .3));
    return;
  }
  const weaponOnTop = parent.getIndex(weapon) > parent.getIndex(body);
  if (behind && weaponOnTop) parent.moveBelow(weapon, body);
  else if (!behind && !weaponOnTop) parent.moveAbove(weapon, body);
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

  const motion = look.motion ?? 'idle';
  const phase = look.phase ?? 0;
  const face = body.flipX ? -1 : 1;
  const stowed = motion === 'idle' || motion === 'walk';
  // The far shoulder carry points outside the helmet on the opposite view.
  const farCarry = stowed && face < 0 && SHOULDER_CARRY.has(id);
  const angleAt = (time: number) => farCarry ? (id === 'scythe' ? -120 : -108) : weaponAngle(id, motion, time);
  const otherAngleAt = (time: number) => look.trailColor === undefined
    ? -148 : -116 - angleAt(Math.max(0, time - .10)) * .68;
  const poseAt = (time: number) => heroFrame(skin, id, face, motion, time);
  const pose = poseAt(phase);
  const ratio = characterFrameHeight(body, pose.id) / pose.height;
  applyCharacterFrame(body, pose.id, pose.key);
  if (ratio !== 1) body.setScale(body.scaleX * ratio, body.scaleY * ratio);
  const scale = bladeScale(body, pose.height);
  const angle = angleAt(phase);
  const raisedBehind = SHOULDER_CARRY.has(id) && (farCarry || phase < .34 && angle < -94);
  layerWeapon(weapon, body, raisedBehind);
  paintBlade(weapon, body, pose.main, id, angle, scale);

  if (id === 'dualblades') {
    if (!overlay.offhand) {
      overlay.offhand = body.scene.add.image(0, 0, 'forged-weapons', 'dualblades/0').setDepth(weapon.depth - .05);
      const parent = weapon.parentContainer;
      if (parent) parent.addAt(overlay.offhand, parent.getIndex(weapon));
    }
    overlay.offhand.cameraFilter = weapon.cameraFilter;
    paintBlade(overlay.offhand, body, pose.off, id, otherAngleAt(phase), scale);
  } else overlay.offhand?.setVisible(false);

  if (look.trailColor === undefined || phase < TRAIL_START || phase >= .86) {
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
  drawTrail(overlay.sweep, time => poseAt(time).main, angleAt, body, id, phase, scale, look.trailColor, tier);
  if (id === 'dualblades' && overlay.offhand) {
    drawTrail(overlay.sweep, time => poseAt(time).off, otherAngleAt, body, id, phase, scale, look.trailColor, tier);
  }
}

export function hideHeldWeapon(weapon: Image) {
  weapon.setVisible(false);
  const overlay = overlays.get(weapon);
  overlay?.sweep?.setVisible(false);
  overlay?.offhand?.setVisible(false);
}
