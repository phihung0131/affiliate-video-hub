---
name: affiliate-daily-video
description: Dựng và hẹn đăng video affiliate quần áo cho kênh @dieplam1403 (TikTok + Facebook Reels + Threads) theo đúng chuẩn kênh — video đơn là video REVIEW giọng Adam (ElevenLabs) + hiệu ứng âm thanh, video bộ sưu tập ghép nhạc. Dùng cho lịch chạy hằng ngày (lấp đầy 10 bài sắp đăng theo số bài/ngày và khung giờ cài trên server), khi chạy thủ công, hoặc khi cần làm video cho một mã sản phẩm.
---

# Video affiliate — lấp đầy 10 slot Buffer theo lịch trên server — @dieplam1403

Mọi video phải đồng nhất theo chuẩn dưới đây; không tự sáng tạo khác chuẩn.
- **Video đơn (1 sản phẩm)** = video REVIEW: giọng đọc Adam (ElevenLabs) + hiệu ứng âm thanh, **không nhạc nền, không che mặt**, tăng tốc 1.25x, ~22–28s. Mục tiêu là review thật để giữ người xem, **không kêu gọi bấm giỏ hàng**.
- **Video bộ sưu tập (nhiều set)** = ghép nhạc, **lộ mặt người mẫu**, bảng mã cuối video.

## Hằng số
- Repo (public): `https://github.com/phihung0131/affiliate-video-hub` (code dựng video ở `video/`)
- API: `$WORKER` = URL Worker (được ghi trong prompt lịch chạy), header `Authorization: Bearer $BOT_KEY`
- ElevenLabs: key lưu trên Worker (chủ kênh dán ở trang quản lý → Cài đặt → Giọng đọc ElevenLabs). Đầu lượt lấy bằng `GET $WORKER/api/bot/elevenlabs` → `{key, ok, used, limit}` rồi `export ELEVENLABS_API_KEY=<key>` (KHÔNG bao giờ in key ra log/báo cáo/repo/caption). Giọng Adam `pNInz6obpgDQGcFmaJgB`, model `eleven_v3`, `language_code: vi` (script `video/make_review.py` tự gọi). Gói ~10.000 ký tự/tháng, mỗi video ~550–650 ký tự → giữ kịch bản gọn.
- Hiệu ứng âm thanh: Drive `Hiệu ứng âm thanh` = `1YYZgrmHEUHpbVsGWqIGn1T694lzC5nrH` (tải hết 1 lần/lượt vào `/tmp/sfx/`, giữ đúng tên file).
- Drive: thư mục sản phẩm `Tài nguyên` = `1WwVKHXs1vzBZUBRKdzBOrKzWTlXnDmZt`; nhạc `Nhạc nền` = `13jxDIm6ijvlG5OsqoUtCWOWnuPYRyPjW`; video đã làm lưu vào folder `Video đã làm` trong thư mục gốc `1QRXaXluGn7iAVVRSHybHWACTDF3ghnV_` (tạo nếu chưa có)
- Buffer: organization `69f9e4ce3d97943c0b490d45`; TikTok `6b085e8c8541f09ecbb20614`; Facebook Page `6b085eeb8541f09ecbb20a01`; Threads `6b0861828541f09ecbb22326`
- Múi giờ: Asia/Ho_Chi_Minh (+07:00)
- Lịch đăng: LUÔN đọc từ server, không tự đặt giờ. `settings.videos_per_day` bài/ngày, dùng `videos_per_day` khung đầu tiên trong `settings.post_times`, mỗi khung 1 bài; server tự chọn giờ ngẫu nhiên trong khung (làm tròn 5 phút) và ghi vào `slot`. Chủ kênh đổi cài đặt trên trang web quản lý; server tự áp dụng: bài đã dựng/đã hẹn giữ nguyên, bài chưa dựng không còn hợp lệ bị xoá và lập lại khi gọi `fill` (xem `fill.pruned`). Không bao giờ tự dời giờ bài đã hẹn trên Buffer.
- Buffer gói Free giữ tối đa **10 bài hẹn / kênh** → mỗi lượt chạy chỉ lấp hàng chờ cho đủ 10 (tính cả video bộ sưu tập).
- **Video bộ sưu tập** (TikTok + Facebook + Threads) CHIẾM 1 slot trong lịch: cứ `settings.collection_every` ngày 1 lần (tính từ `settings.collection_anchor`), server dành khung giờ CUỐI ngày cho nó thay video đơn. Server tạo và quản lý bằng bảng `collections` (trả về trong `fill.collections`), giờ đăng là `slot` của item. Gắn nhãn Buffer `bo-suu-tap` = `6b0d56247b482bded42ceb53`.
- Sổ phong cách: file `style_catalog.json` trong thư mục gốc Drive (tìm bằng `title = 'style_catalog.json' and parentId = '1QRX…'`, lấy bản mới nhất).

