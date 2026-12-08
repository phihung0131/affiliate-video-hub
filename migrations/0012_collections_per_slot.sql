-- Chỉ làm video bộ sưu tập: mỗi khung giờ 1 bộ → nhiều bộ/ngày (khoá theo ngày + giờ thay vì ngày).
-- Giữ nguyên id (bảng fb_comments tham chiếu).
CREATE TABLE collections_new (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  day           TEXT NOT NULL,
  slot          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'planned',
  theme         TEXT,
  codes         TEXT,
  caption       TEXT,
  video_file_id TEXT,
  tiktok_ref    TEXT,
  facebook_ref  TEXT,
  error         TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  threads_ref   TEXT,
  UNIQUE(day, slot)
);
INSERT INTO collections_new (id, day, slot, status, theme, codes, caption, video_file_id, tiktok_ref, facebook_ref, error, created_at, updated_at, threads_ref)
  SELECT id, day, slot, status, theme, codes, caption, video_file_id, tiktok_ref, facebook_ref, error, created_at, updated_at, threads_ref FROM collections;
DROP TABLE collections;
ALTER TABLE collections_new RENAME TO collections;
DELETE FROM settings WHERE key IN ('collection_every', 'collection_anchor');
