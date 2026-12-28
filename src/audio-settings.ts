export const AUDIO_CHANNELS = ['music', 'ambience', 'combat', 'ui', 'dialogue'] as const;
export type AudioChannel = typeof AUDIO_CHANNELS[number];
export type AudioLevels = Record<AudioChannel, number>;
export const AUDIO_LABELS: Record<AudioChannel, string> = {
  music: 'Nhạc nền', ambience: 'Môi trường', combat: 'Chiến đấu', ui: 'Giao diện', dialogue: 'Hội thoại',
};
const FALLBACK: AudioLevels = { music: 0.44, ambience: 0.55, combat: 0.82, ui: 0.55, dialogue: 0.55 };
const KEY = 'motkiem_audio_v1';

export function readAudioLevels(): AudioLevels {
  const result = { ...FALLBACK };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    for (const channel of AUDIO_CHANNELS) {
      const value = raw?.[channel];
      if (typeof value === 'number' && Number.isFinite(value)) result[channel] = Math.min(1, Math.max(0, value));
    }
  } catch { /* storage can be disabled */ }
  return result;
}

export function saveAudioLevels(levels: AudioLevels) {
  try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* storage can be disabled */ }
}

export const BLIP_VOICES = {
  default: [310, 'triangle', 0.045, 27],
  master: [195, 'triangle', 0.055, 37],
  ti: [518, 'triangle', 0.031, 19],
  smith: [146, 'sawtooth', 0.045, 34],
  ha: [350, 'sine', 0.045, 27],
  lantern: [658, 'sine', 0.065, 24],
  qua: [176, 'triangle', 0.04, 33],
  lord: [123, 'sine', 0.075, 36],
  lordFeral: [95, 'triangle', 0.046, 24],
  nameless: [109, 'square', 0.028, 35],
  suong: [391, 'sine', 0.047, 26],
  man: [285, 'sine', 0.046, 29],
  lai: [226, 'triangle', 0.053, 35],
  kieu: [267, 'triangle', 0.04, 30],
} as const;
export type BlipVoice = keyof typeof BLIP_VOICES;
