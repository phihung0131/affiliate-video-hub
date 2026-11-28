---
name: affiliate-daily-video
description: Dựng và hẹn đăng video affiliate quần áo cho kênh @dieplam1403 (TikTok + Facebook Reels) theo đúng chuẩn kênh. Dùng cho lịch chạy hằng tuần (lập lịch 7 ngày tới), khi chạy thủ công, hoặc khi cần làm video cho một mã sản phẩm.
---

# Video affiliate — lập lịch 7 ngày — @dieplam1403

Mọi video phải đồng nhất: cùng màu, cùng intro scrapbook, cùng watermark, cùng kiểu caption. Không tự sáng tạo khác chuẩn dưới đây.

## Hằng số
- Repo (public): `https://github.com/phihung0131/affiliate-video-hub` (code dựng video ở `video/`)
- API: `$WORKER` = URL Worker (được ghi trong prompt lịch chạy), header `Authorization: Bearer $BOT_KEY`
- Drive: thư mục sản phẩm `Tài nguyên` = `1WwVKHXs1vzBZUBRKdzBOrKzWTlXnDmZt`; nhạc `Nhạc nền` = `13jxDIm6ijvlG5OsqoUtCWOWnuPYRyPjW`; video đã làm lưu vào folder `Video đã làm` trong thư mục gốc `1QRXaXluGn7iAVVRSHybHWACTDF3ghnV_` (tạo nếu chưa có)
- Buffer: organization `69f9e4ce3d97943c0b490d45`; TikTok `6b085e8c8541f09ecbb20614`; Facebook Page `6b085eeb8541f09ecbb20a01`; Threads `6b0861828541f09ecbb22326`
- Múi giờ: Asia/Ho_Chi_Minh (+07:00)

## Quy trình
1. **Chuẩn bị**: `git clone --depth 1` repo; `pip install --break-system-packages -r video/requirements.txt` (có OpenCV cho phần che mặt); kiểm tra có `ffmpeg`.
2. **Đồng bộ Drive → Cloudflare** (luôn làm, kể cả khi không có video nào cần dựng):
   - Liệt kê folder con của `Tài nguyên` (`parentId = '1WwV…'` và mimeType folder), lấy `id`, `title`, `createdTime`.
   - `GET $WORKER/api/bot/products` để biết folder nào đã có mã.
   - Với folder **mới**: đọc `name.txt` và `link.txt`; viết `name` gọn (xem "Làm gọn tên").
   - `POST $WORKER/api/bot/sync` với `{"folders":[{folder_id, folder_name, created_at, link, name_raw, name?}]}` cho **tất cả** folder. Mã do server cấp, tăng dần theo `createdTime`, không bao giờ tự đặt mã.
3. **Cập nhật trạng thái cũ**: `GET $WORKER/api/bot/week?start=<7 ngày trước>&days=7&create=0` (chỉ đọc, không tạo lịch) → item nào còn `scheduled` thì kiểm tra bằng Buffer `get_post`; đã đăng thì `PATCH status:"posted"` (server tự tăng số lần đăng). Item `planned`/`failed` của ngày đã qua thì `PATCH status:"skipped"`.
4. **Lấy lịch 7 ngày tới (idempotent)**: `GET $WORKER/api/bot/week?days=7` (mặc định bắt đầu từ hôm nay). Server chỉ tạo lịch cho ngày còn trống; ngày đã có lượt đăng giữ nguyên; mã đang chờ đăng ở ngày khác không bị chọn lại. Nếu `settings.paused` thì dừng.
   - Bỏ qua item `scheduled` / `posted` / `skipped` — ngày đó đã xong.
   - Xử lý item `planned` và `failed` (thử lại). Item `rendered` đã có `video_file_id` thì không dựng lại, tải video từ Drive rồi làm tiếp từ bước 6.
   - Bỏ qua item có `dueAt` đã qua (`PATCH status:"skipped"`).
   - Chạy nhiều lần trong tuần không tạo trùng: luôn dựa vào trạng thái trên server.
