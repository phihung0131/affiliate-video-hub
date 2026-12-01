---
name: affiliate-daily-video
description: Dựng và hẹn đăng video affiliate quần áo cho kênh @dieplam1403 (TikTok + Facebook Reels + Threads) theo đúng chuẩn kênh. Dùng cho lịch chạy hằng ngày (lấp đầy 10 bài sắp đăng theo số bài/ngày và khung giờ cài trên server), khi chạy thủ công, hoặc khi cần làm video cho một mã sản phẩm.
---

# Video affiliate — lấp đầy 10 slot Buffer theo lịch trên server — @dieplam1403

Mọi video phải đồng nhất: cùng màu, cùng intro scrapbook, cùng watermark, cùng kiểu caption. Không tự sáng tạo khác chuẩn dưới đây.

## Hằng số
- Repo (public): `https://github.com/phihung0131/affiliate-video-hub` (code dựng video ở `video/`)
- API: `$WORKER` = URL Worker (được ghi trong prompt lịch chạy), header `Authorization: Bearer $BOT_KEY`
- Drive: thư mục sản phẩm `Tài nguyên` = `1WwVKHXs1vzBZUBRKdzBOrKzWTlXnDmZt`; nhạc `Nhạc nền` = `13jxDIm6ijvlG5OsqoUtCWOWnuPYRyPjW`; video đã làm lưu vào folder `Video đã làm` trong thư mục gốc `1QRXaXluGn7iAVVRSHybHWACTDF3ghnV_` (tạo nếu chưa có)
- Buffer: organization `69f9e4ce3d97943c0b490d45`; TikTok `6b085e8c8541f09ecbb20614`; Facebook Page `6b085eeb8541f09ecbb20a01`; Threads `6b0861828541f09ecbb22326`
- Múi giờ: Asia/Ho_Chi_Minh (+07:00)
- Lịch đăng: LUÔN đọc từ server, không tự đặt giờ. `settings.videos_per_day` bài/ngày, dùng `videos_per_day` khung đầu tiên trong `settings.post_times`, mỗi khung 1 bài; server tự chọn giờ ngẫu nhiên trong khung (làm tròn 5 phút) và ghi vào `slot`. Chủ kênh đổi cài đặt trên trang web quản lý; server tự áp dụng: bài đã dựng/đã hẹn giữ nguyên, bài chưa dựng không còn hợp lệ bị xoá và lập lại khi gọi `fill` (xem `fill.pruned`). Không bao giờ tự dời giờ bài đã hẹn trên Buffer.
- Buffer gói Free giữ tối đa **10 bài hẹn / kênh** → mỗi lượt chạy chỉ lấp hàng chờ cho đủ 10 (tính cả video bộ sưu tập).
- **Video bộ sưu tập** (TikTok + Facebook, không Threads) CHIẾM 1 slot trong lịch: cứ `settings.collection_every` ngày 1 lần (tính từ `settings.collection_anchor`), server dành khung giờ CUỐI ngày cho nó thay video đơn. Server tạo và quản lý bằng bảng `collections` (trả về trong `fill.collections`), giờ đăng là `slot` của item. Gắn nhãn Buffer `bo-suu-tap` = `6b0d56247b482bded42ceb53`.
- Sổ phong cách: file `style_catalog.json` trong thư mục gốc Drive (tìm bằng `title = 'style_catalog.json' and parentId = '1QRX…'`, lấy bản mới nhất).

## Quy trình
1. **Chuẩn bị**: `git clone --depth 1` repo; `pip install --break-system-packages -r video/requirements.txt` (có OpenCV cho phần che mặt); kiểm tra có `ffmpeg`.
2. **Đồng bộ Drive → Cloudflare** (luôn làm, kể cả khi không có video nào cần dựng):
   - Liệt kê folder con của `Tài nguyên` (`parentId = '1WwV…'` và mimeType folder), lấy `id`, `title`, `createdTime`.
   - `GET $WORKER/api/bot/products` để biết folder nào đã có mã.
   - Với folder **mới**: đọc `name.txt` và `link.txt`; viết `name` gọn (xem "Làm gọn tên").
   - `POST $WORKER/api/bot/sync` với `{"folders":[{folder_id, folder_name, created_at, link, name_raw, name?}]}` cho **tất cả** folder. Mã do server cấp, tăng dần theo `createdTime`, không bao giờ tự đặt mã.
