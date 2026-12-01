"""Mẫu dựng MỚI (v2) cho video affiliate @dieplam1403 — mở đầu lưới 3 góc + hook, cắt nhanh, chữ thông tin,
sticker trái tim che mặt, thẻ màu + mã ở cuối. Dùng chung folder sản phẩm và nhạc với make_video.py.

python3 make_video_v2.py --dir PRODUCT_DIR --code 0007 --music song.mp3 --out out.mp4 \
    --hook1 "Mặc áo này đi cafe" --hook2 "bà chấm mấy điểm?" \
    --info "Freesize · thun co giãn 4 chiều|Cổ lệch vạt chéo, phối nơ|3 màu: xám · trắng · chấm đỏ|Phối short hay jeans đều hợp" \
    [--colors "560,170,960,840"] [--trip "0.12,0.80,0.62"]

Cấu trúc (~13–16s, cắt theo nhịp nhạc):
  0s     lưới 3 góc (v1 | v2 | v3) đánh số 1-2-3 + hook 2 dòng  → khung 0 cũng là ảnh bìa
  ~1.5s  3 cắt nhanh, cắt thẳng: cận sản phẩm / xoay người / bước đi
  ~3s    4 cảnh ~2s, khung cắt tập trung vào sản phẩm, mỗi cảnh 1 dòng --info
  cuối   ảnh sản phẩm (vùng --colors nếu có) + "Bà chọn màu nào?" + "Mã XXXX" + "Giỏ hàng ở trang cá nhân"
--trip: vị trí (tỉ lệ 0..1 độ dài clip) lấy khung cho 3 ô mở đầu; đổi nếu ô nào là góc quay lưng.
In ra JSON: out, cover, seconds, bpm, music_start, mb, crf, shots (4 ảnh cho Threads).
"""
import argparse, glob, json, math, os, subprocess, sys
import cv2, numpy as np, librosa
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Baloo-800.ttf")
MODEL = os.path.join(HERE, "models", "face_detection_yunet_2023mar.onnx")
W, H, FPS = 720, 1280, 24
CREAM = (252, 246, 241)
ROSE = (150, 62, 82)
INK = (43, 29, 34)
PINK = (254, 44, 85)

ap = argparse.ArgumentParser()
for k in ["dir", "music", "code", "out", "hook1", "hook2", "info"]:
    ap.add_argument("--" + k, required=True)
ap.add_argument("--colors", default="", help="vùng ảnh sản phẩm có các màu: x0,y0,x1,y1 (bỏ trống = cả ảnh)")
ap.add_argument("--trip", default="0.12,0.80,0.62", help="tỉ lệ vị trí lấy khung cho 3 ô mở đầu (v1,v2,v3)")
ap.add_argument("--endq", default="Bà chọn màu nào?", help="câu hỏi ở thẻ cuối (SP 1 màu: \"Bà chấm mấy điểm?\")")
ap.add_argument("--face-cover", action="store_true", help="dán sticker che mặt (mặc định KHÔNG che)")
ap.add_argument("--cart-line", action="store_true", help="hiện dòng \"Giỏ hàng ở trang cá nhân\" (mặc định tắt)")
ap.add_argument("--watermark", default="@dieplam1403")
ap.add_argument("--max-mb", type=float, default=20.0)
a = ap.parse_args()
INFO = [s.strip() for s in a.info.split("|") if s.strip()]
TRIP = [float(x) for x in a.trip.split(",")]
work = os.path.splitext(a.out)[0] + "_work"
os.makedirs(work, exist_ok=True)

def find(p):
    m = sorted(glob.glob(os.path.join(a.dir, p)))
    if not m:
        sys.exit(f"Thiếu file {p} trong {a.dir}")
    return m[0]
CLIPS = {f"v{i}": find(f"*_v{i}.mp4") for i in (1, 2, 3)}
prods = [p for p in glob.glob(os.path.join(a.dir, "*.jpg")) if not p.endswith("_img.jpg")]
PROD = prods[0] if prods else find("*.jpg")

