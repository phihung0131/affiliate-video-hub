# affiliate-video-hub

Hệ thống tự động cho kênh affiliate quần áo: **Cloudflare Worker** (API, trang quản lý, trang tìm mã) + **pipeline dựng video** cho lịch chạy Claude hằng ngày.

## Thành phần
| Đường dẫn | Ai dùng | Mô tả |
|---|---|---|
| `/` | khách | Ô nhập mã 4 số → thẻ sản phẩm (tên + nút Mua ngay). Nhúng vào UniLink bằng iframe |
| `/api/search?code=0007` | khách | API tìm mã; ghi lịch sử (mã, thời gian, thấy/không) — **không lưu IP** |
| `/admin` | bạn | Trang quản lý (Cloudflare Access): lịch hôm nay, sản phẩm, lịch sử đăng, thống kê tìm kiếm, cài đặt |
| `/api/bot/*` | Claude | Đồng bộ folder Drive, lấy lịch ngày, cập nhật trạng thái, tải video tạm (Bearer key) |
| `/v/<key>.mp4` | Buffer | Link video tạm (tự xoá sau 3 ngày) để Buffer tải về đăng |
| `video/` | Claude | `make_video.py` dựng video: intro scrapbook có "Mã XXXX" + thân video cắt theo nhịp, màu `B_trong_veo` |

Dữ liệu: D1 (`products`, `posts`, `searches`, `settings`), KV (`VIDEOS`). Tất cả trong gói free.

## Quy tắc mã sản phẩm
- Mỗi folder trong Drive `Tài nguyên` = 1 sản phẩm, mã `0000`→`9999` tăng dần theo **thời gian tạo folder**.
- Folder đã có mã thì không bao giờ đổi mã. Mã chỉ lưu trên Cloudflare, không đổi tên folder.

## CI/CD
- Pull request: `npm test` + build thử.
- Push `main`: test → tạo D1/KV nếu chưa có → chạy migration → `wrangler deploy`.
- Secrets cần trong GitHub: `CLOUDFLARE_API_TOKEN` (mẫu *Edit Cloudflare Workers* + quyền *D1 Edit*). Account ID đã nằm trong `wrangler.toml`.

## Bật đăng nhập cho trang quản lý
1. Cloudflare → Zero Trust → Access → Applications → Add → Self-hosted, domain `affiliate-video-hub.<subdomain>.workers.dev`, path `admin` và `api/admin`.
2. Policy: Allow, email = email của bạn (đăng nhập bằng mã gửi qua email).
3. Copy *Team domain* (`xxx.cloudflareaccess.com`) và *Application Audience (AUD)* vào `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` trong `wrangler.toml`.
Chưa cấu hình 2 biến này thì `/admin` luôn trả 403.

## Chạy thử trên máy
```bash
npm ci && npm test
printf 'DEV_ADMIN=1\nBOT_API_KEY=devkey\n' > .dev.vars
npm run db:local && npm run dev
```
