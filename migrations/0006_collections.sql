-- Video bộ sưu tập chiếm 1 slot trong lịch (khung giờ cuối ngày), cách N ngày 1 lần
CREATE TABLE IF NOT EXISTS collections (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  day          TEXT NOT NULL UNIQUE,            -- YYYY-MM-DD (giờ VN)
  slot         TEXT NOT NULL,                   -- HH:MM giờ đăng
  status       TEXT NOT NULL DEFAULT 'planned', -- planned|rendered|scheduled|posted|failed|skipped
  theme        TEXT,
  codes        TEXT,                            -- các mã trong video, cách nhau dấu phẩy
  caption      TEXT,
  video_file_id TEXT,
  tiktok_ref   TEXT,
  facebook_ref TEXT,
  error        TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
INSERT OR IGNORE INTO settings(key, value) VALUES ('collection_every', '2'), ('collection_anchor', '2026-12-05');
