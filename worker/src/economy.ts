export const FIRST_CLEAR_MIN = 18_000;
export const FIRST_CLEAR_MAX = 20_000;
export const REPLAY_MIN = 13_000;
export const REPLAY_MAX = 15_000;

export const REPLAY_FULL_COUNT = 3;
export const REPLAY_DECAY_STEP = 0.2;
export const REPLAY_FLOOR = 0.30;
export const REPLAY_REFILL_MS = 3_600_000;

export const CHARACTER_UNLOCK_PRICE = 250_000;
export const SCYTHE_PRICE = 200_000;

export const COSMETIC_SKIN_PRICES = {
  common: 8_000,
  uncommon: 25_000,
  rare: 60_000,
  legendary: 180_000,
} as const;

export const ARMOR_PRICES = {
  helm_common: 8_000,
  helm_rare: 24_000,
  helm_epic: 60_000,
  body_common: 10_000,
  body_rare: 30_000,
  body_epic: 75_000,
  boots_common: 8_000,
  boots_rare: 24_000,
  boots_epic: 60_000,
} as const;

export const RING_PRICES = {
  ring_bronze: 15_000,
  ring_silver: 45_000,
  ring_earth_red: 90_000,
} as const;

export const CHARACTER_IDS = ['knight', 'rogue', 'ironclad'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && (CHARACTER_IDS as readonly string[]).includes(value);
}

/** Rejection-sampled CSPRNG integer in [min, max] inclusive (no modulo bias). */
export function secureRandomInt(min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi < lo) throw new RangeError(`Invalid range: ${min}..${max}`);
  const range = hi - lo + 1;
  if (range === 1) return lo;
  const maxUint32 = 0x1_0000_0000;
  const limit = maxUint32 - (maxUint32 % range);
  const buf = new Uint32Array(1);
  let sample = 0;
  do {
    crypto.getRandomValues(buf);
    sample = buf[0];
  } while (sample >= limit);
  return lo + (sample % range);
}

export function refillReplayBucket(
  usedReplays: number,
  lastRefillAt: number,
  nowMs: number,
): { usedReplays: number; lastRefillAt: number } {
  const safeUsed = Math.max(0, Math.floor(usedReplays));
  if (safeUsed <= 0) return { usedReplays: 0, lastRefillAt: nowMs };
  const elapsed = Math.max(0, nowMs - lastRefillAt);
  const recovered = Math.floor(elapsed / REPLAY_REFILL_MS);
  if (recovered <= 0) return { usedReplays: safeUsed, lastRefillAt };
  const nextUsed = Math.max(0, safeUsed - recovered);
  const nextRefillAt = nextUsed === 0 ? nowMs : lastRefillAt + recovered * REPLAY_REFILL_MS;
  return { usedReplays: nextUsed, lastRefillAt: nextRefillAt };
}

export function replayMultiplier(replayIndex1Based: number): number {
  if (replayIndex1Based <= REPLAY_FULL_COUNT) return 1;
  const decayed = 1 - (replayIndex1Based - REPLAY_FULL_COUNT) * REPLAY_DECAY_STEP;
  return Math.max(REPLAY_FLOOR, Math.round(decayed * 100) / 100);
}

export function computeStageReward(opts: {
  stageIndex: number;
  isFirstClear: boolean;
  usedReplays: number;
  lastRefillAt: number;
  nowMs: number;
  randomInt?: (min: number, max: number) => number;
}): {
  xuAwarded: number;
  baseXu: number;
  multiplier: number;
  usedReplays: number;
  lastRefillAt: number;
} {
  const rand = opts.randomInt ?? secureRandomInt;
  const share = (total: number) => Math.floor(total / 15) + (opts.stageIndex < total % 15 ? 1 : 0);
  if (opts.isFirstClear) {
    const baseXu = rand(share(FIRST_CLEAR_MIN), share(FIRST_CLEAR_MAX));
    return {
      xuAwarded: baseXu,
      baseXu,
      multiplier: 1,
      usedReplays: Math.max(0, Math.floor(opts.usedReplays)),
      lastRefillAt: opts.lastRefillAt,
    };
  }
  const refilled = refillReplayBucket(opts.usedReplays, opts.lastRefillAt, opts.nowMs);
  const nextUsed = refilled.usedReplays + 1;
  const multiplier = replayMultiplier(nextUsed);
  const baseXu = rand(share(REPLAY_MIN), share(REPLAY_MAX));
  return {
    xuAwarded: Math.round(baseXu * multiplier),
    baseXu,
    multiplier,
    usedReplays: nextUsed,
    lastRefillAt: refilled.lastRefillAt,
  };
}