## Quy trình
1. **Chuẩn bị**: lấy key ElevenLabs (xem trên; `key` null hoặc `ok:false` → ghi rõ trong báo cáo, video đơn lượt này đánh `failed`); `git clone --depth 1` repo; `pip install --break-system-packages -r video/requirements.txt`; kiểm tra có `ffmpeg`. Tải toàn bộ file trong `Hiệu ứng âm thanh` vào `/tmp/sfx/`.
2. **Đồng bộ Drive → Cloudflare** (luôn làm, kể cả khi không có video nào cần dựng):
   - Liệt kê folder con của `Tài nguyên` (`parentId = '1WwV…'` và mimeType folder), lấy `id`, `title`, `createdTime`.
   - `GET $WORKER/api/bot/products` để biết folder nào đã có mã.
   - Với folder **mới**: đọc `name.txt` và `link.txt`; viết `name` gọn (xem "Làm gọn tên").
   - `POST $WORKER/api/bot/sync` với `{"folders":[{folder_id, folder_name, created_at, link, name_raw, name?}]}` cho **tất cả** folder. Mã do server cấp, không bao giờ tự đặt mã.
3. **Cập nhật trạng thái cũ**: `GET $WORKER/api/bot/week?start=<3 ngày trước>&days=4&create=0` (chỉ đọc) → item nào còn `scheduled` thì kiểm tra bằng Buffer `get_post`; đã đăng thì `PATCH status:"posted"`. Worker tự chuyển bài `scheduled` quá giờ 10 phút sang `posted` (mỗi 10 phút) nên cũng kiểm tra Buffer cho các item `posted` trong khoảng này: Buffer báo lỗi/chưa đăng thì `PATCH status:"failed", error:"buffer: <lý do>"`. Item `planned`/`failed` của ngày đã qua thì `PATCH status:"skipped"`. Làm tương tự cho `collection` (`PATCH /api/bot/collections/<id>`).
3a. **Làm lại video đơn dựng sai mẫu**: item video đơn `rendered`/`scheduled` của hôm nay trở đi mà file Drive (`video_file_id`) KHÔNG có đuôi `_review.mp4` (vd `_v2.mp4`) → dựng lại theo mẫu review (bước 5.1–5.6), `PUT $WORKER/api/bot/videos/<post id>` KHÔNG kèm `?key=` để có link mới, rồi Buffer `edit_post` từng bài của item đó (TikTok/Facebook/Threads, giữ nguyên giờ đăng) thay video/ảnh mới, `PATCH video_file_id` mới. Hết quota ElevenLabs thì giữ nguyên video cũ, ghi báo cáo.
3b. **Dự phòng bình luận link Reel Facebook HÔM QUA** (Worker đã tự bình luận ~10 phút sau giờ đăng; bước này chỉ bắt bài còn sót): `POST $WORKER/api/bot/fb-comment` (không truyền `day` = hôm qua theo giờ VN). Worker tự tìm Reel trên Page, khớp theo caption (`mã <code>` / caption bộ sưu tập) hoặc giờ đăng, rồi bình luận `Link mã <code> nè 👇 <link Shopee>` (bộ sưu tập: link từng set trong 1 bình luận). Idempotent — mỗi bài 1 bình luận. Lỗi 409 "Chưa kết nối Facebook" hoặc token hết hạn → KHÔNG dừng lượt chạy, ghi 1 dòng trong báo cáo (chủ kênh kết nối lại ở trang quản lý → tab 💬 Facebook). Có `missing` (không tìm thấy Reel) thì ghi mã vào báo cáo.
4. **Lấp đầy hàng chờ (idempotent)**: `GET $WORKER/api/bot/fill?target=10` — server đếm cả video đơn lẫn video bộ sưu tập. Nếu trên Buffer có bài hẹn KHÔNG do quy trình này tạo (bài không có `mã <code>` khớp server), trừ số đó khỏi target để mỗi kênh không vượt 10 bài hẹn.
   - Server tự xếp lịch theo cài đặt (số bài/ngày, khung giờ, nền tảng, ngày làm bộ sưu tập), tự `skipped` bài quá giờ, tự xoá bài chưa dựng không còn hợp lệ. KHÔNG tự đặt giờ, không tự dời giờ bài đã hẹn.
   - Kết quả: `todo` = bài cần làm (planned/rendered), `scheduled` = đã hẹn, `collections.todo` = video bộ sưu tập cần làm. Nếu `settings.paused` thì không tạo mới.
   - Item `rendered` đã có `video_file_id` thì không dựng lại: tải video từ Drive rồi làm tiếp từ bước 5.6. Item `failed` của ngày sắp tới: thử lại.
