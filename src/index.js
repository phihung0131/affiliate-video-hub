import { assignCodes, isCode, pickProducts, todayIn, normalizeTimes, slotsFor, POST_STATUSES, isBotUA, dedupeSince, randomTimeIn, windowIndexOf, isCollectionDay, windowContaining } from './logic.js';
import { safeEqual } from './access.js';
import { isLoggedIn, login, logoutCookie, changePassword } from './auth.js';
import { searchPage, embedScript } from './pages.js';
import { adminPage, loginPage } from './admin.js';
import { FbError, fbStatus, saveToken, commentDay, fbLinkPreview } from './facebook.js';

const JSON_H = { 'content-type': 'application/json; charset=utf-8' };
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'content-type' };

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { ...JSON_H, ...extra } });
const err = (msg, status = 400, extra = {}) => json({ error: msg }, status, extra);
const now = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

async function body(request) {
  try { return await request.json(); } catch { throw new HttpError('Body JSON không hợp lệ'); }
}
class HttpError extends Error { constructor(m, s = 400) { super(m); this.status = s; } }

// ---------- settings ----------
async function getSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const s = Object.fromEntries(results.map((r) => [r.key, r.value]));
  const out = {
    videos_per_day: Number(s.videos_per_day ?? 1),
    post_times: JSON.parse(s.post_times ?? '["07:00-08:00","12:00-13:00","19:00-21:00"]'),
    timezone: s.timezone ?? 'Asia/Ho_Chi_Minh',
    platforms: JSON.parse(s.platforms ?? '["tiktok","facebook","threads"]'),
    paused: s.paused === '1',
    collection_every: Number(s.collection_every ?? 0),
    collection_anchor: s.collection_anchor ?? '2026-12-05',
  };
  // Khung giờ thực sự dùng: videos_per_day khung đầu tiên (mỗi khung 1 bài/ngày)
  Object.defineProperty(out, 'windows', { value: out.post_times.slice(0, Math.max(0, out.videos_per_day)), enumerable: false });
  return out;
}
// Khung giờ dành cho video bộ sưu tập trong ngày `day` (khung cuối ngày), hoặc -1 nếu ngày đó không có
const collectionWindow = (s, day) => (s.windows.length && isCollectionDay(day, s.collection_every, s.collection_anchor) ? s.windows.length - 1 : -1);

async function putSettings(db, input) {
  const cur = await getSettings(db);
  const next = { ...cur };
  if (input.videos_per_day !== undefined) {
    const n = Number(input.videos_per_day);
    if (!Number.isInteger(n) || n < 0 || n > 10) throw new HttpError('videos_per_day phải từ 0 đến 10');
    next.videos_per_day = n;
  }
  if (input.post_times !== undefined) next.post_times = normalizeTimes(input.post_times);
  if (input.platforms !== undefined) {
    const p = [...new Set(input.platforms)].filter((x) => ['tiktok', 'facebook', 'threads'].includes(x));
    next.platforms = p;
  }
  if (input.paused !== undefined) next.paused = !!input.paused;
  if (next.videos_per_day > next.post_times.length) throw new HttpError(`Cần ít nhất ${next.videos_per_day} khung giờ cho ${next.videos_per_day} video/ngày (mỗi khung 1 video)`);
  if (input.collection_every !== undefined) {
    const n = Number(input.collection_every);
    if (!Number.isInteger(n) || n < 0 || n > 14) throw new HttpError('collection_every phải từ 0 đến 14');
    next.collection_every = n;
  }
  if (input.collection_anchor !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.collection_anchor))) throw new HttpError('collection_anchor phải dạng YYYY-MM-DD');
    next.collection_anchor = String(input.collection_anchor);
  }
  if (input.timezone !== undefined) {
    try { todayIn(String(input.timezone)); } catch { throw new HttpError('timezone không hợp lệ'); }
    next.timezone = String(input.timezone);
  }
  const rows = [
    ['videos_per_day', String(next.videos_per_day)], ['post_times', JSON.stringify(next.post_times)],
    ['platforms', JSON.stringify(next.platforms)], ['paused', next.paused ? '1' : '0'], ['timezone', next.timezone],
    ['collection_every', String(next.collection_every)], ['collection_anchor', next.collection_anchor],
  ];
  await db.batch(rows.map(([k, v]) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, v)));
  return next;
}

// ---------- products ----------
async function syncFolders(db, folders) {
  if (!Array.isArray(folders)) throw new HttpError('folders phải là mảng');
  const { results } = await db.prepare('SELECT folder_id, code FROM products').all();
  const existing = new Map(results.map((r) => [r.folder_id, r.code]));
  const maxRow = await db.prepare('SELECT MAX(CAST(code AS INTEGER)) AS m FROM products').first();
  const max = maxRow?.m ?? -1;
  const fresh = assignCodes(folders, new Set(existing.keys()), max);
  const stmts = fresh.map((f) => db.prepare(
    'INSERT INTO products(code, folder_id, folder_name, folder_created_at, name_raw, name, link) VALUES (?,?,?,?,?,?,?)'
  ).bind(f.code, f.folder_id, f.folder_name ?? '', f.created_at ?? null, f.name_raw ?? null, f.name ?? null, f.link ?? null));
  // cập nhật thông tin cho folder đã có (đổi tên folder, link, name_raw) — KHÔNG đổi mã
  const updated = [];
  for (const f of folders) {
    if (!f?.folder_id || !existing.has(f.folder_id)) continue;
    stmts.push(db.prepare(
      `UPDATE products SET folder_name=COALESCE(?,folder_name), name_raw=COALESCE(?,name_raw), link=COALESCE(?,link),
       name=COALESCE(?,name), updated_at=? WHERE folder_id=?`
    ).bind(f.folder_name ?? null, f.name_raw ?? null, f.link ?? null, f.name ?? null, now(), f.folder_id));
    updated.push(existing.get(f.folder_id));
  }
  if (stmts.length) await db.batch(stmts);
  const seen = new Set(folders.map((f) => f?.folder_id));
  const missing = [...existing.entries()].filter(([fid]) => !seen.has(fid)).map(([, c]) => c);
  return { added: fresh.map((f) => ({ code: f.code, folder_id: f.folder_id, folder_name: f.folder_name })), updated, missing_on_drive: missing };
}

async function listProducts(db) {
  const { results } = await db.prepare('SELECT * FROM products ORDER BY code').all();
  return results;
}

