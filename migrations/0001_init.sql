-- Sản phẩm: mỗi folder Drive trong "Tài nguyên" = 1 sản phẩm, mã 4 số tăng dần
CREATE TABLE IF NOT EXISTS products (
  code        TEXT PRIMARY KEY,               -- '0000'..'9999'
  folder_id   TEXT NOT NULL UNIQUE,           -- Drive folder id
  folder_name TEXT NOT NULL,                  -- shopee short code (tên folder)
  folder_created_at TEXT,                     -- createdTime của folder trên Drive
  name_raw    TEXT,                           -- tên lộn xộn trên sàn (name.txt)
  name        TEXT,                           -- tên đã làm gọn
  link        TEXT,                           -- link mua (link.txt)
  enabled     INTEGER NOT NULL DEFAULT 1,     -- 0 = bỏ qua khi chọn video
  post_count  INTEGER NOT NULL DEFAULT 0,
  last_posted_at TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- Lịch đăng: mỗi dòng = 1 video cần làm/đăng trong 1 ngày
CREATE TABLE IF NOT EXISTS posts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  day         TEXT NOT NULL,                  -- YYYY-MM-DD (giờ VN)
  slot        TEXT NOT NULL,                  -- HH:MM giờ đăng
  code        TEXT NOT NULL REFERENCES products(code),
  status      TEXT NOT NULL DEFAULT 'planned',-- planned|rendered|scheduled|posted|failed|skipped
  caption     TEXT,
  video_file_id TEXT,                         -- file video đã dựng trên Drive
  tiktok_ref  TEXT,
  facebook_ref TEXT,
  error       TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE(day, slot)
);
CREATE INDEX IF NOT EXISTS idx_posts_day ON posts(day);

-- Lịch sử tìm kiếm: KHÔNG lưu IP hay thông tin cá nhân
CREATE TABLE IF NOT EXISTS searches (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  code   TEXT NOT NULL,
  found  INTEGER NOT NULL,
  at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_searches_at ON searches(at);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO settings(key, value) VALUES
  ('videos_per_day', '1'),
  ('post_times', '["19:30"]'),
  ('timezone', 'Asia/Ho_Chi_Minh'),
  ('platforms', '["tiktok","facebook"]'),
  ('paused', '0');
