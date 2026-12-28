import type Phaser from 'phaser';
import { AUDIO_CHANNELS, AUDIO_LABELS } from '../audio-settings';
import { H, W } from '../logic';
import type { Sfx } from '../sfx';
import { GAME_FONT as FONT } from './typeface';

export class AudioMixer {
  readonly container: Phaser.GameObjects.Container;
  private values: Phaser.GameObjects.Text[] = [];

  constructor(scene: Phaser.Scene, private audio: Sfx) {
    this.container = scene.add.container(0, 0).setDepth(89).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x05080f, 0.82).setInteractive();
    const panel = scene.add.rectangle(W / 2, 226, 540, 344, 0x101b25).setStrokeStyle(2, 0xb99a65);
    const title = scene.add.text(164, 76, 'ÂM THANH', { fontFamily: FONT, fontSize: '29px', color: '#ffe2a8' });
    const button = (x: number, y: number, label: string, action: () => void) => {
      const bg = scene.add.rectangle(x, y, 50, 31, 0x213744).setStrokeStyle(1, 0x87aaa8).setInteractive({ useHandCursor: true });
      const text = scene.add.text(x, y, label, { fontFamily: FONT, fontSize: '21px', color: '#e6eae2' }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        action();
      });
      this.container.add([bg, text]);
    };
    this.container.add([dim, panel, title]);
    for (const [i, channel] of AUDIO_CHANNELS.entries()) {
      const y = 135 + i * 45;
      const name = scene.add.text(165, y, AUDIO_LABELS[channel], { fontFamily: FONT, fontSize: '21px', color: '#e6eae2' }).setOrigin(0, 0.5);
      const value = scene.add.text(542, y, '', { fontFamily: FONT, fontSize: '19px', color: '#ffe2a8' }).setOrigin(0.5);
      this.values.push(value);
      this.container.add([name, value]);
      for (const direction of [-1, 1]) {
        button(542 + direction * 65, y, direction === -1 ? '−' : '+', () => {
          audio.setLevel(channel, Math.round((audio.getAudioLevels()[channel] + direction * 0.1) * 100) / 100);
          audio.uiClick();
          this.refresh();
        });
      }
    }
    button(608, 76, '×', () => this.hide());
  }

  private refresh() {
    const levels = this.audio.getAudioLevels();
    for (const [i, key] of AUDIO_CHANNELS.entries()) this.values[i].setText(`${Math.round(levels[key] * 100)}%`);
  }

  show() { this.refresh(); this.container.setVisible(true); }
  hide() { this.container.setVisible(false); }
  get visible() { return this.container.visible; }
}