async function patchProduct(db, code, input) {
  if (!isCode(code)) throw new HttpError('Mã không hợp lệ');
  const p = await db.prepare('SELECT code FROM products WHERE code=?').bind(code).first();
  if (!p) throw new HttpError('Không có sản phẩm', 404);
  const fields = [], vals = [];
  for (const k of ['name', 'link', 'name_raw']) if (input[k] !== undefined) { fields.push(`${k}=?`); vals.push(input[k] === null ? null : String(input[k]).slice(0, 500)); }
  if (input.enabled !== undefined) { fields.push('enabled=?'); vals.push(input.enabled ? 1 : 0); }
  if (input.link && !/^https:\/\//.test(input.link)) throw new HttpError('link phải bắt đầu bằng https://');
  // dời lịch: đổi ngày/giờ (giữ UNIQUE(day, slot))
  if (input.day !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.day))) throw new HttpError('day phải dạng YYYY-MM-DD');
    fields.push('day=?'); vals.push(String(input.day));
  }
  if (input.slot !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.slot))) throw new HttpError('slot phải dạng HH:MM');
    fields.push('slot=?'); vals.push(String(input.slot));
  }
  if (input.day !== undefined || input.slot !== undefined) {
    const d = input.day ?? post.day, sl = input.slot ?? post.slot;
    const clash = await db.prepare('SELECT id FROM posts WHERE day=? AND slot=? AND id<>?').bind(d, sl, id).first();
    if (clash) throw new HttpError(`Đã có bài #${clash.id} lúc ${d} ${sl}`, 409);
  }
  if (!fields.length) throw new HttpError('Không có gì để cập nhật');
  fields.push('updated_at=?'); vals.push(now());
  await db.prepare(`UPDATE products SET ${fields.join(',')} WHERE code=?`).bind(...vals, code).run();
  return db.prepare('SELECT * FROM products WHERE code=?').bind(code).first();
}

// ---------- queue / posts ----------
// Mã đang chờ đăng (đã lên kế hoạch / đã dựng / đã hẹn) ở các ngày khác — tránh trùng khi lập lịch nhiều ngày.
async function pendingCodes(db, exceptDay) {
  const { results } = await db.prepare("SELECT DISTINCT code FROM posts WHERE status IN ('planned','rendered','scheduled') AND day<>?").bind(exceptDay || '').all();
  return new Set(results.map((r) => r.code));
}

