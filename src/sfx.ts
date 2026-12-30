import { AUDIO_CHANNELS, BLIP_VOICES, readAudioLevels, saveAudioLevels,
  type AudioChannel, type AudioLevels, type BlipVoice } from './audio-settings';

export type MusicTheme = 'menu' | 'village' | 'forest' | 'marsh' | 'temple' | 'forge' | 'citadel' | 'boss' | 'memory' | 'ending';
type MusicVoice = { source: AudioBufferSourceNode; gain: GainNode; key: string };
const MUSIC_ASSETS = import.meta.glob<string>('./assets/music/*.m4a', { eager: true, query: '?url', import: 'default' });

import type { RuneId, SlashKind, WeaponId } from './types';

export class Sfx {
  private ctx: AudioContext | null = null;
  private inputNode: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private buses: Partial<Record<AudioChannel, GainNode>> = {};
  private master: GainNode | null = null;
  private levels = readAudioLevels();
  private effects = 0;
  private voice: { osc: OscillatorNode; gain: GainNode } | null = null;
  private music: MusicVoice | null = null;
  private fadingMusic: MusicVoice | null = null;
  private theme?: MusicTheme;
  private themeRate = 1;
  private pendingMusic?: { key: string };
  private musicLoads = new Map<MusicTheme, Promise<AudioBuffer | undefined>>();
  private loadedMusic = new Map<MusicTheme, AudioBuffer>();
  private unlockedSilent = false;
  private listeners: AbortController | null = null;
  private resumeAttempt: object | null = null;
  private suspendTask?: Promise<void>;
  public muted = false;

  private bindUnlockListeners() {
    if (this.listeners || typeof window === 'undefined') return;
    this.listeners = new AbortController();
    const signal = this.listeners.signal;
    const onGesture = () => this.unlock();
    const gesture = { signal, capture: true, passive: true };
    window.addEventListener('touchend', onGesture, gesture);
    window.addEventListener('pointerdown', onGesture, gesture);
    window.addEventListener('keydown', onGesture, gesture);
    window.addEventListener('pagehide', () => void this.suspend(), { signal });
    window.addEventListener('pageshow', () => this.restoreMusic(), { signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.suspend();
      else this.restoreMusic();
    }, { signal });
  }

