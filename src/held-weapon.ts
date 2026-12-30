import type Phaser from 'phaser';
import { applyCharacterFrame, characterFrameHeight, heroFrame, weaponPoseProfiles } from './character-frames';
import { TRAIL_END, TRAIL_START, type FigureMotion } from './figure-motion';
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

interface WeaponLayers {
  sweep?: Graphics;
  offhand?: Image;
  hands?: [Image, Image];
}

const overlays = new WeakMap<Image, WeaponLayers>();
const degrees = 180 / Math.PI;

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

function bladeScale(body: Body, height: number, weapon: WeaponId) {
  return Math.sqrt(body.scaleX * body.scaleY) * height / weaponPixels.displayUnits[weapon];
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
  const back = Math.max(TRAIL_START, front - (.17 + tier * .018));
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
    const current = { outer: point(1.01), inner: point(1 - weight * (.15 + tier * .026)) };
    if (previous) {
      gfx.fillStyle(color, alpha * weight * .43)
        .fillPoints([previous.inner, current.inner, current.outer, previous.outer], true);
      gfx.lineStyle(1.5, 0xfff1cb, alpha * weight * .74)
        .lineBetween(previous.outer.x, previous.outer.y, current.outer.x, current.outer.y);
    }
    previous = current;
  }
}

function layerWeapon(weapon: Image, body: Body, behind: boolean) {
  const parent = weapon.parentContainer;
  if (!parent || parent !== body.parentContainer) {
    weapon.setDepth(body.depth + (behind ? -.05 : .30));
    return;
  }
  const weaponOnTop = parent.getIndex(weapon) > parent.getIndex(body);
  if (behind && weaponOnTop) parent.moveBelow(weapon, body);
  else if (!behind && !weaponOnTop) parent.moveAbove(weapon, body);
}

function paintGrip(
  image: Image, body: Body, weapon: Image, skin: SkinId, far: boolean, socket: Point,
  angle: number, scale: number,
) {
  const frame = `grip/${skin}/${far ? 1 : 0}/${bladeFrame(facingAngle(body, angle))}`;
  if (image.frame.name !== frame) image.setTexture('forged-weapons', frame).setOrigin(.5, .5);
  const pivot = projectSocket(body, socket);
  image.cameraFilter = weapon.cameraFilter;
  image.setPosition(Math.round(pivot.x), Math.round(pivot.y)).setScale(scale).setAlpha(body.alpha).setVisible(true);
  const parent = image.parentContainer;
  if (parent && parent === weapon.parentContainer && parent === body.parentContainer) {
    const top = parent.getIndex(weapon) > parent.getIndex(body) ? weapon : body;
    if (parent.getIndex(image) < parent.getIndex(top)) parent.moveAbove(image, top);
  }
}

export function placeHeldWeapon(weapon: Image, body: Body, skin: SkinId, id: WeaponId, look: FigureLook = {}) {
  if (!body.visible) {
    hideHeldWeapon(weapon);
    return;
  }
  let overlay = overlays.get(weapon);
  if (!overlay) {
    const state: WeaponLayers = {};
    overlays.set(weapon, state);
    weapon.once('destroy', () => {
      state.sweep?.destroy();
      state.offhand?.destroy();
      state.hands?.forEach(hand => hand.destroy());
    });
    overlay = state;
  }

  const motion = look.motion ?? 'idle';
  const phase = look.phase ?? 0;
  const face = body.flipX ? -1 : 1;
  const profile = weaponPoseProfiles[id];
  const dual = profile === 'dual';
  const twoHands = profile === 'heavy' || profile === 'pole';
  const poseAt = (time: number) => heroFrame(skin, id, face, motion, time);
  const pose = poseAt(phase);
  const ratio = characterFrameHeight(body, pose.id) / pose.height;
  applyCharacterFrame(body, pose.id, pose.key);
  if (ratio !== 1) body.setScale(body.scaleX * ratio, body.scaleY * ratio);
  const scale = bladeScale(body, pose.height, id);
  const raisedBehind = pose.angle < -103 && profile !== 'dual';
  layerWeapon(weapon, body, raisedBehind);
  paintBlade(weapon, body, pose.main, id, pose.angle, scale);

  if (dual) {
    if (!overlay.offhand) {
      overlay.offhand = body.scene.add.image(0, 0, 'forged-weapons', 'dualblades/0').setDepth(weapon.depth - .01);
      const parent = weapon.parentContainer;
      if (parent) parent.addAt(overlay.offhand, parent.getIndex(weapon));
    }
    overlay.offhand.cameraFilter = weapon.cameraFilter;
    paintBlade(overlay.offhand, body, pose.off, id, pose.offAngle, scale);
  } else overlay.offhand?.setVisible(false);

  if (!overlay.hands) {
    const makeHand = () => body.scene.add.image(0, 0, 'forged-weapons', `grip/${skin}/0/0`)
      .setDepth(body.depth + .5).setVisible(false);
    overlay.hands = [makeHand(), makeHand()];
    const parent = body.parentContainer;
    if (parent) for (const hand of overlay.hands) parent.addAt(hand, parent.getIndex(body) + 1);
  }
  const handScale = Math.sqrt(body.scaleX * body.scaleY);
  paintGrip(overlay.hands[0], body, weapon, skin, face < 0, pose.main, pose.angle, handScale);
  if (twoHands || dual) {
    paintGrip(overlay.hands[1], body, dual ? overlay.offhand! : weapon, skin, face > 0, pose.off,
      dual ? pose.offAngle : pose.angle, handScale);
  } else overlay.hands[1].setVisible(false);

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
  drawTrail(overlay.sweep, time => poseAt(time).main, time => poseAt(time).angle, body, id, phase, scale, look.trailColor, tier);
  if (id === 'dualblades' && overlay.offhand) {
    drawTrail(overlay.sweep, time => poseAt(time).off, time => poseAt(time).offAngle, body, id, phase, scale, look.trailColor, tier);
  }
}

export function hideHeldWeapon(weapon: Image) {
  weapon.setVisible(false);
  const overlay = overlays.get(weapon);
  overlay?.sweep?.setVisible(false);
  overlay?.offhand?.setVisible(false);
  overlay?.hands?.forEach(hand => hand.setVisible(false));
}
