---
name: affiliate-daily-video
description: Dựng và hẹn đăng video BỘ SƯU TẬP quần áo (3–7 bộ nguyên set ghép nhạc) cho kênh affiliate @dieplam1403 (TikTok + Facebook Reels + Threads). Chỉ làm video bộ sưu tập, không làm video đơn. Dùng cho lịch chạy hằng ngày (lấp đầy 10 bài sắp đăng theo khung giờ cài trên server) hoặc khi chạy thủ công.
---

# Video bộ sưu tập — lấp đầy 10 slot Buffer theo lịch trên server — @dieplam1403

Mọi video phải đồng nhất theo chuẩn dưới đây; không tự sáng tạo khác chuẩn.
- **Chỉ làm video bộ sưu tập**: 3–7 bộ ghép nhạc, **lộ mặt người mẫu**, bảng mã cuối video. **KHÔNG làm video đơn / video review** (không cần ElevenLabs, không cần hiệu ứng âm thanh; các script video đơn trong `video/` không dùng).
- Chỉ chọn **bộ mặc được ngay** (`set`, `đầm`, `áo dài`) có mã đang bật. Không dùng đồ lẻ (chỉ áo, quần, chân váy, áo khoác).

## Hằng số
- Repo (public): `https://github.com/phihung0131/affiliate-video-hub` (code dựng video ở `video/`)
- API: `$WORKER` = URL Worker (được ghi trong prompt lịch chạy), header `Authorization: Bearer $BOT_KEY`
- Drive: thư mục gốc `1QRXaXluGn7iAVVRSHybHWACTDF3ghnV_`; sản phẩm `Tài nguyên` = `1WwVKHXs1vzBZUBRKdzBOrKzWTlXnDmZt`; nhạc `Nhạc nền` = `13jxDIm6ijvlG5OsqoUtCWOWnuPYRyPjW`; video đã làm `Video đã làm` = `183MWJpmlukWXHfcc36CD6_B1E4e1Ira2`
- Sổ phong cách: file `style_catalog.json` trong thư mục gốc Drive (tìm bằng `title = 'style_catalog.json' and parentId = '<thư mục gốc>'`, lấy bản mới nhất)
- Buffer: organization `69f9e4ce3d97943c0b490d45`; TikTok `6b085e8c8541f09ecbb20614`; Facebook Page `6b085eeb8541f09ecbb20a01`; Threads `6b0861828541f09ecbb22326`; nhãn `bo-suu-tap` = `6b0d56247b482bded42ceb53`
- Múi giờ: Asia/Ho_Chi_Minh (+07:00)
- Lịch đăng: LUÔN đọc từ server, không tự đặt giờ. Mỗi ngày `settings.videos_per_day` video bộ sưu tập (hiện 2), mỗi video một khung trong `settings.post_times`; server chọn giờ ngẫu nhiên trong khung và ghi vào `slot`. Chủ kênh đổi cài đặt trên trang quản lý, server tự áp dụng cho bài chưa dựng (xem `fill.pruned`). Không bao giờ tự dời giờ bài đã hẹn trên Buffer.
- Buffer gói Free giữ tối đa **10 bài hẹn / kênh** → mỗi lượt chỉ lấp cho đủ 10.
- Không bao giờ in key (`BOT_KEY`) ra log, báo cáo, repo hay caption.

## Quy trình
1. **Chuẩn bị**: `git clone --depth 1` repo; `pip install --break-system-packages -r video/requirements.txt`; kiểm tra có `ffmpeg`.
2. **Đồng bộ Drive → Cloudflare** (luôn làm, kể cả khi không có video nào cần dựng):
   - Liệt kê folder con của `Tài nguyên` (đủ mọi trang), lấy `id`, `title`, `createdTime`.
   - `GET $WORKER/api/bot/products` để biết folder nào đã có mã.
   - Với folder **mới**: đọc `name.txt` và `link.txt`; viết `name` gọn (xem "Làm gọn tên").
   - `POST $WORKER/api/bot/sync` với `{"folders":[{folder_id, folder_name, created_at, link, name_raw, name?}]}`. Mã do server cấp, không bao giờ tự đặt mã.
