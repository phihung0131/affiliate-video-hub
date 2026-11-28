// Logic thuần (không phụ thuộc Cloudflare) để test được bằng node --test

export const MAX_CODE = 9999;

export function fmtCode(n) {
  if (!Number.isInteger(n) || n < 0 || n > MAX_CODE) throw new Error(`Mã ngoài phạm vi: ${n}`);
  return String(n).padStart(4, '0');
}

export function isCode(s) {
  return typeof s === 'string' && /^\d{4}$/.test(s);
}

/**
 * Gán mã cho các folder mới.
 * existing: Set folder_id đã có; maxCode: số lớn nhất đã dùng (-1 nếu chưa có).
 * Folder mới được sắp theo thời gian tạo trên Drive (cũ trước), cùng thời gian thì theo tên.
 */
export function assignCodes(folders, existing, maxCode) {
  const fresh = folders
    .filter((f) => f && f.folder_id && !existing.has(f.folder_id))
    .sort((a, b) =>
      String(a.created_at || '').localeCompare(String(b.created_at || '')) ||
      String(a.folder_name || '').localeCompare(String(b.folder_name || '')));
  const seen = new Set();
  const out = [];
  let next = maxCode + 1;
  for (const f of fresh) {
    if (seen.has(f.folder_id)) continue;
    seen.add(f.folder_id);
    out.push({ ...f, code: fmtCode(next++) });
  }
  return out;
}

/**
 * Chọn sản phẩm cho 1 ngày: ưu tiên sản phẩm CHƯA đăng lần nào (mã nhỏ trước),
 * sau đó sản phẩm đăng lâu nhất rồi. Bỏ qua sản phẩm tắt hoặc đã có trong `exclude`.
 */
export function pickProducts(products, n, exclude = new Set()) {
  const pool = products.filter((p) => p.enabled && !exclude.has(p.code));
  const never = pool.filter((p) => !p.post_count).sort((a, b) => a.code.localeCompare(b.code));
  const old = pool
    .filter((p) => p.post_count)
    .sort((a, b) =>
      String(a.last_posted_at || '').localeCompare(String(b.last_posted_at || '')) ||
      a.post_count - b.post_count || a.code.localeCompare(b.code));
  return [...never, ...old].slice(0, Math.max(0, n));
}

/** Ngày hiện tại (YYYY-MM-DD) theo múi giờ */
export function todayIn(tz, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** Chuẩn hoá danh sách giờ đăng: "HH:MM", bỏ trùng, sắp tăng dần */
export function normalizeTimes(times) {
  if (!Array.isArray(times)) throw new Error('post_times phải là mảng');
  const ok = times.map((t) => String(t).trim()).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
  if (ok.length !== times.length) throw new Error('Giờ đăng phải dạng HH:MM');
  return [...new Set(ok)].sort();
}

/** Ghép giờ đăng cho n video: dùng post_times theo thứ tự, thiếu thì lặp giờ cuối +30 phút */
export function slotsFor(n, times) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i < times.length) { out.push(times[i]); continue; }
    const [h, m] = (out[out.length - 1] || '19:00').split(':').map(Number);
    const t = Math.min(23 * 60 + 59, h * 60 + m + 30);
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
  }
  return [...new Set(out)];
}

export const POST_STATUSES = ['planned', 'rendered', 'scheduled', 'posted', 'failed', 'skipped'];

// ---------- thống kê lượt tìm ----------
export const DEDUPE_MINUTES = 30;
// Trình thu thập / xem trước link (không phải người thật) → ghi lại nhưng không tính lượt
const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|meta-externalagent|whatsapp\/|curl|wget|python|go-http|axios|node-fetch|headless|lighthouse|monitor|uptime/i;
export function isBotUA(ua) {
  return !ua || BOT_RE.test(ua);
}
/** Mốc "đã tính lượt gần đây": từ thời điểm này trở đi cùng IP + cùng mã thì không tính thêm. */
export function dedupeSince(nowMs, minutes = DEDUPE_MINUTES) {
  return new Date(nowMs - minutes * 60_000).toISOString().slice(0, 19) + 'Z';
}
