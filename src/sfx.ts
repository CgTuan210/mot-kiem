import type { SlashKind } from './logic';

export class Sfx {
  private ctx: AudioContext | null = null;
  private inputNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlockedSilent = false;
  private listenersBound = false;
  public muted = false;

  private bindUnlockListeners() {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;
    const onGesture = () => this.unlock();
    window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.unlock();
      } else {
        this.suspend();
      }
    });
    window.addEventListener('pageshow', () => this.unlock());
    window.addEventListener('pagehide', () => this.suspend());
  }

  init() {
    this.bindUnlockListeners();
  }

  unlock() {
    if (typeof window === 'undefined') return;
    this.bindUnlockListeners();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        // Shared compressor -> master gain prevents clipping on layered iPhone speaker impacts
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(6, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
        comp.release.setValueAtTime(0.16, this.ctx.currentTime);

        const masterGain = this.ctx.createGain();
        masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
        comp.connect(masterGain).connect(this.ctx.destination);
        this.inputNode = comp;

        this.createNoiseBuffer();
      } catch {
        this.ctx = null;
        this.inputNode = null;
        return;
      }
    }

    // Handle both 'suspended' and iOS WebKit's 'interrupted' state
    const state = this.ctx.state as string;
    if (state !== 'running') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.unlockedSilent && this.ctx) {
      try {
        const silentBuf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const src = this.ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(this.ctx.destination);
        src.onended = () => {
          try {
            src.disconnect();
          } catch {
            /* ignore */
          }
        };
        src.start(0);
        this.unlockedSilent = true;
      } catch {
        /* ignore */
      }
    }
  }

  suspend() {
    if (!this.ctx) return;
    const state = this.ctx.state as string;
    if (state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private getDest(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.inputNode || this.ctx.state !== 'running') return null;
    return { ctx: this.ctx, out: this.inputNode };
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private noise(dur: number, freqStart: number, freqEnd: number, gainPeak: number, q = 1.2) {
    const d = this.getDest();
    if (!d || !this.noiseBuffer) return;
    const { ctx, out } = d;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, t);
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter).connect(g).connect(out);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private tone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    dur: number,
    gainPeak: number,
    delay = 0
  ) {
    const d = this.getDest();
    if (!d) return;
    const { ctx, out } = d;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(g).connect(out);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        /* ignore */
      }
    };
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  slash(stage: number, kind: SlashKind) {
    const s = Math.max(1, Math.min(5, stage));
    const heavy = kind === 'big' || kind === 'parry';
    const baseFreq = heavy ? 1900 : 1500 - s * 110;
    this.noise(heavy ? 0.18 : 0.1 + s * 0.012, baseFreq, 240 + s * 20, heavy ? 0.24 : 0.14 + s * 0.02, 1.4);
    if (s >= 3 || heavy) {
      this.tone('sawtooth', 160 + s * 12, 48, heavy ? 0.22 : 0.12, heavy ? 0.14 : 0.06 + s * 0.01);
    }
    if (heavy) {
      this.tone('triangle', 1480, 620, 0.16, 0.12, 0.01);
    }
  }

  hit(stage: number, kind: SlashKind) {
    const s = Math.max(1, Math.min(5, stage));
    const mult = kind === 'big' ? 1.45 : kind === 'parry' ? 1.6 : 1;
    this.noise(0.055 + s * 0.012, 2200 - s * 140, 320, Math.min(0.32, (0.12 + s * 0.032) * mult), 0.9);
    this.tone('sine', (130 - s * 8) * (kind === 'big' ? 0.9 : 1), 36, 0.08 + s * 0.026, Math.min(0.42, (0.15 + s * 0.045) * mult));
    if (s >= 2 || kind !== 'normal') {
      this.tone('square', 420 + s * 95, 190, 0.09 + s * 0.018, 0.04 + s * 0.012, 0.005);
    }
    if (s >= 4 || kind === 'big') {
      this.tone('sawtooth', 98, 28, 0.22, 0.16);
    }
  }

  block() {
    this.noise(0.06, 1400, 420, 0.16, 2.0);
    this.tone('triangle', 520, 210, 0.09, 0.16);
    this.tone('sine', 150, 65, 0.09, 0.18);
  }

  perfectBlock() {
    this.noise(0.075, 4200, 1200, 0.22, 2.8);
    this.tone('sine', 180, 42, 0.22, 0.34);
    this.tone('triangle', 1180, 1140, 0.42, 0.18);
    this.tone('sine', 2360, 2290, 0.38, 0.13);
    this.tone('square', 1770, 1690, 0.18, 0.06, 0.005);
    this.tone('sine', 3120, 2980, 0.26, 0.08, 0.01);
  }

  parryRiposte() {
    this.noise(0.22, 2800, 260, 0.28, 1.1);
    this.tone('sine', 140, 30, 0.32, 0.4);
    this.tone('sawtooth', 260, 58, 0.26, 0.18);
    this.tone('triangle', 1640, 880, 0.25, 0.14, 0.02);
  }

  perfectDodge() {
    this.noise(0.11, 2600, 900, 0.14, 3.0);
    this.tone('sine', 880, 1320, 0.16, 0.1);
    this.tone('triangle', 1320, 1760, 0.18, 0.07, 0.04);
  }

  guardBreak() {
    this.noise(0.2, 1800, 220, 0.26, 0.8);
    this.tone('sawtooth', 320, 85, 0.26, 0.18);
    this.tone('square', 640, 140, 0.18, 0.12, 0.03);
  }

  hurt() {
    this.noise(0.12, 600, 140, 0.22, 0.7);
    this.tone('sawtooth', 120, 40, 0.18, 0.24);
  }

  slam(stage: number) {
    const s = Math.max(1, Math.min(5, stage));
    this.noise(0.2, 460, 90, 0.2 + s * 0.025, 0.6);
    this.tone('sine', 110 + s * 5, 28, 0.28, 0.32);
  }

  glint() {
    this.tone('sine', 1820, 2480, 0.1, 0.1);
    this.tone('triangle', 2740, 3220, 0.09, 0.06, 0.015);
  }

  stageClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone('triangle', f, f * 1.01, 0.34, 0.14, idx * 0.085);
      this.tone('sine', f * 2, f * 2, 0.24, 0.05, idx * 0.085);
    });
  }

  won() {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this.tone('triangle', f, f * 1.005, 0.45, 0.15, idx * 0.095);
      this.tone('sine', f * 1.5, f * 1.5, 0.32, 0.06, idx * 0.095);
    });
  }
}
