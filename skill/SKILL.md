---
name: affiliate-daily-video
description: Dựng và hẹn đăng video affiliate quần áo cho kênh @dieplam1403 (TikTok + Facebook Reels) theo đúng chuẩn kênh. Dùng cho lịch chạy hằng ngày hoặc khi cần làm video cho một mã sản phẩm.
---

# Video affiliate hằng ngày — @dieplam1403

Mọi video phải đồng nhất: cùng màu, cùng intro scrapbook, cùng watermark, cùng kiểu caption. Không tự sáng tạo khác chuẩn dưới đây.

## Hằng số
- Repo (public): `https://github.com/phihung0131/affiliate-video-hub` (code dựng video ở `video/`)
- API: `$WORKER` = URL Worker (được ghi trong prompt lịch chạy), header `Authorization: Bearer $BOT_KEY`
- Drive: thư mục sản phẩm `Tài nguyên` = `1WwVKHXs1vzBZUBRKdzBOrKzWTlXnDmZt`; nhạc `Nhạc nền` = `13jxDIm6ijvlG5OsqoUtCWOWnuPYRyPjW`; video đã làm lưu vào folder `Video đã làm` trong thư mục gốc `1QRXaXluGn7iAVVRSHybHWACTDF3ghnV_` (tạo nếu chưa có)
- Buffer: organization `69f9e4ce3d97943c0b490d45`; TikTok `6b085e8c8541f09ecbb20614`; Facebook Page `6b085eeb8541f09ecbb20a01`
- Múi giờ: Asia/Ho_Chi_Minh (+07:00)

## Quy trình
1. **Chuẩn bị**: `git clone --depth 1` repo; `pip install --break-system-packages -r video/requirements.txt`; kiểm tra có `ffmpeg`.
2. **Đồng bộ Drive → Cloudflare** (luôn làm, kể cả khi không có video nào cần dựng):
   - Liệt kê folder con của `Tài nguyên` (`parentId = '1WwV…'` và mimeType folder), lấy `id`, `title`, `createdTime`.
   - `GET $WORKER/api/bot/products` để biết folder nào đã có mã.
   - Với folder **mới**: đọc `name.txt` và `link.txt`; viết `name` gọn (xem "Làm gọn tên").
   - `POST $WORKER/api/bot/sync` với `{"folders":[{folder_id, folder_name, created_at, link, name_raw, name?}]}` cho **tất cả** folder. Mã do server cấp, tăng dần theo `createdTime`, không bao giờ tự đặt mã.
