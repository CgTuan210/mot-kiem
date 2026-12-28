import type Phaser from 'phaser';
import { H, W } from '../logic';
import { SPRITE_DENSITY } from '../pixel-buf';
import { ATLAS_KEY, BOSS_ATLAS_KEY, PLAYER_SCALE } from '../sprites';
import type { StoryEnding } from '../story-progress';
import type { SkinId } from '../types';

export class EndingVista {
  readonly container: Phaser.GameObjects.Container;
  private backdrop: Phaser.GameObjects.Image;
  private veil: Phaser.GameObjects.Rectangle;
  private glow: Phaser.GameObjects.Ellipse;
  private actors: Phaser.GameObjects.Sprite[];
  private ending: StoryEnding = 'crown';
  private elapsed = 0;

  constructor(scene: Phaser.Scene) {
    this.backdrop = scene.add.image(W / 2, H / 2, 'moon-shrine').setDisplaySize(W, H);
    this.veil = scene.add.rectangle(W / 2, H / 2, W, H, 0x142032, 0.35);
    this.glow = scene.add.ellipse(W / 2, 238, 112, 24, 0xefbf74, 0.3);
    this.actors = Array.from({ length: 3 }, () =>
      scene.add.sprite(W / 2, 240, ATLAS_KEY, 'p_knight_sword_idle0').setOrigin(0.5, 0.94).setScale(PLAYER_SCALE * 1.28));
    this.container = scene.add.container(0, 0, [this.backdrop, this.veil, this.glow, ...this.actors])
      .setDepth(92).setVisible(false);
  }

  resize(x: number, y: number, width: number, height: number) {
    this.backdrop.setPosition(x, y).setScale(Math.max(width / this.backdrop.width, height / this.backdrop.height));
    this.veil.setPosition(x, y).setSize(width, height);
  }

  show(ending: StoryEnding, skin: SkinId) {
    this.ending = ending;
    this.elapsed = 0;
    const skins: SkinId[] = ending === 'reunion' ? ['knight', 'rogue', 'ironclad'] : [skin];
    this.actors.forEach((actor, index) => {
      actor.setVisible(index < skins.length).clearTint().setAlpha(index === 0 ? 1 : 0.78);
      if (skins[index]) actor.setTexture(ATLAS_KEY, `p_${skins[index]}_sword_idle0`).setScale(PLAYER_SCALE * 1.28);
    });
    if (ending === 'hidden-knight' || ending === 'crown') {
      this.actors[1].setTexture(BOSS_ATLAS_KEY, 'boss_dark_lord_idle0').setScale(1.36 / SPRITE_DENSITY).setVisible(true);
    } else if (ending === 'hidden-rogue') {
      this.actors[1].setTexture(BOSS_ATLAS_KEY, 'boss_sword_spirit_idle0').setScale(1.5 / SPRITE_DENSITY).setVisible(true);
    }
    this.glow.setFillStyle(ending === 'crown' ? 0x9e69c4 : 0xefbf74);
    this.container.setVisible(true);
    this.update(0);
  }

  update(dt: number) {
    if (!this.container.visible) return;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / 2.2);
    const reunion = this.ending === 'reunion';
    this.glow.setScale(0.83 + Math.sin(this.elapsed * 2.6) * 0.12 + t * 0.18).setAlpha(0.18 + t * 0.23);
    this.actors.forEach((actor, index) => {
      if (!actor.visible) return;
      if (reunion) {
        const offset = [0, -108, 108][index];
        actor.setPosition(W / 2 + offset * (1 - t), 241 - Math.sin(t * Math.PI) * 18);
        actor.setAlpha(index === 0 ? 1 : (1 - t) * 0.78);
      } else {
        const departure = this.ending === 'hidden-rogue' ? t * 84 : 0;
        actor.setPosition(W / 2 + (this.actors[1].visible ? (index === 0 ? -54 : 54) : 0) + departure, 241);
        if (this.ending === 'sword') actor.setAlpha(1 - 0.84 * t);
        if (this.ending === 'crown' && index === 1) actor.setAlpha(0.8 - 0.63 * t);
        if (this.ending === 'hidden-ironclad') actor.setTint(stoneTint(t));
      }
    });
  }

  hide() { this.container.setVisible(false); }
}

const stoneTint = (t: number) => {
  const shade = Math.round(255 - 111 * t);
  return shade * 0x010101;
};