5. **Với mỗi video đơn cần làm** (theo thứ tự ngày rồi `slot`):
   1. Tải `<folder>_v1/_v2/_v3.mp4`, `<folder>.jpg` (ảnh sản phẩm) và `name.txt` vào `/tmp/p<code>/` với đúng tên gốc.
   2. **Xem kỹ sản phẩm**: đọc `name.txt`, xem ảnh sản phẩm, xem lưới khung hình từng clip (`ffmpeg -i <clip> -vf "fps=2,scale=200:-1,tile=8x2" -frames:v 1 grid_v1.png`). Ghi lại: clip nào/giây nào thấy rõ chi tiết gì (cổ, tay, chất vải, đai, mặt sau, dáng toàn thân, màu, đồ phối kèm). Clip nào dính giao diện điện thoại/app thì cắt bỏ đoạn đó bằng ffmpeg (`-ss`) vào chính file trong `/tmp/p<code>/`.
   3. **Viết kịch bản review** (xem "Kịch bản review giọng Adam") rồi lập `plan.json` (xem "Dựng video review").
   4. Dựng: `ELEVENLABS_API_KEY=... python3 video/make_review.py --plan /tmp/p<code>/plan.json --out /tmp/out_<code>.mp4` (mặc định `--speed 1.25`). JSON in ra có `out`, `cover`, `shots` (4 ảnh cho Threads), `seconds`, `chars` (ký tự ElevenLabs đã dùng).
      - **Video đơn LUÔN là mẫu review, KHÔNG BAO GIỜ tự dựng mẫu v2 thay thế.** Nếu ElevenLabs báo lỗi 401/402/hết quota hoặc lỗi 2 lần liên tiếp: `PATCH status:"failed", error:"elevenlabs: <lý do>"` (lượt sau tự thử lại), ghi rõ trong báo cáo, làm tiếp video bộ sưu tập.
   5. **Tự kiểm tra** (bảng khung hình `ffmpeg -i out.mp4 -vf "fps=1,scale=180:-1,tile=9x3" -frames:v 1 sheet.png`, và nghe lại bằng cách kiểm tra độ dài/âm lượng):
      - Mỗi cảnh đúng clip minh hoạ cho câu đang đọc (đọc "thắt đai sau" thì hình phải thấy đai/mặt sau; đọc "cổ ve" thì cận cổ).
      - Chữ trên màn hình đủ dấu, không bị cắt, không che sản phẩm; khung 0s có hook chữ to; cảnh cuối có "mã <code>" nhỏ góc dưới phải; watermark góc trên-trái.
      - `seconds` trong 18–30. Không có nhạc nền, không sticker che mặt.
      Sai thì sửa `plan.json` rồi dựng lại (giọng đã lưu cache trong `<out>_work/voice/`, dựng lại không tốn credit nếu không đổi câu đọc).
   6. Tải video lên Drive `Video đã làm` tên `<day>_<code>_<folder>_review.mp4`, rồi `PATCH status:"rendered", video_file_id` ngay.
   7. `PUT $WORKER/api/bot/videos/<post id>` (body = file mp4, `--data-binary`) → nhận `url` công khai tạm. Khi ghi đè video đã hẹn: PUT không kèm `?key=` để có link mới rồi `edit_post`.
   8. Chống đăng trùng: Buffer `list_posts` các bài đã hẹn trên kênh; nếu đã có bài đúng giờ `dueAt` chứa `mã <code>` thì dùng lại id. Gói Free giới hạn 10 bài hẹn/kênh — vượt giới hạn thì dừng, ghi `failed`.
      Viết caption (xem "Caption") rồi Buffer `create_post`, `schedulingType: automatic`, `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00`, `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]`:
      - TikTok: `channelId` TikTok, `text` = caption.
      - Facebook: `channelId` Facebook, `metadata.facebook.type = "reel"`, `text` = caption.
      - **Threads**: không đăng video, đăng 4 ảnh `shots`. Upload từng ảnh `PUT $WORKER/api/bot/videos/<post id>?type=jpg` → `url`. `create_post` với `text` = hook Threads, `assets` = 4 ảnh (`{image:{url, metadata:{altText}}}`), `metadata.threads = {type:"post", topic, thread:[{text: hook, assets}, {text: reply, metadata:{threads:{linkAttachment:{url:"<link Shopee>"}}}}]}`. Chống trùng: đã có bài đúng giờ có reply chứa `mã <code>` thì dùng lại.
      Chỉ đăng lên nền tảng có trong `settings.platforms`. Nếu `dueAt` đã qua thì `mode: shareNext`.
   9. `PATCH $WORKER/api/bot/posts/<id>` với `{status:"scheduled", caption, video_file_id, tiktok_ref, facebook_ref, threads_ref, name}`. Lỗi ở bước nào thì `{status:"failed", error:"<ngắn gọn>"}` rồi làm item tiếp theo.

