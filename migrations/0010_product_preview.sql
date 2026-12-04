-- Ảnh + tiêu đề xem trước (og:image / og:title của link Shopee) cho danh sách "vừa đăng" trên trang tra mã
ALTER TABLE products ADD COLUMN image TEXT;
ALTER TABLE products ADD COLUMN og_title TEXT;
ALTER TABLE products ADD COLUMN image_at TEXT;