3. **Cập nhật trạng thái cũ**: `GET $WORKER/api/bot/week?start=<3 ngày trước>&days=4&create=0` (chỉ đọc). Mỗi ngày có `collections` (video bộ sưu tập) và `items` (video đơn làm trước đây, chỉ để cập nhật trạng thái). Mục `scheduled` hoặc `posted` trong khoảng này thì kiểm tra bằng Buffer `get_post`: đã đăng → `PATCH status:"posted"`; Buffer báo lỗi / chưa đăng được → `PATCH status:"failed", error:"buffer: <lý do>"`. Mục `planned`/`failed` của ngày đã qua → `status:"skipped"`. Bộ sưu tập: `PATCH /api/bot/collections/<id>`; video đơn cũ: `PATCH /api/bot/posts/<id>`.
4. **Bình luận link Reel Facebook HÔM QUA** (Worker đã tự bình luận ~1,5 tiếng sau giờ đăng; bước này chỉ bắt bài còn sót): `POST $WORKER/api/bot/fb-comment`. Idempotent. Lỗi 409 "Chưa kết nối Facebook" hoặc token hết hạn → KHÔNG dừng lượt chạy, ghi 1 dòng trong báo cáo. Có `missing` thì ghi vào báo cáo.
5. **Lấp đầy hàng chờ (idempotent)**: `GET $WORKER/api/bot/fill?target=10`. Nếu trên Buffer có bài hẹn KHÔNG do quy trình này tạo, trừ số đó khỏi target để mỗi kênh không vượt 10 bài hẹn.
   - `collections.todo` = video cần làm (có `id`, `day`, `slot`, `status`); `collections.scheduled` = đã hẹn. Không tự thêm video ngoài danh sách.
   - `todo` / `scheduled` (ngoài cùng) chỉ còn video đơn cũ: bài đã hẹn để nguyên cho đăng; nếu `todo` còn mục nào thì KHÔNG dựng, `PATCH /api/bot/posts/<id>` `status:"skipped"` và ghi vào báo cáo.
   - `settings.paused` thì không tạo mới.
   - Mục `rendered` đã có `video_file_id` thì không dựng lại: tải video từ Drive rồi làm tiếp từ bước đăng. Mục `failed` của ngày sắp tới: thử lại.
6. Cập nhật sổ phong cách, rồi với **từng mục** trong `collections.todo` (theo ngày rồi `slot`): chọn chủ đề → chọn đồ → dựng → đăng. Một mục lỗi thì ghi `failed` và làm tiếp mục sau.

## Sổ phong cách (làm trước khi chọn đồ)
1. Tải `style_catalog.json` (Drive, thư mục gốc). Cấu trúc: `products{<code>: {...}}` và `collections[]` (lịch sử: `{day, slot, theme, codes, hook, music}`).
2. Các mã `enabled` chưa có trong sổ: phân tích **tối đa 12 mã/lượt**, ưu tiên mã mới nhất. Với mỗi mã: tải `<folder>.jpg` + 3 clip, xem ảnh và lưới khung hình (ffmpeg `fps=1,tile=8x1`) rồi ghi:
   - `name`, `type` (set/đầm/áo dài/áo/quần/chân váy/áo khoác — xem "Phân loại" bên dưới), `colors`, `palette` (tông chính: trắng-kem / hồng / xanh / nâu-be / đen / pastel / rực rỡ),
   - `style` (công sở, thanh lịch, tiểu thư, dễ thương, năng động, cá tính, vintage, sang, sexy nhẹ, basic),
   - `occasions` (đi làm, đi học, cafe, dạo phố, hẹn hò, đi tiệc, đi cưới, đi biển, du lịch, ở nhà) — chỉ những dịp HỢP thật với kiểu dáng,
   - `season` (nóng / mát / lạnh / quanh năm), `audience` (nữ / bé / nam),
   - `score` 1–5 = độ ăn hình của CLIP (người mẫu chính diện, đồ rõ, không lỗi hình/nhoè, không dính giao diện điện thoại) — 1–2 thì không dùng,
   - `front` = `{clip, frac}` của khúc chính diện đẹp nhất (người mẫu quay mặt về trước, thấy rõ cả bộ),
   - `hero` (điểm nhấn thật của món), `pair` (đồ phối trong clip), `notes` (lỗi clip, cảnh báo).
