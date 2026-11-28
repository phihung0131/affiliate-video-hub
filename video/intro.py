"""Scrapbook-style intro: pastel stripes, framed clip, torn-paper title labels, polaroid of the
product photo and popping stickers. Usage:
python3 intro.py CLIP START_SEC PRODUCT_IMG OUT.mp4 DURATION "script line" "TITLE 1" "title 2" "tag line" [LOOK] [CODE]
"""
import os, sys, math, random, subprocess, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

clip, ss, prod_img, out, DUR = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4], float(sys.argv[5])
SCRIPT, T1, T2, TAG = sys.argv[6:10]
LOOK = sys.argv[10] if len(sys.argv) > 10 else "null"
CODE = sys.argv[11] if len(sys.argv) > 11 else ""
W, H, FPS = 720, 1280, 24
N = round(DUR * FPS)
F = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts") + "/"
f_script = ImageFont.truetype(F + "Dancing-700.ttf", 82)
f_t1 = ImageFont.truetype(F + "Playfair-800.ttf", 92)
f_t2 = ImageFont.truetype(F + "Playfair-700i.ttf", 60)
f_tag = ImageFont.truetype(F + "Baloo-800.ttf", 30)

ROSE, BLUSH, CREAM, PAPER = (150, 62, 82), (244, 205, 212), (252, 246, 241), (255, 250, 244)
PINK, BLUE = (240, 150, 170), (150, 185, 225)
rnd = random.Random(7)

def ease_out_back(x, s=1.7):
    x = min(max(x, 0), 1) - 1
    return 1 + (s + 1) * x ** 3 + s * x ** 2

def ease_out(x):
    x = min(max(x, 0), 1)
    return 1 - (1 - x) ** 3

