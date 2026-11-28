"""Beat-synced body edit. Usage: python3 body.py plan.json out.mp4
plan.json: {"clips": {"v1": path, ...}, "bpm": .., "look": "<ffmpeg filter>", "plan": [[kind, params, beats, transition], ...]}
Produces a silent graded video whose cuts sit on the beat grid (beat 0 = t 0)."""
import subprocess, sys, os, json

cfg = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
V, LOOK, PLAN = cfg["clips"], cfg["look"], cfg["plan"]
FPS = 24
BEAT = 60.0 / cfg["bpm"]
HQ = "scale=2160:3840:flags=lanczos"
NORM = "scale=720:1280:force_original_aspect_ratio=increase:flags=lanczos,crop=720:1280,setsar=1"  # mọi nguồn về 720x1280
TLEN = {"cut": 1 / FPS, "fade": 0.25}
work = os.path.splitext(OUT)[0] + "_seg"
os.makedirs(work, exist_ok=True)

def drift(n, direction):
    z = f"1+0.03*on/{n}" if direction == "in" else f"1.03-0.03*on/{n}"
    return f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps={FPS}"

segs, durs = [], []
for i, (kind, p, beats, tr_in) in enumerate(PLAN):
    nxt = PLAN[i + 1][3] if i + 1 < len(PLAN) else None
    n = round((beats * BEAT + (TLEN[nxt] if nxt else 0)) * FPS)
    durs.append(n / FPS)
    out = f"{work}/{i:02d}.mp4"
    if kind == "full":
        cmd = ["-ss", str(p["ss"]), "-i", V[p["c"]], "-vf", f"setpts=PTS-STARTPTS,{NORM},{HQ},{drift(n, p['mv'])}"]
    elif kind == "crop":
        w, h = 450, 800
        x = min(max(p["cx"] - w // 2, 0), 720 - w)
        y = min(max(p["cy"] - h // 2, 0), 1280 - h)
        cmd = ["-ss", str(p["ss"]), "-i", V[p["c"]],
               "-vf", f"setpts=PTS-STARTPTS,{NORM},crop={w}:{h}:{x}:{y},scale=720:1280:flags=lanczos"]
    elif kind == "slow":
        cmd = ["-ss", str(p["ss"]), "-i", V[p["c"]],
               "-vf", (f"setpts=(PTS-STARTPTS)/{p['speed']},"
                       f"{NORM},minterpolate=fps={FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,{HQ},{drift(n, 'in')}")]
    elif kind == "trip":
        ins, parts = [], []
        for j, key in enumerate("abc"):
            c, ss = p[key]
            ins += ["-ss", str(ss), "-i", V[c]]
            parts.append(f"[{j}:v]setpts=PTS-STARTPTS,{NORM},scale=640:1138,pad=640:1280:0:71:color=0xE9E1DC,crop=240:1280:200:0[p{j}]")
        cmd = ins + ["-filter_complex", ";".join(parts) + ";[p0][p1][p2]hstack=3[v]", "-map", "[v]"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *cmd, "-frames:v", str(n), "-r", str(FPS), "-an",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv420p", out], check=True)
    segs.append(out)

inputs, fc, prev, acc = [], [], "[0:v]", 0.0
for s in segs:
    inputs += ["-i", s]
for k in range(1, len(segs)):
    t = TLEN[PLAN[k][3]]
    acc += durs[k - 1] - t
    fc.append(f"{prev}[{k}:v]xfade=transition=fade:duration={t:.4f}:offset={acc:.4f}[x{k}]")
    prev = f"[x{k}]"
total = acc + durs[-1]
fc.append(f"{prev}{LOOK},eq=brightness=0.02:gamma=1.04,unsharp=5:5:0.45:5:5:0,format=yuv420p[v]")
subprocess.run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]",
                "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "14", "-r", str(FPS), OUT],
               check=True)
print("body", OUT, round(total, 3))
