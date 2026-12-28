import { afterEach, expect, it, vi } from 'vitest';
import { Sfx } from '../src/sfx';

afterEach(() => vi.unstubAllGlobals());

it('keeps audio gesture-controlled and recovers from WebKit resume failures', async () => {
  const param = { setValueAtTime: vi.fn() };
  const node = { connect: vi.fn(() => node), disconnect: vi.fn() };
  const context = {
    state: 'suspended',
    currentTime: 0,
    sampleRate: 100,
    destination: node,
    createDynamicsCompressor: () => ({
      ...node, threshold: param, knee: param, ratio: param, attack: param, release: param,
    }),
    createGain: () => ({ ...node, gain: param }),
    createBuffer: (_channels: number, samples: number) => ({
      getChannelData: () => new Float32Array(samples),
    }),
    createBufferSource: () => ({ ...node, start: vi.fn() }),
    resume: vi.fn(async () => { context.state = 'running'; }),
    suspend: vi.fn(async () => { context.state = 'suspended'; }),
  };
  const AudioContext = vi.fn(function () { return context; });
  const browser = Object.assign(new EventTarget(), { AudioContext });
  const page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', page);

  const sfx = new Sfx();
  sfx.init();
  browser.dispatchEvent(new Event('pageshow'));
  expect(AudioContext).not.toHaveBeenCalled();

  const failure = new DOMException('Failed to start the audio device', 'InvalidStateError');
  context.resume.mockRejectedValueOnce(failure);
  browser.dispatchEvent(new Event('pointerdown'));
  browser.dispatchEvent(new Event('touchend'));
  expect(context.resume).toHaveBeenCalledTimes(1);
  await Promise.resolve();

  context.resume.mockImplementationOnce(() => { throw failure; });
  browser.dispatchEvent(new Event('touchend'));
  browser.dispatchEvent(new Event('touchend'));
  expect(context.resume).toHaveBeenCalledTimes(3);
  expect(context.state).toBe('running');

  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  expect(context.suspend).toHaveBeenCalledOnce();
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  browser.dispatchEvent(new Event('pageshow'));
  expect(context.resume).toHaveBeenCalledTimes(3);
  browser.dispatchEvent(new Event('touchend'));
  expect(context.resume).toHaveBeenCalledTimes(4);
  expect(context.state).toBe('running');
  expect(AudioContext).toHaveBeenCalledOnce();
});

it('reuses a pending track across scene changes and stops dialogue immediately', async () => {
  const param = () => ({
    value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(), exponentialRampToValueAtTime: vi.fn(),
  });
  const node = () => {
    const instance = { connect: vi.fn(() => instance), disconnect: vi.fn() };
    return instance;
  };
  const sources: { stop: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[] = [];
  const voices: { stop: ReturnType<typeof vi.fn> }[] = [];
  const gains: ReturnType<typeof node>[] = [];
  const context = {
    state: 'running',
    currentTime: 1,
    sampleRate: 100,
    destination: node(),
    createDynamicsCompressor: () => ({
      ...node(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(),
    }),
    createGain: () => {
      const gain = { ...node(), gain: param() };
      gains.push(gain);
      return gain;
    },
    createBuffer: (_channels: number, samples: number) => ({ getChannelData: () => new Float32Array(samples) }),
    createBufferSource: () => {
      const source = { ...node(), playbackRate: param(), start: vi.fn(), stop: vi.fn() };
      sources.push(source);
      return source;
    },
    createOscillator: () => {
      const osc = { ...node(), frequency: param(), start: vi.fn(), stop: vi.fn() };
      voices.push(osc);
      return osc;
    },
    decodeAudioData: vi.fn(async () => ({})),
    close: vi.fn(async () => { context.state = 'closed'; }),
  };
  const browser = Object.assign(new EventTarget(), { AudioContext: function () { return context; } });
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  const response = { ok: true, arrayBuffer: async () => new ArrayBuffer(4) };
  const fetchTrack = vi.fn(async () => response);
  vi.stubGlobal('fetch', fetchTrack);

  const audio = new Sfx();
  audio.init();
  audio.playTheme('menu');
  browser.dispatchEvent(new Event('pointerdown'));
  await vi.waitFor(() => expect(sources).toHaveLength(2));
  audio.playTheme('village');
  audio.playTheme('village');
  await vi.waitFor(() => expect(sources).toHaveLength(3));
  expect(sources[1].stop).toHaveBeenCalledWith(expect.closeTo(1.67));
  expect(sources[2].stop).not.toHaveBeenCalled();

  audio.dialogueBlip('master');
  expect(voices).toHaveLength(1);
  audio.stopDialogue();
  expect(voices[0].stop).toHaveBeenCalledTimes(2);
  expect(gains.at(-1)?.disconnect).toHaveBeenCalledOnce();

  let finishLoading!: () => void;
  fetchTrack.mockImplementationOnce(() => new Promise((resolve) => {
    finishLoading = () => resolve(response);
  }));
  audio.playTheme('forest');
  audio.playTheme('marsh');
  audio.playTheme('forest');
  expect(fetchTrack).toHaveBeenCalledTimes(4);
  finishLoading();
  await vi.waitFor(() => expect(sources).toHaveLength(4));

  audio.dispose();
  expect(sources[3].stop).toHaveBeenCalledOnce();
  expect(context.close).toHaveBeenCalledOnce();
});


it('resumes configured music when foreground returns before audio suspension finishes', async () => {
  const param = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() };
  const node = { connect: vi.fn(() => node), disconnect: vi.fn() };
  let finishSuspend!: () => void;
  const context = {
    state: 'running', currentTime: 0, sampleRate: 100, destination: node,
    createDynamicsCompressor: () => ({ ...node, threshold: param, knee: param, ratio: param, attack: param, release: param }),
    createGain: () => ({ ...node, gain: param }),
    createBuffer: () => ({ getChannelData: () => new Float32Array(20) }),
    createBufferSource: vi.fn(() => ({ ...node, start: vi.fn(), playbackRate: param })),
    decodeAudioData: vi.fn(async () => ({})),
    suspend: vi.fn(() => new Promise<void>((resolve) => {
      finishSuspend = () => { context.state = 'suspended'; resolve(); };
    })),
    resume: vi.fn(async () => { context.state = 'running'; }),
  };
  const browser = Object.assign(new EventTarget(), { AudioContext: function () { return context; } });
  const page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('window', browser);
  vi.stubGlobal('document', page);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));

  const audio = new Sfx();
  audio.init();
  audio.playTheme('menu');
  browser.dispatchEvent(new Event('pointerdown'));
  await vi.waitFor(() => expect(context.createBufferSource).toHaveBeenCalledTimes(2));
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  browser.dispatchEvent(new Event('pagehide'));
  page.hidden = false;
  page.dispatchEvent(new Event('visibilitychange'));
  finishSuspend();

  await vi.waitFor(() => expect(context.state).toBe('running'), { timeout: 250 });
  expect(context.resume).toHaveBeenCalledOnce();
  expect(context.suspend).toHaveBeenCalledOnce();
});