def clip_len(p):
    cap = cv2.VideoCapture(p); n = cap.get(cv2.CAP_PROP_FRAME_COUNT); f = cap.get(cv2.CAP_PROP_FPS) or FPS; cap.release()
    return max(1.0, n / f)
D = {k: clip_len(v) for k, v in CLIPS.items()}

# ---------------- nhạc ----------------
y, sr = librosa.load(a.music, sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
bpm = float(np.atleast_1d(tempo)[0])
while bpm < 70:
    bpm *= 2
while bpm > 150:
    bpm /= 2
beat = 60.0 / bpm
def snap(sec, mn=1):
    return max(mn, round(sec / beat)) * beat

# (kiểu, clip, vị trí 0..1 trong clip, độ dài, zoom đầu, zoom cuối, tâm dọc 0..1, chữ)
plan = [
    ("trip", None, 0, snap(1.7, 2), 1, 1, .5, "hook"),
    ("shot", "v3", .70, snap(0.75), 1.55, 1.62, .30, "hook"),   # cận sản phẩm
    ("shot", "v2", .40, snap(0.75), 1.15, 1.20, .38, None),     # xoay người
    ("shot", "v1", .52, snap(0.75), 1.10, 1.15, .40, None),     # bước đi
    ("shot", "v3", .77, snap(2.0, 2), 1.25, 1.33, .36, 0),
    ("shot", "v2", .75, snap(2.0, 2), 1.22, 1.30, .36, 1),
    ("shot", "v1", .25, snap(2.0, 2), 1.25, 1.32, .36, 2),
    ("shot", "v1", .70, snap(2.0, 2), 1.00, 1.05, .50, 3),
    ("end", None, 0, snap(2.4, 2), 1, 1.04, .5, "end"),
]
total = sum(p[3] for p in plan)

rms = librosa.feature.rms(y=y)[0]
music_len = len(y) / sr
start = float(beats[0]) if len(beats) else 0.0
if music_len > total * 2.5:   # cửa sổ năng lượng cao nhất (điệp khúc), trong 15–90% bài
    cs = np.concatenate([[0.0], np.cumsum(rms)]); fr = len(rms) / music_len; wl = max(1, int(total * fr))
    best, be = None, -1
    for b in beats:
        if b < music_len * .15 or b + total > music_len * .9:
            continue
        i0 = int(b * fr); e = (cs[min(len(rms), i0 + wl)] - cs[i0]) / wl
        if e > be:
            best, be = float(b), e
    if best is not None:
        start = best
if start + total > music_len:
    start = max(0.0, music_len - total - 0.05)

# ---------------- chữ & đồ hoạ ----------------
def font(sz):
    return ImageFont.truetype(FONT, sz)

def pill(text, sz, fg=INK, bg=(255, 255, 255), pad=(26, 14), alpha=238, maxw=W - 60):
    while True:
        f = font(sz); l, t, r, b = f.getbbox(text)
        if r - l + pad[0] * 2 <= maxw or sz <= 24:
            break
        sz -= 2
    w, h = r - l + pad[0] * 2, b - t + pad[1] * 2
    img = Image.new("RGBA", (w + 24, h + 24), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((12, 16, 12 + w, 16 + h), radius=h // 2, fill=(40, 10, 20, 70))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((12, 12, 12 + w, 12 + h), radius=h // 2, fill=bg + (alpha,))
    d.text((12 + pad[0] - l, 12 + pad[1] - t), text, font=f, fill=fg)
    return img

def hook_layer():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    p1 = pill(a.hook1, 54)
    p2 = pill(a.hook2, 54, fg=(255, 255, 255), bg=PINK, alpha=255)
    lay.alpha_composite(p1, ((W - p1.width) // 2, 150))
    lay.alpha_composite(p2, ((W - p2.width) // 2, 150 + p1.height - 18))
    return lay

def info_layer(text):
    # x lệch trái 20px để tránh cột nút bên phải của TikTok; y 880 tránh vùng caption phía dưới
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    p = pill(text, 38, maxw=W - 140)
    lay.alpha_composite(p, ((W - p.width) // 2 - 20, 880))
    return lay

def wm_layer():
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    if a.watermark:
        f = font(24); d = ImageDraw.Draw(lay)
        d.text((30, 112), a.watermark, font=f, fill=(60, 20, 35, 90))
        d.text((28, 110), a.watermark, font=f, fill=(255, 255, 255, 160))
    return lay

def heart_sticker(size):
    S = 4 * size
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    pts = []
    for i in range(240):
        t = 2 * math.pi * i / 240
        x = 16 * math.sin(t) ** 3
        yv = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((S / 2 + x * S / 38, S / 2 - yv * S / 38 + S * 0.03))
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).polygon([(x + S * .02, yv + S * .03) for x, yv in pts], fill=(60, 10, 30, 110))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(S * .02)))
    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=(255, 255, 255, 255))
    inner = [(S / 2 + (x - S / 2) * .86, S / 2 + (yv - S / 2) * .86 + S * .01) for x, yv in pts]
    d.polygon(inner, fill=(255, 120, 160, 255))
    d.ellipse((S * .30, S * .26, S * .42, S * .36), fill=(255, 205, 220, 255))
    return img.resize((size, size), Image.LANCZOS)

# ---------------- nhận mặt + sticker ----------------
if not os.path.exists(MODEL):
    sys.exit("Thiếu model YuNet: " + MODEL)
det = cv2.FaceDetectorYN.create(MODEL, "", (W, H), 0.8, 0.3, 50)
HOLD = 10
class Tracker:
    """Theo dõi mặt, làm mượt vị trí; mất dấu tạm thời thì giữ sticker HOLD khung. Reset ở mỗi lần cắt cảnh
    để cảnh mới được che ngay từ khung đầu (không cần nhiều lần xác nhận)."""
    def __init__(self):
        self.tracks = []
    def reset(self):
        self.tracks = []
    def update(self, frame):
        det.setInputSize((frame.shape[1], frame.shape[0]))
        _, faces = det.detect(frame)
        found = []
        if faces is not None:
            for f in faces:
                x, y_, fw, fh = f[:4]
                if fw >= 14:
                    found.append([x + fw / 2, y_ + fh * 0.48, max(fw, fh)])
        used = set()
        for tr in self.tracks:
            best, bd = None, 1e9
            for j, f in enumerate(found):
                if j in used:
                    continue
                d = math.hypot(f[0] - tr[0], f[1] - tr[1])
                if d < bd and d < tr[2] * 1.5:
                    best, bd = j, d
            if best is None:
                tr[3] += 1
            else:
                used.add(best); f = found[best]; k = .6
                tr[0] += k * (f[0] - tr[0]); tr[1] += k * (f[1] - tr[1]); tr[2] += k * (f[2] - tr[2]); tr[3] = 0
        for j, f in enumerate(found):
            if j not in used:
                self.tracks.append(f + [0])
        self.tracks = [t for t in self.tracks if t[3] <= HOLD]
        return self.tracks
tracker = Tracker()
_stk = {}
def put_stickers(im, tracks):
    if not a.face_cover:
        return
    for cx, cy, s, _ in tracks:
        size = int(s * 1.75); size -= size % 4
        if size < 20:
            continue
        if size not in _stk:
            _stk[size] = heart_sticker(size).rotate(-8, resample=Image.BICUBIC)
        im.alpha_composite(_stk[size], (int(cx - size / 2), int(cy - size / 2)))

# ---------------- khung hình ----------------
def read_frames(clip, frac, n):
    cap = cv2.VideoCapture(CLIPS[clip])
    total_f = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or int(D[clip] * FPS)
    s = int(round(frac * total_f)); s = max(0, min(s, total_f - n - 1))
    cap.set(cv2.CAP_PROP_POS_FRAMES, s)
    out = []
    for _ in range(n):
        ok, fr = cap.read()
        if not ok:
            fr = out[-1] if out else np.zeros((H, W, 3), np.uint8)
        if fr.shape[:2] != (H, W):   # nguồn khác 720x1280: phủ kín rồi cắt giữa
            sc = max(W / fr.shape[1], H / fr.shape[0])
            fr = cv2.resize(fr, (int(fr.shape[1] * sc + .5), int(fr.shape[0] * sc + .5)), interpolation=cv2.INTER_LANCZOS4)
            y0 = (fr.shape[0] - H) // 2; x0 = (fr.shape[1] - W) // 2
            fr = fr[y0:y0 + H, x0:x0 + W]
        out.append(fr)
    cap.release()
    return out

def zoom(fr, z, cy_frac):
    if z <= 1.001:
        return fr
    cw, ch = W / z, H / z
    cy = min(max(cy_frac * H, ch / 2), H - ch / 2); cx = W / 2
    M = np.float32([[z, 0, -(cx - cw / 2) * z], [0, z, -(cy - ch / 2) * z]])
    return cv2.warpAffine(fr, M, (W, H), flags=cv2.INTER_LANCZOS4)

def grade(fr):
    f = fr.astype(np.float32) / 255.0
    f = np.clip(f * 1.03 + 0.02, 0, 1) ** 0.96
    return (f * 255).astype(np.uint8)

HOOK, WM = hook_layer(), wm_layer()
INFOS = [info_layer(t) for t in INFO]
prod = Image.open(PROD).convert("RGB")
if a.colors:
    x0, y0, x1, y1 = map(int, a.colors.split(","))
    swatch = prod.crop((x0, y0, x1, y1))
else:
    swatch = prod

silent = f"{work}/silent.mp4"
proc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS),
                         "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", silent],
                        stdin=subprocess.PIPE)
t_acc, frame_idx, seg_times = 0.0, 0, []
for kind, clip, frac, d, z0, z1, cyf, text in plan:
    n = int(round((t_acc + d) * FPS)) - frame_idx
    seg_times.append((t_acc, t_acc + d, kind))
    tracker.reset()
    if kind == "trip":
        srcs = [read_frames(c, TRIP[k], n) for k, c in enumerate(("v1", "v2", "v3"))]
    elif kind == "shot":
        src = read_frames(clip, frac, n)
    for i in range(n):
        p = i / max(1, n - 1)
        if kind == "trip":
            canvas = np.full((H, W, 3), CREAM[::-1], np.uint8)
            ph, pw, top = 980, 232, 290
            for k in range(3):
                fr = zoom(srcs[k][i], 1.25 if k < 2 else 1.0, .40)   # ô 1-2 tập trung phần thân trên
                small = cv2.resize(fr, (int(W * ph / H), ph), interpolation=cv2.INTER_AREA)
                cx = small.shape[1] // 2
                x = 8 + k * (pw + 8)
                canvas[top:top + ph, x:x + pw] = small[:, cx - pw // 2: cx - pw // 2 + pw]
            frame = grade(canvas)
            tr = tracker.update(frame)
            im = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
            put_stickers(im, tr)
            dr = ImageDraw.Draw(im)
            for k in range(3):
                x = 8 + k * (pw + 8) + pw // 2
                dr.ellipse((x - 30, top + ph - 80, x + 30, top + ph - 20), fill=(255, 255, 255, 235))
                f = font(40); l, t_, r, b = f.getbbox(str(k + 1))
                dr.text((x - (r - l) / 2 - l, top + ph - 50 - (b - t_) / 2 - t_), str(k + 1), font=f, fill=ROSE)
            im.alpha_composite(HOOK)
        elif kind == "shot":
            frame = grade(zoom(src[i], z0 + (z1 - z0) * p, cyf))
            tr = tracker.update(frame)
            im = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
            put_stickers(im, tr)
            if text == "hook":
                im.alpha_composite(HOOK)
            elif isinstance(text, int) and text < len(INFOS):
                k = min(1.0, i / 6)            # chữ nảy lên nhẹ trong 0.25s đầu
                lay = INFOS[text]
                if k < 1:
                    tmp = Image.new("RGBA", (W, H), (0, 0, 0, 0)); tmp.alpha_composite(lay, (0, int((1 - k) * 30)))
                    tmp.putalpha(tmp.getchannel("A").point(lambda v: int(v * k)))
                    lay = tmp
                im.alpha_composite(lay)
        else:  # thẻ cuối
            z = z0 + (z1 - z0) * p
            im = Image.new("RGBA", (W, H), CREAM + (255,))
            sc_ = min(520 / swatch.width, 600 / swatch.height) * z
            tw, th = int(swatch.width * sc_), int(swatch.height * sc_)
            sw = swatch.resize((tw, th), Image.LANCZOS)
            card = Image.new("RGBA", (tw + 40, th + 40), (0, 0, 0, 0))
            sh = Image.new("RGBA", card.size, (0, 0, 0, 0))
            ImageDraw.Draw(sh).rounded_rectangle((20, 26, 20 + tw, 26 + th), 28, fill=(60, 20, 35, 70))
            card.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)))
            mask = Image.new("L", (tw, th), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, tw, th), 28, fill=255)
            card.paste(sw, (20, 20), mask)
            im.alpha_composite(card, ((W - card.width) // 2, 300))
            # ảnh sản phẩm có thể có mặt người mẫu → cũng dán sticker
            bgr = cv2.cvtColor(np.asarray(im.convert("RGB")), cv2.COLOR_RGB2BGR)
            put_stickers(im, tracker.update(bgr))
            t1 = pill(a.endq, 50)
            im.alpha_composite(t1, ((W - t1.width) // 2, 170))
            t2 = pill(f"Mã {a.code}", 60, fg=(255, 255, 255), bg=PINK, alpha=255)
            im.alpha_composite(t2, ((W - t2.width) // 2, 300 + th + 60))
            if a.cart_line:
                t3 = pill("Giỏ hàng ở trang cá nhân", 38, fg=ROSE)
                im.alpha_composite(t3, ((W - t3.width) // 2, 300 + th + 60 + t2.height - 6))
        im.alpha_composite(WM)
        proc.stdin.write(np.asarray(im.convert("RGB")).tobytes())
        frame_idx += 1
    t_acc += d
proc.stdin.close()
if proc.wait() != 0:
    sys.exit("ffmpeg lỗi khi ghi khung hình")

# ---------------- ghép nhạc + giới hạn dung lượng ----------------
def encode(crf):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-ss", f"{start:.3f}", "-i", a.music, "-filter_complex",
                    f"[1:a]atrim=0:{total:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.1,afade=t=out:st={total-0.6:.3f}:d=0.6[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", a.out], check=True)
crf = 19
encode(crf)
while os.path.getsize(a.out) > a.max_mb * 1e6 and crf < 29:
    crf += 2
    encode(crf)

base = os.path.splitext(a.out)[0]
cover = base + "_cover.png"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", silent, "-frames:v", "1", cover], check=True)
shots = []
for idx in (4, 5, 6, 7):   # giữa 4 cảnh thông tin, đã có sticker
    t0, t1, _ = seg_times[idx]
    sp = f"{base}_shot{len(shots) + 1}.jpg"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{(t0 + t1) / 2:.3f}", "-i", silent, "-frames:v", "1", "-q:v", "2", sp], check=True)
    shots.append(sp)
print(json.dumps({"out": a.out, "cover": cover, "seconds": round(total, 2), "bpm": round(bpm, 1), "music_start": round(start, 2),
                  "mb": round(os.path.getsize(a.out) / 1e6, 2), "crf": crf, "shots": shots, "template": "v2"}, ensure_ascii=False))