function addDays(day, n) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Lập lịch idempotent cho N ngày: ngày đã có lượt đăng thì giữ nguyên, ngày trống thì tạo mới.
async function getWeek(db, start, days, create = true) {
  const s = await getSettings(db);
  start = start || todayIn(s.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new HttpError('start phải dạng YYYY-MM-DD');
  days = Math.min(Math.max(parseInt(days || '7', 10) || 7, 1), 14);
  const out = [];
  if (create) for (let i = 0; i < days; i++) out.push(await getQueue(db, addDays(start, i), { create }));
  else out.push(...await Promise.all(Array.from({ length: days }, (_, i) => getQueue(db, addDays(start, i), { create: false }))));
  return { start, days: out.map(({ day, items, collection }) => ({ day, items, collection })), settings: s };
}

async function getQueue(db, day, { create = true } = {}) {
  const s = await getSettings(db);
  day = day || todayIn(s.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new HttpError('day phải dạng YYYY-MM-DD');
  let { results } = await db.prepare(
    'SELECT p.*, pr.folder_id, pr.folder_name, pr.name, pr.name_raw, pr.link FROM posts p JOIN products pr ON pr.code=p.code WHERE p.day=? ORDER BY p.slot'
  ).bind(day).all();
  let collection = await db.prepare('SELECT * FROM collections WHERE day=?').bind(day).first();
  if (!results.length && !collection && create && !s.paused && s.videos_per_day > 0) {
    const cw = collectionWindow(s, day);
    const times = s.windows.filter((_, i) => i !== cw);
    const products = await listProducts(db);
    const picks = pickProducts(products, times.length, await pendingCodes(db, day));
    const slots = slotsFor(picks.length, times);
    const stmts = picks.slice(0, slots.length).map((p, i) =>
      db.prepare('INSERT OR IGNORE INTO posts(day, slot, code) VALUES (?,?,?)').bind(day, slots[i], p.code));
    if (cw >= 0) stmts.push(db.prepare('INSERT OR IGNORE INTO collections(day, slot) VALUES (?,?)').bind(day, randomTimeIn(s.windows[cw])));
    if (stmts.length) { await db.batch(stmts); return getQueue(db, day, { create: false }); }
  }
  return { day, settings: s, items: results, collection: collection || null };
}

// Giờ hiện tại theo múi giờ cài đặt → { day: 'YYYY-MM-DD', min: phút trong ngày }
function nowIn(tz, d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
const LEAD_MIN = 60; // bài mới phải cách giờ chạy ≥ 60 phút (đủ thời gian dựng + hẹn)

// Lấp đầy hàng chờ tới `target` bài sắp đăng (mặc định 10 = số slot hẹn tối đa của Buffer gói free / kênh).
// Bài nằm trong các khung giờ cài đặt, mỗi khung 1 bài/ngày, giờ ngẫu nhiên trong khung. Idempotent:
// gọi lại khi đã đủ thì không tạo thêm. Bài planned/rendered đã quá giờ mà chưa hẹn được → skipped.
async function fillQueue(db, target = 10) {
  const s = await getSettings(db);
  target = Math.min(Math.max(parseInt(target, 10) || 10, 0), 30);
  const { day: today, min: nowMin } = nowIn(s.timezone);
  const isPast = (r, lead = 0) => r.day < today || (r.day === today && windowMinutes(r.slot) < nowMin + lead);
  const pruned = await pruneOutdated(db, s, (r) => !isPast(r), today);
  const { results: open } = await db.prepare("SELECT id, day, slot, code, status FROM posts WHERE status IN ('planned','rendered','scheduled','failed') AND day>=?").bind(addDays(today, -2)).all();
  const stale = open.filter((r) => r.status !== 'scheduled' && isPast(r));
  if (stale.length) await db.batch(stale.map((r) => db.prepare("UPDATE posts SET status='skipped', error='Quá giờ đăng mà chưa hẹn được', updated_at=? WHERE id=?").bind(now(), r.id)));
  const pending = open.filter((r) => !isPast(r));
  const { results: openC } = await db.prepare("SELECT id, day, slot, status FROM collections WHERE status IN ('planned','rendered','scheduled','failed') AND day>=?").bind(addDays(today, -2)).all();
  const staleC = openC.filter((r) => r.status !== 'scheduled' && isPast(r));
  if (staleC.length) await db.batch(staleC.map((r) => db.prepare("UPDATE collections SET status='skipped', error='Quá giờ đăng mà chưa hẹn được', updated_at=? WHERE id=?").bind(now(), r.id)));
  const pendingC = openC.filter((r) => !isPast(r));
  let need = s.paused ? 0 : target - pending.length - pendingC.length;
  const created = [], createdC = [];
  if (need > 0 && s.windows.length) {
    const products = await listProducts(db);
    const exclude = await pendingCodes(db, '');
    for (let i = 0; i < 21 && need > 0; i++) {
      const day = addDays(today, i);
      const { results: onDay } = await db.prepare("SELECT slot FROM posts WHERE day=? AND status<>'skipped'").bind(day).all();
      const used = new Set(onDay.map((r) => windowIndexOf(r.slot, s.windows)));
      const col = await db.prepare("SELECT slot FROM collections WHERE day=? AND status<>'skipped'").bind(day).first();
      if (col) used.add(windowIndexOf(col.slot, s.windows));
      const cw = collectionWindow(s, day);
      for (let w = 0; w < s.windows.length && need > 0; w++) {
        if (used.has(w)) continue;
        const slot = randomTimeIn(s.windows[w], i === 0 ? nowMin + LEAD_MIN : 0);
        if (!slot) continue; // khung hôm nay đã qua
        if (w === cw && !col) { // khung dành cho video bộ sưu tập
          await db.prepare('INSERT OR IGNORE INTO collections(day, slot) VALUES (?,?)').bind(day, slot).run();
          createdC.push({ day, slot }); need--; continue;
        }
        const [pick] = pickProducts(products, 1, exclude);
        if (!pick) { need = 0; break; } // hết sản phẩm khả dụng
        exclude.add(pick.code);
        await db.prepare('INSERT OR IGNORE INTO posts(day, slot, code) VALUES (?,?,?)').bind(day, slot, pick.code).run();
        created.push({ day, slot, code: pick.code });
        need--;
      }
    }
  }
  const { results: items } = await db.prepare(
    `SELECT p.*, pr.folder_id, pr.folder_name, pr.name, pr.name_raw, pr.link FROM posts p JOIN products pr ON pr.code=p.code
     WHERE p.status IN ('planned','rendered','scheduled','failed') AND p.day>=? ORDER BY p.day, p.slot`).bind(today).all();
  const upcoming = items.filter((r) => !isPast(r));
  const { results: cols } = await db.prepare("SELECT * FROM collections WHERE status IN ('planned','rendered','scheduled','failed') AND day>=? ORDER BY day, slot").bind(today).all();
  const upC = cols.filter((r) => !isPast(r));
  return { now: { day: today, time: windowFromMin(nowMin) }, target, pending: upcoming.length + upC.length, created, created_collections: createdC, pruned,
    stale_skipped: stale.length + staleC.length,
    todo: upcoming.filter((r) => r.status !== 'scheduled'), scheduled: upcoming.filter((r) => r.status === 'scheduled'),
    collections: { todo: upC.filter((r) => r.status !== 'scheduled'), scheduled: upC.filter((r) => r.status === 'scheduled') }, settings: s };
}
// Đổi cài đặt (số bài/ngày, khung giờ, lịch bộ sưu tập) → chỉ áp dụng cho bài CHƯA dựng:
// bài/bộ sưu tập còn 'planned'/'failed' (chưa có video) mà không còn hợp lệ theo cài đặt mới thì xoá để lập lại.
// Bài đã dựng / đã hẹn đăng giữ nguyên.
async function pruneOutdated(db, s, isUpcoming, today) {
  const { results: posts } = await db.prepare("SELECT id, day, slot, status, video_file_id FROM posts WHERE status IN ('planned','rendered','scheduled','failed') AND day>=? ORDER BY day, CASE status WHEN 'scheduled' THEN 0 WHEN 'rendered' THEN 1 ELSE 2 END, slot").bind(today).all();
  const { results: cols } = await db.prepare("SELECT id, day, slot, status, video_file_id FROM collections WHERE status IN ('planned','rendered','scheduled','failed') AND day>=?").bind(today).all();
  const free = (r) => (r.status === 'planned' || r.status === 'failed') && !r.video_file_id && isUpcoming(r);
  const delP = [], delC = [], taken = new Map(); // day → Set(chỉ số khung đã có bài)
  const take = (day, w) => { if (!taken.has(day)) taken.set(day, new Set()); const t = taken.get(day); if (t.has(w)) return false; t.add(w); return true; };
  for (const c of cols) {
    const cw = collectionWindow(s, c.day), w = windowContaining(c.slot, s.windows);
    if (free(c) && (s.paused || cw < 0 || w !== cw)) { delC.push(c.id); continue; }
    take(c.day, w >= 0 ? w : windowIndexOf(c.slot, s.windows));
  }
  for (const p of posts) { // bài đã dựng/đã hẹn được giữ trước (thứ tự ORDER BY)
    const w = windowContaining(p.slot, s.windows);
    if (free(p)) {
      const cw = collectionWindow(s, p.day);
      if (s.paused || w < 0 || w === cw || !take(p.day, w)) delP.push(p.id);
    } else take(p.day, w >= 0 ? w : windowIndexOf(p.slot, s.windows));
  }
  const stmts = [...delP.map((id) => db.prepare('DELETE FROM posts WHERE id=?').bind(id)), ...delC.map((id) => db.prepare('DELETE FROM collections WHERE id=?').bind(id))];
  if (stmts.length) await db.batch(stmts);
  return { posts: delP.length, collections: delC.length };
}

const windowMinutes = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
const windowFromMin = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

async function replan(db, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new HttpError('day phải dạng YYYY-MM-DD');
  await db.prepare("DELETE FROM posts WHERE day=? AND status='planned'").bind(day).run();
  const s = await getSettings(db);
  const { results: keep } = await db.prepare('SELECT code, slot FROM posts WHERE day=?').bind(day).all();
  const col = await db.prepare("SELECT slot FROM collections WHERE day=? AND status<>'skipped'").bind(day).first();
  const times = col ? s.windows.filter((_, i) => i !== windowIndexOf(col.slot, s.windows)) : s.windows;
  const need = times.length - keep.length;
  if (need > 0 && !s.paused) {
    const usedSlots = new Set(keep.map((k) => k.slot));
    const slots = slotsFor(times.length, times).filter((t) => !usedSlots.has(t));
    const picks = pickProducts(await listProducts(db), Math.min(need, slots.length), new Set([...keep.map((k) => k.code), ...(await pendingCodes(db, day))]));
    if (picks.length) await db.batch(picks.map((p, i) => db.prepare('INSERT OR IGNORE INTO posts(day, slot, code) VALUES (?,?,?)').bind(day, slots[i], p.code)));
  }
  return getQueue(db, day, { create: false });
}

async function updateCollection(db, id, input) {
  const c = await db.prepare('SELECT * FROM collections WHERE id=?').bind(id).first();
  if (!c) throw new HttpError('Không có video bộ sưu tập', 404);
  if (input.status !== undefined && !POST_STATUSES.includes(input.status)) throw new HttpError('status không hợp lệ');
  const fields = [], vals = [];
  for (const k of ['status', 'theme', 'codes', 'caption', 'video_file_id', 'tiktok_ref', 'facebook_ref', 'threads_ref', 'error']) {
    if (input[k] !== undefined) { fields.push(`${k}=?`); vals.push(input[k] === null ? null : String(input[k]).slice(0, 4000)); }
  }
  if (input.day !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.day))) throw new HttpError('day phải dạng YYYY-MM-DD');
    const clash = await db.prepare('SELECT id FROM collections WHERE day=? AND id<>?').bind(String(input.day), id).first();
    if (clash) throw new HttpError(`Ngày ${input.day} đã có video bộ sưu tập #${clash.id}`, 409);
    fields.push('day=?'); vals.push(String(input.day));
  }
  if (input.slot !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.slot))) throw new HttpError('slot phải dạng HH:MM');
    fields.push('slot=?'); vals.push(String(input.slot));
  }
  if (!fields.length) throw new HttpError('Không có gì để cập nhật');
  fields.push('updated_at=?'); vals.push(now());
  await db.prepare(`UPDATE collections SET ${fields.join(',')} WHERE id=?`).bind(...vals, id).run();
  return db.prepare('SELECT * FROM collections WHERE id=?').bind(id).first();
}

