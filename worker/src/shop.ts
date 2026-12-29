import {
  ARMOR_PRICES,
  CHARACTER_UNLOCK_PRICE,
  COSMETIC_SKIN_PRICES,
  RING_PRICES,
  SCYTHE_PRICE,
  computeStageReward,
  isCharacterId,
  type CharacterId,
} from './economy';

export interface DbStatementLike {
  bind(...values: unknown[]): DbStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface DbLike {
  prepare(sql: string): DbStatementLike;
  batch?(statements: DbStatementLike[]): Promise<{ meta: { changes: number } }[]>;
}

export const MAX_SAVE_BYTES = 64 * 1024;
export const MAX_STAGE_INDEX = 14;

export interface PlayerProfile {
  userId: string;
  displayName: string;
  xu: number;
  starterCharacter: CharacterId | null;
  unlockedCharacters: CharacterId[];
  saveVersion: number;
  dataJson: string;
  clearedStages: number[];
  inventory: { kind: string; id: string }[];
}

function parseUnlockedCharacters(raw: unknown, starter: CharacterId | null): CharacterId[] {
  const out = new Set<CharacterId>();
  if (starter) out.add(starter);
  if (typeof raw === 'string') {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (isCharacterId(item)) out.add(item);
        }
      }
    } catch {
      // Ignore malformed JSON and keep starter if present.
    }
  }
  return Array.from(out);
}

export async function ensureUserRows(db: DbLike, userId: string, nowMs: number): Promise<void> {
  await db.prepare('INSERT OR IGNORE INTO wallets (user_id, xu, updated_at) VALUES (?, 0, ?)').bind(userId, nowMs).run();
  await db
    .prepare("INSERT OR IGNORE INTO saves (user_id, starter_character, unlocked_characters, data_json, version, updated_at) VALUES (?, NULL, '[]', '{}', 1, ?)")
    .bind(userId, nowMs)
    .run();
  await db
    .prepare('INSERT OR IGNORE INTO replay_buckets (user_id, used_replays, last_refill_at) VALUES (?, 0, ?)')
    .bind(userId, nowMs)
    .run();
}

export async function getPlayerProfile(db: DbLike, userId: string): Promise<PlayerProfile | null> {
  const user = await db
    .prepare('SELECT id, display_name FROM users WHERE id = ?')
    .bind(userId)
    .first<{ id: string; display_name: string }>();
  if (!user) return null;

  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();

  const save = await db
    .prepare('SELECT starter_character, unlocked_characters, data_json, version FROM saves WHERE user_id = ?')
    .bind(userId)
    .first<{ starter_character: string | null; unlocked_characters: string; data_json: string; version: number }>();

  const clears = await db
    .prepare('SELECT stage_index FROM stage_clears WHERE user_id = ? ORDER BY stage_index ASC')
    .bind(userId)
    .all<{ stage_index: number }>();

  const inventory = await db.prepare(
    'SELECT item_type AS kind, item_id AS id FROM inventory WHERE user_id = ? AND quantity > 0',
  ).bind(userId).all<{ kind: string; id: string }>();
  const starter = isCharacterId(save?.starter_character) ? save.starter_character : null;
  return {
    userId: user.id,
    displayName: user.display_name,
    xu: wallet ? Math.max(0, Math.floor(wallet.xu)) : 0,
    starterCharacter: starter,
    unlockedCharacters: parseUnlockedCharacters(save?.unlocked_characters, starter),
    saveVersion: save ? Math.max(1, Math.floor(save.version)) : 1,
    dataJson: save?.data_json ?? '{}',
    clearedStages: clears.results.map((r) => r.stage_index),
    inventory: inventory.results,
  };
}

export async function selectStarterCharacter(
  db: DbLike,
  userId: string,
  charId: unknown,
  nowMs: number,
): Promise<{ ok: true; starterCharacter: CharacterId; unlockedCharacters: CharacterId[] } | { ok: false; status: number; error: string }> {
  if (!isCharacterId(charId)) {
    return { ok: false, status: 400, error: 'invalid_character' };
  }
  await ensureUserRows(db, userId, nowMs);
  const unlockedJson = JSON.stringify([charId]);
  const res = await db
    .prepare('UPDATE saves SET starter_character = ?, unlocked_characters = ?, updated_at = ? WHERE user_id = ? AND starter_character IS NULL')
    .bind(charId, unlockedJson, nowMs, userId)
    .run();
  if (res.meta.changes === 0) {
    return { ok: false, status: 409, error: 'already_chosen' };
  }
  return { ok: true, starterCharacter: charId, unlockedCharacters: [charId] };
}

export async function unlockCharacter(
  db: DbLike,
  userId: string,
  charId: unknown,
  nowMs: number,
): Promise<
  | { ok: true; xu: number; unlockedCharacters: CharacterId[] }
  | { ok: false; status: number; error: string }
