-- 3 bài/ngày trong 3 khung giờ (giờ đăng ngẫu nhiên trong khung)
INSERT INTO settings(key, value) VALUES ('videos_per_day', '3')
  ON CONFLICT(key) DO UPDATE SET value=excluded.value;
INSERT INTO settings(key, value) VALUES ('post_times', '["07:00-08:00","12:00-13:00","19:00-21:00"]')
  ON CONFLICT(key) DO UPDATE SET value=excluded.value;