3. **Cập nhật trạng thái cũ**: `GET $WORKER/api/bot/week?start=<3 ngày trước>&days=4&create=0` (chỉ đọc, không tạo lịch) → item nào còn `scheduled` thì kiểm tra bằng Buffer `get_post`; đã đăng thì `PATCH status:"posted"` (server tự tăng số lần đăng). Item `planned`/`failed` của ngày đã qua thì `PATCH status:"skipped"`. Làm tương tự cho `collection` của từng ngày (`PATCH /api/bot/collections/<id>`).
4. **Lấp đầy hàng chờ (idempotent)**: `GET $WORKER/api/bot/fill?target=10` — server đếm cả video đơn lẫn video bộ sưu tập. Nếu trên Buffer có bài hẹn KHÔNG do quy trình này tạo (kiểm tra `list_posts` status `scheduled` từng kênh: bài không có `mã <code>` khớp server), trừ số đó khỏi target để mỗi kênh không vượt 10 bài hẹn.
   - Server: bài `planned`/`rendered` đã quá giờ → tự `skipped`; đếm bài sắp đăng (`planned`/`rendered`/`scheduled`); thiếu bao nhiêu thì tạo thêm vào các khung giờ còn trống, từ hôm nay (khung phải cách giờ chạy ≥ 60 phút) sang các ngày sau; mỗi khung 1 bài/ngày; chọn sản phẩm chưa đăng trước, hết thì quay vòng mã đăng lâu nhất; mã đang chờ đăng không bị chọn lại.
   - Kết quả: `todo` = các bài cần làm (planned/rendered), `scheduled` = đã hẹn xong, `created` = bài vừa tạo; `collections.todo` / `collections.scheduled` = video bộ sưu tập (làm theo mục "Video bộ sưu tập"). Nếu `settings.paused` thì không tạo mới.
   - Làm lần lượt mọi item trong `todo`. Item `rendered` đã có `video_file_id` thì không dựng lại, tải video từ Drive rồi làm tiếp từ bước 6. Item `failed` của ngày sắp tới: thử lại.
   - Chạy nhiều lần trong ngày không tạo trùng: luôn dựa vào trạng thái trên server.