## Kịch bản review giọng Adam (video đơn)
Vai: TikTok creator review đồ nữ, giọng Adam **vui, nhây, tự nhiên như đang nói chuyện với bạn**, xưng "tui", gọi "mấy bà"/"bà". Tập trung REVIEW đúng sản phẩm.
- **Đúng 7 câu đọc** (6 nếu sản phẩm ít chi tiết), mỗi câu ≤ ~95 ký tự, tổng ≤ 650 ký tự (tính cả thẻ cảm xúc). Mỗi câu = 1 cảnh.
- Cấu trúc:
  1. **Hook nghi vấn/bất ngờ** đánh vào nỗi lo hoặc điểm lạ của món (vd "[gasp] Ủa khoan... áo măng tô mà dáng NGẮN? Mặc vô có bị cụt không trời?").
  2–6. **Mỗi câu 1 chi tiết thật** + vì sao nó hay: dáng/độ dài → chất liệu/đứng form → cổ/tay/chi tiết → cách mặc/biến tấu (đai, thắt, bỏ áo…) → màu + phối đồ đang thấy trong clip.
  7. **Chốt bằng nhận xét** (màu/cách phối/cảm giác mặc), KHÔNG kết bằng câu hỏi, KHÔNG "comment", KHÔNG "bấm giỏ hàng", KHÔNG "link", KHÔNG giá, KHÔNG "mua ngay".
- **Chỉ nói điều kiểm chứng được** từ `name.txt`, chữ trên ảnh sản phẩm, hoặc thấy rõ trong clip. Không bịa chất liệu, size, công dụng ("che bụng", "tôn dáng", "giữ ấm cực tốt"…) nếu nguồn không có; điều nhìn thấy thì nói kiểu cảm nhận ("nhìn gọn hơn hẳn", "nhìn là ra vibe…").
- Thẻ cảm xúc ElevenLabs v3 trong ngoặc vuông ở đầu câu, đổi đa dạng: `[gasp] [dry tone] [confident] [playful] [excited] [whispers] [laughs softly] [curious] [sarcastic]`. Dùng "..." để ngắt nhịp, VIẾT HOA 1 từ khoá cần nhấn mỗi câu (tối đa 1–2 từ).
- Văn nói miền Nam tự nhiên: "nè", "luôn", "liền", "vầy", "nha", "trời", "mà"; không văn quảng cáo ("siêu phẩm", "đỉnh cao", "must-have").
- Không lặp kiểu hook của 10 video đơn gần nhất (xem `caption` cũ trên server/Buffer). Đổi kiểu: nỗi lo ("mặc vô có bị…"), so sánh ("tưởng… mà hoá ra…"), phát hiện ("Ủa cái nút này…"), thử thách ("1 cái áo mà 3 cách mặc?").
- Ví dụ chuẩn (mã 0030, đã được chủ kênh duyệt):
  ```
  [gasp] Ủa khoan... áo măng tô mà dáng NGẮN? Mặc vô có bị cụt không trời?
  [dry tone] Nhìn kỹ nè... áo dài ngang hông thôi, nên lộ được chân, nhìn gọn hơn hẳn.
  [confident] Chất DẠ, đứng form... cổ bẻ ve to bản, nhìn là ra vibe oldschool liền.
  [playful] Form rộng phủ, nên bên trong mặc thun hay mặc len... đều vừa.
  [excited] Mà cái ăn tiền là sợi ĐAI rời nè! Để buông hai bên thì phóng khoáng...
  [whispers] còn thắt ra sau một cái... là áo ôm vô eo liền.
  [confident] Màu nâu socola... phối áo đen, tất trắng, bốt đen như vầy là đủ ấm mà vẫn xinh.
  ```

