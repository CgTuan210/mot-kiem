import { describe, expect, it } from 'vitest';
import {
  base64UrlEncode,
  computePkceChallenge,
  signSessionToken,
  verifyOidcIdToken,
  verifySessionToken,
} from '../src/auth';
import {
  ARMOR_PRICES,
  CHARACTER_UNLOCK_PRICE,
  COSMETIC_SKIN_PRICES,
  FIRST_CLEAR_MAX,
  FIRST_CLEAR_MIN,
  REPLAY_FLOOR,
  REPLAY_MAX,
  REPLAY_MIN,
  REPLAY_REFILL_MS,
  RING_PRICES,
  SCYTHE_PRICE,
  computeStageReward,
  refillReplayBucket,
  replayMultiplier,
} from '../src/economy';
import {
  buyCosmeticSkin,
  buyEquipment,
  buyScythe,
  claimStageClear,
  saveCloudProgress,
  selectStarterCharacter,
  unlockCharacter,
  type DbLike,
  type DbStatementLike,
} from '../src/shop';

/** Minimal in-memory mock covering the exact SQL queries in worker/src/shop.ts. */
function makeMockDb(): DbLike {
  const users = new Map<string, { id: string; display_name: string }>();
  const wallets = new Map<string, { xu: number; updated_at: number }>();
  const saves = new Map<string, { starter_character: string | null; unlocked_characters: string; data_json: string; version: number; updated_at: number }>();
  const stageClears = new Set<string>();
  const replayBuckets = new Map<string, { used_replays: number; last_refill_at: number }>();
  const inventory = new Map<string, { quantity: number; acquired_at: number }>();

  users.set('u1', { id: 'u1', display_name: 'Hiep Si' });

  const makeStmt = (sql: string, params: unknown[] = []): DbStatementLike => ({
    bind: (...values: unknown[]) => makeStmt(sql, values),
    async first<T>() {
      if (sql.includes('FROM users WHERE id = ?')) {
        return (users.get(String(params[0])) ?? null) as T | null;
      }
      if (sql.includes('SELECT xu FROM wallets WHERE user_id = ?')) {
        const w = wallets.get(String(params[0]));
        return (w ? { xu: w.xu } : null) as T | null;
      }
      if (sql.includes('FROM saves WHERE user_id = ?')) {
        return (saves.get(String(params[0])) ?? null) as T | null;
      }
      if (sql.includes('FROM stage_clears WHERE user_id = ? AND stage_index = ?')) {
        const key = `${params[0]}:${params[1]}`;
        return (stageClears.has(key) ? { stage_index: Number(params[1]) } : null) as T | null;
      }
      if (sql.includes('FROM replay_buckets WHERE user_id = ?')) {
        return (replayBuckets.get(String(params[0])) ?? null) as T | null;
      }
      if (sql.includes("FROM inventory WHERE user_id = ? AND item_type = 'weapon' AND item_id = 'scythe'")) {
        return (inventory.get(`${params[0]}:weapon:scythe`) ?? null) as T | null;
      }
      if (sql.includes("FROM inventory WHERE user_id = ? AND item_type = 'cosmetic' AND item_id = ?")) {
        return (inventory.get(`${params[0]}:cosmetic:${params[1]}`) ?? null) as T | null;
      }
      if (sql.includes('FROM inventory WHERE user_id = ? AND item_type = ? AND item_id = ?')) {
        return (inventory.get(`${params[0]}:${params[1]}:${params[2]}`) ?? null) as T | null;
      }
      throw new Error(`Unhandled first(): ${sql}`);
    },
    async all<T>() {
      if (sql.includes('FROM stage_clears WHERE user_id = ?')) {
        const prefix = `${params[0]}:`;
        const results = Array.from(stageClears)
          .filter((k) => k.startsWith(prefix))
          .map((k) => ({ stage_index: Number(k.split(':')[1]) }))
          .sort((a, b) => a.stage_index - b.stage_index);
        return { results: results as T[] };
      }
      if (sql.includes('FROM inventory WHERE user_id = ? AND quantity > 0')) {
        const prefix = `${params[0]}:`;
        const results = [...inventory.keys()].filter(key => key.startsWith(prefix)).map(key => {
          const [, kind, id] = key.split(':');
          return { kind, id };
        });
        return { results: results as T[] };
      }
      throw new Error(`Unhandled all(): ${sql}`);
    },
    async run() {
      if (sql.startsWith('INSERT OR IGNORE INTO wallets')) {
        const uid = String(params[0]);
        if (!wallets.has(uid)) wallets.set(uid, { xu: 0, updated_at: Number(params[1]) });
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('INSERT OR IGNORE INTO saves')) {
        const uid = String(params[0]);
        if (!saves.has(uid)) {
          saves.set(uid, { starter_character: null, unlocked_characters: '[]', data_json: '{}', version: 1, updated_at: Number(params[1]) });
        }
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('INSERT OR IGNORE INTO replay_buckets')) {
        const uid = String(params[0]);
        if (!replayBuckets.has(uid)) replayBuckets.set(uid, { used_replays: 0, last_refill_at: Number(params[1]) });
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE saves SET starter_character = ?')) {
        const [charId, unlocked, now, uid] = params;
        const row = saves.get(String(uid));
        if (!row || row.starter_character !== null) return { meta: { changes: 0 } };
        row.starter_character = String(charId);
        row.unlocked_characters = String(unlocked);
        row.updated_at = Number(now);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE wallets SET xu = xu - ?')) {
        const [price, now, uid, minXu] = params;
        const row = wallets.get(String(uid));
        if (!row || row.xu < Number(minXu)) return { meta: { changes: 0 } };
        row.xu -= Number(price);
        row.updated_at = Number(now);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE wallets SET xu = xu + ?')) {
        const [amt, now, uid] = params;
        const row = wallets.get(String(uid));
        if (!row) return { meta: { changes: 0 } };
        row.xu += Number(amt);
        row.updated_at = Number(now);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE saves SET unlocked_characters = ?')) {
        const [unlocked, now, uid] = params;
        const row = saves.get(String(uid));
        if (!row) return { meta: { changes: 0 } };
        row.unlocked_characters = String(unlocked);
        row.updated_at = Number(now);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('INSERT INTO stage_clears')) {
        const [uid, stageIndex] = params;
        stageClears.add(`${uid}:${stageIndex}`);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE replay_buckets SET used_replays = ?')) {
        const [used, lastRefill, uid] = params;
        replayBuckets.set(String(uid), { used_replays: Number(used), last_refill_at: Number(lastRefill) });
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('UPDATE saves SET data_json = ?')) {
        const [dataJson, now, uid, expectedVer] = params;
        const row = saves.get(String(uid));
        if (!row || row.version !== Number(expectedVer)) return { meta: { changes: 0 } };
        row.data_json = String(dataJson);
        row.version += 1;
        row.updated_at = Number(now);
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith("INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, 'weapon', 'scythe'")) {
        inventory.set(`${params[0]}:weapon:scythe`, { quantity: 1, acquired_at: Number(params[1]) });
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith("INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, 'cosmetic'")) {
        inventory.set(`${params[0]}:cosmetic:${params[1]}`, { quantity: 1, acquired_at: Number(params[2]) });
        return { meta: { changes: 1 } };
      }
      if (sql.startsWith('INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, ?, ?, 1, ?)')) {
        inventory.set(`${params[0]}:${params[1]}:${params[2]}`, { quantity: 1, acquired_at: Number(params[3]) });
        return { meta: { changes: 1 } };
      }
      throw new Error(`Unhandled run(): ${sql}`);
    },
  });

  return { prepare: (sql: string) => makeStmt(sql) };
}