5. **Với mỗi item cần làm** (theo thứ tự ngày rồi `slot`):
   1. Tải `<folder>_v1/_v2/_v3.mp4` và `<folder>.jpg` (ảnh sản phẩm, không phải `_img.jpg`) bằng Drive `download_file_content`; file được lưu xuống đĩa, chép vào `/tmp/p<code>/` với đúng tên gốc.
   2. Chọn nhạc trong `Nhạc nền`: **bốc ngẫu nhiên một file mp3 bất kỳ trong thư mục** (chủ kênh tự thay nhạc, tên file dạng `NN - Tên bài (Remix TikTok).mp3` hoặc tên ca sĩ/bài hát), mỗi video trong cùng lượt chạy một bài khác nhau nếu đủ bài. Script tự bắt đoạn điệp khúc/cao trào (cửa sổ năng lượng cao nhất, 15–90% bài), không cần chọn tay.
      - Khi ghi đè video đã hẹn trên Buffer: tải lên **link mới** (PUT không kèm `?key=`) rồi `edit_post` gắn link mới, vì Buffer lưu tạm file theo URL; ghi đè cùng link sẽ không đổi video.
   3. **Dựng bằng mẫu v2** (`make_video_v2.py`) cho MỌI mã. Mẫu cũ v1 (`make_video.py`) chỉ dùng dự phòng khi v2 lỗi 2 lần liên tiếp với cùng sản phẩm (ghi rõ trong báo cáo). Item `rendered` đã có video thì giữ nguyên, không dựng lại.

      **Mẫu v2**:
      ```
      python3 video/make_video_v2.py --dir /tmp/p<code> --code <code> --music <mp3> --out /tmp/out_<code>.mp4 \
        --hook1 "<dòng 1>" --hook2 "<dòng 2>" --info "<ý 1>|<ý 2>|<ý 3>|<ý 4>" [--colors "x0,y0,x1,y1"] [--trip "0.12,0.80,0.62"]
      ```
      - Cấu trúc tự động: 0s lưới 3 góc đánh số 1-2-3 + hook 2 dòng (khung 0 = ảnh bìa) → 3 cắt nhanh → 4 cảnh ~2s mỗi cảnh 1 dòng `--info` → thẻ cuối ảnh sản phẩm + "Bà chọn màu nào?" + "Mã <code>" + "Giỏ hàng ở trang cá nhân". Dài ~13–16s.
      - **Che mặt bằng sticker trái tim hồng viền trắng** (YuNet), cả ở thẻ cuối nếu ảnh sản phẩm có mặt người.
      - `--hook1` / `--hook2`: mỗi dòng ≤ 22 ký tự, nói với khách nữ ("bà", "mấy bà", "nàng"), dòng 2 là câu hỏi mời bình luận. Đổi luân phiên các kiểu, không lặp cặp hook của 10 video gần nhất:
        - "Mặc áo này đi cafe" / "bà chấm mấy điểm?"
        - "<Loại SP> này" / "1, 2 hay 3 xinh nhất?"
        - "Đi tiệc mặc vầy" / "ổn không mấy bà?"
        - "Nàng nào thích <điểm nhấn>" / "vô đây chấm điểm nè"
      - `--info`: 3–4 ý ngắn (≤ 30 ký tự), CHỈ lấy từ `name.txt` và chữ có trên ảnh sản phẩm (size/freesize, chất liệu, độ co giãn, kiểu cổ/tay/dáng, số màu). Không ghi giá, không bịa công dụng ("che bụng", "tôn dáng"…) nếu nguồn không ghi. Ý cuối có thể là gợi ý phối đồ chung chung ("Phối short hay jeans đều hợp").
      - `--colors`: nếu ảnh `<folder>.jpg` có khu vực bày các màu/biến thể, truyền toạ độ vùng đó (pixel trên ảnh gốc) để thẻ cuối chỉ hiện các màu; không có thì bỏ trống (dùng cả ảnh).
      - `--endq`: câu hỏi ở thẻ cuối. Sản phẩm nhiều màu giữ mặc định "Bà chọn màu nào?"; chỉ 1 màu thì dùng "Bà chấm mấy điểm?" (hoặc câu hỏi khác, ≤ 22 ký tự).
      - **Kiểm tra clip gốc trước khi dựng**: xem lưới khung hình từng clip; clip nào dính giao diện điện thoại/app (giờ, thanh trạng thái, nút bấm, watermark lạ) thì cắt bỏ đoạn đó bằng ffmpeg (`-ss <giây sạch đầu tiên>`) vào chính file trong `/tmp/p<code>/` rồi mới chạy script.
      - `--trip`: vị trí (tỉ lệ 0..1) lấy khung cho 3 ô mở đầu. Nếu ô nào là góc quay lưng/không thấy sản phẩm thì đổi giá trị cho ô đó rồi dựng lại.
      - JSON in ra giống v1 (`out`, `cover`, `seconds`, `shots`…) + `"template":"v2"`.

      **Mẫu v1** (chỉ dự phòng):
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
   4. **Tự kiểm tra** bằng mắt: trích 1 khung/giây thành bảng (`ffmpeg -i out.mp4 -vf "fps=1,scale=240:-1,tile=6x3" -frames:v 1 sheet.png`), rồi kiểm.
      **Mẫu v2:**
      - Khung 0s: 3 ô đều thấy rõ sản phẩm (không ô nào quay lưng), số 1-2-3, hook 2 dòng đủ dấu, không bị cắt chữ.
      - Mọi khung thấy mặt người mẫu đều có sticker trái tim; kiểm thêm khung đầu sau mỗi lần cắt cảnh (`ffmpeg -ss <t> -i out.mp4 -frames:v 1`). Không có sticker lạc chỗ (trên tay, túi).
      - Dòng `--info` nằm giữa, không đè sticker, đọc rõ. Thẻ cuối hiện đủ "Mã <code>" và "Giỏ hàng ở trang cá nhân" (không bị đẩy ra ngoài khung).
      - `seconds` trong 12–18.
      **Mẫu v1:**
      - Khung 0s là ảnh bìa đầy đủ (không phải nền trống). Intro có "Mã <code>" trên polaroid. Chữ tiếng Việt đủ dấu.
      - Phần thân sáng rõ, không có chữ nào khác. Watermark mờ ở góc trên-trái.
      - Mặt người mẫu bị đốm sáng che ở mọi khung thấy mặt, tóc vẫn hiện.
      - **Không có đốm sáng lạc chỗ** (trên tay, túi, váy ở cảnh cận).
      - `seconds` trong JSON in ra nằm trong 15–20.
      Có lỗi thì sửa rồi dựng lại. Nếu nhạc bị nhận sai BPM làm video quá dài hoặc quá ngắn, đổi bài khác.
   5. Tải video lên Drive `Video đã làm` với tên `<day>_<code>_<folder>_<v1|v2>.mp4` (đuôi = mẫu đã dựng; bình thường là `v2`), rồi `PATCH status:"rendered", video_file_id` ngay (để lượt chạy sau không dựng lại).
   6. `PUT $WORKER/api/bot/videos/<post id>` (body = file mp4, `--data-binary`) → nhận `url` công khai tạm.
   7. Chống đăng trùng: Buffer `list_posts` các bài đã hẹn trên kênh; nếu đã có bài đúng giờ `dueAt` chứa `mã <code>` thì dùng lại id đó, không tạo mới. Gói Buffer Free giới hạn 10 bài hẹn/kênh — nếu báo vượt giới hạn thì dừng, ghi `failed` với lỗi rõ ràng.
      Viết caption (xem dưới) rồi hẹn đăng bằng Buffer `create_post`, `schedulingType: automatic`, `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00`, `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]` (ảnh bìa ở khung đầu):
      - TikTok: `channelId` TikTok, `text` = caption.
      - Facebook: `channelId` Facebook, `metadata.facebook.type = "reel"`, `text` = caption.
      - **Threads** (`channelId` Threads): **không đăng video**, đăng 4 ảnh shot ở trên.
        - Upload từng ảnh: `PUT $WORKER/api/bot/videos/<post id>?type=jpg` (body = file jpg) → nhận `url` dạng `/v/<key>.jpg`.
        - `create_post` với `text` = câu hook (xem "Bài Threads"), `assets` = 4 ảnh (`{image:{url, metadata:{altText}}}`).
        - `metadata.threads = {type:"post", topic:"<topic>", thread:[{text: hook, assets: 4 ảnh}, {text: reply, metadata:{threads:{linkAttachment:{url:"<link Shopee của sản phẩm>"}}}}]}`. Link chỉ để ở reply, không để ở bài chính.
        - Giờ đăng: cùng giờ với video, `<day>T<slot>:00+07:00`. Chống trùng: `list_posts` kênh Threads, đã có bài đúng giờ có reply chứa `mã <code>` thì dùng lại.
      Chỉ đăng lên nền tảng có trong `settings.platforms` (`tiktok`, `facebook`, `threads`). Nếu `dueAt` đã qua thì dùng `mode: shareNext`.
   8. `PATCH $WORKER/api/bot/posts/<id>` với `{status:"scheduled", caption, video_file_id, tiktok_ref, facebook_ref, threads_ref, name}` (ref = id post Buffer). Lỗi ở bước nào thì `{status:"failed", error:"<ngắn gọn>"}` rồi làm item tiếp theo.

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
- `python3 video/make_week.py --days days.json --music <mp3 ngẫu nhiên trong Nhạc nền> --out /tmp/bst_<day>.mp4 --hook1 "<≤22 ký tự>" --hook2 "<câu hỏi ≤22 ký tự>" --endq "<≤22 ký tự, vd Bà chọn set nào?>"`. Script tự chia 3–7 set, lưới mở đầu, nhãn mỗi cảnh, bảng mã cuối, che mặt.
- Tự kiểm tra (lưới khung hình): mặt được che ở mọi cảnh; nhãn không đè sticker; bảng cuối đủ dòng, đúng mã; `seconds` 12–18.
- `PUT $WORKER/api/bot/videos/<yyyymmdd>` (body mp4) → `url`.
- Caption:
  ```
  <Hook hỏi chị em theo chủ đề> 👀
  <1 dòng tóm tắt: số set + dịp/điểm chung> ✨
  🛒 Mã từng set ở cuối video, nhập trong giỏ hàng nhé
  #outfit #phoidoxinh #thoitrangnu #<tag chủ đề> #<tag chủ đề>
  ```
  (đúng 5 hashtag; tag chủ đề vd `#outfitmoingay #didilam #outfithenho #outfitditiec #outfitmualanh`). Cấm giá, "link ở bio", bịa công dụng.