## Dựng video review (`plan.json` cho `make_review.py`)
```json
{"code":"0030","dir":"/tmp/p0030","sfx_dir":"/tmp/sfx","lines":[
 {"say":"[gasp] Ủa khoan...","clip":"v1","start":0,"text":"ÁO MĂNG TÔ NGẮN|CỤT HAY XINH?","big":true,"zoom":true,
  "sfx":[{"name":"12_whoosh_luot","at":0,"vol":0.45},{"name":"07_diem_nhan_poyoi","at":2.6,"vol":0.4,"len":0.75}]},
 {"say":"[dry tone] Nhìn kỹ nè...","clip":"v3","start":2,"text":"Dài ngang hông","sfx":[{"name":"15_boing_nhun","at":-0.05,"vol":0.3}]},
 {"say":"[confident] Chất DẠ...","clip":"v1","start":3,"text":"Chất dạ · cổ bẻ ve to","punch":[0.5,0.32,1.35]}
]}
```
- `say` = câu đọc (giữ thẻ cảm xúc). `clip` = `v1`/`v2`/`v3`, `start` = giây bắt đầu đoạn minh hoạ ĐÚNG chi tiết đang nói (độ dài cảnh = độ dài câu đọc, script tự lo).
- `text` = chữ trên màn hình, 2–5 từ tóm ý câu đọc (không chép cả câu), `|` để xuống dòng. Câu 1: `big:true` (chữ to phía trên, IN HOA, ≤ 16 ký tự/dòng) + `zoom:true`. Các câu sau chữ nhỏ ở dưới.
- `punch: [x, y, hệ số 1.25–1.4]` để cận chi tiết (cổ ≈ y 0.3, eo/đai ≈ y 0.55, chân váy ≈ y 0.7). Không punch 2 cảnh liền nhau.
- `sfx` (giây `at` tính từ đầu câu, âm được) — 1–2 hiệu ứng/cảnh, không cảnh nào cũng có, tổng 6–8 hiệu ứng/video, `vol` 0.25–0.5 (luôn nhỏ hơn giọng):
  - `12_whoosh_luot`: chuyển cảnh/mở đầu (at 0 hoặc -0.1)
  - `07_diem_nhan_poyoi` (dùng `len 0.75`): sau câu hỏi hook, chỗ gây cười
  - `15_boing_nhun`: phản ứng "nhìn kỹ nè", đổi ý
  - `11_pop_bong_bong` / `17_bloop_len`: hiện chi tiết mới, chữ bật lên
  - `13_chup_anh_shutter`: khoe dáng/kiểu mặc đẹp
  - `14_lap_lanh_sparkle`: câu chốt, màu, cảm giác "xinh"
  - `10_ting_chuong`: phát hiện điểm ăn tiền
  - `06_mo_hop_giay`, `16_dung_roi_ding_dong`: dùng hiếm
  - Sản phẩm mỹ phẩm/chai lọ (nếu có): `03_xit_spray_shushu`, `04_mo_nap_chai`, `05_lac_chai_co_nuoc`, `08_bop_kem_slimy`, `09_boi_kem_sticky`.
- Không nhạc nền, không che mặt, không dòng giỏ hàng. Tốc độ 1.25x là mặc định, không đổi.

## Mẫu v2 cũ (KHÔNG dùng cho lịch chạy; chỉ khi chủ kênh yêu cầu rõ)
```
python3 video/make_video_v2.py --dir /tmp/p<code> --code <code> --music <mp3 ngẫu nhiên trong Nhạc nền> --out /tmp/out_<code>.mp4 \
  --hook1 "<≤22 ký tự>" --hook2 "<≤22 ký tự>" --info "<ý 1>|<ý 2>|<ý 3>|<ý 4>" [--colors "x0,y0,x1,y1"] [--trip "0.12,0.80,0.62"] [--endq "Bà chấm mấy điểm?"]
```
Lưới 3 góc + hook → cắt nhanh → 4 cảnh thông tin (`--info`, chỉ lấy từ name.txt/ảnh) → thẻ cuối ảnh sản phẩm + "Mã <code>". Mặc định không che mặt, không dòng giỏ hàng (không bật `--face-cover`/`--cart-line`). `seconds` 12–18. `make_video.py` (v1) không dùng nữa.

## Video bộ sưu tập (chiếm 1 slot do server xếp, chọn đồ có lý do — KHÔNG bốc đại)
Làm SAU khi xong các video đơn, cho từng item trong `fill.collections.todo` (có `id`, `day`, `slot`). Không tự thêm video bộ sưu tập ngoài danh sách này. Chống trùng: `list_posts` có nhãn `bo-suu-tap` đúng giờ `<day>T<slot>` thì dùng lại id, chỉ PATCH server.

