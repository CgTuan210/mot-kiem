/// <reference types="vite/client" />
import Phaser from 'phaser';

type Point = [number, number];
type Actor = 'knight' | 'rust_knight';
type Layer = { origin: Point; size: Point };
type RigData = { body: Layer; weapon: Layer; mount: Point };
type Pose = {
  face: -1 | 1;
  angle: number;
  weaponAngle: number;
  scaleX: number;
  scaleY: number;
  flash: boolean;
};

const MANIFEST = 'art-pilot-manifest';
const ACTORS: Actor[] = ['knight', 'rust_knight'];
const bodyKey = (actor: Actor) => `art-pilot-${actor}`;
const weaponKey = (actor: Actor) => `art-pilot-${actor}-weapon`;

export function preloadArtPilot(scene: Phaser.Scene) {
  const requested = new URLSearchParams(window.location.search).get('art');
  if (requested !== 'pilot' && (requested === 'legacy' || import.meta.env.VITE_ART_PILOT !== '1')) return;
  const base = new URL('art/pilot/', document.baseURI);
  scene.load.json(MANIFEST, new URL('manifest.json', base).href);
  for (const actor of ACTORS) {
    scene.load.image(bodyKey(actor), new URL(`${actor}.png`, base).href);
    scene.load.image(weaponKey(actor), new URL(`${actor}-weapon.png`, base).href);
  }
}

function point(value: unknown): value is Point {
  return Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
}

function validLayer(layer: Layer | undefined): layer is Layer {
  return Boolean(layer && point(layer.origin) && point(layer.size) && layer.size.every((n) => n > 0));
}

export class ArtPilotRig {
  private hand: Phaser.GameObjects.Image;

  static load(scene: Phaser.Scene, actor: Actor, depth: number): ArtPilotRig | undefined {
    const manifest = scene.cache.json.get(MANIFEST);
    const data = manifest?.actors?.[actor] as RigData | undefined;
    if (manifest?.version !== 1 || manifest.density !== 2 || !data ||
        !point(data.mount) || !validLayer(data.body) || !validLayer(data.weapon) ||
        !scene.textures.exists(bodyKey(actor)) || !scene.textures.exists(weaponKey(actor))) return;
    scene.textures.get(bodyKey(actor)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    scene.textures.get(weaponKey(actor)).setFilter(Phaser.Textures.FilterMode.NEAREST);
    return new ArtPilotRig(scene, actor, manifest.density, data, depth);
  }

  private constructor(
    scene: Phaser.Scene,
    private actor: Actor,
    private density: number,
    private data: RigData,
    depth: number,
  ) {
    const { origin, size } = data.weapon;
    this.hand = scene.add.image(0, 0, weaponKey(actor)).setDepth(depth).setVisible(false)
      .setOrigin(origin[0] / size[0], origin[1] / size[1]);
  }

  hide() {
    this.hand.setVisible(false);
  }

  apply(body: Phaser.GameObjects.Sprite, pose: Pose) {
    if (body.texture.key !== bodyKey(this.actor)) {
      const { origin, size } = this.data.body;
      body.setTexture(bodyKey(this.actor)).setOrigin(origin[0] / size[0], origin[1] / size[1]);
    }
    body.setFlipX(pose.face === -1)
      .setScale(pose.scaleX / this.density, pose.scaleY / this.density)
      .setAngle(pose.angle);

    // Rotate the hand position about the same planted origin as the body.
    const [mx, my] = this.data.mount;
    const x = mx * pose.scaleX * pose.face;
    const y = my * pose.scaleY;
    const sin = Math.sin(body.rotation);
    const cos = Math.cos(body.rotation);
    this.hand
      .setPosition(body.x + x * cos - y * sin, body.y + x * sin + y * cos)
      .setFlipX(pose.face === -1)
      .setScale(body.scaleX, body.scaleY)
      .setAngle(pose.angle + pose.weaponAngle * pose.face)
      .setVisible(body.visible)
      .setAlpha(body.alpha);

    if (pose.flash) {
      body.setTintFill(0xffffff);
      this.hand.setTintFill(0xffffff);
    } else {
      body.clearTint();
      this.hand.clearTint();
    }
  }
}

export function swingAngle(elapsed: number, finish = 64) {
  if (elapsed < 0 || elapsed > 0.22) return 0;
  if (elapsed < 0.04) return -52 * (elapsed / 0.04);
  if (elapsed < 0.11) return -52 + (finish + 52) * ((elapsed - 0.04) / 0.07);
  return finish * (1 - (elapsed - 0.11) / 0.11);
}
