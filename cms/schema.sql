CREATE TABLE IF NOT EXISTS editorial (
  key TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('page', 'post')),
  revision INTEGER NOT NULL,
  draft TEXT NOT NULL,
  published TEXT,
  edited_by TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
