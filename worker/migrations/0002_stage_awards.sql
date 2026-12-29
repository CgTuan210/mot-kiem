CREATE TABLE IF NOT EXISTS stage_awards (
  user_id TEXT NOT NULL REFERENCES users(id),
  run_id TEXT NOT NULL,
  stage_index INTEGER NOT NULL,
  xu_awarded INTEGER NOT NULL,
  first_clear INTEGER NOT NULL,
  multiplier REAL NOT NULL,
  used_replays INTEGER NOT NULL,
  PRIMARY KEY (user_id, run_id)
);
