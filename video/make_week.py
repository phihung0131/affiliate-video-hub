#!/usr/bin/env python3
"""Mẫu bộ sưu tập ("Outfit 7 ngày", "Hôm nay mặc gì đi làm", "3 set đi tiệc"...): ghép 3–7 sản phẩm, mỗi cảnh 1 set.

Cấu trúc (~15s, khớp nhịp nhạc):
  mở    lưới 7 ô (4 trên, 3 dưới) + hook 2 dòng
  ngày  mỗi ngày 1 cảnh ~1.6s: nhãn to "THỨ 2" + dòng "Đi làm · Mã 0008"
  cuối  bảng 7 dòng: ngày → tên set → mã, câu hỏi (không che mặt, không dòng giỏ hàng trừ khi bật cờ)

--days là file JSON: [{"label":"THỨ 2" (hoặc "SET 1"…),"dir":"/tmp/p0008","code":"0008","name":"Sơ mi lụa","when":"Đi làm",
                       "clip":"v1","frac":0.5,"zoom":1.12}, ...]  (clip/frac/zoom tuỳ chọn)
Mặt người mẫu được che bằng sticker trái tim (YuNet) như mẫu v2.
"""
import argparse, glob, json, math, os, subprocess, sys, tempfile
import cv2, librosa, numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Baloo-800.ttf")
MODEL = os.path.join(HERE, "models", "face_detection_yunet_2023mar.onnx")
W, H, FPS = 720, 1280, 30
CREAM = (252, 246, 241); ROSE = (150, 62, 82); INK = (43, 29, 34); PINK = (254, 44, 85)