async function updatePost(db, id, input) {
  const post = await db.prepare('SELECT * FROM posts WHERE id=?').bind(id).first();
  if (!post) throw new HttpError('Không có lượt đăng', 404);
  if (input.status !== undefined && !POST_STATUSES.includes(input.status)) throw new HttpError('status không hợp lệ');
  const fields = [], vals = [];
  for (const k of ['status', 'caption', 'video_file_id', 'tiktok_ref', 'facebook_ref', 'threads_ref', 'error']) {
    if (input[k] !== undefined) { fields.push(`${k}=?`); vals.push(input[k] === null ? null : String(input[k]).slice(0, 4000)); }
  }
  // dời lịch: đổi ngày/giờ (giữ UNIQUE(day, slot))
  if (input.day !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.day))) throw new HttpError('day phải dạng YYYY-MM-DD');
    fields.push('day=?'); vals.push(String(input.day));
  }
  if (input.slot !== undefined) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input.slot))) throw new HttpError('slot phải dạng HH:MM');
    fields.push('slot=?'); vals.push(String(input.slot));
  }
  if (input.day !== undefined || input.slot !== undefined) {
    const d = input.day ?? post.day, sl = input.slot ?? post.slot;
    const clash = await db.prepare('SELECT id FROM posts WHERE day=? AND slot=? AND id<>?').bind(d, sl, id).first();
    if (clash) throw new HttpError(`Đã có bài #${clash.id} lúc ${d} ${sl}`, 409);
  }
  if (!fields.length) throw new HttpError('Không có gì để cập nhật');
  fields.push('updated_at=?'); vals.push(now());
  const stmts = [db.prepare(`UPDATE posts SET ${fields.join(',')} WHERE id=?`).bind(...vals, id)];
  if (input.status === 'posted' && post.status !== 'posted') {
    stmts.push(db.prepare('UPDATE products SET post_count=post_count+1, last_posted_at=?, updated_at=? WHERE code=?').bind(now(), now(), post.code));
  }
  if (input.name) stmts.push(db.prepare('UPDATE products SET name=?, updated_at=? WHERE code=? ').bind(String(input.name).slice(0, 300), now(), post.code));
  await db.batch(stmts);
  return db.prepare('SELECT * FROM posts WHERE id=?').bind(id).first();
}

// ---------- vừa đăng (trang tra mã) ----------
// Bài đã hẹn trên Buffer mà quá giờ đăng 10 phút → coi là đã đăng, để danh sách "vừa đăng" và trang quản lý cập nhật ngay.
// Lượt chạy hằng ngày vẫn đối chiếu Buffer: bài nào Buffer báo lỗi thì chuyển sang failed.
async function autoMarkPosted(db) {
  const cut = iso(Date.now() + VN - 10 * 60_000).slice(0, 16).replace('T', ' ');
  const { results } = await db.prepare("SELECT id, code, day, slot FROM posts WHERE status='scheduled' AND (day || ' ' || slot) <= ?").bind(cut).all();
  const stmts = [];
  for (const p of results) {
    const at = iso(Date.parse(p.day + 'T' + p.slot + ':00Z') - VN);
    stmts.push(db.prepare("UPDATE posts SET status='posted', updated_at=? WHERE id=? AND status='scheduled'").bind(now(), p.id));
    stmts.push(db.prepare('UPDATE products SET post_count=post_count+1, last_posted_at=?, updated_at=? WHERE code=?').bind(at, now(), p.code));
  }
  stmts.push(db.prepare("UPDATE collections SET status='posted', updated_at=? WHERE status='scheduled' AND (day || ' ' || slot) <= ?").bind(now(), cut));
  const r = await db.batch(stmts);
  return { posts: results.length, collections: r[r.length - 1]?.meta?.changes || 0 };
}

// Sản phẩm vừa đăng, mới → cũ theo giờ đăng; mã đăng lại thì lên đầu. Gồm cả các set trong video bộ sưu tập.
async function recentPosted(db, limit = 30) {
  const [p, c] = await Promise.all([
    db.prepare("SELECT code, day, slot FROM posts WHERE status='posted' ORDER BY day DESC, slot DESC LIMIT 300").all(),
    db.prepare("SELECT codes, day, slot FROM collections WHERE status='posted' AND codes IS NOT NULL ORDER BY day DESC LIMIT 80").all(),
  ]);
  const ev = p.results.map((r) => ({ code: r.code, at: r.day + ' ' + r.slot, col: 0, i: 0 }));
  for (const r of c.results) String(r.codes).split(/[,\s]+/).filter(isCode).forEach((code, i) => ev.push({ code, at: r.day + ' ' + r.slot, col: 1, i }));
  ev.sort((a, b) => b.at.localeCompare(a.at) || a.i - b.i);
  const seen = new Map();
  for (const e of ev) if (!seen.has(e.code)) seen.set(e.code, e);
  const codes = [...seen.keys()];
  if (!codes.length) return [];
  const out = [];
  for (let i = 0; i < codes.length && out.length < limit; i += 90) {
    const part = codes.slice(i, i + 90);
    const { results } = await db.prepare(`SELECT code, name, name_raw, folder_name, link, image, og_title FROM products WHERE enabled=1 AND link IS NOT NULL AND code IN (${part.map(() => '?').join(',')})`).bind(...part).all();
    const pm = new Map(results.map((r) => [r.code, r]));
    for (const code of part) {
      const pr = pm.get(code);
      if (!pr || out.length >= limit) continue;
      const e = seen.get(code);
      out.push({ code, name: pr.name || pr.og_title || pr.name_raw || pr.folder_name, image: pr.image || null, at: e.at, collection: !!e.col });
    }
  }
  return out;
}