3. Ghi lại sổ: `create_file` một `style_catalog.json` mới (`application/json`, `disableConversionToGoogleType`; file lớn thì gửi bằng tham chiếu file nếu công cụ cho phép) vào thư mục gốc, kiểm tra bản mới đã có, rồi mới `trash_file` bản cũ (bản do kết nối tạo thì xoá được).

**Phân loại** (nhìn ảnh/clip, không chỉ dựa vào tên): chỉ `set`, `đầm`, `áo dài` là bộ mặc được ngay.
- `set` phải gồm CẢ đồ trên VÀ đồ dưới bán chung. Bán 2 áo = `áo`; cardigan/blazer/măng tô bán riêng = `áo khoác`. Váy yếm / quần yếm / set cần áo trong mà không bán kèm vẫn tính là `set` (ghi "cần phối áo trong riêng" vào `notes`).
- `áo`, `quần`, `chân váy`, `áo khoác` là đồ lẻ: vẫn ghi vào sổ nhưng KHÔNG chọn vào video. Không tự tắt mã trên server; ghi số mã lẻ mới vào báo cáo.

## Chọn chủ đề
Mỗi video 1 chủ đề **chưa dùng trong 5 ngày gần nhất** (xem `collections` trong sổ) và đủ đồ hợp để làm. Hai video cùng ngày phải khác hẳn nhau: khác chủ đề, khác kiểu hook, không chung mã, không cùng tông chủ đạo. Gợi ý (được thêm chủ đề mới cùng kiểu):
- `Outfit 7 ngày tuần này` (7 set, nhãn THỨ 2 … CHỦ NHẬT; T2–T5 đi làm/đi học/cafe, T6 hẹn hò, T7 dạo phố/du lịch, CN đi tiệc/đi chơi)
- `Đi làm mặc gì?`, `Đi học mặc gì?` (3–5 set)
- `Hẹn hò mặc gì?`, `Đi tiệc / đi cưới mặc gì?`, `Đi cafe cuối tuần`, `Đi biển / du lịch` (3–5 set)
- Theo tông màu: `Team trắng kem`, `Team hồng`, `Tông nâu be`, `Team đen` (4–6 set cùng `palette`)
- Theo loại: `Đầm xinh đi chơi`, `Set 2 món mặc là xinh`
- Theo mùa: `Trời lạnh mặc gì?`, tháng 12: `Đỏ Noel mặc gì?`, từ 15/12 tới Tết: `Outfit đi chơi Tết`, `Áo dài Tết`
- `1 dáng người 3 phong cách` (3 set khác `style` hẳn nhau)

## Chọn đồ (làm đủ, ghi lý do vào báo cáo — KHÔNG bốc đại)
1. Lọc ứng viên: mã `enabled`, `type` là `set` / `đầm` / `áo dài`, `audience = nữ`, `score ≥ 3`, hợp **mùa hiện tại** (tháng 11–2: không dùng đồ `season: nóng` trừ chủ đề đi biển/du lịch/đi tiệc), `occasions`/`style`/`palette` khớp chủ đề.
2. **Lập shortlist bằng script (KHÔNG tự lướt sổ chọn món "đẹp nhất" — dễ lặp vài mã quen):** `python3 video/pick_outfits.py --catalog style_catalog.json --products products.json --n <số món> --today <ngày của slot> [--occasion ...] [--style ...] [--palette ...] [--type ...] [--season ...] [--allow-hot] --exclude <mã video kia trong lượt + mã video đơn cùng ngày>`. Script tự lọc bước 1, loại mã đã lên bộ sưu tập trong ~21 ngày (theo `collections` trong sổ — nhớ ghi lịch sử ngay sau khi dựng mỗi video để video sau trong cùng lượt thấy), ưu tiên mã ít lên video nhất, bốc ngẫu nhiên đều trong cùng mức. Báo lỗi không đủ mã → đổi chủ đề.
3. Chỉ chọn món TRONG shortlist, ưu tiên món đứng trước; chỉ bỏ qua một món vì lý do hài hoà (bước 4) hoặc lỗi hình (bước 6), ghi lý do vào báo cáo.
4. Cả bộ phải **đa dạng và hài hoà**: không 2 món cùng `type` + cùng màu đứng liền nhau; tối đa 2 món cùng `palette` (trừ chủ đề theo tông, khi đó BẮT BUỘC cùng tông); xen kẽ set/đầm; sắp thứ tự kể chuyện được (giản dị → nổi bật, món đẹp nhất để cuối).
5. Không đủ món đạt chuẩn → đổi chủ đề, KHÔNG nhét món không hợp cho đủ số, không dùng đồ lẻ để bù.
6. Xem lại ảnh và lưới khung hình từng món đã chọn: đúng là bộ mặc được ngay, đúng `front` (chính diện); món nào lộ lỗi thì thay.

