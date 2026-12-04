# affiliate-video-hub

Hệ thống tự động cho kênh affiliate quần áo: **Cloudflare Worker** (API, trang quản lý, trang tìm mã) + **pipeline dựng video** cho lịch chạy Claude hằng ngày.

## Thành phần
| Đường dẫn | Ai dùng | Mô tả |
|---|---|---|
| `/` | khách | Ô nhập mã 4 số → thẻ sản phẩm (tên + nút Mua ngay). Nhúng vào UniLink bằng iframe |
| `/api/search?code=0007` | khách | API tìm mã; ghi lịch sử (mã, thời gian, thấy/không) — **không lưu IP** |
| `/admin` | bạn | Trang quản lý (đăng nhập mật khẩu): lịch hôm nay, sản phẩm, lịch sử đăng, thống kê tìm kiếm, cài đặt |
| `/api/bot/*` | Claude | Đồng bộ folder Drive, lấy lịch ngày, cập nhật trạng thái, tải video tạm (Bearer key) |
| `/api/bot/fb-comment` | Claude | Bình luận link Shopee vào Reel Facebook đã đăng hôm qua (Graph API, token Page dán ở trang quản lý → tab 💬 Facebook; mỗi bài 1 lần, bảng `fb_comments`) |
| `/v/<key>.mp4` | Buffer | Link video tạm (tự xoá sau 3 ngày) để Buffer tải về đăng |
| `video/` | Claude | `make_review.py` (mẫu chuẩn cho video đơn): video review giọng Adam (ElevenLabs, key qua biến `ELEVENLABS_API_KEY`) + hiệu ứng âm thanh, không nhạc, không che mặt, tốc độ 1.25x. `make_video_v2.py`: mẫu ghép nhạc, chỉ dự phòng khi hết credit ElevenLabs. `make_week.py`: video bộ sưu tập 3–7 set ghép nhạc, lộ mặt, chọn đồ theo sổ phong cách `style_catalog.json` trên Drive. Cờ `--face-cover` / `--cart-line` bật lại sticker che mặt / dòng giỏ hàng nếu cần |

Dữ liệu: D1 (`products`, `posts`, `searches`, `settings`), KV (`VIDEOS`). Tất cả trong gói free.

## Quy tắc mã sản phẩm
- Mỗi folder trong Drive `Tài nguyên` = 1 sản phẩm, mã `0000`→`9999` tăng dần theo **thời gian tạo folder**.
- Folder đã có mã thì không bao giờ đổi mã. Mã chỉ lưu trên Cloudflare, không đổi tên folder.

## CI/CD
- GitHub Actions (`ci.yml`): mỗi push/PR chạy `npm test` + build thử.
- Deploy: **Cloudflare Workers Builds** nối thẳng repo này; push `main` → Cloudflare chạy `npm run deploy` (tạo D1/KV nếu chưa có → migration → `wrangler deploy`). Không cần token trong GitHub.

## Đăng nhập trang quản lý
`/login` bằng mật khẩu (PBKDF2). Đổi mật khẩu trong tab *Cài đặt*. Sai 8 lần/15 phút sẽ bị khoá tạm.

## Chạy thử trên máy
```bash
npm ci && npm test
printf 'DEV_ADMIN=1\nBOT_API_KEY=devkey\n' > .dev.vars
npm run db:local && npm run dev
```