> {
  if (!isCharacterId(charId)) {
    return { ok: false, status: 400, error: 'invalid_character' };
  }
  await ensureUserRows(db, userId, nowMs);
  const save = await db
    .prepare('SELECT starter_character, unlocked_characters FROM saves WHERE user_id = ?')
    .bind(userId)
    .first<{ starter_character: string | null; unlocked_characters: string }>();
  const starter = isCharacterId(save?.starter_character) ? save.starter_character : null;
  if (!starter) {
    return { ok: false, status: 409, error: 'starter_not_chosen' };
  }
  const unlocked = parseUnlockedCharacters(save?.unlocked_characters, starter);
  if (unlocked.includes(charId)) {
    return { ok: false, status: 409, error: 'already_unlocked' };
  }

  // Atomic balance check & deduction prevents concurrent double-spend.
  const debit = await db
    .prepare('UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ?')
    .bind(CHARACTER_UNLOCK_PRICE, nowMs, userId, CHARACTER_UNLOCK_PRICE)
    .run();
  if (debit.meta.changes === 0) {
    return { ok: false, status: 402, error: 'insufficient_xu' };
  }

  const nextUnlocked = [...unlocked, charId];
  await db
    .prepare('UPDATE saves SET unlocked_characters = ?, updated_at = ? WHERE user_id = ?')
    .bind(JSON.stringify(nextUnlocked), nowMs, userId)
    .run();

  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();

  return { ok: true, xu: wallet?.xu ?? 0, unlockedCharacters: nextUnlocked };
}

export async function claimStageClear(
  db: DbLike,
  userId: string,
  stageIndex: unknown,
  nowMs: number,
  randomInt?: (min: number, max: number) => number,
  runId?: string,
): Promise<
  | { ok: true; xuAwarded: number; xu: number; isFirstClear: boolean; multiplier: number; usedReplays: number }
  | { ok: false; status: number; error: string }
> {
  if (
    typeof stageIndex !== 'number' ||
    !Number.isInteger(stageIndex) ||
    stageIndex < 0 ||
    stageIndex > MAX_STAGE_INDEX
  ) {
    return { ok: false, status: 400, error: 'invalid_stage' };
  }
  await ensureUserRows(db, userId, nowMs);

  if (runId && db.batch) {
    const prior = await db.prepare(
      'SELECT stage_index, xu_awarded, first_clear, multiplier, used_replays FROM stage_awards WHERE user_id = ? AND run_id = ?',
    ).bind(userId, runId).first<{ stage_index: number; xu_awarded: number; first_clear: number; multiplier: number; used_replays: number }>();
    if (prior) {
      if (prior.stage_index !== stageIndex) return { ok: false, status: 409, error: 'run_stage_mismatch' };
      const wallet = await db.prepare('SELECT xu FROM wallets WHERE user_id = ?').bind(userId).first<{ xu: number }>();
      return { ok: true, xuAwarded: prior.xu_awarded, xu: wallet?.xu ?? 0, isFirstClear: Boolean(prior.first_clear),
        multiplier: prior.multiplier, usedReplays: prior.used_replays };
    }
  }

  const existing = await db
    .prepare('SELECT stage_index FROM stage_clears WHERE user_id = ? AND stage_index = ?')
    .bind(userId, stageIndex)
    .first<{ stage_index: number }>();
  const isFirstClear = !existing;

  const bucket = await db
    .prepare('SELECT used_replays, last_refill_at FROM replay_buckets WHERE user_id = ?')
    .bind(userId)
    .first<{ used_replays: number; last_refill_at: number }>();

  const reward = computeStageReward({
    stageIndex,
    isFirstClear,
    usedReplays: bucket?.used_replays ?? 0,
    lastRefillAt: bucket?.last_refill_at ?? nowMs,
    nowMs,
    randomInt,
  });

  if (runId && db.batch && bucket) {
    const exists = isFirstClear ? 'NOT EXISTS' : 'EXISTS';
    const receipt = db.prepare(
      `INSERT OR IGNORE INTO stage_awards (user_id, run_id, stage_index, xu_awarded, first_clear, multiplier, used_replays)
       SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${exists}
       (SELECT 1 FROM stage_clears WHERE user_id = ? AND stage_index = ?)
       AND EXISTS (SELECT 1 FROM replay_buckets WHERE user_id = ? AND used_replays = ? AND last_refill_at = ?)`,
    ).bind(userId, runId, stageIndex, reward.xuAwarded, Number(isFirstClear), reward.multiplier, reward.usedReplays,
      userId, stageIndex, userId, bucket.used_replays, bucket.last_refill_at);
    const progress = isFirstClear
      ? db.prepare('INSERT INTO stage_clears (user_id, stage_index, first_cleared_at) SELECT ?, ?, ? WHERE changes() = 1')
        .bind(userId, stageIndex, nowMs)
      : db.prepare('UPDATE replay_buckets SET used_replays = ?, last_refill_at = ? WHERE user_id = ? AND changes() = 1')
        .bind(reward.usedReplays, reward.lastRefillAt, userId);
    const wallet = db.prepare('UPDATE wallets SET xu = xu + ?, updated_at = ? WHERE user_id = ? AND changes() = 1')
      .bind(reward.xuAwarded, nowMs, userId);
    const [written] = await db.batch([receipt, progress, wallet]);
    if (!written.meta.changes) return { ok: false, status: 409, error: 'retry_award' };
  } else {
    if (isFirstClear) {
      await db
        .prepare('INSERT INTO stage_clears (user_id, stage_index, first_cleared_at) VALUES (?, ?, ?)')
        .bind(userId, stageIndex, nowMs)
        .run();
    } else {
      await db
        .prepare('UPDATE replay_buckets SET used_replays = ?, last_refill_at = ? WHERE user_id = ?')
        .bind(reward.usedReplays, reward.lastRefillAt, userId)
        .run();
    }

    await db
      .prepare('UPDATE wallets SET xu = xu + ?, updated_at = ? WHERE user_id = ?')
      .bind(reward.xuAwarded, nowMs, userId)
      .run();

  }

  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();

  return {
    ok: true,
    xuAwarded: reward.xuAwarded,
    xu: wallet?.xu ?? reward.xuAwarded,
    isFirstClear,
    multiplier: reward.multiplier,
    usedReplays: reward.usedReplays,
  };
}