describe('worker economy rules', () => {
  it('awards one fifteenth of the campaign budget on first clear without consuming replay bucket', () => {
    const r = computeStageReward({
      stageIndex: 0,
      isFirstClear: true,
      usedReplays: 2,
      lastRefillAt: 1000,
      nowMs: 2000,
      randomInt: (lo, hi) => {
        expect(lo).toBe(Math.ceil(FIRST_CLEAR_MIN / 15));
        expect(hi).toBe(Math.ceil(FIRST_CLEAR_MAX / 15));
        return 1_267;
      },
    });
    expect(r).toMatchObject({ xuAwarded: 1_267, multiplier: 1, usedReplays: 2 });
  });

  it('preserves both campaign reward bounds across all fifteen stages', () => {
    for (const first of [true, false]) {
      const total = (upper: boolean) => Array.from({ length: 15 }, (_, stageIndex) => computeStageReward({
        stageIndex, isFirstClear: first, usedReplays: 0, lastRefillAt: 0, nowMs: 0,
        randomInt: (lo, hi) => upper ? hi : lo,
      }).xuAwarded).reduce((sum, value) => sum + value, 0);
      expect(total(false)).toBe(first ? FIRST_CLEAR_MIN : REPLAY_MIN);
      expect(total(true)).toBe(first ? FIRST_CLEAR_MAX : REPLAY_MAX);
    }
  });

  it('decays replay rewards from 4th run down to 30% floor and refills +1 per hour', () => {
    expect(replayMultiplier(1)).toBe(1);
    expect(replayMultiplier(3)).toBe(1);
    expect(replayMultiplier(4)).toBe(0.8);
    expect(replayMultiplier(5)).toBe(0.6);
    expect(replayMultiplier(6)).toBe(0.4);
    expect(replayMultiplier(7)).toBe(REPLAY_FLOOR);
    expect(replayMultiplier(50)).toBe(REPLAY_FLOOR);

    const refilled = refillReplayBucket(5, 0, REPLAY_REFILL_MS * 2 + 500);
    expect(refilled).toEqual({ usedReplays: 3, lastRefillAt: REPLAY_REFILL_MS * 2 });

    const r = computeStageReward({
      stageIndex: 0,
      isFirstClear: false,
      usedReplays: 6,
      lastRefillAt: 0,
      nowMs: 1000,
      randomInt: (lo, hi) => {
        expect(lo).toBe(Math.ceil(REPLAY_MIN / 15));
        expect(hi).toBe(REPLAY_MAX / 15);
        return 933;
      },
    });
    expect(r.multiplier).toBe(REPLAY_FLOOR);
    expect(r.xuAwarded).toBe(280);
  });
});

