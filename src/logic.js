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

// Giờ đăng: mỗi mục là giờ cố định "HH:MM" hoặc khung giờ "HH:MM-HH:MM" (đăng ngẫu nhiên trong khung).
const HM = '([01]\\d|2[0-3]):[0-5]\\d';
const TIME_RE = new RegExp(`^${HM}(-${HM})?$`);
export const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
/** Khung giờ → [phút bắt đầu, phút kết thúc] (giờ cố định thì 2 đầu bằng nhau) */
export function windowOf(item) {
  const [a, b] = item.split('-');
  return [toMin(a), toMin(b || a)];
}

/** Chuẩn hoá danh sách giờ đăng: "HH:MM" hoặc "HH:MM-HH:MM", bỏ trùng, sắp theo giờ bắt đầu */
export function normalizeTimes(times) {
  if (!Array.isArray(times)) throw new Error('post_times phải là mảng');
  const ok = times.map((t) => String(t).replace(/\s+/g, '').replace(/[–—]/g, '-')).filter((t) => TIME_RE.test(t));
  if (ok.length !== times.length) throw new Error('Giờ đăng phải dạng HH:MM hoặc khung HH:MM-HH:MM');
  for (const t of ok) { const [x, y] = windowOf(t); if (y < x) throw new Error(`Khung giờ ${t} kết thúc trước khi bắt đầu`); }
  return [...new Set(ok)].sort((a, b) => windowOf(a)[0] - windowOf(b)[0]);
}

/** Chọn 1 giờ ngẫu nhiên trong khung (làm tròn 5 phút), không sớm hơn minStart (phút). null nếu khung đã qua. */
export function randomTimeIn(item, minStart = 0, rand = Math.random) {
  let [a, b] = windowOf(item);
  a = Math.max(a, Math.ceil(minStart / 5) * 5);
  if (a > b) return null;
  const steps = Math.floor((b - a) / 5);
  return fromMin(a + 5 * Math.floor(rand() * (steps + 1)));
}

/** Ghép giờ đăng cho n video: mỗi khung 1 video (giờ ngẫu nhiên trong khung); thiếu khung thì lặp giờ cuối +30 phút */
export function slotsFor(n, times, rand = Math.random) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (i < times.length) { out.push(randomTimeIn(times[i], 0, rand)); continue; }
    const t = Math.min(23 * 60 + 59, toMin(out[out.length - 1] || '19:00') + 30);
    out.push(fromMin(t));
  }
  return [...new Set(out)];
}

/** Khung giờ (chỉ số) mà 1 giờ đăng đã có thuộc về: nằm trong khung, hoặc gần khung nhất */
export function windowIndexOf(slot, times) {
  const t = toMin(slot);
  let best = 0, bestD = Infinity;
  times.forEach((it, i) => { const [a, b] = windowOf(it); const d = t < a ? a - t : t > b ? t - b : 0; if (d < bestD) { bestD = d; best = i; } });
  return best;
}

/** Ngày có video bộ sưu tập: cách `every` ngày 1 lần, tính từ ngày mốc `anchor` (every=0 → tắt) */
export function isCollectionDay(day, every, anchor) {
  if (!every || !anchor) return false;
  const d = Math.round((Date.parse(day + 'T00:00:00Z') - Date.parse(anchor + 'T00:00:00Z')) / 864e5);
  return ((d % every) + every) % every === 0;
}

/** Giờ đăng nằm trong khung giờ nào (chỉ số), -1 nếu không nằm trong khung nào */
export function windowContaining(slot, times) {
  const t = toMin(slot);
  return times.findIndex((it) => { const [a, b] = windowOf(it); return t >= a && t <= b; });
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
