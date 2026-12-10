#!/usr/bin/env python3
"""Chọn nhạc nền cho video bộ sưu tập — ngẫu nhiên thật, không lặp bài vừa dùng.

Vì sao cần: trước đây người chạy tự "chọn ngẫu nhiên" từ trang đầu kết quả tìm
trên Drive (Drive chỉ trả ~5 file/trang, sắp theo độ liên quan) nên cứ quay
vòng vài bài đầu. Script này:
  1. nhận DANH SÁCH ĐỦ mọi bài trong thư mục `Nhạc nền` (đã lật hết các trang),
  2. đọc lịch sử nhạc đã dùng (`collections[].music` trong style_catalog.json),
  3. loại các bài dùng trong `--cooldown` video gần nhất (mặc định: một nửa kho, tối đa 20),
  4. ưu tiên bài chưa từng dùng / dùng ít nhất, rồi bốc ngẫu nhiên đều bằng
     SystemRandom (không phụ thuộc thứ tự danh sách).

Dùng:
  python3 video/pick_music.py --tracks tracks.json --catalog style_catalog.json --n 2
  tracks.json: [{"id": "...", "title": "...mp3"}, ...]  (hoặc đúng JSON search_files trả về: {"files": [...]})
In ra JSON: [{"id", "title"}, ...]  — n bài khác nhau.
"""
import argparse, json, random
from collections import Counter

ap = argparse.ArgumentParser()
ap.add_argument("--tracks", required=True, nargs="+", help="1 hoặc nhiều file JSON (mỗi trang search_files một file cũng được)")
ap.add_argument("--catalog", help="style_catalog.json (lấy lịch sử collections[].music)")
ap.add_argument("--n", type=int, default=2)
ap.add_argument("--cooldown", type=int, default=None, help="số video gần nhất không được lặp nhạc")
ap.add_argument("--seed", type=int, default=None, help="chỉ để test; bỏ trống khi chạy thật")
a = ap.parse_args()

tracks, seen = [], set()
for path in a.tracks:
    d = json.load(open(path))
    for f in (d.get("files", []) if isinstance(d, dict) else d):
        t = f.get("title") or f.get("name") or ""
        if f.get("trashed") or not t.lower().endswith((".mp3", ".m4a", ".wav", ".aac")):
            continue
        if f["id"] not in seen:
            seen.add(f["id"]); tracks.append({"id": f["id"], "title": t})
if len(tracks) < a.n:
    raise SystemExit(f"Chỉ có {len(tracks)} bài nhạc, cần {a.n}")

history = []  # tên bài, cũ → mới
if a.catalog:
    for h in json.load(open(a.catalog)).get("collections", []):
        m = h.get("music")
        if m: history.append(m if isinstance(m, str) else m.get("title", ""))

use = Counter(history)
cool = a.cooldown if a.cooldown is not None else min(20, len(tracks) // 2)
recent = set(history[-cool:]) if cool > 0 else set()

pool = [t for t in tracks if t["title"] not in recent]
if len(pool) < a.n:  # kho quá nhỏ so với cooldown → lấy nửa kho lâu chưa dùng nhất
    last = {m: i for i, m in enumerate(history)}
    pool = sorted(tracks, key=lambda t: last.get(t["title"], -1))[: max(a.n, len(tracks) // 2)]

rng = random.Random(a.seed) if a.seed is not None else random.SystemRandom()
# ưu tiên bài dùng ít nhất trong pool, trong cùng mức thì bốc đều
picked = []
while len(picked) < a.n:
    left = [t for t in pool if t not in picked]
    lo = min(use[t["title"]] for t in left)
    picked.append(rng.choice([t for t in left if use[t["title"]] == lo]))
print(json.dumps(picked, ensure_ascii=False))
