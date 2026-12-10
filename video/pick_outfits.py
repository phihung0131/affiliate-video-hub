#!/usr/bin/env python3
"""Lập danh sách ứng viên đồ cho 1 video bộ sưu tập — công bằng, không lặp mã vừa dùng.

Vì sao cần: trước đây người chạy tự lướt sổ và "chọn đồ đẹp nhất" → cứ quay lại
vài mã quen (vd 0080/0150/0189 xuất hiện cùng nhau ở 2 video cách 8 ngày), còn
hàng trăm mã đạt chuẩn chưa lên video lần nào. `post_count` trên server chỉ tăng
cho video đơn, không tăng cho bộ sưu tập, nên không dùng được để xếp hạng.

Script này:
  1. lọc mã đạt chuẩn theo chủ đề (loại set/đầm/áo dài, nữ, score ≥ 3, đúng mùa,
     khớp dịp / phong cách / tông nếu có truyền),
  2. đọc lịch sử `collections[].codes` trong style_catalog.json,
  3. loại mã đã lên video trong `--cooldown-days` ngày gần nhất (mặc định 21;
     tự rút ngắn nếu không đủ ứng viên) và mã truyền qua `--exclude`,
  4. xếp theo số lần đã lên video (ít nhất trước), trong cùng mức bốc ngẫu nhiên
     bằng SystemRandom — không phụ thuộc thứ tự mã hay điểm số.

In ra JSON: {"cooldown_days", "pool", "shortlist": [{code, name, type, palette, colors, style, occasions, score, used}]}
Người chạy chọn đủ món TỪ shortlist (ưu tiên món đứng trước), chỉ được bỏ qua
món nào vì lý do hài hoà/lỗi hình — không chọn mã ngoài shortlist.

Dùng:
  python3 video/pick_outfits.py --catalog style_catalog.json --products products.json \
      --occasion "đi làm" --n 5 [--style ...] [--palette trắng-kem] [--type đầm] \
      [--exclude 0123 0456] [--today 2026-12-14] [--allow-hot]
"""
import argparse, json, random, datetime as dt
from collections import Counter

READY = ("set", "đầm", "áo dài")
ap = argparse.ArgumentParser()
ap.add_argument("--catalog", required=True)
ap.add_argument("--products", help="JSON GET /api/bot/products (để bỏ mã đang tắt)")
ap.add_argument("--n", type=int, required=True, help="số món video cần")
ap.add_argument("--k", type=int, default=None, help="độ dài shortlist (mặc định 3×n)")
ap.add_argument("--occasion", nargs="*", default=[], help="khớp ít nhất 1 dịp")
ap.add_argument("--style", nargs="*", default=[], help="khớp ít nhất 1 phong cách")
ap.add_argument("--palette", nargs="*", default=[], help="tông bắt buộc (chủ đề theo tông)")
ap.add_argument("--type", nargs="*", default=[], help="giới hạn loại (vd đầm)")
ap.add_argument("--season", nargs="*", default=[], help="giới hạn mùa (vd lạnh mát)")
ap.add_argument("--exclude", nargs="*", default=[], help="mã của video khác trong lượt / video đơn cùng ngày")
ap.add_argument("--today", default=None, help="YYYY-MM-DD, mặc định hôm nay (giờ VN)")
ap.add_argument("--cooldown-days", type=int, default=21)
ap.add_argument("--allow-hot", action="store_true", help="cho đồ mùa nóng vào tháng 11–2 (đi biển/du lịch/đi tiệc)")
ap.add_argument("--seed", type=int, default=None, help="chỉ để test")
a = ap.parse_args()

cat = json.load(open(a.catalog))
P = cat["products"]
enabled = None
if a.products:
    d = json.load(open(a.products))
    enabled = {p["code"] for p in (d.get("products", d) if isinstance(d, dict) else d) if p.get("enabled")}

today = dt.date.fromisoformat(a.today) if a.today else (dt.datetime.utcnow() + dt.timedelta(hours=7)).date()
cold = today.month in (11, 12, 1, 2)

def fits(code, v):
    if enabled is not None and code not in enabled: return False
    if v.get("type") not in READY or v.get("audience", "nữ") != "nữ" or (v.get("score") or 0) < 3: return False
    if cold and v.get("season") == "nóng" and not a.allow_hot: return False
    if a.type and v.get("type") not in a.type: return False
    if a.season and v.get("season") not in a.season: return False
    if a.palette and v.get("palette") not in a.palette: return False
    if a.occasion and not set(a.occasion) & set(v.get("occasions", [])): return False
    if a.style and not set(a.style) & set(v.get("style", [])): return False
    return True

cands = [c for c, v in P.items() if fits(c, v) and c not in set(a.exclude)]

used, last = Counter(), {}
for h in cat.get("collections", []):
    day = h.get("day")
    for c in h.get("codes") or []:
        used[c] += 1
        if day and (c not in last or day > last[c]): last[c] = day

k = a.k or 3 * a.n
cool = a.cooldown_days
while True:
    cut = (today - dt.timedelta(days=cool)).isoformat()
    pool = [c for c in cands if last.get(c, "") < cut or c not in last]
    if len(pool) >= max(a.n, min(k, len(cands))) or cool <= 7:
        break
    cool -= 2
if len(pool) < a.n:
    raise SystemExit(f"Chủ đề này chỉ có {len(pool)} mã hợp (cần {a.n}) — đổi chủ đề hoặc nới điều kiện")

rng = random.Random(a.seed) if a.seed is not None else random.SystemRandom()
rng.shuffle(pool)
pool.sort(key=lambda c: used[c])  # sort ổn định: ít dùng trước, cùng mức giữ thứ tự ngẫu nhiên
short = pool[:k]
keys = ("name", "type", "palette", "colors", "style", "occasions", "score", "front", "hero")
print(json.dumps({"cooldown_days": cool, "pool": len(pool),
                  "shortlist": [dict(code=c, used=used[c], **{x: P[c].get(x) for x in keys}) for c in short]},
                 ensure_ascii=False, indent=1))