def shadowed(img, r=10, off=(6, 8), alpha=70):
    pad = r * 3
    base = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", img.size, (60, 30, 40, alpha))
    sh.putalpha(img.split()[3].point(lambda a: a * alpha // 255))
    base.paste(sh, (pad + off[0], pad + off[1]), sh)
    base = base.filter(ImageFilter.GaussianBlur(r))
    base.alpha_composite(img, (pad, pad))
    return base

def torn_label(text, font, fg, angle):
    l, t, r, b = font.getbbox(text)
    tw, th = r - l, b - t
    w, h = tw + 70, th + 46
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    pts, step = [], 9
    for x in range(0, w + 1, step):
        pts.append((x, rnd.uniform(0, 7)))
    for y in range(0, h + 1, step):
        pts.append((w - rnd.uniform(0, 6), y))
    for x in range(w, -1, -step):
        pts.append((x, h - rnd.uniform(0, 7)))
    for y in range(h, -1, -step):
        pts.append((rnd.uniform(0, 6), y))
    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=PAPER + (255,))
    d.text(((w - tw) / 2 - l, (h - th) / 2 - t), text, font=font, fill=fg)
    return shadowed(img.rotate(angle, expand=True, resample=Image.BICUBIC), r=6, off=(4, 6), alpha=60)

def star(size, color, points=5, inner=0.45):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    c = size / 2
    pts = []
    for i in range(points * 2):
        rad = c * (1 if i % 2 == 0 else inner) * 0.92
        a = -math.pi / 2 + i * math.pi / points
        pts.append((c + rad * math.cos(a), c + rad * math.sin(a)))
    d = ImageDraw.Draw(img)
    d.polygon(pts, fill=color + (255,))
    # white outline for sticker look
    big = img.filter(ImageFilter.MaxFilter(7))
    outline = Image.new("RGBA", img.size, (255, 255, 255, 0))
    outline.putalpha(big.split()[3])
    outline.alpha_composite(img)
    return outline

def sparkle(size, color):
    return star(size, color, points=4, inner=0.22)

def outlined_text(text, font, fill, stroke=(255, 255, 255), sw=5):
    l, t, r, b = font.getbbox(text, stroke_width=sw)
    img = Image.new("RGBA", (r - l + 10, b - t + 10), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((5 - l, 5 - t), text, font=font, fill=fill, stroke_width=sw, stroke_fill=stroke)
    return shadowed(img, r=5, off=(2, 3), alpha=50)

# ---- static background: pastel stripes
bg = Image.new("RGBA", (W, H), CREAM + (255,))
d = ImageDraw.Draw(bg)
for x in range(0, W, 90):
    d.rectangle([x, 0, x + 44, H], fill=BLUSH + (255,))
# big faint corner stars
for (cx, cy, s, a) in [(-30, 90, 300, 15), (690, 1190, 320, -12)]:
    st = star(s, (250, 225, 230)).rotate(a, expand=True)
    bg.alpha_composite(st, (int(cx - st.width / 2), int(cy - st.height / 2)))

# ---- elements (pre-rendered, animated by scale/alpha/offset)
FW, FH, BORDER = 520, 924, 14
frame_angle = -2.0
pol = Image.open(prod_img).convert("RGB")
s = min(pol.size)
pol = pol.crop(((pol.width - s) // 2, (pol.height - s) // 2, (pol.width + s) // 2, (pol.height + s) // 2)).resize((170, 170), Image.LANCZOS)
pcard = Image.new("RGBA", (190, 228), (255, 255, 255, 255))
pcard.paste(pol, (10, 10))
if CODE:  # mã sản phẩm viết nhỏ ở lề polaroid — vừa đủ thấy
    f_code = ImageFont.truetype(F + "Baloo-800.ttf", 26)
    lbl = f"Mã {CODE}"
    cl, ct, cr, cb = f_code.getbbox(lbl)
    ImageDraw.Draw(pcard).text(((190 - (cr - cl)) // 2 - cl, 180 + (48 - (cb - ct)) // 2 - ct), lbl, font=f_code, fill=(150, 62, 82))
pcard = shadowed(pcard.rotate(8, expand=True, resample=Image.BICUBIC), r=7, off=(4, 6))

lab1 = torn_label(T1, f_t1, ROSE, -4)
lab2 = torn_label(T2, f_t2, ROSE, 3)
scr = outlined_text(SCRIPT, f_script, (222, 98, 132, 255), sw=7)
tl, tt, tr, tb = f_tag.getbbox(TAG)
tag = Image.new("RGBA", (tr - tl + 56, tb - tt + 26), (0, 0, 0, 0))
ImageDraw.Draw(tag).rounded_rectangle([0, 0, tag.width - 1, tag.height - 1], radius=tag.height // 2, fill=(236, 128, 152, 255))
ImageDraw.Draw(tag).text((28 - tl, 13 - tt), TAG, font=f_tag, fill=(255, 255, 255))
tag = shadowed(tag, r=5, off=(2, 4), alpha=55)

stickers = [  # image, center, appear time, bob phase
    (star(110, PINK), (92, 360), 0.55, 0.0),
    (star(78, BLUE), (650, 700), 0.70, 1.3),
    (star(60, PINK), (70, 1060), 0.85, 2.1),
    (star(88, PINK), (655, 1090), 0.95, 0.7),
    (sparkle(56, (255, 255, 255)), (140, 190), 0.75, 1.8),
    (sparkle(44, PINK), (585, 520), 1.00, 2.6),
    (sparkle(40, BLUE), (110, 760), 1.10, 0.4),
]
items = [  # image, center, start, dur, kind
    (pcard, (600, 245), 0.45, 0.45, "drop"),
    (lab1, (300, 870), 0.30, 0.40, "pop"),
    (lab2, (430, 985), 0.50, 0.40, "pop"),
    (scr, (350, 112), 0.75, 0.50, "wipe"),
    (tag, (360, 1172), 0.95, 0.35, "pop"),
]

def paste_center(canvas, img, cx, cy, scale=1.0, alpha=1.0):
    if scale <= 0.01 or alpha <= 0.01:
        return
    if abs(scale - 1) > 0.002:
        img = img.resize((max(1, int(img.width * scale)), max(1, int(img.height * scale))), Image.BICUBIC)
    if alpha < 0.999:
        img = img.copy()
        img.putalpha(img.split()[3].point(lambda a: int(a * alpha)))
    canvas.alpha_composite(img, (int(cx - img.width / 2), int(cy - img.height / 2)))

# ---- decode the clip that plays inside the frame (graded with the channel look)
raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(ss), "-i", clip, "-frames:v", str(N),
                      "-vf", f"{LOOK},scale={FW}:{FH}:force_original_aspect_ratio=increase:flags=lanczos,crop={FW}:{FH},format=rgb24", "-f", "rawvideo", "-"],
                     capture_output=True, check=True).stdout
vid = np.frombuffer(raw, np.uint8).reshape(-1, FH, FW, 3)

enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                        "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "14",
                        "-pix_fmt", "yuv420p", out], stdin=subprocess.PIPE)
for i in range(N):
    t = i / FPS
    cv = bg.copy()
    # framed clip: rises in and settles
    k = ease_out(t / 0.45)
    fr = Image.new("RGBA", (FW + BORDER * 2, FH + BORDER * 2), (255, 255, 255, 255))
    fr.paste(Image.fromarray(vid[min(i, len(vid) - 1)]), (BORDER, BORDER))
    fr = shadowed(fr.rotate(frame_angle, expand=True, resample=Image.BICUBIC), r=12, off=(6, 10), alpha=70)
    paste_center(cv, fr, 360, 640 + 60 * (1 - k), 0.94 + 0.06 * k, k)
    for img, (cx, cy), st, du, kind in items:
        p = (t - st) / du
        if p <= 0:
            continue
        if kind == "pop":
            paste_center(cv, img, cx, cy, ease_out_back(p), min(1, p * 3))
        elif kind == "drop":
            paste_center(cv, img, cx, cy - 90 * (1 - ease_out(p)), 1.0, min(1, p * 2))
        elif kind == "wipe":  # reveal left -> right like handwriting
            w = int(img.width * ease_out(p))
            if w > 2:
                part = Image.new("RGBA", img.size, (0, 0, 0, 0))
                part.paste(img.crop((0, 0, w, img.height)), (0, 0))
                paste_center(cv, part, cx, cy)
    for img, (cx, cy), st, ph in stickers:
        p = (t - st) / 0.35
        if p <= 0:
            continue
        bob = 6 * math.sin(2 * math.pi * 0.8 * t + ph)
        rot = 8 * math.sin(2 * math.pi * 0.5 * t + ph)
        paste_center(cv, img.rotate(rot, resample=Image.BICUBIC), cx, cy + bob, ease_out_back(p), min(1, p * 3))
    enc.stdin.write(np.asarray(cv.convert("RGB")).tobytes())
enc.stdin.close()
enc.wait()
print("intro", out, N, "frames")
