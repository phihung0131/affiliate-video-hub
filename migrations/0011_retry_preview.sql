-- Thử lại lấy ảnh xem trước cho các mã lần trước bị Shopee chặn
UPDATE products SET image_at = NULL WHERE image IS NULL;