- Buffer `create_post` TikTok + Facebook (`metadata.facebook.type: "reel"`), `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00` (đúng `slot` của item), `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]`, `tagIds: ["6b0d56247b482bded42ceb53"]`. Chống trùng: trước khi tạo, `list_posts` có nhãn này cùng ngày thì bỏ qua.
- `PATCH $WORKER/api/bot/collections/<id>` với `{status:"scheduled", theme, codes:"0003,0011,…", caption, video_file_id, tiktok_ref, facebook_ref}`; lỗi thì `{status:"failed", error}`.
- Thêm `{day, theme, codes, hook}` vào `collections` của sổ phong cách (giữ 30 mục gần nhất) và ghi lại sổ (bước A.3).

## Làm gọn tên (từ name.txt lộn xộn trên sàn)
- Bỏ: tên shop, mã SP, emoji, ngoặc, "freeship", "hàng có sẵn", size, "[HÀNG MỚI]", ký tự lặp.
- Giữ: loại sản phẩm + chất liệu/điểm nhấn + kiểu dáng. Tối đa ~40 ký tự. Viết hoa chữ đầu từ chính.
- Tách cho intro:
  - `--t1` loại SP, 1–2 từ (vd "Đầm Tơ", "Áo Croptop", "Set Váy")
  - `--t2` điểm nhấn, ≤ 18 ký tự (vd "Ren Hoa 3D")
  - `--script` câu viết tay cảm xúc, 2–4 từ, đổi luân phiên: "Xinh xỉu luôn", "Mê muốn xỉu", "Nàng thơ đây rồi", "Đẹp ngất ngây", "Chuẩn gu nè", "Siêu xinh luôn"
  - `--tag` 3 cụm ngắn nối bằng " · " (dáng / dịp mặc / phong cách)
