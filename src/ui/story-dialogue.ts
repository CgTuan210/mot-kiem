import Phaser from 'phaser';
import { H, W } from '../logic';
import { BOSS_ATLAS_KEY } from '../sprites';
import type { BossId } from '../types';

const FONT = 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif';

export class StoryDialogue {
  readonly container: Phaser.GameObjects.Container;
  private portrait: Phaser.GameObjects.Image;
  private heading: Phaser.GameObjects.Text;
  private line: Phaser.GameObjects.Text;
  private button: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.container = scene.add.container(0, 0).setDepth(93).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x0b131d, 0.62).setInteractive();
    const panel = scene.add.rectangle(W / 2, 346, 696, 139, 0x111b28, 1).setStrokeStyle(2, 0xbf9a68);
    const portraitBg = scene.add.rectangle(114, 346, 98, 98, 0x263344).setStrokeStyle(1, 0x526974);
    this.portrait = scene.add.image(114, 350, BOSS_ATLAS_KEY);
    this.heading = scene.add.text(181, 290, '', {
      fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#ffe1a8',
    });
    this.line = scene.add.text(181, 324, '', {
      fontFamily: FONT, fontSize: '16px', color: '#edf2f3', wordWrap: { width: 525 },
    });
    const buttonBg = scene.add.rectangle(642, 385, 171, 32, 0x314d60).setStrokeStyle(1, 0x85b3c0).setInteractive({ useHandCursor: true });
    this.button = scene.add.text(642, 385, '', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#e2f2fa',
    }).setOrigin(0.5);
    buttonBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.hide();
    });
    this.container.add([dim, panel, portraitBg, this.portrait, this.heading, this.line, buttonBg, this.button]);
  }

  show(boss: BossId, name: string, line: string, after: boolean) {
    this.portrait.setFrame(`boss_${boss}_${after ? 'stagger' : 'idle0'}`);
    const scale = 82 / Math.max(this.portrait.width, this.portrait.height);
    this.portrait.setScale(scale);
    this.heading.setText(name);
    this.line.setText(line);
    this.button.setText(after ? 'TIẾP TỤC  ›' : 'BẮT ĐẦU  ›');
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }
}
