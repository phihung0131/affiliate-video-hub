"""Che mặt bằng đốm sáng loá (chỉ phủ vùng mặt, không phủ tóc).

python3 faceglow.py in.mp4 out.mp4

- Nhận diện mặt mỗi khung bằng YuNet (OpenCV), theo dõi từng mặt, làm mượt vị trí để đốm sáng không giật.
- Mất dấu tạm thời (quay nghiêng, chuyển cảnh) thì giữ đốm sáng thêm vài khung.
- Model: video/models/face_detection_yunet_2023mar.onnx (tự tải nếu thiếu).
"""
import os, subprocess, sys, urllib.request
import cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, "models", "face_detection_yunet_2023mar.onnx")
MODEL_URL = "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"

HOLD = 8          # số khung giữ đốm sáng khi mất dấu
SMOOTH = 0.55     # 0..1, càng lớn càng bám nhanh
MIN_FACE = 12     # px, mặt nhỏ hơn bỏ qua
SCORE = 0.80      # độ tin cậy tối thiểu (tránh nhận nhầm tay/túi)
CONFIRM = 4       # track phải có ≥N lần nhận diện mới được che (lọc nhận nhầm)
GLOW = np.array([255, 250, 244], np.float32)  # trắng ấm (BGR)


def ensure_model():
    if os.path.exists(MODEL) and os.path.getsize(MODEL) > 100_000:
        return
    os.makedirs(os.path.dirname(MODEL), exist_ok=True)
    urllib.request.urlretrieve(MODEL_URL, MODEL)


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def draw_glare(frame, cx, cy, rx, ry):
    h, w = frame.shape[:2]
    R = 2.6
    x0, x1 = int(max(0, cx - rx * R)), int(min(w, cx + rx * R))
    y0, y1 = int(max(0, cy - ry * R)), int(min(h, cy + ry * R))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
    d = np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    core = 1.0 - smoothstep(0.62, 1.12, d)                      # lõi che kín mặt
    halo = 0.28 * np.exp(-(d ** 2) / (2 * 1.15 ** 2))            # quầng sáng loá xung quanh
    streak = 0.30 * np.exp(-(((xx - cx) / (rx * 3.2)) ** 2 + ((yy - cy) / (ry * 0.07)) ** 2))  # vệt loá ngang
    a = np.clip(core + (halo + streak) * (1 - core), 0, 1)[..., None]
    roi = frame[y0:y1, x0:x1].astype(np.float32)
    frame[y0:y1, x0:x1] = (roi * (1 - a) + GLOW * a).astype(np.uint8)


def to_ellipse(f):
    x, y, fw, fh = f[:4]
    # YuNet trả khung từ chân mày tới cằm; tâm hơi thấp để không lấn lên tóc/trán
    return np.array([x + fw / 2, y + fh * 0.56, fw * 0.60, fh * 0.66], np.float32)


def main(src, dst):
    ensure_model()
    cap = cv2.VideoCapture(src)
    fps = cap.get(cv2.CAP_PROP_FPS) or 24
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    det = cv2.FaceDetectorYN.create(MODEL, "", (w, h), 0.55, 0.3, 5000)
    # lượt 1: nhận diện + phát hiện chuyển cảnh
    frames, dets, cuts, prev = [], [], set(), None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        small = cv2.resize(frame, (90, 160)).astype(np.float32)
        if prev is not None and np.abs(small - prev).mean() > 18:
            cuts.add(len(frames))
        prev = small
        _, faces = det.detect(frame)
        dets.append([to_ellipse(f) for f in (faces if faces is not None else [])
                     if min(f[2], f[3]) >= MIN_FACE and f[-1] >= SCORE])
        frames.append(frame)
    # lượt 2: nối thành track (reset khi chuyển cảnh), chỉ giữ track đủ dài
    done, tracks = [], []
    for n, found in enumerate(dets):
        if n in cuts:
            done += tracks; tracks = []
        used = set()
        for t in tracks:
            last = t["box"]
            best, bd = None, 1e9
            for i, e in enumerate(found):
                dd = np.hypot(*(e[:2] - last[:2]))
                if i not in used and dd < bd:
                    best, bd = i, dd
            if best is not None and bd < max(last[2], last[3]) * 2.2:
                used.add(best)
                e = found[best]
                t["box"] = e if bd > last[2] * 1.2 else last * (1 - SMOOTH) + e * SMOOTH
                t["boxes"][n] = t["box"]; t["miss"] = 0; t["hits"] += 1; t["last"] = n
            else:
                t["miss"] += 1
                if t["miss"] <= HOLD:
                    t["boxes"][n] = t["box"]
        done += [t for t in tracks if t["miss"] > HOLD]
        tracks = [t for t in tracks if t["miss"] <= HOLD]
        tracks += [{"box": e, "boxes": {n: e}, "miss": 0, "hits": 1, "last": n} for i, e in enumerate(found) if i not in used]
    done += tracks
    good = [t for t in done if t["hits"] >= CONFIRM]
    for t in good:  # chỉ giữ đốm để lấp chỗ hụt GIỮA 2 lần thấy mặt; không kéo sau lần cuối
        t["boxes"] = {k: v for k, v in t["boxes"].items() if k <= t["last"]}
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}",
                            "-r", f"{fps}", "-i", "-", "-c:v", "libx264", "-preset", "fast", "-crf", "12",
                            "-pix_fmt", "yuv420p", dst], stdin=subprocess.PIPE)
    covered = 0
    for n, frame in enumerate(frames):
        boxes = [t["boxes"][n] for t in good if n in t["boxes"]]
        for b in boxes:
            draw_glare(frame, *b)
        covered += bool(boxes)
        enc.stdin.write(frame.tobytes())
    enc.stdin.close()
    enc.wait()
    print(f"faceglow: {covered}/{len(frames)} khung có che mặt, {len(cuts)} lần chuyển cảnh", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