- `name` gửi lên server = tên gọn đầy đủ (vd "Đầm Tơ Ren Hoa 3D Dáng Midi").

## Caption (TikTok + Facebook Reels)
Cách viết theo các video thời trang nữ VN đang nhiều view: ngắn, nói chuyện với chị em, hỏi để kéo bình luận, hashtag ít mà trúng.
- Cấu trúc 4 dòng, tổng ≤ 220 ký tự:
  1. **Hook** = câu hỏi/tình huống nói với khách nữ ("mấy bà", "mí bà", "nàng"), khớp ý với hook trong video nhưng không chép y nguyên. Kiểu luân phiên, không lặp câu mở đầu của 10 caption gần nhất:
     - Tình huống: "Đi cafe cuối tuần mặc vầy ổn không mấy bà?"
     - Chấm điểm/chọn: "Bà chấm em này mấy điểm? 1-10 nha"
     - Gợi ý: "Gợi ý outfit đi học cho nàng thích điệu nhẹ"
     - Chọn màu: "3 màu luôn, mí bà chọn màu nào?"
     - Dịp: "Tết này diện em này đi chúc Tết là xinh" (chỉ dùng từ 15/12 tới Tết)
  2. **1 điểm nhấn thật** lấy từ `name.txt` (freesize, chất liệu, kiểu cổ/tay/dáng, số màu), có 1 emoji. Không bịa công dụng, không ghi giá.
  3. Bắt buộc đúng dòng: `🛒 Nhập mã <code> trong giỏ hàng nhé` ("giỏ hàng" = link trên trang cá nhân).
  4. **Đúng 5 hashtag**, không dấu, chữ thường: 3 tag rộng `#outfit #phoidoxinh #thoitrangnu` + 2 tag đúng sản phẩm/dịp (vd `#aokieunu #aonoxinh`, `#setvayxinh #vaydutiec`, `#quanjeansnu #quanongrong`; từ 15/12 tới Tết có thể thay 1 tag bằng `#outfittet`). Không dùng `#fyp #xuhuong #viral` (không giúp nhắm đúng khách).
