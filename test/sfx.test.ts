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
