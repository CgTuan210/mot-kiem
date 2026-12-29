CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  telegram_sub TEXT UNIQUE NOT NULL,
  telegram_id TEXT,
  display_name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  code_verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  redirect_to TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS wallets (
  user_id TEXT PRIMARY KEY,
  xu INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS saves (
  user_id TEXT PRIMARY KEY,
  starter_character TEXT,
  unlocked_characters TEXT NOT NULL DEFAULT '[]',
  data_json TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS stage_clears (
  user_id TEXT NOT NULL,
  stage_index INTEGER NOT NULL,
  first_cleared_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, stage_index),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS replay_buckets (
  user_id TEXT PRIMARY KEY,
  used_replays INTEGER NOT NULL DEFAULT 0,
  last_refill_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS inventory (
  user_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  acquired_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, item_type, item_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS daily_quota (
  day TEXT PRIMARY KEY,
  http_requests INTEGER NOT NULL DEFAULT 0,
  ws_messages INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS chat_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_reports_target_time
  ON chat_reports(target_id, created_at);

CREATE TABLE IF NOT EXISTS chat_mutes (
  user_id TEXT PRIMARY KEY,
  muted_until INTEGER NOT NULL
);