describe('worker auth (PKCE, HMAC session, RS256 OIDC)', () => {
  it('computes RFC 7636 S256 PKCE challenge', async () => {
    const challenge = await computePkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk');
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('signs and verifies HMAC session tokens and rejects tamper/expiry', async () => {
    const token = await signSessionToken({ uid: 'u1', name: 'An', exp: 2000 }, 'test-secret');
    expect(await verifySessionToken(token, 'test-secret', 1500)).toEqual({ uid: 'u1', name: 'An', exp: 2000 });
    expect(await verifySessionToken(token, 'test-secret', 2001)).toBeNull();
    expect(await verifySessionToken(`${token}x`, 'test-secret', 1500)).toBeNull();
  });

  it('verifies RS256 OIDC id_token via Web Crypto JWKS and rejects bad claims/signatures', async () => {
    const pair = (await crypto.subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    const pubJwk = { ...((await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey), kid: 'k1', alg: 'RS256' };
    const enc = new TextEncoder();
    const signJwt = async (claims: Record<string, unknown>) => {
      const h = base64UrlEncode(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'k1' })));
      const p = base64UrlEncode(enc.encode(JSON.stringify(claims)));
      const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', pair.privateKey, enc.encode(`${h}.${p}`)));
      return `${h}.${p}.${base64UrlEncode(sig)}`;
    };

    const nowSec = 10_000;
    const validJwt = await signJwt({ iss: 'https://oauth.telegram.org', aud: 'cid-1', sub: 'tg-sub-1', id: 123, name: 'Tuan', nonce: 'n1', exp: nowSec + 30 });
    const ok = await verifyOidcIdToken(validJwt, { issuer: 'https://oauth.telegram.org', clientId: 'cid-1', expectedNonce: 'n1', jwks: { keys: [pubJwk] }, nowSec });
    expect(ok).toMatchObject({ sub: 'tg-sub-1', telegramId: '123', name: 'Tuan' });

    expect(await verifyOidcIdToken(validJwt.slice(0, -2) + 'aa', { issuer: 'https://oauth.telegram.org', clientId: 'cid-1', expectedNonce: 'n1', jwks: { keys: [pubJwk] }, nowSec })).toBeNull();
    expect(await verifyOidcIdToken(validJwt, { issuer: 'https://evil.example', clientId: 'cid-1', expectedNonce: 'n1', jwks: { keys: [pubJwk] }, nowSec })).toBeNull();
    expect(await verifyOidcIdToken(validJwt, { issuer: 'https://oauth.telegram.org', clientId: 'wrong-cid', expectedNonce: 'n1', jwks: { keys: [pubJwk] }, nowSec })).toBeNull();
    expect(await verifyOidcIdToken(validJwt, { issuer: 'https://oauth.telegram.org', clientId: 'cid-1', expectedNonce: 'wrong-n', jwks: { keys: [pubJwk] }, nowSec })).toBeNull();
    expect(await verifyOidcIdToken(validJwt, { issuer: 'https://oauth.telegram.org', clientId: 'cid-1', expectedNonce: 'n1', jwks: { keys: [pubJwk] }, nowSec: nowSec + 100 })).toBeNull();
  });
});

describe('worker shop & cloud save', () => {
  it('locks starter once, enforces 250k Xu character unlock, and guards cloud save version', async () => {
    const db = makeMockDb();

    expect(await unlockCharacter(db, 'u1', 'rogue', 1)).toEqual({ ok: false, status: 409, error: 'starter_not_chosen' });
    expect(await selectStarterCharacter(db, 'u1', 'knight', 1)).toEqual({ ok: true, starterCharacter: 'knight', unlockedCharacters: ['knight'] });
    expect(await selectStarterCharacter(db, 'u1', 'rogue', 2)).toEqual({ ok: false, status: 409, error: 'already_chosen' });

    // 13 first clears at 20,000 Xu = 260,000 Xu
    for (let i = 0; i < 13; i++) {
      const claim = await claimStageClear(db, 'u1', i, 100 + i, () => 20_000);
      expect(claim.ok).toBe(true);
    }
    const unlocked = await unlockCharacter(db, 'u1', 'rogue', 200);
    expect(unlocked).toEqual({ ok: true, xu: 260_000 - CHARACTER_UNLOCK_PRICE, unlockedCharacters: ['knight', 'rogue'] });
    expect(await unlockCharacter(db, 'u1', 'rogue', 201)).toEqual({ ok: false, status: 409, error: 'already_unlocked' });
    expect(await unlockCharacter(db, 'u1', 'ironclad', 202)).toEqual({ ok: false, status: 402, error: 'insufficient_xu' });

    expect(await saveCloudProgress(db, 'u1', JSON.stringify({ level: 2 }), 1, 300)).toEqual({ ok: true, version: 2 });
    expect(await saveCloudProgress(db, 'u1', JSON.stringify({ level: 3 }), 1, 301)).toEqual({ ok: false, status: 409, error: 'version_conflict' });
    expect(await saveCloudProgress(db, 'u1', 'x'.repeat(70_000), 2, 302)).toEqual({ ok: false, status: 413, error: 'payload_too_large' });
  });

  it('gates scythe purchase by Chapter 1 clear + 200k Xu and sells cosmetic skins at fixed tiers', async () => {
    const db = makeMockDb();
    // Chapter 1 not yet cleared -> 403
    expect(await buyScythe(db, 'u1', 10)).toEqual({ ok: false, status: 403, error: 'chapter1_required' });

    // Clear stages 0, 1, 2 (60,000 Xu total) -> still insufficient Xu (402)
    for (let i = 0; i < 3; i++) {
      await claimStageClear(db, 'u1', i, 20 + i, () => 20_000);
    }
    expect(await buyScythe(db, 'u1', 30)).toEqual({ ok: false, status: 402, error: 'insufficient_xu' });

    // Clear 12 more stages (240k more -> 300k Xu total)
    for (let i = 3; i < 15; i++) {
      await claimStageClear(db, 'u1', i, 40 + i, () => 20_000);
    }
    expect(await buyScythe(db, 'u1', 60)).toEqual({ ok: true, xu: 300_000 - SCYTHE_PRICE, weaponId: 'scythe' });
    expect(await buyScythe(db, 'u1', 61)).toEqual({ ok: false, status: 409, error: 'already_owned' });

    // Cosmetic skins: 8k + 25k + 60k = 93k fits in 100k Xu; legendary (180k) fails with 402
    expect(await buyCosmeticSkin(db, 'u1', 'invalid', 70)).toEqual({ ok: false, status: 400, error: 'invalid_cosmetic' });
    expect(await buyCosmeticSkin(db, 'u1', 'common', 71)).toEqual({ ok: true, xu: 100_000 - COSMETIC_SKIN_PRICES.common, cosmeticId: 'common' });
    expect(await buyCosmeticSkin(db, 'u1', 'common', 72)).toEqual({ ok: false, status: 409, error: 'already_owned' });
    expect(await buyCosmeticSkin(db, 'u1', 'uncommon', 73)).toEqual({ ok: true, xu: 92_000 - COSMETIC_SKIN_PRICES.uncommon, cosmeticId: 'uncommon' });
    expect(await buyCosmeticSkin(db, 'u1', 'rare', 74)).toEqual({ ok: true, xu: 67_000 - COSMETIC_SKIN_PRICES.rare, cosmeticId: 'rare' });
    expect(await buyCosmeticSkin(db, 'u1', 'legendary', 75)).toEqual({ ok: false, status: 402, error: 'insufficient_xu' });
  });

  it('sells armor and rings server-side with price validation and duplicate protection', async () => {
    const db = makeMockDb();
    // 5 first clears * 20k = 100k Xu
    for (let i = 0; i < 5; i++) {
      await claimStageClear(db, 'u1', i, 10 + i, () => 20_000);
    }
    expect(await buyEquipment(db, 'u1', 'weapon', 'helm_common', 20)).toEqual({ ok: false, status: 400, error: 'invalid_kind' });
    expect(await buyEquipment(db, 'u1', 'armor', 'helm_mythic', 21)).toEqual({ ok: false, status: 400, error: 'invalid_item' });
    expect(await buyEquipment(db, 'u1', 'armor', 'helm_common', 22)).toEqual({
      ok: true,
      xu: 100_000 - ARMOR_PRICES.helm_common,
      kind: 'armor',
      itemId: 'helm_common',
    });
    expect(await buyEquipment(db, 'u1', 'armor', 'helm_common', 23)).toEqual({ ok: false, status: 409, error: 'already_owned' });
    expect(await buyEquipment(db, 'u1', 'ring', 'ring_silver', 24)).toEqual({
      ok: true,
      xu: 92_000 - RING_PRICES.ring_silver,
      kind: 'ring',
      itemId: 'ring_silver',
    });
    // Remaining 47,000 Xu < ring_earth_red 90,000 Xu
    expect(await buyEquipment(db, 'u1', 'ring', 'ring_earth_red', 25)).toEqual({ ok: false, status: 402, error: 'insufficient_xu' });
  });
});