3. **Lấy lịch**: `GET $WORKER/api/bot/queue` (mặc định là hôm nay). Chỉ xử lý item `status = planned`. Nếu `settings.paused` hoặc không có item thì dừng.
4. **Với mỗi item** (theo thứ tự `slot`):
   1. Tải `<folder>_v1/_v2/_v3.mp4` và `<folder>.jpg` (ảnh sản phẩm, không phải `_img.jpg`) bằng Drive `download_file_content`; file được lưu xuống đĩa, chép vào `/tmp/p<code>/` với đúng tên gốc.
   2. Chọn nhạc trong `Nhạc nền`: ưu tiên bài chưa dùng gần đây (xem caption các post cũ trong `GET /api/bot/queue?day=…` hoặc nhớ trong lượt chạy), hợp vibe sản phẩm: 01–10 nhẹ/dễ thương (váy, đầm bánh bèo), 11–21 tươi sáng (đồ đi chơi, đi biển), 22–30 groove (đồ cá tính, streetwear).
   3. Dựng:
      ```
      python3 video/make_video.py --dir /tmp/p<code> --code <code> --music <mp3> --out /tmp/out_<code>.mp4 \
        --script "<câu viết tay>" --t1 "<TÊN 1>" --t2 "<tên 2>" --tag "<a · b · c>"
      ```
      Mặc định đã đúng chuẩn: màu `B_trong_veo`, watermark `@dieplam1403`, 720x1280 24fps, ≤20MB. Không đổi các mặc định này.
   4. **Tự kiểm tra**: trích khung ở giây 2 và giây 9, xem bằng mắt: intro có "Mã <code>" trên polaroid, chữ tiếng Việt đủ dấu, không có chữ nào khác ở phần thân, watermark mờ góc trên-trái. Lỗi thì sửa rồi dựng lại.
   5. Tải video lên Drive `Video đã làm` với tên `<day>_<code>_<folder>.mp4`.
   6. `PUT $WORKER/api/bot/videos/<post id>` (body = file mp4, `--data-binary`) → nhận `url` công khai tạm.
   7. Viết caption (xem dưới) rồi hẹn đăng bằng Buffer `create_post`, `schedulingType: automatic`, `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00`, `assets: [{video:{url}}]`:
      - TikTok: `channelId` TikTok, `text` = caption.
      - Facebook: `channelId` Facebook, `metadata.facebook.type = "reel"`, `text` = caption.
      Chỉ đăng lên nền tảng có trong `settings.platforms`. Nếu `dueAt` đã qua thì dùng `mode: shareNext`.
   8. `PATCH $WORKER/api/bot/posts/<id>` với `{status:"scheduled", caption, video_file_id, tiktok_ref, facebook_ref, name}` (ref = id post Buffer). Lỗi ở bước nào thì `{status:"failed", error:"<ngắn gọn>"}` rồi làm item tiếp theo.
5. **Hôm sau**: trước khi làm lịch mới, xem các item ngày trước còn `scheduled`; dùng Buffer `get_post` kiểm tra, đã đăng thì `PATCH status:"posted"` (server tự tăng số lần đăng).

## Làm gọn tên (từ name.txt lộn xộn trên sàn)
- Bỏ: tên shop, mã SP, emoji, ngoặc, "freeship", "hàng có sẵn", size, "[HÀNG MỚI]", ký tự lặp.
- Giữ: loại sản phẩm + chất liệu/điểm nhấn + kiểu dáng. Tối đa ~40 ký tự. Viết hoa chữ đầu từ chính.
- Tách cho intro:
  - `--t1` loại SP, 1–2 từ (vd "Đầm Tơ", "Áo Croptop", "Set Váy")
  - `--t2` điểm nhấn, ≤ 18 ký tự (vd "Ren Hoa 3D")
  - `--script` câu viết tay cảm xúc, 2–4 từ, đổi luân phiên: "Xinh xỉu luôn", "Mê muốn xỉu", "Nàng thơ đây rồi", "Đẹp ngất ngây", "Chuẩn gu nè", "Siêu xinh luôn"
  - `--tag` 3 cụm ngắn nối bằng " · " (dáng / dịp mặc / phong cách)
- `name` gửi lên server = tên gọn đầy đủ (vd "Đầm Tơ Ren Hoa 3D Dáng Midi").

## Caption
- Ngắn: 1 câu hook + 1 dòng mã + 4–6 hashtag. Tổng ≤ 220 ký tự.
- Bắt buộc có đúng dòng: `🛒 Nhập mã <code> trong giỏ hàng nhé`
- Cấm: "link in bio", "link ở bio", "inbox", giá tiền, cam kết sai sự thật.
- Hashtag: 2 cố định `#dieplam1403 #outfit` + 2–4 theo sản phẩm (vd `#damdutiec #vaytrang #nangtho`), không dấu, chữ thường.
- Ví dụ:
  ```
  Diện em này đi tiệc là auto thành nàng thơ ✨
  🛒 Nhập mã 0012 trong giỏ hàng nhé
  #dieplam1403 #outfit #damdutiec #damto #nangtho
  ```

## Báo cáo cuối lượt
Một đoạn ngắn: đã đồng bộ bao nhiêu folder mới (mã mới), đã dựng/hẹn đăng những mã nào lúc mấy giờ, lỗi (nếu có).
