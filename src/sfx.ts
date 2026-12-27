import type { RuneId, SlashKind, WeaponId } from './types';

export class Sfx {
  private ctx: AudioContext | null = null;
  private inputNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private unlockedSilent = false;
  private listenersBound = false;
  private resumeAttempt: object | null = null;
  public muted = false;

  private bindUnlockListeners() {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;
    const onGesture = () => this.unlock();
    window.addEventListener('touchend', onGesture, { capture: true, passive: true });
    window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onGesture, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.suspend();
    });
    window.addEventListener('pagehide', () => void this.suspend());
  }

  init() {
    this.bindUnlockListeners();
  }

  unlock() {
    if (typeof window === 'undefined' || document.hidden) return;
    this.bindUnlockListeners();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx || this.ctx.state === 'closed') {
      this.inputNode = null;
      this.noiseBuffer = null;
      this.unlockedSilent = false;
      this.resumeAttempt = null;
      try {
        this.ctx = new AudioCtx();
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
        const incomplete = this.ctx;
        this.ctx = null;
        this.inputNode = null;
        if (incomplete && incomplete.state !== 'closed') void this.close(incomplete);
        return;
      }
    }

    if (this.ctx.state !== 'running' && !this.resumeAttempt) {
      void this.resume(this.ctx);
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

  private async resume(ctx: AudioContext) {
    const attempt = {};
    this.resumeAttempt = attempt;
    try {
      await ctx.resume();
    } catch {
      // WebKit may reject while the device is interrupted. Retry on the next gesture.
    } finally {
      if (this.resumeAttempt === attempt) this.resumeAttempt = null;
    }
  }

  private async close(ctx: AudioContext) {
    try {
      await ctx.close();
    } catch {
      // The system may already have released the audio device.
    }
  }

  private async suspend() {
    const ctx = this.ctx;
    const pending = this.resumeAttempt;
    this.resumeAttempt = null;
    if (!ctx || ctx.state === 'closed' || (!pending && ctx.state !== 'running')) return;
    try {
      await ctx.suspend();
    } catch {
      // The system may suspend first when moving the app to the background.
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private getDest(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.inputNode || this.ctx.state !== 'running' || document.hidden) return null;
    return { ctx: this.ctx, out: this.inputNode };
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  private noise(dur: number, fStart: number, fEnd: number, peak: number, q = 1.2, delay = 0) {
    const d = this.getDest();
    if (!d || !this.noiseBuffer) return;
    try {
      const { ctx, out } = d;
      const safeDur = Math.max(0.025, dur);
      const t = ctx.currentTime + Math.max(0, delay);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(q, t);
      filter.frequency.setValueAtTime(Math.max(60, fStart), t);
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), t + safeDur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.002, peak), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + safeDur);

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
      src.stop(t + safeDur + 0.02);
    } catch {
      /* ignore transient iOS WebAudio interruption errors */
    }
  }

  private tone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    dur: number,
    peak: number,
    delay = 0
  ) {
    const d = this.getDest();
    if (!d) return;
    try {
      const { ctx, out } = d;
      const safeDur = Math.max(0.02, dur);
      const t = ctx.currentTime + Math.max(0, delay);
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, fStart), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + safeDur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.002, peak), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + safeDur);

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
      osc.stop(t + safeDur + 0.03);
    } catch {
      /* ignore transient iOS WebAudio interruption errors */
    }
  }

  slash(weapon: WeaponId, kind: SlashKind) {
    if (weapon === 'greatsword') {
      this.noise(0.22, 920, 140, 0.24, 0.9);
      this.tone('sawtooth', 140, 42, 0.2, 0.14);
    } else if (weapon === 'dualblades') {
      this.noise(0.075, 2900, 900, 0.16, 2.2);
      if (kind === 'combo3') this.noise(0.075, 3200, 1100, 0.16, 2.2, 0.045);
    } else {
      this.noise(0.13, 1700, 320, 0.18, 1.4);
      if (kind === 'combo3') this.tone('triangle', 680, 260, 0.11, 0.08);
    }
  }

  hit(weapon: WeaponId, kind: SlashKind) {
    const heavy = kind === 'combo3' || kind === 'parryCounter' || kind === 'ulti';
    if (weapon === 'greatsword') {
      this.noise(0.14, 1100, 160, heavy ? 0.34 : 0.25, 0.7);
      this.tone('sine', 110, 28, heavy ? 0.28 : 0.19, heavy ? 0.42 : 0.32);
      this.tone('square', 220, 82, 0.12, 0.09);
    } else if (weapon === 'dualblades') {
      this.noise(0.05, 2800, 750, 0.16, 1.6);
      this.tone('sine', 240, 78, 0.07, 0.16);
    } else {
      this.noise(0.08, 1900, 340, heavy ? 0.26 : 0.19, 1.0);
      this.tone('sine', 145, 42, 0.12, heavy ? 0.3 : 0.22);
      this.tone('square', 520, 190, 0.08, 0.05);
    }
  }

  ulti(weapon: WeaponId) {
    if (weapon === 'sword') {
      this.noise(0.24, 2400, 420, 0.26, 1.2);
      this.tone('triangle', 880, 440, 0.32, 0.18);
      this.tone('sine', 180, 52, 0.24, 0.28);
    } else if (weapon === 'greatsword') {
      this.noise(0.32, 520, 75, 0.34, 0.6);
      this.tone('sine', 105, 24, 0.42, 0.45);
      this.tone('sawtooth', 90, 30, 0.32, 0.18);
    } else {
      this.noise(0.08, 3400, 1000, 0.22, 2.0, 0);
      this.noise(0.08, 3600, 1100, 0.22, 2.0, 0.075);
      this.noise(0.11, 3900, 1200, 0.26, 2.0, 0.15);
      this.tone('triangle', 1200, 620, 0.2, 0.12, 0.14);
    }
  }

  block() {
    this.noise(0.06, 1400, 420, 0.16, 2.0);
    this.tone('triangle', 520, 210, 0.09, 0.16);
    this.tone('sine', 150, 65, 0.09, 0.18);
  }

  parry() {
    this.noise(0.075, 4200, 1200, 0.24, 2.8);
    this.tone('sine', 180, 42, 0.22, 0.34);
    this.tone('triangle', 1180, 1140, 0.42, 0.2);
    this.tone('sine', 2360, 2290, 0.38, 0.14);
    this.tone('sine', 3120, 2980, 0.26, 0.08, 0.01);
  }

  parryCounter() {
    this.noise(0.2, 2600, 280, 0.28, 1.1);
    this.tone('sine', 140, 30, 0.28, 0.38);
    this.tone('triangle', 1560, 740, 0.24, 0.15);
  }

  perfectDodge() {
    this.noise(0.11, 2600, 900, 0.14, 3.0);
    this.tone('sine', 880, 1320, 0.16, 0.1);
  }

  guardBreak() {
    this.noise(0.2, 1800, 220, 0.26, 0.8);
    this.tone('sawtooth', 320, 85, 0.26, 0.18);
  }

  hurt() {
    this.noise(0.12, 600, 140, 0.22, 0.7);
    this.tone('sawtooth', 120, 40, 0.18, 0.24);
  }

  slam() {
    this.noise(0.22, 460, 80, 0.26, 0.6);
    this.tone('sine', 110, 26, 0.3, 0.34);
  }

  glint() {
    this.tone('sine', 1820, 2480, 0.1, 0.1);
  }

  portalOpen() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.tone('triangle', f, f * 1.01, 0.34, 0.13, idx * 0.08);
    });
  }

  won() {
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, idx) => {
      this.tone('triangle', f, f * 1.005, 0.45, 0.15, idx * 0.09);
    });
  }

  checkpoint() {
    [587.33, 880, 1174.66, 1567.98].forEach((f, idx) => {
      this.tone('sine', f, f * 1.01, 0.36, 0.14, idx * 0.06);
    });
    this.noise(0.16, 2200, 650, 0.1, 1.8, 0.04);
  }

  shieldClank() {
    this.noise(0.065, 3600, 900, 0.2, 3.0);
    this.tone('square', 780, 420, 0.09, 0.12);
    this.tone('triangle', 1420, 980, 0.11, 0.09);
  }

  shieldBreak() {
    this.noise(0.18, 2800, 320, 0.28, 1.0);
    this.tone('sawtooth', 420, 95, 0.22, 0.2);
    this.tone('triangle', 980, 260, 0.24, 0.14);
  }

  boltShot() {
    this.noise(0.09, 2600, 720, 0.15, 2.2);
    this.tone('triangle', 680, 260, 0.12, 0.11);
  }

  respawn() {
    [392, 523.25, 659.25].forEach((f, idx) => {
      this.tone('sine', f, f * 1.02, 0.32, 0.13, idx * 0.07);
    });
  }

  chargeReady() {
    this.tone('sine', 740, 1480, 0.12, 0.12);
    this.tone('triangle', 1108, 1661, 0.14, 0.08, 0.02);
  }

  skill(weapon: WeaponId) {
    if (weapon === 'spear') this.spearThrust();
    else if (weapon === 'bloodblade') this.bloodSlash();
    else if (weapon === 'greatsword') {
      this.noise(0.24, 720, 110, 0.28, 0.7);
      this.tone('sawtooth', 165, 48, 0.24, 0.16);
    } else if (weapon === 'dualblades') {
      this.noise(0.11, 3200, 950, 0.2, 2.2);
      this.tone('triangle', 920, 440, 0.12, 0.11, 0.03);
    } else {
      this.noise(0.18, 2200, 380, 0.22, 1.3);
      this.tone('triangle', 660, 1180, 0.16, 0.12);
    }
  }

  spearThrust() {
    this.noise(0.1, 3400, 780, 0.2, 2.4);
    this.tone('triangle', 980, 340, 0.1, 0.12);
  }

  bloodSlash() {
    this.noise(0.19, 1300, 180, 0.24, 0.9);
    this.tone('sawtooth', 260, 62, 0.22, 0.18);
    this.tone('sine', 96, 36, 0.24, 0.24);
  }

  postureBreak() {
    this.noise(0.16, 3600, 600, 0.28, 1.6);
    this.tone('sine', 160, 36, 0.32, 0.42);
    this.tone('triangle', 1046, 523, 0.38, 0.2);
    this.tone('sine', 2093, 1568, 0.32, 0.12, 0.02);
  }

  execute() {
    this.noise(0.28, 2800, 140, 0.36, 0.9);
    this.tone('sine', 130, 26, 0.42, 0.48);
    this.tone('sawtooth', 440, 110, 0.26, 0.2, 0.04);
    this.tone('triangle', 1320, 660, 0.3, 0.16, 0.08);
  }

  unblockableWarn() {
    this.tone('sawtooth', 620, 880, 0.12, 0.14);
    this.tone('sawtooth', 880, 520, 0.16, 0.16, 0.11);
  }

  bossPhase() {
    this.noise(0.4, 900, 90, 0.3, 0.6);
    this.tone('sawtooth', 120, 52, 0.55, 0.22);
    this.tone('sine', 220, 440, 0.45, 0.18, 0.1);
  }

  markDetonate() {
    this.noise(0.14, 3800, 800, 0.24, 2.0);
    this.tone('triangle', 1480, 420, 0.18, 0.18);
    this.tone('sine', 220, 58, 0.16, 0.26);
  }

  runeProc(kind: RuneId) {
    if (kind === 'fire') this.noise(0.12, 1600, 400, 0.16, 0.8);
    else if (kind === 'ice') this.tone('sine', 2100, 1200, 0.14, 0.12);
    else if (kind === 'lightning') {
      this.noise(0.08, 4200, 1400, 0.22, 2.5);
      this.tone('square', 980, 260, 0.09, 0.1);
    } else if (kind === 'blood') this.tone('sine', 330, 587, 0.16, 0.12);
    else this.noise(0.1, 2800, 1100, 0.12, 2.4);
  }

  chestOpen() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      this.tone('triangle', f, f * 1.01, 0.24, 0.12, idx * 0.055);
    });
  }

  feint() {
    this.noise(0.08, 2800, 900, 0.12, 2.2);
    this.tone('triangle', 920, 520, 0.11, 0.09);
  }

  reinforcementWarn() {
    this.tone('triangle', 320, 480, 0.18, 0.11);
    this.tone('triangle', 480, 640, 0.22, 0.12, 0.12);
  }

  bombTick() {
    this.tone('square', 780, 540, 0.07, 0.08);
    this.tone('sine', 160, 90, 0.08, 0.12, 0.02);
  }

  totemBreak() {
    this.noise(0.24, 1600, 220, 0.28, 0.9);
    this.tone('sawtooth', 260, 64, 0.3, 0.2);
    this.tone('triangle', 880, 220, 0.28, 0.14, 0.05);
  }
}