  dispose() {
    this.listeners?.abort();
    this.listeners = null;
    this.stopDialogue();
    if (this.music) this.stopMusic(this.music);
    if (this.fadingMusic) this.stopMusic(this.fadingMusic);
    this.music = this.fadingMusic = null;
    this.pendingMusic = undefined;
    this.suspendTask = undefined;
    this.musicLoads.clear();
    const ctx = this.ctx;
    this.ctx = null;
    this.loadedMusic.clear();
    if (ctx && ctx.state !== 'closed') void this.close(ctx);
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
      this.master = null;
      this.music = this.fadingMusic = null;
      this.buses = {};
      this.noiseBuffer = null;
      this.unlockedSilent = false;
      this.resumeAttempt = null;
      this.suspendTask = undefined;
      this.musicLoads.clear();
      try {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-14, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(6, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
        comp.release.setValueAtTime(0.16, this.ctx.currentTime);

        const masterGain = this.ctx.createGain();
        masterGain.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
        this.master = masterGain;
        comp.connect(masterGain).connect(this.ctx.destination);
        this.inputNode = comp;
        for (const id of AUDIO_CHANNELS) {
          const node = this.ctx.createGain();
          node.gain.setValueAtTime(this.levels[id], this.ctx.currentTime);
          node.connect(comp);
          this.buses[id] = node;
        }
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

    if (this.ctx.state === 'running') void this.syncMusic();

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
      if (document.hidden) {
        try { await ctx.suspend(); } catch { /* already interrupted */ }
      } else {
        void this.syncMusic();
      }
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

  private suspend() {
    this.stopDialogue();
    const ctx = this.ctx;
    const pending = this.resumeAttempt;
    this.resumeAttempt = null;
    if (!ctx || ctx.state === 'closed' || this.suspendTask || (!pending && ctx.state !== 'running')) return;
    try {
      const task = ctx.suspend().catch(() => {});
      this.suspendTask = task;
      void task.then(() => {
        if (this.suspendTask === task) this.suspendTask = undefined;
      });
    } catch {
      // The system may suspend first when moving the app to the background.
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setValueAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime);
    if (this.muted) this.stopDialogue();
    return this.muted;
  }

  private getDest(channel: AudioChannel = 'combat'): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || this.levels[channel] === 0 || !this.ctx || !this.inputNode || this.ctx.state !== 'running' || document.hidden) return null;
    return { ctx: this.ctx, out: this.buses[channel] ?? this.inputNode };
  }

  getAudioLevels(): AudioLevels {
    return { ...this.levels };
  }

  setLevel(channel: AudioChannel, value: number) {
    if (!Number.isFinite(value)) return;
    this.levels[channel] = Math.max(0, Math.min(1, value));
    const bus = this.buses[channel];
    if (bus && this.ctx) bus.gain.setValueAtTime(this.levels[channel], this.ctx.currentTime);
    saveAudioLevels(this.levels);
  }

  playTheme(theme: MusicTheme, rate = 1) {
    if (theme === this.theme && rate === this.themeRate) return;
    this.theme = theme;
    this.themeRate = rate;
    void this.syncMusic();
  }

  private restoreMusic() {
    if (!this.theme || !this.music || document.hidden) return;
    if (this.suspendTask) {
      void this.suspendTask.then(() => this.restoreMusic());
      return;
    }
    if (this.ctx && this.ctx.state !== 'closed' && this.ctx.state !== 'running' && !this.resumeAttempt) {
      void this.resume(this.ctx);
    }
  }

  private stopMusic(voice: MusicVoice, time?: number) {
    try { voice.source.stop(time); } catch { /* an interrupted source may have ended already */ }
  }

  private async loadMusic(ctx: AudioContext, theme: MusicTheme) {
    const url = MUSIC_ASSETS[`./assets/music/${theme}.m4a`];
    if (!url) return;
    const response = await fetch(url);
    if (!response.ok) return;
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    if (this.ctx !== ctx) return;
    this.loadedMusic.set(theme, buffer);
    if (this.loadedMusic.size > 4) this.loadedMusic.delete(this.loadedMusic.keys().next().value!);
    return buffer;
  }

  private async syncMusic() {
    const ctx = this.ctx;
    const out = this.buses.music;
    const theme = this.theme;
    const rate = this.themeRate;
    const key = `${theme}/${rate}`;
    if (!ctx || ctx.state !== 'running' || document.hidden || !out || !theme ||
        this.music?.key === key || this.pendingMusic?.key === key) return;
    const request = { key };
    this.pendingMusic = request;
    try {
      let buffer = this.loadedMusic.get(theme);
      if (!buffer) {
        let load = this.musicLoads.get(theme);
        if (!load) {
          load = this.loadMusic(ctx, theme);
          this.musicLoads.set(theme, load);
          const remove = () => { if (this.musicLoads.get(theme) === load) this.musicLoads.delete(theme); };
          void load.then(remove, remove);
        }
        buffer = await load;
      }
      if (!buffer || this.pendingMusic !== request || this.ctx !== ctx || ctx.state !== 'running' || document.hidden ||
          this.theme !== theme || this.themeRate !== rate || this.music?.key === key) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const t = ctx.currentTime, end = t + 0.65;
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.setValueAtTime(rate, t);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, end);
      source.connect(gain).connect(out);
      const incoming = { source, gain, key };
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (this.fadingMusic === incoming) this.fadingMusic = null;
        if (this.music === incoming) this.music = null;
      };
      source.start(t);
      if (this.fadingMusic) {
        this.fadingMusic.gain.gain.cancelScheduledValues(t);
        this.fadingMusic.gain.gain.setValueAtTime(0, t);
        this.stopMusic(this.fadingMusic);
      }
      if (this.music) {
        const old = this.music;
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value, t);
        old.gain.gain.linearRampToValueAtTime(0, end);
        this.stopMusic(old, end + 0.02);
        this.fadingMusic = old;
      }
      this.music = incoming;
    } catch { /* decode or device interruption: retain the current loop */ }
    finally { if (this.pendingMusic === request) this.pendingMusic = undefined; }
  }

  dialogueBlip(id: BlipVoice) {
    this.stopDialogue();
    const d = this.getDest('dialogue');
    if (!d) return;
    const { ctx, out } = d;
    const [pitch, wave, duration] = BLIP_VOICES[id];
    try {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      const t = ctx.currentTime, base = pitch * (0.945 + Math.random() * 0.11);
      osc.type = wave;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.88, t + duration);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(wave === 'square' || wave === 'sawtooth' ? 0.028 : 0.05, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(out);
      this.voice = { osc, gain };
      osc.onended = () => {
        osc.disconnect(); gain.disconnect();
        if (this.voice?.osc === osc) this.voice = null;
      };
      osc.start(t);
      osc.stop(t + duration);
    } catch { /* suspended audio */ }
  }

  stopDialogue() {
    const voice = this.voice;
    this.voice = null;
    if (!voice) return;
    voice.gain.disconnect();
    try { voice.osc.stop(); } catch { /* the voice may already have ended */ }
  }

  footstep(surface: 'earth' | 'stone' | 'wood', volume = 1) {
    const pitch = surface === 'wood' ? 630 : surface === 'stone' ? 1470 : 420;
    this.noise(0.085, pitch * (0.9 + Math.random() * 0.24), pitch * 0.45, 0.075 * volume, 1, 0, 'ambience');
    if (surface === 'wood') this.tone('triangle', 126, 73, 0.08, 0.034 * volume, 0, 'ambience');
  }

  villageSound(kind: 'hammer' | 'water' | 'bird' | 'wind' | 'bell' | 'door' | 'fire', volume: number) {
    if (volume < 0.03) return;
    const tones = { hammer: [610, 270], bell: [590, 570], bird: [1850, 2680], door: [175, 85] } as const;
    if (kind === 'hammer' || kind === 'bell' || kind === 'bird' || kind === 'door') {
      const [a, b] = tones[kind];
      this.tone('triangle', a, b, kind === 'bell' ? 0.55 : 0.15, 0.11 * volume, 0, 'ambience');
    } else {
      const hz = kind === 'water' ? 760 : kind === 'fire' ? 1100 : 360;
      this.noise(kind === 'fire' ? 0.13 : 0.55, hz, hz * 0.61, 0.09 * volume, 0.7, 0, 'ambience');
    }
  }

  dash() {
    this.noise(0.095, 1480, 290, 0.12, 0.72);
  }

  land() {
    this.noise(0.09, 305, 110, 0.09, 1);
    this.tone('sine', 91, 44, 0.085, 0.07);
  }

  uiClick() {
    this.tone('sine', 415, 305, 0.06, 0.06, 0, 'ui');
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.6);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  private noise(dur: number, fStart: number, fEnd: number, peak: number, q = 1.2, delay = 0, channel: AudioChannel = 'combat') {
    const d = this.getDest(channel);
    if (!d || !this.noiseBuffer || this.effects >= 24) return;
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
        this.effects = Math.max(0, this.effects - 1);
        try {
          src.disconnect();
          filter.disconnect();
          g.disconnect();
        } catch {
          /* ignore */
        }
      };
      src.start(t);
      this.effects++;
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
    delay = 0,
    channel: AudioChannel = 'combat',
  ) {
    const d = this.getDest(channel);
    if (!d || this.effects >= 24) return;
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
        this.effects = Math.max(0, this.effects - 1);
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          /* ignore */
        }
      };
      osc.start(t);
      this.effects++;
      osc.stop(t + safeDur + 0.03);
    } catch {
      /* ignore transient iOS WebAudio interruption errors */
    }
  }

  slash(weapon: WeaponId, kind: SlashKind) {
    const variation = 0.94 + Math.random() * 0.12;
    if (weapon === 'greatsword' || weapon === 'hammer') {
      this.noise(0.22, (weapon === 'hammer' ? 760 : 920) * variation, 120, 0.24 * variation, 0.9);
      this.tone('sawtooth', weapon === 'hammer' ? 115 : 140, 38, 0.2, 0.14);
    } else if (weapon === 'dualblades' || weapon === 'scythe') {
      this.noise(weapon === 'scythe' ? 0.1 : 0.075, (weapon === 'scythe' ? 2400 : 2900) * variation, 760, 0.17 * variation, 2.0);
      if (kind === 'combo3') this.noise(0.08, 3000, 950, 0.16, 2.1, 0.045);
    } else {
      this.noise(0.13, 1700 * variation, 320, 0.18 * variation, 1.4);
      if (kind === 'combo3') this.tone('triangle', 680, 260, 0.11, 0.08);
    }
  }

  hit(weapon: WeaponId, kind: SlashKind) {
    const heavy = kind === 'combo3' || kind === 'parryCounter' || kind === 'ulti' || kind === 'charge' || kind === 'execute';
    if (weapon === 'greatsword' || weapon === 'hammer') {
      this.noise(0.14, weapon === 'hammer' ? 880 : 1100, 140, heavy ? 0.36 : 0.27, 0.7);
      this.tone('sine', weapon === 'hammer' ? 92 : 110, 24, heavy ? 0.3 : 0.21, heavy ? 0.44 : 0.34);
      this.tone('square', weapon === 'hammer' ? 175 : 220, 72, 0.12, 0.09);
    } else if (weapon === 'dualblades' || weapon === 'scythe') {
      this.noise(weapon === 'scythe' ? 0.065 : 0.05, 2600, 680, 0.17, 1.6);
      this.tone('sine', 220, 72, 0.08, 0.16);
      if (heavy) this.tone('triangle', 92, 36, .14, .23);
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
    } else if (weapon === 'greatsword' || weapon === 'hammer') {
      this.noise(0.32, weapon === 'hammer' ? 440 : 520, 68, 0.34, 0.6);
      this.tone('sine', weapon === 'hammer' ? 88 : 105, 22, 0.44, 0.46);
      this.tone('sawtooth', 84, 26, 0.32, 0.18);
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
