import Phaser from 'phaser';
import type { BoonDef } from '../boons';
import { H, W } from '../logic';
import type { BoonId } from '../types';

const FONT = 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif';

export class BoonModal {
  readonly container: Phaser.GameObjects.Container;
  private cards: {
    bg: Phaser.GameObjects.Rectangle;
    title: Phaser.GameObjects.Text;
    desc: Phaser.GameObjects.Text;
    pickTag: Phaser.GameObjects.Text;
    id: BoonId | null;
  }[] = [];

  constructor(scene: Phaser.Scene, onPick: (id: BoonId) => void) {
    this.container = scene.add.container(0, 0).setDepth(88).setScrollFactor(0).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W + 40, H + 40, 0x05080f, 0.78).setInteractive();
    const heading = scene.add
      .text(W / 2, 92, 'CHỌN CƯỜNG HÓA TẠM THỜI', {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#090912',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    const sub = scene.add
      .text(W / 2, 118, 'Hiệu lực trong lần chạy hiện tại — không ảnh hưởng nâng cấp vĩnh viễn', {
        fontFamily: FONT,
        fontSize: '11px',
        color: '#cfd6e6',
      })
      .setOrigin(0.5);

    this.container.add([dim, heading, sub]);

    for (let i = 0; i < 3; i++) {
      const cx = 178 + i * 222;
      const cy = 248;
      const bg = scene.add
        .rectangle(cx, cy, 198, 206, 0x0e1824, 0.97)
        .setStrokeStyle(2.5, 0xc29b65, 1)
        .setInteractive({ useHandCursor: true });
      const title = scene.add
        .text(cx, cy - 58, '', {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffe066',
          align: 'center',
          wordWrap: { width: 174 },
        })
        .setOrigin(0.5);
      const desc = scene.add
        .text(cx, cy + 8, '', {
          fontFamily: FONT,
          fontSize: '11px',
          color: '#dce7f2',
          align: 'center',
          wordWrap: { width: 170 },
        })
        .setOrigin(0.5)
        .setLineSpacing(4);
      const pickTag = scene.add
        .text(cx, cy + 74, 'CHỌN', {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#1c1712',
          backgroundColor: '#d3aa71',
          padding: { x: 18, y: 5 },
        })
        .setOrigin(0.5);

      const idx = i;
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        const id = this.cards[idx].id;
        if (id) onPick(id);
      });
      this.cards.push({ bg, title, desc, pickTag, id: null });
      this.container.add([bg, title, desc, pickTag]);
    }
  }

  show(choices: BoonDef[]) {
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      const def = choices[i];
      if (!def) {
        c.id = null;
        c.bg.setVisible(false);
        c.title.setVisible(false);
        c.desc.setVisible(false);
        c.pickTag.setVisible(false);
      } else {
        c.id = def.id;
        c.bg.setVisible(true).setStrokeStyle(2.5, def.accentNum, 1);
        c.title.setVisible(true).setText(def.name).setColor(def.accentHex);
        c.desc.setVisible(true).setText(def.desc);
        c.pickTag.setVisible(true);
      }
    }
    this.container.setVisible(true);
  }

  hide() {
    this.container.setVisible(false);
  }

  get visible(): boolean {
    return this.container.visible;
  }
}