## Dựng video
- Với mỗi món: tải `<folder>_v1/_v2/_v3.mp4` và `<folder>.jpg` vào `/tmp/p<code>/` đúng tên gốc; đoạn dính giao diện điện thoại/app thì cắt bằng ffmpeg (`-ss`). Folder có thể đã được chuyển chỗ trên Drive: tìm file theo `folder_id` của sản phẩm.
- `days.json`: `[{"label":"SET 1"|"THỨ 2"…, "dir":"/tmp/p<code>", "code", "name":"<tên ngắn ≤ 18 ký tự>", "when":"<dịp ≤ 14 ký tự>", "clip", "frac"}]`.
- **Chọn nhạc (KHÔNG tự chọn bằng mắt — dễ bị lặp vài bài đầu danh sách):**
  1. Liệt kê ĐỦ thư mục `Nhạc nền` (`parentId = '<Nhạc nền>'`): Drive chỉ trả ~5 file mỗi trang dù đặt `pageSize` lớn → lật `nextPageToken` tới khi hết; lưu mỗi trang thành 1 file JSON.
  2. `python3 video/pick_music.py --tracks <các file trang> --catalog style_catalog.json --n <số video lượt này>` → danh sách bài (khác nhau, ngẫu nhiên đều, bỏ các bài dùng trong ~20 video gần nhất, ưu tiên bài ít dùng). Dùng đúng thứ tự trả về: bài 1 cho video 1, bài 2 cho video 2…
  3. Tải từng bài về scratchpad **giữ nguyên tên file trên Drive** (để lịch sử ghi đúng tên).
- `python3 video/make_week.py --days days.json --music <bài pick_music chọn> --out <scratchpad>/bst_<day>_<HHMM>.mp4 --max-mb 7 --hook1 "<≤22 ký tự>" --hook2 "<câu hỏi ≤22 ký tự>" --endq "<≤22 ký tự, vd Bà chọn set nào?>"`. `<scratchpad>` là thư mục tạm của phiên (cần để tải lên Drive bằng tham chiếu file). Hai video cùng lượt dùng 2 bài nhạc khác nhau (pick_music đã đảm bảo). Điểm bắt đầu nhạc được bốc ngẫu nhiên trong các khúc sôi động của bài — không truyền `--music-start` / `--seed` khi chạy thật. Mặc định lộ mặt và không có dòng giỏ hàng — KHÔNG bật `--face-cover` / `--cart-line`.
- Tự kiểm tra (`ffmpeg -vf "fps=1,scale=180:-1,tile=6x3"`): không sticker che mặt; nhãn không che mặt/sản phẩm; cảnh nào cũng thấy mặt trước bộ đồ; mỗi ô lưới mở đầu thấy rõ bộ đồ; bảng cuối đủ dòng, đúng mã; `seconds` 12–18. Sai thì đổi `clip`/`frac` rồi dựng lại.
- Tải lên Drive `Video đã làm`, tên `<day>_<HHMM>_bst_<chủ-đề-không-dấu>.mp4` (gửi bằng tham chiếu file). Drive từ chối thì không tìm cách lách: vẫn đăng, ghi vào báo cáo.
- `PATCH $WORKER/api/bot/collections/<id>` `{status:"rendered", theme, codes:"0003,0011,…", caption, video_file_id}` ngay (lượt sau làm tiếp được).
- `PUT $WORKER/api/bot/videos/<yyyymmddHHMM>` (body mp4, `--data-binary`) → `url` công khai tạm.

## Caption (TikTok + Facebook Reels)
```
<Hook hỏi chị em theo chủ đề> 👀
<1 dòng tóm tắt: số set + dịp/điểm chung> ✨
Mã từng set ở cuối video nha 👇
#outfit #phoidoxinh #thoitrangnu #<tag chủ đề> #<tag chủ đề>
```
- Đúng 5 hashtag, không dấu, chữ thường (tag chủ đề vd `#outfitmoingay #didilam #outfithenho #outfitditiec #outfitmualanh`). Không `#fyp #xuhuong #viral`.
- **Dòng đầu phải khác nhau giữa 2 video cùng ngày** (Worker dựa vào đó để bình luận link đúng Reel) và không lặp 10 caption gần nhất.
- Cấm: giá, "link ở bio", "giỏ hàng", "mua ngay", "inbox", bịa chất liệu/công dụng, khen lố.