ap = argparse.ArgumentParser()
ap.add_argument("--days", required=True)
ap.add_argument("--music", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--hook1", required=True)
ap.add_argument("--hook2", required=True)
ap.add_argument("--endq", default="Bà thích ngày nào nhất?")
ap.add_argument("--watermark", default="@dieplam1403")
ap.add_argument("--max-mb", type=float, default=20.0)
ap.add_argument("--music-start", type=float, default=None, help="giây bắt đầu nhạc (mặc định: bốc ngẫu nhiên trong các khúc sôi động)")
ap.add_argument("--seed", type=int, default=None, help="chỉ để test; bỏ trống khi chạy thật")
ap.add_argument("--face-cover", action="store_true", help="dán sticker che mặt (mặc định KHÔNG che, lộ mặt người mẫu)")
ap.add_argument("--cart-line", action="store_true", help="hiện dòng \"Giỏ hàng ở trang cá nhân\" ở thẻ cuối (mặc định tắt)")
a = ap.parse_args()
DAYS = json.load(open(a.days))
for _d in DAYS:
    _d["day"] = _d.get("label") or _d.get("day")
if not 3 <= len(DAYS) <= 7:
    sys.exit("Cần 3–7 set")
def short(lbl):
    return lbl.replace("THỨ ", "T").replace("CHỦ NHẬT", "CN")
work = tempfile.mkdtemp()

def clip_path(d):
    c = glob.glob(os.path.join(d["dir"], f"*_{d.get('clip', 'v1')}.mp4"))
    if not c:
        sys.exit(f"Thiếu clip {d.get('clip', 'v1')} trong {d['dir']}")
    return c[0]

# ---------------- nhạc ----------------
y, sr = librosa.load(a.music, sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
bpm = float(np.atleast_1d(tempo)[0])
while bpm < 70: bpm *= 2
while bpm > 150: bpm /= 2
beat = 60.0 / bpm
def snap(sec, mn=1):
    return max(mn, round(sec / beat)) * beat

plan = [("grid", None, snap(1.8, 2))] + [("day", i, snap(min(2.8, max(1.6, 11.2 / len(DAYS))), 2)) for i in range(len(DAYS))] + [("end", None, snap(2.6, 2))]
total = sum(p[2] for p in plan)
rms = librosa.feature.rms(y=y)[0]; music_len = len(y) / sr
# Chọn điểm bắt đầu: KHÔNG luôn lấy đúng khúc to nhất (cùng bài sẽ luôn ra cùng 1 khúc).
# Gom mọi phách đầu có năng lượng >= 85% khúc mạnh nhất, rồi bốc ngẫu nhiên trong đó.
import random as _random
_rng = _random.Random(a.seed) if a.seed is not None else _random.SystemRandom()
start = float(beats[0]) if len(beats) else 0.0
lo, hi = (music_len * .15, music_len * .9) if music_len > total * 2.5 else (0.0, music_len)
cs = np.concatenate([[0.0], np.cumsum(rms)]); fr = len(rms) / music_len; wl = max(1, int(total * fr)); cand = []
for b in beats:
    if b < lo or b + total > hi: continue
    i0 = int(b * fr); cand.append(((cs[min(len(rms), i0 + wl)] - cs[i0]) / wl, float(b)))
if cand:
    top = max(e for e, _ in cand)
    start = _rng.choice([b for e, b in cand if e >= top * .85])
if a.music_start is not None:
    start = a.music_start
if start + total > music_len:
    start = max(0.0, music_len - total - 0.05)

# ---------------- chữ ----------------
def font(sz): return ImageFont.truetype(FONT, sz)
def pill(text, sz, fg=INK, bg=(255, 255, 255), pad=(26, 14), alpha=238, maxw=W - 60):
    while True:
        f = font(sz); l, t, r, b = f.getbbox(text)
        if r - l + pad[0] * 2 <= maxw or sz <= 24: break
        sz -= 2
    w, h = r - l + pad[0] * 2, b - t + pad[1] * 2
    img = Image.new("RGBA", (w + 24, h + 24), (0, 0, 0, 0)); sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((12, 16, 12 + w, 16 + h), radius=h // 2, fill=(40, 10, 20, 70))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((12, 12, 12 + w, 12 + h), radius=h // 2, fill=bg + (alpha,))
    d.text((12 + pad[0] - l, 12 + pad[1] - t), text, font=f, fill=fg)
    return img

def hook_layer():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    p1 = pill(a.hook1, 56); p2 = pill(a.hook2, 54, fg=(255, 255, 255), bg=PINK, alpha=255)
    lay.alpha_composite(p1, ((W - p1.width) // 2, 140)); lay.alpha_composite(p2, ((W - p2.width) // 2, 140 + p1.height - 18))
    return lay

def day_layer(d):
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    p1 = pill(d["day"], 76, fg=(255, 255, 255), bg=PINK, alpha=255, pad=(34, 12))
    p2 = pill(f"{d['when']} · Mã {d['code']}", 40, maxw=W - 140)   # lệch trái tránh cột nút TikTok
    lay.alpha_composite(p1, ((W - p1.width) // 2 - 20, 880 - p1.height + 14))   # nhãn ngày ngay trên, tránh vùng mặt
    lay.alpha_composite(p2, ((W - p2.width) // 2 - 20, 880))
    return lay

def wm_layer():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if a.watermark:
        f = font(24); d = ImageDraw.Draw(lay)
        d.text((30, 112), a.watermark, font=f, fill=(60, 20, 35, 90)); d.text((28, 110), a.watermark, font=f, fill=(255, 255, 255, 160))
    return lay

def heart_sticker(size):
    S = 4 * size; img = Image.new("RGBA", (S, S), (0, 0, 0, 0)); pts = []
    for i in range(240):
        t = 2 * math.pi * i / 240; x = 16 * math.sin(t) ** 3
        yv = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((S / 2 + x * S / 38, S / 2 - yv * S / 38 + S * 0.03))
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon([(x + S * .02, yv + S * .03) for x, yv in pts], fill=(60, 10, 30, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * .02)))
    d = ImageDraw.Draw(img); d.polygon(pts, fill=(255, 255, 255, 255))
    d.polygon([(S / 2 + (x - S / 2) * .86, S / 2 + (yv - S / 2) * .86 + S * .01) for x, yv in pts], fill=(255, 120, 160, 255))
    d.ellipse((S * .30, S * .26, S * .42, S * .36), fill=(255, 205, 220, 255))
    return img.resize((size, size), Image.LANCZOS)

det = cv2.FaceDetectorYN.create(MODEL, "", (W, H), 0.8, 0.3, 50)
HOLD = 10
class Tracker:
    def __init__(self): self.tracks = []
    def reset(self): self.tracks = []
    def update(self, frame):
        det.setInputSize((frame.shape[1], frame.shape[0])); _, faces = det.detect(frame); found = []
        if faces is not None:
            for f in faces:
                x, y_, fw, fh = f[:4]
                if fw >= 12: found.append([x + fw / 2, y_ + fh * 0.48, max(fw, fh)])
        used = set()
        for tr in self.tracks:
            best, bd = None, 1e9
            for j, f in enumerate(found):
                if j in used: continue
                dd = math.hypot(f[0] - tr[0], f[1] - tr[1])
                if dd < bd and dd < tr[2] * 1.5: best, bd = j, dd
            if best is None: tr[3] += 1
            else:
                used.add(best); f = found[best]; k = .6
                tr[0] += k * (f[0] - tr[0]); tr[1] += k * (f[1] - tr[1]); tr[2] += k * (f[2] - tr[2]); tr[3] = 0
        for j, f in enumerate(found):
            if j not in used: self.tracks.append(f + [0])
        self.tracks = [t for t in self.tracks if t[3] <= HOLD]
        return self.tracks
tracker = Tracker(); _stk = {}
def put_stickers(im, tracks):
    if not a.face_cover:
        return
    for cx, cy, s, _ in tracks:
        size = int(s * 1.75); size -= size % 4
        if size < 16: continue
        if size not in _stk: _stk[size] = heart_sticker(size).rotate(-8, resample=Image.BICUBIC)
        im.alpha_composite(_stk[size], (int(cx - size / 2), int(cy - size / 2)))

def read_frames(path, frac, n):
    cap = cv2.VideoCapture(path); tf = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    s = max(0, min(int(round(frac * tf)), tf - n - 1)); cap.set(cv2.CAP_PROP_POS_FRAMES, s); out = []
    for _ in range(n):
        ok, fr = cap.read()
        if not ok: fr = out[-1] if out else np.zeros((H, W, 3), np.uint8)
        if fr.shape[:2] != (H, W):
            sc = max(W / fr.shape[1], H / fr.shape[0])
            fr = cv2.resize(fr, (int(fr.shape[1] * sc + .5), int(fr.shape[0] * sc + .5)), interpolation=cv2.INTER_LANCZOS4)
            y0 = (fr.shape[0] - H) // 2; x0 = (fr.shape[1] - W) // 2; fr = fr[y0:y0 + H, x0:x0 + W]
        out.append(fr)
    cap.release(); return out

def zoom(fr, z, cy_frac):
    if z <= 1.001: return fr
    cw, ch = W / z, H / z; cy = min(max(cy_frac * H, ch / 2), H - ch / 2); cx = W / 2
    M = np.float32([[z, 0, -(cx - cw / 2) * z], [0, z, -(cy - ch / 2) * z]])
    return cv2.warpAffine(fr, M, (W, H), flags=cv2.INTER_LANCZOS4)

def grade(fr):
    f = fr.astype(np.float32) / 255.0; f = np.clip(f * 1.03 + 0.02, 0, 1) ** 0.96
    return (f * 255).astype(np.uint8)

HOOK, WM = hook_layer(), wm_layer()
DAYL = [day_layer(d) for d in DAYS]
PATHS = [clip_path(d) for d in DAYS]

silent = f"{work}/silent.mp4"
proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                         "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", silent], stdin=subprocess.PIPE)
t_acc, fidx, seg = 0.0, 0, []
for kind, idx, dur in plan:
    n = int(round((t_acc + dur) * FPS)) - fidx; seg.append((t_acc, t_acc + dur, kind)); tracker.reset()
    if kind == "grid":
        srcs = [read_frames(p, d.get("frac", .5), n) for p, d in zip(PATHS, DAYS)]
    elif kind == "day":
        d = DAYS[idx]; src = read_frames(PATHS[idx], d.get("frac", .5), n); z = d.get("zoom", 1.12)
    for i in range(n):
        p = i / max(1, n - 1)
        if kind == "grid":
            canvas = np.full((H, W, 3), CREAM[::-1], np.uint8)
            top, gap = 300, 8; nr = 1 if len(DAYS) <= 3 else 2; h1 = (len(DAYS) + 1) // 2 if nr == 2 else len(DAYS)
            rows = [DAYS[:h1], DAYS[h1:]] if nr == 2 else [DAYS]; ph = (H - top - 40 - gap * (nr - 1)) // nr; k = 0
            for r, row in enumerate(rows):
                pw = (W - gap * (len(row) + 1)) // len(row)
                for c in range(len(row)):
                    fr = zoom(srcs[k][i], 1.15, .45)
                    sc = max(ph / H, pw / W)   # phủ kín ô (hàng ít ô thì ô rộng hơn khung)
                    small = cv2.resize(fr, (max(pw, int(W * sc + .5)), max(ph, int(H * sc + .5))), interpolation=cv2.INTER_AREA)
                    cx = small.shape[1] // 2; cy = int(small.shape[0] * .42)
                    y0 = max(0, min(small.shape[0] - ph, cy - ph // 2))
                    x = gap + c * (pw + gap); yy = top + r * (ph + gap)
                    canvas[yy:yy + ph, x:x + pw] = small[y0:y0 + ph, cx - pw // 2: cx - pw // 2 + pw]
                    k += 1
            frame = grade(canvas)
            im = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
            put_stickers(im, tracker.update(frame))
            dr = ImageDraw.Draw(im); k = 0
            for r, row in enumerate(rows):
                pw = (W - gap * (len(row) + 1)) // len(row)
                for c, dd in enumerate(row):
                    x = gap + c * (pw + gap) + pw // 2; yy = top + r * (ph + gap) + ph - 46
                    lab = pill(short(dd["day"]), 28, fg=ROSE, pad=(14, 6))
                    im.alpha_composite(lab, (x - lab.width // 2, yy - lab.height // 2))
            im.alpha_composite(HOOK)
        elif kind == "day":
            frame = grade(zoom(src[i], z + .05 * p, .42))
            im = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
            put_stickers(im, tracker.update(frame))
            k = min(1.0, i / 5); lay = DAYL[idx]
            if k < 1:
                tmp = Image.new("RGBA", (W, H), (0, 0, 0, 0)); tmp.alpha_composite(lay, (0, int((1 - k) * 24)))
                tmp.putalpha(tmp.getchannel("A").point(lambda v: int(v * k))); lay = tmp
            im.alpha_composite(lay)
        else:
            im = Image.new("RGBA", (W, H), CREAM + (255,))
            t1 = pill(a.endq, 50); im.alpha_composite(t1, ((W - t1.width) // 2, 160))
            f1, f2 = font(36), font(34); y0 = 300; row_h = 82 if len(DAYS) > 5 else 104
            tagw = max(f1.getbbox(short(x["day"]))[2] for x in DAYS) + 30
            dr = ImageDraw.Draw(im)
            for j, dd in enumerate(DAYS):
                yy = y0 + j * row_h; show = min(1.0, max(0.0, (i - j * 2) / 5))
                if show <= 0: continue
                a_ = int(255 * show)
                dr.rounded_rectangle((40, yy, W - 40, yy + row_h - 12), 22, fill=(255, 255, 255, a_))
                tag = short(dd["day"])
                dr.text((64, yy + 14), tag, font=f1, fill=PINK + (a_,))
                dr.text((64 + tagw, yy + 16), dd["name"], font=f2, fill=INK + (a_,))
                code = f"Mã {dd['code']}"; l, t_, r_, b_ = f2.getbbox(code)
                dr.text((W - 64 - (r_ - l), yy + 16), code, font=f2, fill=ROSE + (a_,))
            if a.cart_line:
                t3 = pill("Giỏ hàng ở trang cá nhân", 38, fg=(255, 255, 255), bg=PINK, alpha=255)
                im.alpha_composite(t3, ((W - t3.width) // 2, y0 + len(DAYS) * row_h + 24))
        im.alpha_composite(WM)
        proc.stdin.write(np.asarray(im.convert("RGB")).tobytes()); fidx += 1
    t_acc += dur
proc.stdin.close()
if proc.wait() != 0: sys.exit("ffmpeg lỗi")

def encode(crf):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-ss", f"{start:.3f}", "-i", a.music, "-filter_complex",
                    f"[1:a]atrim=0:{total:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.1,afade=t=out:st={total-0.6:.3f}:d=0.6[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", a.out], check=True)
crf = 19; encode(crf)
while os.path.getsize(a.out) > a.max_mb * 1e6 and crf < 29:
    crf += 2; encode(crf)
base = os.path.splitext(a.out)[0]; cover = base + "_cover.png"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-frames:v", "1", cover], check=True)
print(json.dumps({"out": a.out, "cover": cover, "seconds": round(total, 2), "bpm": round(bpm, 1), "music_start": round(start, 2), "music": os.path.basename(a.music),
                  "mb": round(os.path.getsize(a.out) / 1e6, 2), "crf": crf, "template": "week"}, ensure_ascii=False))