### A. Cập nhật sổ phong cách
1. Tải `style_catalog.json` (Drive, thư mục gốc). Cấu trúc: `products{<code>: {...}}` và `collections[]` (lịch sử: `{day, theme, codes, hook}`).
2. Các mã `enabled` chưa có trong sổ: phân tích **tối đa 12 mã/lượt**, ưu tiên mã mới nhất. Với mỗi mã: tải `<folder>.jpg` + 3 clip, xem ảnh và lưới khung hình (ffmpeg `fps=1,tile=8x1`) rồi ghi:
   - `name`, `type` (áo/quần/chân váy/set/đầm/áo khoác), `colors`, `palette` (tông chính: trắng-kem / hồng / xanh / nâu-be / đen / pastel / rực rỡ),
   - `style` (công sở, thanh lịch, tiểu thư, dễ thương, năng động, cá tính, vintage, sang, sexy nhẹ, basic),
   - `occasions` (đi làm, đi học, cafe, dạo phố, hẹn hò, đi tiệc, đi cưới, đi biển, du lịch, ở nhà) — chỉ những dịp HỢP thật với kiểu dáng,
   - `season` (nóng / mát / lạnh / quanh năm), `audience` (nữ / bé / nam),
   - `score` 1–5 = độ ăn hình của CLIP (người mẫu chính diện, đồ rõ, không lỗi hình/nhoè, không dính giao diện điện thoại) — 1–2 thì không dùng,
   - `front` = `{clip, frac}` của khúc chính diện đẹp nhất (người mẫu quay mặt về trước, thấy rõ cả bộ),
   - `hero` (điểm nhấn thật của món), `pair` (đồ phối trong clip), `notes` (lỗi clip, cảnh báo).
3. Ghi lại sổ: `create_file` một `style_catalog.json` mới (textContent, `application/json`, `disableConversionToGoogleType`) vào thư mục gốc, rồi `trash_file` bản cũ (bản do kết nối tạo thì xoá được).

### B. Chọn chủ đề
Chọn 1 chủ đề **chưa dùng trong 7 ngày gần nhất** (xem `collections`) và đủ đồ hợp để làm. Gợi ý (được thêm chủ đề mới cùng kiểu):
- `Outfit 7 ngày tuần này` (7 set, nhãn THỨ 2 … CHỦ NHẬT; mỗi ngày 1 dịp hợp lý: T2–T5 đi làm/đi học/cafe, T6 hẹn hò, T7 dạo phố/du lịch, CN đi tiệc/đi chơi)
- `Đi làm mặc gì?` (3–5 set công sở/thanh lịch)
- `Hẹn hò mặc gì?`, `Đi tiệc / đi cưới mặc gì?`, `Đi cafe cuối tuần`, `Đi biển / du lịch` (3–5 set)
- Theo tông màu: `Team trắng kem`, `Team hồng`, `Tông nâu be` (4–6 set cùng `palette`)
- Theo mùa: `Trời lạnh mặc gì?` (đồ `season` lạnh/quanh năm), từ 15/12 tới Tết: `Outfit đi chơi Tết`
- `1 dáng người 3 phong cách` (3 set khác `style` hẳn nhau)

### C. Chọn đồ (bắt buộc làm đủ, ghi lý do vào báo cáo)
1. Lọc ứng viên: `audience = nữ`, `score ≥ 3`, `enabled`, hợp **mùa hiện tại** (tháng 11–2: không dùng đồ `season: nóng` trừ chủ đề đi biển/du lịch/đi tiệc), có `occasions`/`style`/`palette` khớp chủ đề.
2. Loại mã đã có mặt trong bộ sưu tập 5 ngày gần nhất; tránh mã sẽ đăng video đơn trong cùng ngày.
3. Xếp hạng: khớp chủ đề (dịp/phong cách) > `score` > ưu tiên mã chưa từng đăng/đăng ít (`post_count`) > mã mới.
4. Cả bộ phải **đa dạng và hài hoà**: không 2 món cùng `type` + cùng màu đứng liền nhau; tối đa 2 món cùng `palette` (trừ chủ đề theo tông, khi đó BẮT BUỘC cùng tông); xen kẽ set/đầm/áo; sắp thứ tự kể chuyện được (sáng → tối, giản dị → nổi bật, món đẹp nhất để cuối).
5. Nếu không đủ món đạt chuẩn cho chủ đề → đổi chủ đề khác, KHÔNG nhét món không hợp cho đủ số.
6. Xem lại lưới khung hình các món đã chọn (đúng `front`); món nào lộ lỗi thì thay.

