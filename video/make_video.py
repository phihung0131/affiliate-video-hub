"""Dựng 1 video affiliate hoàn chỉnh từ folder sản phẩm.

python3 make_video.py --dir PRODUCT_DIR --code 0007 --music "path.mp3" --out out.mp4 \
    --script "Xinh xỉu luôn" --t1 "Đầm Tơ" --t2 "Ren Hoa 3D" --tag "dáng midi · đi tiệc · đi biển" [--look B_trong_veo]

PRODUCT_DIR chứa <folder>_v1/_v2/_v3.mp4 và <folder>.jpg (ảnh sản phẩm). Video ra: 720x1280, 24fps,
intro scrapbook 5 nhịp (có "Mã XXXX" trên polaroid) + thân video cắt theo nhịp, KHÔNG có chữ ở phần thân.
"""
import argparse, glob, json, os, subprocess, sys
import librosa, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from looks import LOOKS

ap = argparse.ArgumentParser()
for k in ["dir", "code", "music", "out", "script", "t1", "t2", "tag"]:
    ap.add_argument("--" + k, required=True)
ap.add_argument("--look", default="B_trong_veo")
ap.add_argument("--watermark", default="@dieplam1403")
ap.add_argument("--max-mb", type=float, default=20.0)
ap.add_argument("--no-face-glow", dest="face_glow", action="store_false", help="tắt che mặt bằng đốm sáng")
a = ap.parse_args()
LOOK = LOOKS[a.look]
work = os.path.splitext(a.out)[0] + "_work"
os.makedirs(work, exist_ok=True)

def find(pattern):
    m = sorted(glob.glob(os.path.join(a.dir, pattern)))
    if not m:
        sys.exit(f"Thiếu file {pattern} trong {a.dir}")
    return m[0]

clips = {f"v{i}": find(f"*_v{i}.mp4") for i in (1, 2, 3)}
prod = [p for p in glob.glob(os.path.join(a.dir, "*.jpg")) if not p.endswith("_img.jpg")]
prod_img = prod[0] if prod else find("*.jpg")

def dur(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                                capture_output=True, text=True, check=True).stdout)
D = {k: dur(v) for k, v in clips.items()}

# ---- nhạc: BPM + nhịp
y, sr = librosa.load(a.music, sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
bpm = float(np.atleast_1d(tempo)[0])
while bpm < 70:      # librosa hay nhận nửa nhịp với nhạc chậm (vd 45 → thật ra ~90) → video dài bất thường
    bpm *= 2
mult = 2 if bpm > 125 else 1          # nhạc nhanh: mỗi đoạn ăn 2 nhịp (half-time) cho đỡ dồn dập
beat = 60.0 / bpm
# chọn điểm bắt đầu: nhịp đầu tiên sau 1.5s mà năng lượng đã lên (>= 60% trung vị)
rms = librosa.feature.rms(y=y)[0]
rt = librosa.times_like(rms, sr=sr)
med = np.median(rms)
start = next((b for b in beats if b >= 1.5 and rms[min(len(rms) - 1, np.searchsorted(rt, b))] >= 0.6 * med), beats[0])
music_len = len(y) / sr

# ---- kế hoạch thân video (tỉ lệ vị trí theo độ dài clip, an toàn với clip ngắn)
def ss(c, frac, need):
    return round(max(0.0, min(D[c] * frac, D[c] - need - 0.2)), 2)
B = lambda n: n * mult
need = lambda n: n * beat + 0.3
# Nhịp dựng THONG THẢ: mỗi cảnh tối thiểu ~2s để kịp nhìn rõ đồ, ít cảnh hơn, chuyển mềm (fade).
# Thân video ~13-16s → tổng (cả intro) ~15-20s.
MIN_SEG = 2.0
def S(sec):
    """số nhịp cho 1 cảnh dài ~sec giây (bám nhịp nhạc, không ngắn hơn MIN_SEG)"""
    n = max(1, round(sec / beat))
    while n * beat < MIN_SEG:
        n += 1
    return n
plan = [
    ["full", {"c": "v1", "ss": ss("v1", .30, need(S(2.6))), "mv": "in"}, S(2.6), None],
    ["crop", {"c": "v2", "ss": ss("v2", .45, need(S(2.2))), "cx": 360, "cy": 900}, S(2.2), "fade"],
    ["full", {"c": "v2", "ss": ss("v2", .10, need(S(2.4))), "mv": "out"}, S(2.4), "fade"],
    ["slow", {"c": "v3", "ss": ss("v3", .15, need(S(2.4)) * 0.75), "speed": 0.75}, S(2.4), "fade"],
    ["full", {"c": "v3", "ss": ss("v3", .55, need(S(2.4))), "mv": "in"}, S(2.4), "fade"],
    ["full", {"c": "v1", "ss": ss("v1", .70, need(S(2.4))), "mv": "out"}, S(2.4), "fade"],
]
intro_beats = 5 * mult
intro_d = intro_beats * beat
body_d = sum(p[2] for p in plan) * beat
total = intro_d + body_d
# Ưu tiên đoạn điệp khúc/cao trào: cửa sổ dài `total` có năng lượng (RMS) trung bình cao nhất,
# bắt đầu đúng nhịp, nằm trong 15%–90% bài (tránh intro/outro). Nhạc nền ngắn/đều thì gần như không đổi.
if music_len > total * 2.5:
    cs = np.concatenate([[0.0], np.cumsum(rms)])
    fps_r = len(rms) / music_len
    wlen = max(1, int(total * fps_r))
    best, best_e = None, -1.0
    for b in beats:
        if b < music_len * 0.15 or b + total > music_len * 0.90:
            continue
        i0 = int(b * fps_r)
        e = (cs[min(len(rms), i0 + wlen)] - cs[i0]) / wlen
        if e > best_e:
            best, best_e = float(b), e
    if best is not None:
        start = best
if start + total > music_len:                 # nhạc không đủ dài → lùi điểm bắt đầu
    start = max(0.0, music_len - total - 0.05)
json.dump({"clips": clips, "bpm": bpm, "look": LOOK, "plan": plan}, open(f"{work}/plan.json", "w"), indent=1)

py = sys.executable
subprocess.run([py, f"{HERE}/intro.py", clips["v1"], str(ss("v1", .08, intro_d + .3)), prod_img, f"{work}/intro.mp4",
                f"{intro_d:.4f}", a.script, a.t1, a.t2, a.tag, LOOK, a.code], check=True)
subprocess.run([py, f"{HERE}/body.py", f"{work}/plan.json", f"{work}/body.mp4"], check=True)

# ---- watermark: chữ trắng nhỏ, mờ ~55%, góc trên-trái (tránh vùng nút/caption của TikTok & Reels)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
wm_path = f"{work}/wm.png"
wm = Image.new("RGBA", (720, 1280), (0, 0, 0, 0))
if a.watermark:
    fnt = ImageFont.truetype(os.path.join(HERE, "fonts", "Baloo-800.ttf"), 24)
    sh = Image.new("RGBA", wm.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).text((30, 152), a.watermark, font=fnt, fill=(60, 20, 35, 90))
    wm.alpha_composite(sh.filter(ImageFilter.GaussianBlur(2)))
    ImageDraw.Draw(wm).text((28, 150), a.watermark, font=fnt, fill=(255, 255, 255, 150))
wm.save(wm_path)

# ---- che mặt bằng đốm sáng (intro + thân)
src_v = f"{work}/joined.mp4"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{work}/intro.mp4", "-i", f"{work}/body.mp4", "-filter_complex",
                "[0:v][1:v]concat=n=2:v=1:a=0,fps=24[v]", "-map", "[v]", "-c:v", "libx264", "-preset", "fast", "-crf", "12",
                "-pix_fmt", "yuv420p", src_v], check=True)