export async function saveCloudProgress(
  db: DbLike,
  userId: string,
  dataJson: unknown,
  expectedVersion: unknown,
  nowMs: number,
): Promise<{ ok: true; version: number } | { ok: false; status: number; error: string }> {
  if (typeof dataJson !== 'string') {
    return { ok: false, status: 400, error: 'invalid_payload' };
  }
  if (new TextEncoder().encode(dataJson).byteLength > MAX_SAVE_BYTES) {
    return { ok: false, status: 413, error: 'payload_too_large' };
  }
  try {
    const parsed = JSON.parse(dataJson);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: 'invalid_json' };
    }
  } catch {
    return { ok: false, status: 400, error: 'invalid_json' };
  }
  if (typeof expectedVersion !== 'number' || !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return { ok: false, status: 400, error: 'invalid_version' };
  }

  await ensureUserRows(db, userId, nowMs);
  const res = await db
    .prepare('UPDATE saves SET data_json = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?')
    .bind(dataJson, nowMs, userId, expectedVersion)
    .run();
  if (res.meta.changes === 0) {
    return { ok: false, status: 409, error: 'version_conflict' };
  }
  return { ok: true, version: expectedVersion + 1 };
}

// D1 executes the two writes as one transaction. The inventory insert is
// conditioned on the debit performed immediately before it in the same batch.
async function purchaseInventory(db: DbLike, uid: string, kind: string, id: string, price: number, nowMs: number) {
  if (!db.batch) return undefined; // Test adapter implements the existing individual statements.
  const debit = db.prepare(
    'UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ? AND NOT EXISTS (SELECT 1 FROM inventory WHERE user_id = ? AND item_type = ? AND item_id = ?)',
  ).bind(price, nowMs, uid, price, uid, kind, id);
  const grant = db.prepare(
    'INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) SELECT ?, ?, ?, 1, ? WHERE changes() = 1',
  ).bind(uid, kind, id, nowMs);
  const [result] = await db.batch([debit, grant]);
  if (result.meta.changes === 0) {
    const owned = await db.prepare('SELECT quantity FROM inventory WHERE user_id = ? AND item_type = ? AND item_id = ?')
      .bind(uid, kind, id).first();
    return owned ? { ok: false as const, status: 409, error: 'already_owned' }
      : { ok: false as const, status: 402, error: 'insufficient_xu' };
  }
  const wallet = await db.prepare('SELECT xu FROM wallets WHERE user_id = ?').bind(uid).first<{ xu: number }>();
  return { ok: true as const, xu: wallet?.xu ?? 0 };
}

export async function buyScythe(
  db: DbLike,
  userId: string,
  nowMs: number,
): Promise<
  | { ok: true; xu: number; weaponId: 'scythe' }
  | { ok: false; status: number; error: string }