- Cấm: "link in bio", "link ở bio", "inbox", giá tiền, cam kết sai sự thật, khen kiểu quảng cáo lố ("siêu phẩm", "đẹp nhất thế giới").
- Ví dụ:
  ```
  Đi cafe cuối tuần mặc vầy ổn không mấy bà? 🤍
  Áo cổ lệch phối nơ, thun co giãn 4 chiều ✨
  🛒 Nhập mã 0012 trong giỏ hàng nhé
  #outfit #phoidoxinh #thoitrangnu #aokieunu #aonoxinh
  ```

## Bài Threads (gen Z, KHÔNG quảng cáo)
- Bài chính: 1–2 câu **gây tranh luận vui / hot take / câu hỏi chia phe** để kéo comment. Giọng gen Z, xưng "tui", gọi "bà/mấy bà". Ví dụ mở đầu: "Hot take:", "Unpopular opinion:", "Hỏi thật:", "chia 2 phe…", "comment số 1 hay 2".
- Cấm trong bài chính: mã, link, giá, "mua ngay", "giảm giá", hashtag, lời khen sản phẩm kiểu quảng cáo. Không bịa chuyện người thật, không bịa review khách hàng.
- Reply (thread item 2): ngắn, nối tiếp câu chuyện + mã, ví dụ "mã 0004 cho phe muốn cả hai 👇", kèm `linkAttachment` = **link Shopee trực tiếp** của sản phẩm (trường `link` trong `GET $WORKER/api/bot/products`).
- **Topic** (`metadata.threads.topic`): bắt buộc, 1 topic ngắn tiếng Việt khớp với câu hook để bài vào đúng cộng đồng, vd "Đi biển", "Mùa đông", "Đám cưới", "Bánh bèo", "OOTD", "Thời trang". Không ghi tên shop hay mã.
- Mỗi bài một kiểu hook khác nhau, không lặp lại câu mở đầu của 10 bài gần nhất.
- Ví dụ:
  ```
  Bài chính: Mùa lạnh chia 2 phe: phe mặc ấm và phe mặc đẹp 🥶✨ Cái áo phao này sinh ra để giải tán cuộc chiến đó. Bà thuộc phe nào, comment số 1 hay 2
  Reply: mã 0004 cho phe muốn cả hai 👇
  ```

## Báo cáo cuối lượt
- Thêm dòng video bộ sưu tập: ngày → giờ → chủ đề → các mã (kèm 1 câu lý do chọn) → trạng thái; số mã mới được thêm vào sổ phong cách.
Một đoạn ngắn: đã đồng bộ bao nhiêu folder mới (mã mới), số bài đang chờ đăng / 10, bảng các bài sắp đăng: ngày → giờ → mã → mẫu (v2, hoặc v1 nếu phải dự phòng) → trạng thái (mới hẹn / đã có sẵn / lỗi).