5. **Với mỗi item cần làm** (theo thứ tự ngày rồi `slot`):
   1. Tải `<folder>_v1/_v2/_v3.mp4` và `<folder>.jpg` (ảnh sản phẩm, không phải `_img.jpg`) bằng Drive `download_file_content`; file được lưu xuống đĩa, chép vào `/tmp/p<code>/` với đúng tên gốc.
   2. Chọn nhạc trong `Nhạc nền`: **bốc ngẫu nhiên trong các bài V-pop hot** (file tên ca sĩ/bài hát, chủ nhân tự cập nhật hằng tháng), mỗi video trong cùng lượt chạy một bài khác nhau nếu đủ bài. Nếu thư mục không có bài V-pop nào thì dùng bộ nhạc nền đánh số 01–30 (01–10 nhẹ/dễ thương, 11–21 tươi sáng, 22–30 groove). `make_video.py` tự bắt đoạn điệp khúc/cao trào (cửa sổ năng lượng cao nhất, 15–90% bài), không cần chọn tay.
      - Khi ghi đè video đã hẹn trên Buffer: tải lên **link mới** (PUT không kèm `?key=`) rồi `edit_post` gắn link mới, vì Buffer lưu tạm file theo URL; ghi đè cùng link sẽ không đổi video.
   3. Dựng:
      ```
      python3 video/make_video.py --dir /tmp/p<code> --code <code> --music <mp3> --out /tmp/out_<code>.mp4 \
        --script "<câu viết tay>" --t1 "<TÊN 1>" --t2 "<tên 2>" --tag "<a · b · c>"
      ```
      Mặc định đã đúng chuẩn, không đổi các mặc định này (không dùng `--no-face-glow`):
      - Màu `B_trong_veo`: sáng, không vignette. Watermark `@dieplam1403`. 720x1280, 24fps, ≤20MB.
      - Khung hình đầu = ảnh bìa (polaroid + tên + mã), lưu ở file `<out>_cover.png`.
      - **Che mặt người mẫu** bằng một đốm sáng loá trắng ấm, chỉ phủ vùng mặt, không phủ tóc/mũ (`video/faceglow.py`, model YuNet ở `video/models/`). Áp dụng cho cả intro lẫn phần thân.
      - **Nhịp dựng thong thả**: 6 cảnh, mỗi cảnh tối thiểu 2 giây (khoảng 2,2–2,6s), vẫn khớp nhịp nhạc. Chuyển cảnh bằng fade mềm. Không có chuỗi cắt nhanh liên tiếp.
      - Tổng độ dài **15–20 giây** (cả intro).
      - Tự cắt 4 ảnh cho Threads từ video đã che mặt (`<out>_shot1..4.jpg`, đường dẫn trong `shots` của JSON in ra).
   4. **Tự kiểm tra** bằng mắt: trích 1 khung/giây thành bảng (`ffmpeg -i out.mp4 -vf "fps=1,scale=240:-1,tile=6x3" -frames:v 1 sheet.png`), rồi kiểm:
      - Khung 0s là ảnh bìa đầy đủ (không phải nền trống). Intro có "Mã <code>" trên polaroid. Chữ tiếng Việt đủ dấu.
      - Phần thân sáng rõ, không có chữ nào khác. Watermark mờ ở góc trên-trái.
      - Mặt người mẫu bị đốm sáng che ở mọi khung thấy mặt, tóc vẫn hiện.
      - **Không có đốm sáng lạc chỗ** (trên tay, túi, váy ở cảnh cận).
      - `seconds` trong JSON in ra nằm trong 15–20.
      Có lỗi thì sửa rồi dựng lại. Nếu nhạc bị nhận sai BPM làm video quá dài hoặc quá ngắn, đổi bài khác.
   5. Tải video lên Drive `Video đã làm` với tên `<day>_<code>_<folder>.mp4`, rồi `PATCH status:"rendered", video_file_id` ngay (để lượt chạy sau không dựng lại).
   6. `PUT $WORKER/api/bot/videos/<post id>` (body = file mp4, `--data-binary`) → nhận `url` công khai tạm.
   7. Chống đăng trùng: Buffer `list_posts` các bài đã hẹn trên kênh; nếu đã có bài đúng giờ `dueAt` chứa `mã <code>` thì dùng lại id đó, không tạo mới. Gói Buffer Free giới hạn 10 bài hẹn/kênh — nếu báo vượt giới hạn thì dừng, ghi `failed` với lỗi rõ ràng.
      Viết caption (xem dưới) rồi hẹn đăng bằng Buffer `create_post`, `schedulingType: automatic`, `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00`, `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]` (ảnh bìa ở khung đầu):
      - TikTok: `channelId` TikTok, `text` = caption.
      - Facebook: `channelId` Facebook, `metadata.facebook.type = "reel"`, `text` = caption.
      - **Threads** (`channelId` Threads): **không đăng video**, đăng 4 ảnh shot ở trên.
        - Upload từng ảnh: `PUT $WORKER/api/bot/videos/<post id>?type=jpg` (body = file jpg) → nhận `url` dạng `/v/<key>.jpg`.
        - `create_post` với `text` = câu hook (xem "Bài Threads"), `assets` = 4 ảnh (`{image:{url, metadata:{altText}}}`).
        - `metadata.threads = {type:"post", topic:"<topic>", thread:[{text: hook, assets: 4 ảnh}, {text: reply, metadata:{threads:{linkAttachment:{url:"<link Shopee của sản phẩm>"}}}}]}`. Link chỉ để ở reply, không để ở bài chính.
        - Giờ đăng: `<day>T21:00:00+07:00` (sau video 19:30). Chống trùng: `list_posts` kênh Threads, đã có bài đúng giờ có reply chứa `mã <code>` thì dùng lại.
      Chỉ đăng lên nền tảng có trong `settings.platforms` (`tiktok`, `facebook`, `threads`). Nếu `dueAt` đã qua thì dùng `mode: shareNext`.
   8. `PATCH $WORKER/api/bot/posts/<id>` với `{status:"scheduled", caption, video_file_id, tiktok_ref, facebook_ref, threads_ref, name}` (ref = id post Buffer). Lỗi ở bước nào thì `{status:"failed", error:"<ngắn gọn>"}` rồi làm item tiếp theo.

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

