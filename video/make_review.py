#!/usr/bin/env python3
"""Video đơn dạng REVIEW giọng Adam (ElevenLabs) + hiệu ứng âm thanh, không nhạc nền, không che mặt.

Dùng:
  python3 video/make_review.py --plan plan.json --out /tmp/out_<code>.mp4 [--speed 1.25]
  (cần biến môi trường ELEVENLABS_API_KEY; giọng đã tạo được lưu ở <out>_work/voice/ nên dựng lại không tốn credit)

plan.json:
{
  "code": "0030",
  "dir": "/tmp/p0030",                 # chứa <folder>_v1/_v2/_v3.mp4
  "sfx_dir": "/tmp/sfx",               # thư mục hiệu ứng tải từ Drive "Hiệu ứng âm thanh"
  "lines": [                            # 1 câu đọc = 1 cảnh (6–7 câu)
    {"say": "[gasp] Ủa khoan... áo măng tô mà dáng NGẮN? ...",
     "clip": "v1", "start": 0.0,        # đoạn clip bắt đầu ở giây nào
     "text": "ÁO MĂNG TÔ NGẮN|CỤT HAY XINH?", "big": true,   # chữ trên màn hình ("|" = xuống dòng); big = chữ to phía trên
     "zoom": true,                      # zoom chậm (nên dùng cho câu hook)
     "punch": [0.5, 0.32, 1.35],        # phóng to quanh điểm (x, y tỉ lệ 0..1, hệ số) để cận chi tiết
     "sfx": [{"name": "12_whoosh_luot", "at": 0.0, "vol": 0.45}]}   # at = giây tính từ đầu câu (trước khi tăng tốc); "len" = cắt ngắn hiệu ứng (giây)
  ]
}
In ra JSON: out, cover, shots (4 ảnh cho Threads), seconds, chars (số ký tự đã gửi ElevenLabs lượt này), template "review".
"""
import argparse, glob, hashlib, json, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, "fonts", "Baloo-800.ttf")
W, H, FPS = 720, 1280, 24
VOICE_ID = "pNInz6obpgDQGcFmaJgB"   # Adam - Dominant, Firm
MODEL = "eleven_v3"
GAP, LEAD, TAIL = 0.2, 0.1, 0.6

ap = argparse.ArgumentParser()
ap.add_argument("--plan", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--speed", type=float, default=1.25)
ap.add_argument("--voice", default=VOICE_ID)
ap.add_argument("--watermark", default="@dieplam1403")
a = ap.parse_args()
plan = json.load(open(a.plan))
code, lines = plan["code"], plan["lines"]
if not 3 <= len(lines) <= 9:
    sys.exit("Cần 3–9 câu")
work = os.path.splitext(a.out)[0] + "_work"
vdir = os.path.join(work, "voice")
os.makedirs(vdir, exist_ok=True)

def run(cmd, **kw):
    return subprocess.run(cmd, check=True, **kw)

def dur(p):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p],
                                capture_output=True, text=True, check=True).stdout)

def clip(name):
    m = sorted(glob.glob(os.path.join(plan["dir"], f"*_{name}.mp4")))
    if not m:
        sys.exit(f"Thiếu clip {name} trong {plan['dir']}")
    return m[0]

# ---------------- giọng đọc (ElevenLabs, từng câu) ----------------
chars = 0
def tts(i, text):
    global chars
    h = hashlib.sha1(f"{a.voice}|{MODEL}|{text}".encode()).hexdigest()[:12]
    raw, out = f"{vdir}/{i}_{h}.mp3", f"{vdir}/{i}_{h}.wav"
    if not os.path.exists(raw):
        key = os.environ.get("ELEVENLABS_API_KEY")
        if not key:
            sys.exit("Thiếu ELEVENLABS_API_KEY")
        body = f"{work}/tts_body.json"
        json.dump({"text": text, "model_id": MODEL, "language_code": "vi", "voice_settings": {"stability": 0.5}},
                  open(body, "w"), ensure_ascii=False)
        for attempt in range(3):
            r = subprocess.run(["curl", "-s", "-o", raw, "-w", "%{http_code}", "-X", "POST",
                                f"https://api.elevenlabs.io/v1/text-to-speech/{a.voice}?output_format=mp3_44100_128",
                                "-H", f"xi-api-key: {key}", "-H", "Content-Type: application/json", "--data-binary", f"@{body}"],
                               capture_output=True, text=True)
            if r.stdout.strip() == "200":
                break
            msg = open(raw, errors="ignore").read()[:300] if os.path.exists(raw) else r.stderr[:300]
            if os.path.exists(raw):
                os.remove(raw)
            if r.stdout.strip() in ("401", "402", "403") or "quota" in msg:
                sys.exit(f"ElevenLabs từ chối ({r.stdout.strip()}): {msg}")   # hết credit / key sai → để quy trình chuyển mẫu dự phòng
            time.sleep(3 * (attempt + 1))
        else:
            sys.exit(f"ElevenLabs lỗi: {msg}")
        chars += len(text)
    if not os.path.exists(out):
        # bỏ khoảng lặng đầu/cuối, rút khoảng ngắt dài trong câu còn 0.3s
        run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", raw, "-af",
             "silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.3:stop_threshold=-45dB,atempo=1.1",
             "-ar", "44100", "-ac", "2", out])
    return out

