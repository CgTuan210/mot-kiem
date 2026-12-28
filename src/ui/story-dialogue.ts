import Phaser from 'phaser';
import { BLIP_VOICES, type BlipVoice } from '../audio-settings';
import { H, W } from '../logic';
import { BOSS_ATLAS_KEY } from '../sprites';
import type { BossId } from '../types';
import { GAME_FONT as FONT } from './typeface';

export interface DialogueOption {
  label: string;
  choose: () => void;
}
export interface DialoguePage {
  name: string;
  line: string;
  voice?: BlipVoice;
  portrait?: { texture: string; frame: string; subdued?: boolean };
  choices?: DialogueOption[];
}
interface Blips {
  dialogueBlip: (id: BlipVoice) => void;
  stopDialogue: () => void;
}

const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('vi', { granularity: 'grapheme' }) : null;

export function dialogueClusters(text: string): string[] {
  return graphemes
    ? Array.from(graphemes.segment(text), (part) => part.segment)
    : Array.from(text.normalize('NFC'));
}

export class StoryDialogue {
  readonly container: Phaser.GameObjects.Container;
  private portrait: Phaser.GameObjects.Image;
  private portraitBg: Phaser.GameObjects.Rectangle;
  private heading: Phaser.GameObjects.Text;
  private line: Phaser.GameObjects.Text;
  private button: Phaser.GameObjects.Text;
  private buttonBg: Phaser.GameObjects.Rectangle;
  private picks: { bg: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text }[];
  private pages: readonly DialoguePage[] = [];
  private page = 0;
  private text: string[] = [];
  private shown = 0;
  private budget = 0;
  private glyphs = 0;
  private finish?: () => void;

  constructor(scene: Phaser.Scene, private audio: Blips) {
    this.container = scene.add.container(0, 0).setDepth(93).setVisible(false);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x0b131d, 0.5).setInteractive();
    const panel = scene.add.rectangle(W / 2, 361, 708, 145, 0x111b28, 1).setStrokeStyle(2, 0xbf9a68);
    this.portraitBg = scene.add.rectangle(109, 354, 88, 88, 0x263344).setStrokeStyle(1, 0x526974);
    this.portrait = scene.add.image(109, 356, BOSS_ATLAS_KEY);
    this.heading = scene.add.text(168, 296, '', { fontFamily: FONT, fontSize: '22px', color: '#ffe1a8' });
    this.line = scene.add.text(168, 326, '', {
      fontFamily: FONT, fontSize: '21px', color: '#edf2f3', wordWrap: { width: 548 },
    });
    this.buttonBg = scene.add.rectangle(642, 410, 171, 31, 0x314d60).setStrokeStyle(1, 0x85b3c0).setInteractive({ useHandCursor: true });
    this.button = scene.add.text(642, 410, '', {
      fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#e2f2fa',
    }).setOrigin(0.5);
    this.buttonBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      p.event.stopPropagation();
      this.advance();
    });
    this.container.add([dim, panel, this.portraitBg, this.portrait, this.heading, this.line, this.buttonBg, this.button]);
    this.picks = Array.from({ length: 3 }, (_, i) => {
      const x = 176 + i * 224;
      const bg = scene.add.rectangle(x, 410, 214, 30, 0x293a42).setStrokeStyle(1, 0xadc2a4).setInteractive({ useHandCursor: true });
      const label = scene.add.text(x, 410, '', { fontFamily: FONT, fontSize: '16px', color: '#f5e3bc' }).setOrigin(0.5);
      bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
        p.event.stopPropagation();
        this.choose(i);
      });
      this.container.add([bg, label]);
      return { bg, label };
    });
  }

  open(pages: readonly DialoguePage[], finish?: () => void) {
    if (pages.length === 0) return;
    this.pages = pages;
    this.page = 0;
    this.finish = finish;
    this.container.setVisible(true);
    this.loadPage();
  }

  show(boss: BossId, name: string, line: string, after: boolean) {
    this.open([{ name, line, portrait: { texture: BOSS_ATLAS_KEY, frame: `boss_${boss}_${after ? 'stagger' : 'idle0'}`, subdued: after } }]);
  }

  private loadPage() {
    this.audio.stopDialogue();
    const page = this.pages[this.page];
    this.text = dialogueClusters(page.line);
    this.shown = 0;
    this.budget = 0;
    this.glyphs = 0;
    this.heading.setText(page.name);
    this.line.setText('');
    const art = page.portrait;
    this.portraitBg.setVisible(Boolean(art));
    this.portrait.setVisible(Boolean(art));
    if (art) {
      this.portrait.setTexture(art.texture, art.frame);
      this.portrait.setScale(78 / Math.max(this.portrait.width, this.portrait.height)).setAlpha(art.subdued ? 0.72 : 1);
    }
    this.heading.setX(art ? 168 : 69);
    this.line.setX(art ? 168 : 69).setWordWrapWidth(art ? 548 : 658);
    this.updateOptions();
  }

  update(dt: number) {
    if (!this.visible || this.shown >= this.text.length) return;
    const voice = this.pages[this.page].voice ?? 'default';
    this.budget += Math.min(dt, 0.1);
    let sound = false, changed = false;
    while (this.budget >= 0 && this.shown < this.text.length) {
      const glyph = this.text[this.shown++];
      changed = true;
      if (/[.!?…]/u.test(glyph)) {
        this.budget -= 0.165;
        this.audio.stopDialogue();
      } else if (/[,;:]/u.test(glyph)) {
        this.budget -= 0.086;
        this.audio.stopDialogue();
      } else {
        this.budget -= BLIP_VOICES[voice][3] / 1000;
        if (/[\p{L}\p{N}]/u.test(glyph)) sound ||= (++this.glyphs % 2) === 1;
      }
    }
    if (changed) this.line.setText(this.text.slice(0, this.shown).join(''));
    if (sound && this.shown < this.text.length) this.audio.dialogueBlip(voice);
    if (this.shown === this.text.length) this.updateOptions();
  }

  advance() {
    if (!this.visible) return;
    if (this.shown < this.text.length) {
      this.audio.stopDialogue();
      this.shown = this.text.length;
      this.line.setText(this.text.join(''));
      this.updateOptions();
    } else if (!this.pages[this.page].choices?.length) {
      if (this.page + 1 < this.pages.length) {
        this.page++;
        this.loadPage();
      } else {
        const finish = this.finish;
        this.hide();
        finish?.();
      }
    }
  }

  choose(index: number) {
    if (!this.visible || this.shown < this.text.length) return;
    const choice = this.pages[this.page].choices?.[index];
    if (!choice) return;
    this.hide();
    choice.choose();
  }

  private updateOptions() {
    const typing = this.shown < this.text.length;
    const options = typing ? [] : this.pages[this.page].choices ?? [];
    this.buttonBg.setVisible(options.length === 0);
    this.button.setVisible(options.length === 0).setText(typing ? 'HIỆN HẾT' : 'TIẾP TỤC ›');
    for (const [i, pick] of this.picks.entries()) {
      const item = options[i];
      pick.bg.setVisible(Boolean(item));
      pick.label.setVisible(Boolean(item)).setText(item ? `${i + 1}. ${item.label}` : '');
    }
  }

  hide() {
    this.audio.stopDialogue();
    this.container.setVisible(false);
    this.finish = undefined;
  }

  get visible(): boolean {
    return this.container.visible;
  }
}
