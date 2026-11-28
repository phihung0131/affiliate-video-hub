-- Bật Threads (ảnh) trong danh sách nền tảng đăng (chạy 1 lần; giữ nguyên các nền tảng đang bật)
UPDATE settings
SET value = CASE
  WHEN value = '[]' THEN '["threads"]'
  ELSE substr(value, 1, length(value) - 1) || ',"threads"]'
END
WHERE key = 'platforms' AND value NOT LIKE '%threads%';