## Hẹn đăng
Chống trùng: trước mỗi `create_post`, `list_posts` của đúng kênh đó; đã có bài nhãn `bo-suu-tap` **đúng giờ `dueAt`** thì dùng lại id (một ngày có 2 bài nên không so theo ngày). Kênh đã đủ 10 bài hẹn thì dừng, ghi `failed`. Chỉ đăng nền tảng có trong `settings.platforms`.
- TikTok + Facebook (`metadata.facebook.type: "reel"`): `schedulingType: automatic`, `mode: customScheduled`, `dueAt: <day>T<slot>:00+07:00` (đúng `slot` của mục; đã qua thì `mode: shareNext`), `text` = caption, `assets: [{video:{url, metadata:{thumbnailOffset:0}}}]`, `tagIds: ["6b0d56247b482bded42ceb53"]`.
- **Threads** (cùng `dueAt`, cùng nhãn): đăng VIDEO + 1 reply ghi link từng set.
  - Hook: 1 câu kiểu gen Z hỏi ý kiến theo chủ đề, xưng "tui", gọi "mấy bà", ≤ 150 ký tự, không chép caption TikTok, không hashtag, không quảng cáo (vd "Trời lạnh mà vẫn muốn xinh thì mấy bà chọn set số mấy? 🧣").
  - Reply: dòng đầu `Mã + link từng set nè 👇`, mỗi set 1 dòng `SET <n> · <tên ngắn> · mã <code>` rồi xuống dòng là link Shopee (`link` trong `GET $WORKER/api/bot/products`). Nhãn khớp video. Tổng ≤ 500 ký tự — vượt thì bỏ tên, KHÔNG bỏ mã/link. Không giá, "giỏ hàng", "mua ngay".
  - `create_post` kênh Threads: `text` = hook, `assets` = `[{video:{url}}]`, `metadata.threads = {type:"post", topic:"<topic ngắn: Mùa đông / Công sở / Hẹn hò / OOTD…>", thread:[{text: hook, assets:[{video:{url}}]}, {text: reply}]}`. Không dùng `linkAttachment`.
- `PATCH $WORKER/api/bot/collections/<id>` `{status:"scheduled", theme, codes, caption, video_file_id, tiktok_ref, facebook_ref, threads_ref}`; lỗi thì `{status:"failed", error}`. Chỉ Threads lỗi thì vẫn `scheduled` nhưng ghi `error:"threads: <lý do>"`.
- Thêm `{day, slot, theme, codes, hook, music}` (`music` = tên file nhạc, lấy từ trường `music` trong JSON make_week in ra) vào `collections` của sổ phong cách (giữ 120 mục gần nhất — cần cho pick_outfits và pick_music) và ghi lại sổ.

## Làm gọn tên (từ name.txt lộn xộn trên sàn)
- Bỏ: tên shop, mã SP, emoji, ngoặc, "freeship", "hàng có sẵn", size, "[HÀNG MỚI]", ký tự lặp.
- Giữ: loại sản phẩm + chất liệu/điểm nhấn + kiểu dáng. Tối đa ~40 ký tự. Viết hoa chữ đầu từ chính.
- `name` gửi lên server = tên gọn đầy đủ (vd "Đầm Tơ Ren Hoa 3D Dáng Midi").

## Báo cáo cuối lượt
Một đoạn ngắn: số folder mới được cấp mã (và trong đó bao nhiêu mã là đồ lẻ), số Reel Facebook hôm qua đã được bình luận link (và bài không tìm thấy Reel), số bài đang chờ đăng / 10, bảng các bài sắp đăng: ngày → giờ → chủ đề → các mã (video mới thêm 1 câu lý do chọn) → trạng thái từng kênh TikTok/FB/Threads. Video đơn cũ còn trong hàng chờ ghi riêng 1 dòng. Nêu lỗi nếu có (Drive từ chối, Buffer lỗi, hết đồ hợp chủ đề). Không in `BOT_KEY`.
