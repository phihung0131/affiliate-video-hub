# affiliate-video-hub

Hệ thống tự động cho kênh affiliate quần áo: **Cloudflare Worker** (API, trang quản lý, trang tìm mã) + **pipeline dựng video** cho lịch chạy Claude hằng ngày.

## Thành phần
| Đường dẫn | Ai dùng | Mô tả |
|---|---|---|
| `/` | khách | Ô nhập mã 4 số → thẻ sản phẩm (tên + nút Mua ngay). Nhúng vào UniLink bằng iframe |
| `/api/search?code=0007` | khách | API tìm mã; ghi lịch sử (mã, thời gian, thấy/không) — **không lưu IP** |
| `/admin` | bạn | Trang quản lý (đăng nhập mật khẩu): lịch hôm nay, sản phẩm, lịch sử đăng, thống kê tìm kiếm, cài đặt |
| `/api/bot/*` | Claude | Đồng bộ folder Drive, lấy lịch ngày, cập nhật trạng thái, tải video tạm (Bearer key) |
| `/v/<key>.mp4` | Buffer | Link video tạm (tự xoá sau 3 ngày) để Buffer tải về đăng |
| `video/` | Claude | `make_video.py` (mẫu v1): intro scrapbook có "Mã XXXX" + thân video cắt theo nhịp, màu `B_trong_veo`. `make_video_v2.py` (mẫu v2): lưới 3 góc + hook, cắt nhanh, chữ thông tin, sticker che mặt, thẻ mã cuối. Mẫu chuẩn hiện tại: v2 (v1 chỉ dự phòng). `make_week.py`: video bộ sưu tập 3–7 set ("Outfit 7 ngày", "Đi làm mặc gì?"…), 1 video/ngày, chọn đồ theo sổ phong cách `style_catalog.json` trên Drive |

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