## Bài Threads (gen Z, KHÔNG quảng cáo)
- Bài chính: 1–2 câu **gây tranh luận vui / hot take / câu hỏi chia phe** để kéo comment. Giọng gen Z, xưng "tui", gọi "bà/mấy bà". Ví dụ mở đầu: "Hot take:", "Unpopular opinion:", "Hỏi thật:", "chia 2 phe…", "comment số 1 hay 2".
- Cấm trong bài chính: mã, link, giá, "mua ngay", "giảm giá", hashtag, lời khen sản phẩm kiểu quảng cáo. Không bịa chuyện người thật, không bịa review khách hàng.
- Reply (thread item 2): ngắn, nối tiếp câu chuyện + mã, ví dụ "mã 0004 cho phe muốn cả hai 👇", kèm `linkAttachment` = **link Shopee trực tiếp** của sản phẩm (trường `link` trong `GET $WORKER/api/bot/products`).
- **Topic** (`metadata.threads.topic`): bắt buộc, 1 topic ngắn tiếng Việt khớp với câu hook để bài vào đúng cộng đồng, vd "Đi biển", "Mùa đông", "Đám cưới", "Bánh bèo", "OOTD", "Thời trang". Không ghi tên shop hay mã.
- Mỗi bài một kiểu hook khác nhau, không lặp lại câu mở đầu trong cùng tuần.
- Ví dụ:
  ```
  Bài chính: Mùa lạnh chia 2 phe: phe mặc ấm và phe mặc đẹp 🥶✨ Cái áo phao này sinh ra để giải tán cuộc chiến đó. Bà thuộc phe nào, comment số 1 hay 2
  Reply: mã 0004 cho phe muốn cả hai 👇
  ```

## Báo cáo cuối lượt
Một đoạn ngắn: đã đồng bộ bao nhiêu folder mới (mã mới), bảng 7 ngày: ngày → mã → giờ (video / Threads) → trạng thái (mới hẹn / đã có sẵn / lỗi).