const decodeHtml = (s) => s && s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
async function fetchOg(url, debug = false) {
  const r = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', accept: 'text/html' } });
  const t = (await r.text()).slice(0, 400_000);
  if (debug) return { status: r.status, url: r.url, len: t.length, head: t.slice(0, 1500) };
  const meta = (k) => (t.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']+)`, 'i'))
    || t.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${k}["']`, 'i')) || [])[1];
  const image = decodeHtml(meta('og:image') || '');
  return { status: r.status, image: /^https:\/\//.test(image) ? image : null, title: decodeHtml(meta('og:title') || '') || null };
}

// Lấy ảnh xem trước cho các mã chưa có (thử lại sau 6 giờ nếu lần trước không lấy được)
async function fillImages(db, codes, max = 6, env) {
  if (!codes.length) return 0;
  const { results } = await db.prepare(`SELECT code, link FROM products WHERE link LIKE 'https://%' AND image IS NULL AND (image_at IS NULL OR image_at < ?) AND code IN (${codes.map(() => '?').join(',')}) LIMIT ?`)
    .bind(iso(Date.now() - 6 * 3600_000), ...codes, max).all();
  let ok = 0;
  await Promise.all(results.map(async (p) => {
    let og = { image: null, title: null };
    // Shopee chặn IP máy chủ Cloudflare → hỏi trình quét link của Facebook trước, không được mới tự đọc trang
    if (env) try { og = (await fbLinkPreview(db, env, p.link)) || og; } catch (e) { console.log('fb og fail', p.code, e.message); }
    if (!og.image) try { og = await fetchOg(p.link); } catch (e) { console.log('og fail', p.code, e.message); }
    if (og.title) og.title = og.title.replace(/\s*\|\s*Shopee Việt Nam\s*$/i, '');
    if (og.image) ok++;
    await db.prepare('UPDATE products SET image=?, og_title=COALESCE(?, og_title), image_at=? WHERE code=?').bind(og.image, og.title, now(), p.code).run();
  }));
  return ok;
}

// Bình luận link vào Reel ~10 phút sau giờ đăng (hôm nay + hôm qua). Chỉ gọi Facebook khi có bài đến hạn chưa bình luận.
async function autoComment(db, env) {
  const fb = await db.prepare("SELECT value FROM settings WHERE key='fb_page_token'").first();
  if (!fb?.value) return null;
  const cut = iso(Date.now() + VN - 10 * 60_000).slice(0, 16).replace('T', ' ');
  const days = [iso(Date.now() + VN).slice(0, 10), iso(Date.now() + VN - 86400_000).slice(0, 10)];
  const { results } = await db.prepare(`
    SELECT day FROM posts p WHERE p.day IN (?,?) AND p.status IN ('scheduled','posted') AND p.facebook_ref IS NOT NULL AND (p.day || ' ' || p.slot) <= ?
      AND NOT EXISTS (SELECT 1 FROM fb_comments f WHERE f.ref_type='post' AND f.ref_id=p.id)
    UNION SELECT day FROM collections c WHERE c.day IN (?,?) AND c.status IN ('scheduled','posted') AND c.facebook_ref IS NOT NULL AND (c.day || ' ' || c.slot) <= ?
      AND NOT EXISTS (SELECT 1 FROM fb_comments f WHERE f.ref_type='collection' AND f.ref_id=c.id)`).bind(...days, cut, ...days, cut).all();
  if (!results.length) return null;
  // tránh 2 lượt chạy chồng nhau (cron + lượt mở trang) → bình luận đôi
  const lock = await db.prepare("INSERT INTO settings(key,value) VALUES('fb_auto_lock',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE settings.value < ?")
    .bind(now(), iso(Date.now() - 4 * 60_000)).run();
  if (!lock.meta?.changes) return 'locked';
  const out = [];
  for (const { day } of results) {
    try { const r = await commentDay(db, env, { day }); out.push({ day, commented: r.commented.length, missing: r.missing.length, errors: r.errors.length }); }
    catch (e) { out.push({ day, error: e.message }); }
  }
  return out;
}

// ---------- ElevenLabs (giọng đọc video review) ----------
// Key lưu trong D1 (chủ kênh dán ở trang quản lý), lịch chạy Claude lấy qua /api/bot/elevenlabs. Không bao giờ trả key cho trang quản lý.
async function elStatus(db, key) {
  if (!key) key = (await db.prepare("SELECT value FROM settings WHERE key='el_key'").first())?.value;
  if (!key) return { set: false };
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/user/subscription', { headers: { 'xi-api-key': key } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return { set: true, ok: false, error: d?.detail?.message || d?.detail?.status || `HTTP ${r.status}` };
    return { set: true, ok: true, tier: d.tier, used: d.character_count, limit: d.character_limit,
      reset: d.next_character_count_reset_unix ? new Date(d.next_character_count_reset_unix * 1000).toISOString() : null };
  } catch (e) { return { set: true, ok: false, error: e.message }; }
}
async function saveElKey(db, input) {
  if (input.remove) { await db.prepare("DELETE FROM settings WHERE key='el_key'").run(); return { set: false }; }
  const key = String(input.key || '').trim();
  if (!/^[A-Za-z0-9_\-]{20,200}$/.test(key)) throw new HttpError('Key ElevenLabs không hợp lệ');
  const st = await elStatus(db, key);
  if (!st.ok) throw new HttpError('ElevenLabs từ chối key: ' + st.error);
  await db.prepare("INSERT INTO settings(key,value) VALUES('el_key',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key).run();
  return st;
}

// ---------- search ----------
// Ghi 1 lượt tìm. Chỉ TÍNH lượt (counted=1) khi: không phải bot và cùng IP chưa được tính cho CÙNG mã trong 30 phút qua.
// IP không lưu gốc: băm SHA-256 kèm muối bí mật, giữ 16 ký tự đầu (đủ để phân biệt khách, không đảo ngược được).
async function logSearch(db, request, env, code, found, source) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
  const bot = isBotUA(request.headers.get('user-agent') || '') ? 1 : 0;
  const salt = await ipSalt(db, env);
  const ipHash = ip ? (await sha256hex(salt + '|' + ip)).slice(0, 16) : null;
  // 1 câu lệnh duy nhất → kiểm tra trùng và ghi là nguyên tử, 2 request cùng lúc không bị đếm đôi
  await db.prepare(
    `INSERT INTO searches(code, found, ip_hash, bot, source, counted)
     SELECT ?1, ?2, ?3, ?4, ?5,
       CASE WHEN ?4 = 1 THEN 0
            WHEN ?3 IS NOT NULL AND EXISTS (SELECT 1 FROM searches WHERE code=?1 AND ip_hash=?3 AND counted=1 AND at>=?6) THEN 0
            ELSE 1 END`
  ).bind(code, found ? 1 : 0, ipHash, bot, source, dedupeSince(Date.now())).run();
}

async function search(db, code, request, env) {
  if (!isCode(code)) return { status: 400, data: { found: false, error: 'Mã gồm 4 chữ số' } };
  const p = await db.prepare('SELECT code, name, folder_name, link FROM products WHERE code=?').bind(code).first();
  const found = !!(p && p.link);
  await logSearch(db, request, env, code, found, 'search');
  if (!found) return { status: 404, data: { found: false, code } };
  return { status: 200, data: { found: true, code: p.code, name: p.name || p.folder_name, link: p.link } };
}

// Tóm tắt cho trang tổng quan (chỉ đếm lượt đã tính)
async function searchStats(db, days = 30) {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const t = await db.prepare('SELECT SUM(counted) n, SUM(CASE WHEN counted=1 THEN found ELSE 0 END) f FROM searches WHERE at>=?').bind(since).first();
  return { days, total: t?.n || 0, found: t?.f || 0 };
}

// Dashboard thống kê: period = day (hôm nay, theo giờ) | week (7 ngày, theo ngày) | month (30 ngày, theo ngày + theo tuần).
// Mọi mốc ngày/giờ quy về giờ Việt Nam (+7). Chỉ số "lượt" = lượt đã tính (đã lọc trùng 30 phút và bot).
const VN = 7 * 3600_000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';
function periodRange(period, now = Date.now()) {
  const vnMidnight = Math.floor((now + VN) / 86400_000) * 86400_000 - VN; // 0h hôm nay giờ VN, tính bằng UTC ms
  if (period === 'day') return { start: vnMidnight, prev: vnMidnight - 86400_000, bucket: 'hour' };
  if (period === 'month') return { start: vnMidnight - 29 * 86400_000, prev: null, bucket: 'day' };
  return { start: vnMidnight - 6 * 86400_000, prev: vnMidnight - 13 * 86400_000, bucket: 'day' }; // week
}
async function dashboard(db, period = 'day') {
  if (!['day', 'week', 'month'].includes(period)) period = 'day';
  const now = Date.now(), r = periodRange(period, now);
  const since = iso(r.start);
  const q = (sql, ...b) => db.prepare(sql).bind(...b);
  const KPI = `SELECT COUNT(*) raw, COALESCE(SUM(counted),0) n, COALESCE(SUM(bot),0) bots,
      COALESCE(SUM(CASE WHEN counted=1 THEN found ELSE 0 END),0) found,
      COUNT(DISTINCT CASE WHEN counted=1 THEN ip_hash END) visitors FROM searches WHERE at>=? AND at<?`;
  const series = r.bucket === 'hour'
    ? q(`SELECT CAST(strftime('%H', at, '+7 hours') AS INTEGER) k, SUM(counted) n,
          COUNT(DISTINCT CASE WHEN counted=1 THEN ip_hash END) u FROM searches WHERE at>=? GROUP BY k ORDER BY k`, since).all()
    : q(`SELECT date(at,'+7 hours') k, SUM(counted) n,
          COUNT(DISTINCT CASE WHEN counted=1 THEN ip_hash END) u FROM searches WHERE at>=? GROUP BY k ORDER BY k`, since).all();
  const [kpi, prev, ser, weeks, top, missed, recent] = await Promise.all([
    q(KPI, since, iso(now + 1000)).first(),
    r.prev ? q(KPI, iso(r.prev), since).first() : Promise.resolve(null),
    series,
    // Tổng theo tuần (thứ Hai đầu tuần) trong toàn bộ dữ liệu còn lưu (~45 ngày)
    q(`SELECT date(at,'+7 hours','weekday 0','-6 days') k, SUM(counted) n,
         COUNT(DISTINCT CASE WHEN counted=1 THEN ip_hash END) u FROM searches GROUP BY k ORDER BY k DESC`).all(),
    q(`SELECT s.code, pr.name, pr.folder_name, SUM(s.counted) n, COUNT(DISTINCT CASE WHEN s.counted=1 THEN s.ip_hash END) u,
         SUM(CASE WHEN s.counted=1 AND s.source='go' THEN 1 ELSE 0 END) go, MAX(s.at) last
       FROM searches s LEFT JOIN products pr ON pr.code=s.code
       WHERE s.found=1 AND s.at>=? GROUP BY s.code HAVING n>0 ORDER BY n DESC, last DESC LIMIT 100`, since).all(),
    q(`SELECT code, SUM(counted) n, MAX(at) last FROM searches WHERE found=0 AND at>=? GROUP BY code HAVING n>0 ORDER BY n DESC LIMIT 30`, since).all(),
    q(`SELECT s.at, s.code, s.found, s.counted, s.bot, s.source, substr(s.ip_hash,1,6) v, pr.name
       FROM searches s LEFT JOIN products pr ON pr.code=s.code WHERE s.at>=? ORDER BY s.id DESC LIMIT 200`, since).all(),
  ]);
  return { period, bucket: r.bucket, start: since, retention_days: RETENTION_DAYS, kpi, prev,
    series: ser.results, weeks: weeks.results, top: top.results, missed: missed.results, recent: recent.results };
}

// Lưu trữ: giữ ~45 ngày lịch sử tìm kiếm, cũ hơn tự xoá (cron hằng ngày)
const RETENTION_DAYS = 45;
async function purgeOld(db) {
  const r = await db.prepare('DELETE FROM searches WHERE at < ?').bind(iso(Date.now() - RETENTION_DAYS * 86400_000)).run();
  return r.meta?.changes ?? 0;
}

// Muối băm IP: sinh ngẫu nhiên 1 lần, giữ bí mật trong D1 (không nằm trong repo)
let saltCache = null;
async function ipSalt(db, env) {
  if (env.IP_SALT) return env.IP_SALT;
  if (saltCache) return saltCache;
  let row = await db.prepare("SELECT value FROM settings WHERE key='ip_salt'").first();
  if (!row) {
    await db.prepare("INSERT OR IGNORE INTO settings(key, value) VALUES ('ip_salt', ?)").bind(crypto.randomUUID() + crypto.randomUUID()).run();
    row = await db.prepare("SELECT value FROM settings WHERE key='ip_salt'").first();
  }
  return (saltCache = row.value);
}

async function listPosts(db, limit = 100) {
  const { results } = await db.prepare(
    'SELECT p.*, pr.name, pr.folder_name FROM posts p JOIN products pr ON pr.code=p.code ORDER BY p.day DESC, p.slot DESC LIMIT ?'
  ).bind(limit).all();
  return results;
}

async function sha256hex(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function botAuthorized(request, env) {
  const auth = request.headers.get('authorization') || '';
  if (!auth.startsWith('Bearer ')) return false;
  const key = auth.slice(7);
  if (env.BOT_API_KEY && safeEqual(key, env.BOT_API_KEY)) return true; // dev / secret tuỳ chọn
  return !!env.BOT_API_KEY_SHA256 && safeEqual(await sha256hex(key), env.BOT_API_KEY_SHA256);
}

// ---------- router ----------
async function route(request, env, ctx) {
  const url = new URL(request.url);
  const { pathname: path } = url;
  const m = request.method;
  const db = env.DB;

  if (m === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  // Public
  if (m === 'GET' && (path === '/' || path === '/s')) {
    return new Response(searchPage(), { headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': "frame-ancestors *", 'cache-control': 'public, max-age=300' } });
  }
  if (m === 'GET' && path === '/embed.js') {
    return new Response(embedScript(url.origin), { headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=300', ...CORS } });
  }
  if (m === 'GET' && path === '/api/recent') {
    await autoMarkPosted(db);
    if (ctx) ctx.waitUntil(autoComment(db, env).catch((e) => console.log('auto comment', e.message)));
    const items = await recentPosted(db, Math.min(Math.max(parseInt(url.searchParams.get('limit') || '30', 10) || 30, 1), 60));
    const missing = items.filter((i) => !i.image).map((i) => i.code);
    if (missing.length && ctx) ctx.waitUntil(fillImages(db, missing, 6, env).catch((e) => console.log('fill', e.message)));
    return json({ items }, 200, { ...CORS, 'cache-control': 'public, max-age=60' });
  }
  if (m === 'GET' && path === '/api/search') {
    const r = await search(db, (url.searchParams.get('code') || '').trim(), request, env);
    return json(r.data, r.status, { ...CORS, 'cache-control': 'no-store' });
  }
  // Ô tìm kiếm dạng <form> (UniLink...): /go?code=XXXX → có mã thì chuyển thẳng sang link Shopee,
  // không có thì về trang tìm mã (trang đó tự tìm lại và ghi lịch sử, nên ở đây không ghi để tránh trùng).
  if (m === 'GET' && path === '/go') {
    const code = (url.searchParams.get('code') || '').replace(/\D/g, '').slice(0, 4);
    const p = isCode(code) ? await db.prepare('SELECT link FROM products WHERE code=?').bind(code).first() : null;
    if (p && p.link && /^https?:\/\//i.test(p.link)) {
      await logSearch(db, request, env, code, true, url.searchParams.get('from') === 'recent' ? 'recent' : 'go');
      return new Response(null, { status: 302, headers: { location: p.link, 'cache-control': 'no-store' } });
    }
    return new Response(null, { status: 302, headers: { location: '/' + (code ? '?code=' + code : ''), 'cache-control': 'no-store' } });
  }
  if (path === '/api/health') return json({ ok: true });
  let vm;
  if ((m === 'GET' || m === 'HEAD') && (vm = path.match(/^\/v\/([a-z0-9-]{6,64})\.(mp4|jpg)$/))) {
    // Hỗ trợ Range (206) — trình phát video trên iPhone/Safari và nhiều nền tảng bắt buộc phải có.
    const obj = await env.VIDEOS.getWithMetadata(vm[1], { type: 'arrayBuffer' });
    if (!obj.value) return err('Not found', 404);
    const buf = obj.value, size = buf.byteLength;
    const base = { 'content-type': vm[2] === 'jpg' ? 'image/jpeg' : 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600' };
    const rm = (request.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
    if (rm && (rm[1] !== '' || rm[2] !== '')) {
      let start, end;
      if (rm[1] === '') { start = Math.max(0, size - parseInt(rm[2], 10)); end = size - 1; }
      else { start = parseInt(rm[1], 10); end = rm[2] === '' ? size - 1 : Math.min(parseInt(rm[2], 10), size - 1); }
      if (start >= size || start > end) return new Response(null, { status: 416, headers: { ...base, 'content-range': `bytes */${size}` } });
      return new Response(m === 'HEAD' ? null : buf.slice(start, end + 1), { status: 206, headers: { ...base, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': String(end - start + 1) } });
    }
    return new Response(m === 'HEAD' ? null : buf, { headers: { ...base, 'content-length': String(size) } });
  }

  // Bot (lịch chạy Claude hằng ngày)
  if (path.startsWith('/api/bot/')) {
    if (!(await botAuthorized(request, env))) return err('Unauthorized', 401);
    const sub = path.slice('/api/bot'.length);
    if (m === 'POST' && sub === '/sync') return json(await syncFolders(db, (await body(request)).folders));
    if (m === 'GET' && sub === '/week') return json(await getWeek(db, url.searchParams.get('start'), url.searchParams.get('days'), url.searchParams.get('create') !== '0'));
    if (m === 'GET' && sub === '/fill') return json(await fillQueue(db, url.searchParams.get('target') ?? 10));
    if (m === 'GET' && sub === '/queue') return json(await getQueue(db, url.searchParams.get('day')));
    if (m === 'GET' && sub === '/products') return json(await listProducts(db));
    // Bình luận link vào Reel Facebook đã đăng (mặc định: bài hôm qua). ?dry=1 chỉ xem trước, không đăng.
    if (m === 'POST' && sub === '/fb-comment') {
      const s = await getSettings(db);
      return json(await commentDay(db, env, { day: url.searchParams.get('day') || undefined, dry: url.searchParams.get('dry') === '1', tz: s.timezone }));
    }
    if (m === 'GET' && sub === '/fb-status') return json(await fbStatus(db));
    if (m === 'GET' && sub === '/elevenlabs') {
      const key = (await db.prepare("SELECT value FROM settings WHERE key='el_key'").first())?.value || null;
      return json({ key, ...(await elStatus(db, key)) });
    }
    let mm;
    if (m === 'PATCH' && (mm = sub.match(/^\/posts\/(\d+)$/))) return json(await updatePost(db, Number(mm[1]), await body(request)));
    if (m === 'PATCH' && (mm = sub.match(/^\/collections\/(\d+)$/))) return json(await updateCollection(db, Number(mm[1]), await body(request)));
    if (m === 'PATCH' && (mm = sub.match(/^\/products\/(\d{4})$/))) return json(await patchProduct(db, mm[1], await body(request)));
    if (m === 'PUT' && (mm = sub.match(/^\/videos\/(\d+)$/))) {
      // video đã dựng → lưu tạm 10 ngày để Buffer tải về; trả link công khai khó đoán
      const buf = await request.arrayBuffer();
      if (buf.byteLength < 1000 || buf.byteLength > 25 * 1024 * 1024) throw new HttpError('Video phải nhỏ hơn 25MB');
      // ?key=p<id>-xxxx: ghi đè video đã có (link trong Buffer giữ nguyên) — chỉ cho key cùng lượt đăng
      const want = url.searchParams.get('key') || '';
      const key = new RegExp(`^p${mm[1]}-[a-z0-9-]{6,40}$`).test(want) ? want : `p${mm[1]}-${crypto.randomUUID().slice(0, 12)}`;
      await env.VIDEOS.put(key, buf, { expirationTtl: 10 * 86400, metadata: { size: buf.byteLength } });
      // ?type=jpg: ảnh (cho Threads) — cùng kho, phục vụ ở /v/<key>.jpg
      const ext = url.searchParams.get('type') === 'jpg' ? 'jpg' : 'mp4';
      return json({ url: `${url.origin}/v/${key}.${ext}`, key, bytes: buf.byteLength });
    }
    return err('Not found', 404);
  }

  // Đăng nhập
  const HTML = { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY', 'cache-control': 'no-store' };
  if (path === '/privacy' && m === 'GET') return new Response(PRIVACY_HTML, { headers: HTML });
  if (path === '/login' && m === 'GET') return new Response(loginPage(''), { headers: HTML });
  if (path === '/login' && m === 'POST') {
    const r = await login(request, db, env);
    if (!r.ok) return new Response(loginPage(r.msg), { status: 401, headers: HTML });
    return new Response(null, { status: 303, headers: { location: '/admin', 'set-cookie': r.cookie } });
  }
  if (path === '/logout') return new Response(null, { status: 303, headers: { location: '/login', 'set-cookie': logoutCookie } });

  // Admin (cần đăng nhập)
  if (path === '/admin' || path.startsWith('/api/admin/')) {
    if (!(env.DEV_ADMIN === '1' || (await isLoggedIn(request, db)))) {
      if (path === '/admin') return new Response(null, { status: 303, headers: { location: '/login' } });
      return err('Cần đăng nhập', 401);
    }
    const user = { email: 'admin' };
    if (path === '/admin') return new Response(adminPage(user.email), { headers: HTML });
    const sub = path.slice('/api/admin'.length);
    let mm;
    if (m === 'GET' && sub === '/overview') {
      await autoMarkPosted(db);
      if (ctx) ctx.waitUntil(autoComment(db, env).catch((e) => console.log('auto comment', e.message)));
      const s = await getSettings(db);
      const today = todayIn(s.timezone);
      const [products, posts, searches, queue, week, cols, byCode, todaySearch, fb] = await Promise.all([
        listProducts(db), listPosts(db, 300), searchStats(db), null, getWeek(db, today, 7, false),
        db.prepare('SELECT * FROM collections ORDER BY day DESC LIMIT 60').all(),
        db.prepare('SELECT code, SUM(counted) n FROM searches WHERE found=1 GROUP BY code').all(),
        db.prepare('SELECT COALESCE(SUM(counted),0) n FROM searches WHERE at>=?').bind(iso(Math.floor((Date.now() + VN) / 86400_000) * 86400_000 - VN)).first(),
        fbStatus(db),
      ]);
      return json({ user: user.email, settings: s, products, posts, searches, today: queue || week.days[0], upcoming: week.days,
        collections: cols.results, search_by_code: Object.fromEntries(byCode.results.map((r) => [r.code, r.n])),
        searches_today: todaySearch?.n || 0, fb });
    }
    if (m === 'GET' && sub === '/stats') return json(await dashboard(db, url.searchParams.get('period') || 'day'));
    if (m === 'GET' && sub === '/og') {
      const p = await db.prepare('SELECT link FROM products WHERE code=?').bind(url.searchParams.get('code') || '').first();
      if (!p?.link) throw new HttpError('Không có link', 404);
      if (url.searchParams.get('via') === 'fb') return json(await fbLinkPreview(db, env, p.link));
      return json(await fetchOg(p.link, url.searchParams.get('debug') === '1'));
    }
    if (m === 'POST' && sub === '/stats/reset') {
      const r = await db.prepare('DELETE FROM searches').run();
      return json({ ok: true, deleted: r.meta?.changes ?? 0 });
    }
    if (m === 'PUT' && sub === '/settings') return json(await putSettings(db, await body(request)));
    if (m === 'PATCH' && (mm = sub.match(/^\/products\/(\d{4})$/))) return json(await patchProduct(db, mm[1], await body(request)));
    if (m === 'PATCH' && (mm = sub.match(/^\/posts\/(\d+)$/))) return json(await updatePost(db, Number(mm[1]), await body(request)));
    if (m === 'POST' && sub === '/password') {
      const b = await body(request);
      const e = await changePassword(db, env, b.current, b.next);
      if (e) throw new HttpError(e);
      return json({ ok: true }, 200, { 'set-cookie': logoutCookie });
    }
    if (m === 'GET' && sub === '/fb') {
      const { results: log } = await db.prepare(
        `SELECT f.day, f.ref_type, f.fb_video_id, f.comment_id, f.message, f.created_at,
           CASE WHEN f.ref_type='post' THEN p.code ELSE c.codes END code, COALESCE(p.slot, c.slot) slot
         FROM fb_comments f LEFT JOIN posts p ON f.ref_type='post' AND p.id=f.ref_id
         LEFT JOIN collections c ON f.ref_type='collection' AND c.id=f.ref_id
         ORDER BY f.day DESC, f.id DESC LIMIT 60`).all();
      return json({ ...(await fbStatus(db)), log });
    }
    if (m === 'PUT' && sub === '/fb') return json(await saveToken(db, env, await body(request)));
    if (m === 'GET' && sub === '/elevenlabs') return json(await elStatus(db));
    if (m === 'PUT' && sub === '/elevenlabs') return json(await saveElKey(db, await body(request)));
    if (m === 'POST' && sub === '/fb/comment') {
      const b = await body(request), s = await getSettings(db);
      return json(await commentDay(db, env, { day: b.day || undefined, dry: !!b.dry, tz: s.timezone }));
    }
    if (m === 'POST' && sub === '/replan') return json(await replan(db, (await body(request)).day));
    return err('Not found', 404);
  }

  return err('Not found', 404);
}

export default {
  async scheduled(event, env, ctx) {
    if (event.cron === '17 20 * * *') ctx.waitUntil(purgeOld(env.DB).then((n) => console.log('purged searches', n)));
    ctx.waitUntil((async () => {
      await env.DB.prepare("INSERT INTO settings(key,value) VALUES('cron_last',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(now()).run();
      console.log('auto posted', await autoMarkPosted(env.DB));
      console.log('auto comment', JSON.stringify(await autoComment(env.DB, env)));
      const items = await recentPosted(env.DB, 30);
      console.log('preview images', await fillImages(env.DB, items.filter((i) => !i.image).map((i) => i.code), 10, env));
    })());
  },
  async fetch(request, env, ctx) {
    try {
      return await route(request, env, ctx);
    } catch (e) {
      if (e instanceof HttpError || e instanceof FbError) return err(e.message, e.status);
      console.error(e);
      return err('Lỗi máy chủ', 500);
    }
  },
};

// Chính sách quyền riêng tư (Meta yêu cầu URL này để chuyển app Facebook "dieplam bot" sang chế độ Live)
const PRIVACY_HTML = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Chính sách quyền riêng tư · Diệp Lam</title>
<body style="font-family:system-ui,sans-serif;max-width:680px;margin:40px auto;padding:0 16px;line-height:1.6;color:#333">
<h1>Chính sách quyền riêng tư</h1>
<p>Ứng dụng "dieplam bot" là công cụ nội bộ của kênh Diệp Lam (@dieplam1403). Ứng dụng chỉ được dùng để Trang Facebook Diệp Lam tự bình luận đường link sản phẩm vào các video Reels do chính Trang đăng.</p>
<h2>Dữ liệu được dùng</h2>
<p>Ứng dụng chỉ đọc danh sách video và mô tả video của Trang Diệp Lam để biết video nào giới thiệu sản phẩm nào, và đăng bình luận dưới tên Trang. Ứng dụng không thu thập, lưu trữ hay chia sẻ dữ liệu cá nhân của người dùng Facebook nào khác.</p>
<h2>Xoá dữ liệu</h2>
<p>Ứng dụng không lưu dữ liệu người dùng. Nếu có câu hỏi hoặc yêu cầu, liên hệ qua tin nhắn tới Trang Facebook Diệp Lam.</p>
</body></html>`;
