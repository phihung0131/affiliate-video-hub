import { assignCodes, isCode, pickProducts, todayIn, normalizeTimes, slotsFor, POST_STATUSES } from './logic.js';
import { safeEqual } from './access.js';
import { isLoggedIn, login, logoutCookie, changePassword } from './auth.js';
import { searchPage, adminPage, embedScript, loginPage } from './pages.js';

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
  return {
    videos_per_day: Number(s.videos_per_day ?? 1),
    post_times: JSON.parse(s.post_times ?? '["19:30"]'),
    timezone: s.timezone ?? 'Asia/Ho_Chi_Minh',
    platforms: JSON.parse(s.platforms ?? '["tiktok","facebook","threads"]'),
    paused: s.paused === '1',
  };
}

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
  if (input.timezone !== undefined) {
    try { todayIn(String(input.timezone)); } catch { throw new HttpError('timezone không hợp lệ'); }
    next.timezone = String(input.timezone);
  }
  const rows = [
    ['videos_per_day', String(next.videos_per_day)], ['post_times', JSON.stringify(next.post_times)],
    ['platforms', JSON.stringify(next.platforms)], ['paused', next.paused ? '1' : '0'], ['timezone', next.timezone],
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
  for (let i = 0; i < days; i++) out.push(await getQueue(db, addDays(start, i), { create }));
  return { start, days: out.map(({ day, items }) => ({ day, items })), settings: s };
}

async function getQueue(db, day, { create = true } = {}) {
  const s = await getSettings(db);
  day = day || todayIn(s.timezone);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new HttpError('day phải dạng YYYY-MM-DD');
  let { results } = await db.prepare(
    'SELECT p.*, pr.folder_id, pr.folder_name, pr.name, pr.name_raw, pr.link FROM posts p JOIN products pr ON pr.code=p.code WHERE p.day=? ORDER BY p.slot'
  ).bind(day).all();
  if (!results.length && create && !s.paused && s.videos_per_day > 0) {
    const products = await listProducts(db);
    const picks = pickProducts(products, s.videos_per_day, await pendingCodes(db, day));
    const slots = slotsFor(picks.length, s.post_times);
    if (picks.length) {
      await db.batch(picks.slice(0, slots.length).map((p, i) =>
        db.prepare('INSERT OR IGNORE INTO posts(day, slot, code) VALUES (?,?,?)').bind(day, slots[i], p.code)));
      return getQueue(db, day, { create: false });
    }
  }
  return { day, settings: s, items: results };
}

async function replan(db, day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw new HttpError('day phải dạng YYYY-MM-DD');
  await db.prepare("DELETE FROM posts WHERE day=? AND status='planned'").bind(day).run();
  const s = await getSettings(db);
  const { results: keep } = await db.prepare('SELECT code, slot FROM posts WHERE day=?').bind(day).all();
  const need = s.videos_per_day - keep.length;
  if (need > 0 && !s.paused) {
    const usedSlots = new Set(keep.map((k) => k.slot));
    const slots = slotsFor(s.videos_per_day, s.post_times).filter((t) => !usedSlots.has(t));
    const picks = pickProducts(await listProducts(db), Math.min(need, slots.length), new Set([...keep.map((k) => k.code), ...(await pendingCodes(db, day))]));
    if (picks.length) await db.batch(picks.map((p, i) => db.prepare('INSERT OR IGNORE INTO posts(day, slot, code) VALUES (?,?,?)').bind(day, slots[i], p.code)));
  }
  return getQueue(db, day, { create: false });
}

async function updatePost(db, id, input) {
  const post = await db.prepare('SELECT * FROM posts WHERE id=?').bind(id).first();
  if (!post) throw new HttpError('Không có lượt đăng', 404);
  if (input.status !== undefined && !POST_STATUSES.includes(input.status)) throw new HttpError('status không hợp lệ');
  const fields = [], vals = [];
  for (const k of ['status', 'caption', 'video_file_id', 'tiktok_ref', 'facebook_ref', 'threads_ref', 'error']) {
    if (input[k] !== undefined) { fields.push(`${k}=?`); vals.push(input[k] === null ? null : String(input[k]).slice(0, 4000)); }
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

// ---------- search ----------
async function search(db, code) {
  if (!isCode(code)) return { status: 400, data: { found: false, error: 'Mã gồm 4 chữ số' } };
  const p = await db.prepare('SELECT code, name, folder_name, link FROM products WHERE code=?').bind(code).first();
  const found = !!(p && p.link);
  await db.prepare('INSERT INTO searches(code, found) VALUES (?,?)').bind(code, found ? 1 : 0).run();
  if (!found) return { status: 404, data: { found: false, code } };
  return { status: 200, data: { found: true, code: p.code, name: p.name || p.folder_name, link: p.link } };
}

async function searchStats(db, days = 30) {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const [recent, top, missed, total] = await Promise.all([
    db.prepare('SELECT code, found, at FROM searches ORDER BY id DESC LIMIT 200').all(),
    db.prepare('SELECT s.code, COUNT(*) n, pr.name FROM searches s LEFT JOIN products pr ON pr.code=s.code WHERE s.found=1 AND s.at>=? GROUP BY s.code ORDER BY n DESC LIMIT 20').bind(since).all(),
    db.prepare('SELECT code, COUNT(*) n FROM searches WHERE found=0 AND at>=? GROUP BY code ORDER BY n DESC LIMIT 20').bind(since).all(),
    db.prepare('SELECT COUNT(*) n, SUM(found) f FROM searches WHERE at>=?').bind(since).first(),
  ]);
  return { days, total: total?.n || 0, found: total?.f || 0, recent: recent.results, top: top.results, missed: missed.results };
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
async function route(request, env) {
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
  if (m === 'GET' && path === '/api/search') {
    const r = await search(db, (url.searchParams.get('code') || '').trim());
    return json(r.data, r.status, { ...CORS, 'cache-control': 'no-store' });
  }
  // Ô tìm kiếm dạng <form> (UniLink...): /go?code=XXXX → có mã thì chuyển thẳng sang link Shopee,
  // không có thì về trang tìm mã (trang đó tự tìm lại và ghi lịch sử, nên ở đây không ghi để tránh trùng).
  if (m === 'GET' && path === '/go') {
    const code = (url.searchParams.get('code') || '').replace(/\D/g, '').slice(0, 4);
    const p = isCode(code) ? await db.prepare('SELECT link FROM products WHERE code=?').bind(code).first() : null;
    if (p && p.link && /^https?:\/\//i.test(p.link)) {
      await db.prepare('INSERT INTO searches(code, found) VALUES (?,1)').bind(code).run();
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
    if (m === 'GET' && sub === '/queue') return json(await getQueue(db, url.searchParams.get('day')));
    if (m === 'GET' && sub === '/products') return json(await listProducts(db));
    let mm;
    if (m === 'PATCH' && (mm = sub.match(/^\/posts\/(\d+)$/))) return json(await updatePost(db, Number(mm[1]), await body(request)));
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
      const s = await getSettings(db);
      const [products, posts, searches, queue] = await Promise.all([listProducts(db), listPosts(db, 60), searchStats(db), getQueue(db, todayIn(s.timezone), { create: false })]);
      return json({ user: user.email, settings: s, products, posts, searches, today: queue });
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
    if (m === 'POST' && sub === '/replan') return json(await replan(db, (await body(request)).day));
    return err('Not found', 404);
  }

  return err('Not found', 404);
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (e) {
      if (e instanceof HttpError) return err(e.message, e.status);
      console.error(e);
      return err('Lỗi máy chủ', 500);
    }
  },
};