### D. Dựng và hẹn đăng
- Tải clip các món vào `/tmp/p<code>/` (như video đơn; cắt đoạn dính giao diện nếu sổ có ghi). Tạo `days.json`: `[{"label":"THỨ 2"|"SET 1"…, "dir":"/tmp/p<code>", "code", "name":"<tên ngắn ≤ 18 ký tự>", "when":"<dịp ≤ 14 ký tự>", "clip", "frac"}]`.
- `python3 video/make_week.py --days days.json --music <mp3 ngẫu nhiên trong Nhạc nền> --out /tmp/bst_<day>.mp4 --hook1 "<≤22 ký tự>" --hook2 "<câu hỏi ≤22 ký tự>" --endq "<≤22 ký tự, vd Bà chọn set nào?>"`. Script tự chia 3–7 set, lưới mở đầu, nhãn mỗi cảnh, bảng mã cuối. Mặc định **lộ mặt người mẫu** và không có dòng giỏ hàng — KHÔNG bật `--face-cover` / `--cart-line`.
- Tự kiểm tra (lưới khung hình): không có sticker che mặt; nhãn không che mặt/sản phẩm; mỗi ô lưới mở đầu thấy rõ bộ đồ; bảng cuối đủ dòng, đúng mã; `seconds` 12–18.
- `PUT $WORKER/api/bot/videos/<yyyymmdd>` (body mp4) → `url`.
- Caption:
  ```
  <Hook hỏi chị em theo chủ đề> 👀
  <1 dòng tóm tắt: số set + dịp/điểm chung> ✨
  Mã từng set ở cuối video nha 👇
  #outfit #phoidoxinh #thoitrangnu #<tag chủ đề> #<tag chủ đề>
  ```
  (đúng 5 hashtag; tag chủ đề vd `#outfitmoingay #didilam #outfithenho #outfitditiec #outfitmualanh`). Cấm giá, "link ở bio", "giỏ hàng", "mua ngay", bịa công dụng.
- Buffer `create_post` TikTok + Facebook (`metadata.facebook.type: "reel"`), `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00` (đúng `slot` của item), `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]`, `tagIds: ["6b0d56247b482bded42ceb53"]`. Chống trùng: trước khi tạo, `list_posts` có nhãn này cùng ngày (theo từng kênh) thì bỏ qua.
- **Threads** (cùng `dueAt`, cùng nhãn): đăng VIDEO bộ sưu tập (không cắt ảnh) + 1 reply ghi link từng set.
  - Hook Threads: 1 câu kiểu gen Z hỏi ý kiến theo chủ đề, ≤ 150 ký tự, không chép caption TikTok, không quảng cáo (vd "Trời lạnh mà vẫn muốn xinh thì mấy bà chọn set số mấy? 🧣").
  - Reply: dòng đầu `Mã + link từng set nè 👇`, sau đó mỗi set 1 dòng `SET <n> · <tên ngắn> · mã <code>` rồi xuống dòng là link Shopee (`link` trong `GET $WORKER/api/bot/products`, dạng s.shopee.vn ~30 ký tự). Nhãn khớp với video (`THỨ 2`… nếu là tuần). Tổng ≤ 500 ký tự — vượt thì rút gọn tên, bỏ tên chứ KHÔNG bỏ mã/link. Không "giỏ hàng", "mua ngay", giá.
  - `create_post` channel Threads: `text` = hook, `assets` = `[{video:{url}}]`, `tagIds` nhãn bộ sưu tập, `metadata.threads = {type:"post", topic:"<topic ngắn, vd Mùa đông / Công sở / Hẹn hò / OOTD>", thread:[{text: hook, assets:[{video:{url}}]}, {text: reply}]}`. Không dùng `linkAttachment` (nhiều link nên để link trong chữ, Threads tự gắn link).
- `PATCH $WORKER/api/bot/collections/<id>` với `{status:"scheduled", theme, codes:"0003,0011,…", caption, video_file_id, tiktok_ref, facebook_ref, threads_ref}`; lỗi thì `{status:"failed", error}`. Threads lỗi riêng thì vẫn `scheduled` nhưng ghi `error:"threads: <lý do>"`.
- Thêm `{day, theme, codes, hook}` vào `collections` của sổ phong cách (giữ 30 mục gần nhất) và ghi lại sổ (bước A.3).

## Làm gọn tên (từ name.txt lộn xộn trên sàn)
- Bỏ: tên shop, mã SP, emoji, ngoặc, "freeship", "hàng có sẵn", size, "[HÀNG MỚI]", ký tự lặp.
- Giữ: loại sản phẩm + chất liệu/điểm nhấn + kiểu dáng. Tối đa ~40 ký tự. Viết hoa chữ đầu từ chính.
- `name` gửi lên server = tên gọn đầy đủ (vd "Đầm Tơ Ren Hoa 3D Dáng Midi").

