-- Thống kê lượt tìm chính xác: mỗi IP (đã băm, không lưu IP gốc) chỉ tính 1 lượt / mã / 30 phút
ALTER TABLE searches ADD COLUMN ip_hash TEXT;
ALTER TABLE searches ADD COLUMN counted INTEGER NOT NULL DEFAULT 1;
ALTER TABLE searches ADD COLUMN bot INTEGER NOT NULL DEFAULT 0;
ALTER TABLE searches ADD COLUMN source TEXT;
CREATE INDEX IF NOT EXISTS idx_searches_dedupe ON searches(code, ip_hash, counted, at);
