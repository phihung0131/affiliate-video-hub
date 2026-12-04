-- Bình luận link sản phẩm vào Reel Facebook ĐÃ đăng (chạy trễ 1 ngày để không bị bóp tương tác).
-- Mỗi bài (video đơn hoặc bộ sưu tập) chỉ được bình luận 1 lần.
CREATE TABLE IF NOT EXISTS fb_comments (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ref_type    TEXT NOT NULL,          -- 'post' | 'collection'
  ref_id      INTEGER NOT NULL,       -- posts.id / collections.id
  day         TEXT NOT NULL,          -- ngày đăng bài (giờ VN)
  fb_video_id TEXT NOT NULL,          -- id Reel trên Facebook
  comment_id  TEXT,
  message     TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  UNIQUE(ref_type, ref_id)
);