## Caption (TikTok + Facebook Reels) cho video review
Caption nối tiếp giọng review trong video: ngắn, nói chuyện như bạn bè, nêu cảm nhận thật, kéo bình luận bằng ý kiến chứ không bằng lời kêu gọi mua.
- Cấu trúc 4 dòng, tổng ≤ 200 ký tự:
  1. **Hook nhận xét/ý kiến** khớp ý câu hook trong video nhưng không chép nguyên văn (vd "Măng tô dáng ngắn mà không cụt mới hay 🤎", "Tưởng sơ mi lụa là bóng lố, ai dè mặc lên sang ghê"). Có thể là câu hỏi ý kiến tự nhiên ("Mấy bà team dáng ngắn hay dáng dài?"). Không lặp câu mở đầu của 10 caption gần nhất.
  2. **1–2 điểm review thật** lấy từ kịch bản (chất liệu, dáng, chi tiết, cách mặc), 1 emoji. Không giá, không bịa công dụng.
  3. Đúng dòng: `mã <code>` (chữ thường, không kèm "giỏ hàng", "nhập", "mua", 🛒) — để khách tự tra mã.
  4. **Đúng 5 hashtag**, không dấu, chữ thường: 3 tag rộng `#outfit #phoidoxinh #thoitrangnu` + 2 tag đúng sản phẩm/dịp (vd `#aomangto #aokhoacda`, `#somilua #congso`; từ 15/12 tới Tết có thể thay 1 tag bằng `#outfittet`). Không dùng `#fyp #xuhuong #viral`.
- Cấm: "giỏ hàng", "bấm vào", "link in bio", "inbox", "mua ngay", giá tiền, cam kết sai sự thật, khen lố ("siêu phẩm", "đẹp nhất thế giới").
- Ví dụ:
  ```
  Măng tô dáng ngắn mà mặc không hề cụt nha 🤎
  Chất dạ đứng form, có đai rời thắt sau là ôm eo liền
  mã 0030
  #outfit #phoidoxinh #thoitrangnu #aomangto #aokhoacda
  ```

## Bài Threads (gen Z, KHÔNG quảng cáo)
- Bài chính: 1–2 câu **gây tranh luận vui / hot take / câu hỏi chia phe** để kéo comment. Giọng gen Z, xưng "tui", gọi "bà/mấy bà". Ví dụ mở đầu: "Hot take:", "Unpopular opinion:", "Hỏi thật:", "chia 2 phe…", "comment số 1 hay 2".
- Cấm trong bài chính: mã, link, giá, "mua ngay", "giảm giá", hashtag, lời khen sản phẩm kiểu quảng cáo. Không bịa chuyện người thật, không bịa review khách hàng.
- Reply (thread item 2): ngắn, nối tiếp câu chuyện + mã, ví dụ "mã 0004 cho phe muốn cả hai 👇" (không ghi "giỏ hàng"/"mua ngay"), kèm `linkAttachment` = **link Shopee trực tiếp** của sản phẩm (trường `link` trong `GET $WORKER/api/bot/products`).
- **Topic** (`metadata.threads.topic`): bắt buộc, 1 topic ngắn tiếng Việt khớp với câu hook để bài vào đúng cộng đồng, vd "Đi biển", "Mùa đông", "Đám cưới", "Bánh bèo", "OOTD", "Thời trang". Không ghi tên shop hay mã.
- Mỗi bài một kiểu hook khác nhau, không lặp lại câu mở đầu của 10 bài gần nhất.
- Ví dụ:
  ```
  Bài chính: Mùa lạnh chia 2 phe: phe mặc ấm và phe mặc đẹp 🥶✨ Cái áo phao này sinh ra để giải tán cuộc chiến đó. Bà thuộc phe nào, comment số 1 hay 2
  Reply: mã 0004 cho phe muốn cả hai 👇
  ```

## Báo cáo cuối lượt
Một đoạn ngắn: đã đồng bộ bao nhiêu folder mới (mã mới), số Reel Facebook hôm qua đã được bình luận link (và mã không tìm thấy Reel, nếu có), số bài đang chờ đăng / 10, ký tự ElevenLabs đã dùng trong lượt (tổng `chars`), bảng các bài sắp đăng: ngày → giờ → mã → mẫu (review) → trạng thái (mới hẹn / đã có sẵn / lỗi).
Thêm dòng video bộ sưu tập: ngày → giờ → chủ đề → các mã (kèm 1 câu lý do chọn) → trạng thái từng kênh (TikTok/FB/Threads); số mã mới được thêm vào sổ phong cách.
Không bao giờ in key (BOT_KEY, ELEVENLABS_API_KEY) ra báo cáo.