if a.face_glow:
    subprocess.run([py, f"{HERE}/faceglow.py", src_v, f"{work}/glow.mp4"], check=True)
    src_v = f"{work}/glow.mp4"

# ---- ảnh bìa: khung hình đầu tiên = trạng thái hoàn chỉnh của intro (polaroid + tên + mã),
# vì TikTok/Facebook/Buffer lấy khung đầu làm ảnh hiển thị. Hiện 3 khung (~0.12s) rồi intro chạy bình thường.
cover_t = max(0.0, intro_d - 0.2)
cover_path = f"{work}/cover.png"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{cover_t:.3f}", "-i", src_v, "-frames:v", "1",
                "-vf", "scale=720:1280", cover_path], check=True)

def encode(crf):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src_v,
                    "-ss", f"{start:.3f}", "-i", a.music, "-i", wm_path, "-i", cover_path, "-filter_complex",
                    f"[0:v]fps=24[c0];[c0][3:v]overlay=0:0:enable='lt(t,0.12)'[c];[c][2:v]overlay=0:0,format=yuv420p[v];"
                    f"[1:a]atrim=0:{total:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st={total-0.7:.3f}:d=0.7[a]",
                    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
                    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "-t", f"{total:.3f}", a.out], check=True)
crf = 18
encode(crf)
while os.path.getsize(a.out) > a.max_mb * 1e6 and crf < 28:
    crf += 2
    encode(crf)
import shutil; shutil.copy(cover_path, os.path.splitext(a.out)[0] + "_cover.png")

# ---- ảnh cho Threads: cắt từ video đã che mặt, ở giữa các cảnh (tránh khung đang fade)
shots, t0 = [], intro_d
seg_t = []
for p_ in plan:
    seg_t.append((t0, t0 + p_[2] * beat)); t0 += p_[2] * beat
for i in (0, 1, 2, 4):
    if i < len(seg_t):
        t = (seg_t[i][0] + seg_t[i][1]) / 2
        sp = os.path.splitext(a.out)[0] + f"_shot{len(shots) + 1}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", "-i", src_v, "-frames:v", "1", "-q:v", "2", sp], check=True)
        shots.append(sp)
print(json.dumps({"out": a.out, "cover": os.path.splitext(a.out)[0] + "_cover.png", "seconds": round(total, 2), "bpm": round(bpm, 1), "music_start": round(start, 2),
                  "mb": round(os.path.getsize(a.out) / 1e6, 2), "crf": crf, "shots": shots}, ensure_ascii=False))