> {
  await ensureUserRows(db, userId, nowMs);
  const clears = await db
    .prepare('SELECT stage_index FROM stage_clears WHERE user_id = ? ORDER BY stage_index ASC')
    .bind(userId)
    .all<{ stage_index: number }>();
  const clearedSet = new Set(clears.results.map((r) => r.stage_index));
  if (!clearedSet.has(0) || !clearedSet.has(1) || !clearedSet.has(2)) {
    return { ok: false, status: 403, error: 'chapter1_required' };
  }
  const atomic = await purchaseInventory(db, userId, 'weapon', 'scythe', SCYTHE_PRICE, nowMs);
  if (atomic) return atomic.ok ? { ...atomic, weaponId: 'scythe' as const } : atomic;
  const owned = await db
    .prepare("SELECT quantity FROM inventory WHERE user_id = ? AND item_type = 'weapon' AND item_id = 'scythe'")
    .bind(userId)
    .first<{ quantity: number }>();
  if (owned) {
    return { ok: false, status: 409, error: 'already_owned' };
  }
  const debit = await db
    .prepare('UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ?')
    .bind(SCYTHE_PRICE, nowMs, userId, SCYTHE_PRICE)
    .run();
  if (debit.meta.changes === 0) {
    return { ok: false, status: 402, error: 'insufficient_xu' };
  }
  await db
    .prepare("INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, 'weapon', 'scythe', 1, ?)")
    .bind(userId, nowMs)
    .run();
  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();
  return { ok: true, xu: wallet?.xu ?? 0, weaponId: 'scythe' };
}

export async function buyCosmeticSkin(
  db: DbLike,
  userId: string,
  tier: unknown,
  nowMs: number,
): Promise<
  | { ok: true; xu: number; cosmeticId: keyof typeof COSMETIC_SKIN_PRICES }
  | { ok: false; status: number; error: string }
> {
  if (typeof tier !== 'string' || !Object.prototype.hasOwnProperty.call(COSMETIC_SKIN_PRICES, tier)) {
    return { ok: false, status: 400, error: 'invalid_cosmetic' };
  }
  const cosmeticId = tier as keyof typeof COSMETIC_SKIN_PRICES;
  const price = COSMETIC_SKIN_PRICES[cosmeticId];
  await ensureUserRows(db, userId, nowMs);
  const atomic = await purchaseInventory(db, userId, 'cosmetic', cosmeticId, price, nowMs);
  if (atomic) return atomic.ok ? { ...atomic, cosmeticId } : atomic;
  const owned = await db
    .prepare("SELECT quantity FROM inventory WHERE user_id = ? AND item_type = 'cosmetic' AND item_id = ?")
    .bind(userId, cosmeticId)
    .first<{ quantity: number }>();
  if (owned) {
    return { ok: false, status: 409, error: 'already_owned' };
  }
  const debit = await db
    .prepare('UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ?')
    .bind(price, nowMs, userId, price)
    .run();
  if (debit.meta.changes === 0) {
    return { ok: false, status: 402, error: 'insufficient_xu' };
  }
  await db
    .prepare("INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, 'cosmetic', ?, 1, ?)")
    .bind(userId, cosmeticId, nowMs)
    .run();
  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();
  return { ok: true, xu: wallet?.xu ?? 0, cosmeticId };
}

export async function buyEquipment(
  db: DbLike,
  userId: string,
  kind: unknown,
  itemId: unknown,
  nowMs: number,
): Promise<
  | { ok: true; xu: number; kind: 'armor' | 'ring'; itemId: string }
  | { ok: false; status: number; error: string }
> {
  if (kind !== 'armor' && kind !== 'ring') {
    return { ok: false, status: 400, error: 'invalid_kind' };
  }
  if (typeof itemId !== 'string') {
    return { ok: false, status: 400, error: 'invalid_item' };
  }
  const table = kind === 'armor' ? ARMOR_PRICES : RING_PRICES;
  if (!Object.prototype.hasOwnProperty.call(table, itemId)) {
    return { ok: false, status: 400, error: 'invalid_item' };
  }
  const price = (table as Record<string, number>)[itemId];
  await ensureUserRows(db, userId, nowMs);
  const atomic = await purchaseInventory(db, userId, kind, itemId, price, nowMs);
  if (atomic) return atomic.ok ? { ...atomic, kind, itemId } : atomic;
  const owned = await db
    .prepare('SELECT quantity FROM inventory WHERE user_id = ? AND item_type = ? AND item_id = ?')
    .bind(userId, kind, itemId)
    .first<{ quantity: number }>();
  if (owned) {
    return { ok: false, status: 409, error: 'already_owned' };
  }
  const debit = await db
    .prepare('UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ?')
    .bind(price, nowMs, userId, price)
    .run();
  if (debit.meta.changes === 0) {
    return { ok: false, status: 402, error: 'insufficient_xu' };
  }
  await db
    .prepare('INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, ?, ?, 1, ?)')
    .bind(userId, kind, itemId, nowMs)
    .run();
  const wallet = await db
    .prepare('SELECT xu FROM wallets WHERE user_id = ?')
    .bind(userId)
    .first<{ xu: number }>();
  return { ok: true, xu: wallet?.xu ?? 0, kind, itemId };
}