voices = [tts(i, ln["say"]) for i, ln in enumerate(lines)]
vd = [dur(v) for v in voices]
starts, t = [], LEAD
for d in vd:
    starts.append(t)
    t += d + GAP
total = t - GAP + TAIL

# ---------------- dựng hình ----------------
def esc(s):
    return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace("%", "\\%")

inputs, fc, labels = [], [], []
seg_bounds = []
for i, ln in enumerate(lines):
    seg_end = starts[i + 1] if i + 1 < len(lines) else total
    seg_start = 0.0 if i == 0 else starts[i]
    d = seg_end - seg_start
    seg_bounds.append((seg_start, seg_end))
    src = clip(ln.get("clip", "v1"))
    L = dur(src)
    st = max(0.0, min(float(ln.get("start", 0.0)), L - d - 0.05))
    take = min(d, L - st - 0.05)
    hold = max(0.0, d - take)
    inputs += ["-ss", f"{st:.3f}", "-t", f"{take:.3f}", "-i", src]
    pre = ""
    if ln.get("punch"):
        cx, cy, z = ln["punch"]
        pre = (f"crop=iw/{z}:ih/{z}:max(0\\,min(iw-iw/{z}\\,iw*{cx}-iw/{z}/2)):"
               f"max(0\\,min(ih-ih/{z}\\,ih*{cy}-ih/{z}/2)),")
    f = f"[{i}:v]{pre}scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},setsar=1,eq=brightness=0.02:saturation=1.05"
    if ln.get("zoom"):
        f += f",zoompan=z='min(zoom+0.0015,1.12)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s={W}x{H}:fps={FPS}"
    if hold > 0.01:
        f += f",tpad=stop_mode=clone:stop_duration={hold:.3f}"
    if ln.get("text"):
        big = ln.get("big", False)
        fs = 64 if big else 46
        y = "h*0.14" if big else "h*0.72"
        for k, part in enumerate(ln["text"].split("|")):
            f += (f",drawtext=fontfile={FONT}:text='{esc(part)}':fontsize={fs}:fontcolor=white:borderw=6:bordercolor=0x2b1a12:"
                  f"x=(w-text_w)/2:y={y}+{k * int(fs * 1.25)}:alpha='min(1,t/0.15)'")
    f += f",drawtext=fontfile={FONT}:text='{esc(a.watermark)}':fontsize=26:fontcolor=white@0.55:x=28:y=40"
    if i == len(lines) - 1:
        f += (f",drawtext=fontfile={FONT}:text='mã {code}':fontsize=30:fontcolor=white@0.8:borderw=3:"
              f"bordercolor=black@0.4:x=w-text_w-28:y=h-80")
    fc.append(f + f"[v{i}]")
    labels.append(f"[v{i}]")
n = len(lines)
fc.append("".join(labels) + f"concat=n={n}:v=1:a=0[vcat]")

# ---------------- âm thanh: giọng + hiệu ứng ----------------
mix, idx = [], n
for i, v in enumerate(voices):
    inputs += ["-i", v]
    ms = int(starts[i] * 1000)
    fc.append(f"[{idx}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay={ms}|{ms}[vo{i}]")
    mix.append(f"[vo{i}]")
    idx += 1
k = 0
for i, ln in enumerate(lines):
    for s in ln.get("sfx", []):
        m = sorted(glob.glob(os.path.join(plan["sfx_dir"], s["name"] + "*")))
        if not m:
            print(f"Bỏ qua hiệu ứng thiếu: {s['name']}", file=sys.stderr)
            continue
        inputs += ["-i", m[0]]
        ms = int(max(0.0, starts[i] + float(s.get("at", 0))) * 1000)
        cut = f"atrim=0:{s['len']}," if s.get("len") else ""
        fc.append(f"[{idx}:a]{cut}aformat=sample_rates=44100:channel_layouts=stereo,volume={s.get('vol', 0.45)},adelay={ms}|{ms}[sx{k}]")
        mix.append(f"[sx{k}]")
        idx += 1
        k += 1
fc.append("".join(mix) + f"amix=inputs={len(mix)}:normalize=0:duration=longest,apad,atrim=0:{total:.3f},alimiter=limit=0.95[acat]")
sp = a.speed
fc.append(f"[vcat]setpts=PTS/{sp},fps={FPS}[vout]")
fc.append(f"[acat]atempo={sp}[aout]")
run(["ffmpeg", "-nostdin", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), "-map", "[vout]", "-map", "[aout]",
     "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k",
     "-t", f"{total / sp:.3f}", "-movflags", "+faststart", a.out])

base = os.path.splitext(a.out)[0]
cover = base + "_cover.png"
run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", "0.4", "-i", a.out, "-frames:v", "1", cover])
shots = []
for j in range(1, min(5, n)):
    s0, s1 = seg_bounds[j]
    p = f"{base}_shot{len(shots) + 1}.jpg"
    run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", f"{(s0 + s1) / 2 / sp:.3f}", "-i", a.out, "-frames:v", "1", "-q:v", "2", p])
    shots.append(p)
print(json.dumps({"out": a.out, "cover": cover, "shots": shots, "seconds": round(dur(a.out), 2),
                  "mb": round(os.path.getsize(a.out) / 1e6, 2), "chars": chars, "template": "review"}, ensure_ascii=False))
