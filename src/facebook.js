// Bình luận link sản phẩm vào Reel Facebook đã đăng hôm qua (qua Facebook Graph API).
// Token Page lưu trong D1 (bảng settings, khoá fb_*) — KHÔNG bao giờ trả token ra API.

const GRAPH_VERSION = 'v23.0';
export const graphBase = (env) => (env?.FB_GRAPH_BASE || `https://graph.facebook.com/${env?.FB_GRAPH_VERSION || GRAPH_VERSION}`);

export class FbError extends Error { constructor(m, s = 400) { super(m); this.status = s; } }

// ---------- hàm thuần (có test) ----------
// Ngày (YYYY-MM-DD) và phút trong ngày của một thời điểm, theo múi giờ
export function localParts(t, tz = 'Asia/Ho_Chi_Minh') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
const hmToMin = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
const norm = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

export function postMessage(code, link) {
  return `Link mã ${code} nè 👇\n${link}`;
}
// items: [{code, name, link}] theo đúng thứ tự set trong video
export function collectionMessage(items) {
  const lines = ['Mã + link từng set nè 👇'];
  items.forEach((it, i) => {
    const name = usefulName(it.name, it.link);
    lines.push(`SET ${i + 1}${name ? ' · ' + name.slice(0, 40) : ''} · mã ${it.code}`);
    lines.push(it.link || '(chưa có link)');
  });
  return lines.join('\n');
}

// Bỏ "tên" vô nghĩa: trùng mã rút gọn trong link (vd 3g5dQBZTnQ) hoặc chỉ là chuỗi ký tự liền không dấu cách.
function usefulName(name, link) {
  const n = String(name || '').trim();
  if (!n) return '';
  if (link && String(link).includes(n)) return '';
  if (/^[A-Za-z0-9_-]{6,}$/.test(n) && /\d/.test(n) && /[A-Za-z]/.test(n)) return '';
  return n;
}

// Ghép Reel trên Page với bài của server trong ngày `day`.
// posts: [{id, code, slot, link, caption}], cols: [{id, slot, caption, items}], reels: [{id, description, created_time}]
// Ưu tiên khớp theo caption ("mã 0014" / dòng đầu caption bộ sưu tập), không khớp được thì theo giờ đăng (±30 phút).
export function matchReels({ day, tz = 'Asia/Ho_Chi_Minh', posts = [], cols = [], reels = [], onlyCol = cols.length === 1 }) {
  const R = reels.map((r) => ({ ...r, _d: norm(r.description), _t: r.created_time ? localParts(r.created_time, tz) : null }))
    .filter((r) => !r._t || r._t.day === day);
  const used = new Set(), out = [], missing = [];
  const want = [
    ...posts.map((p) => ({ ref_type: 'post', ref_id: p.id, slot: p.slot, code: p.code,
      test: (d) => new RegExp(`(^|[^0-9])mã ${p.code}([^0-9]|$)`).test(d) || (p.caption && d && d.startsWith(norm(p.caption).slice(0, 40))),
      message: postMessage(p.code, p.link) })),
    ...cols.map((c) => ({ ref_type: 'collection', ref_id: c.id, slot: c.slot, code: (c.items || []).map((x) => x.code).join(','),
      // nhiều bộ/ngày: chỉ khớp chung theo "mã từng set" khi ngày đó có đúng 1 bộ, còn lại khớp theo dòng đầu rồi theo giờ
      test: (d) => !!d && ((c.caption && d.startsWith(norm(c.caption.split('\n')[0]).slice(0, 40))) || (onlyCol && d.includes('mã từng set'))),
      message: collectionMessage(c.items || []) })),
  ];
  // 1) theo caption
  for (const w of want) {
    const r = R.find((x) => !used.has(x.id) && x._d && w.test(x._d));
    if (r) { used.add(r.id); out.push({ ...w, video_id: r.id, how: 'caption' }); }
  }
  // 2) theo giờ đăng
  for (const w of want) {
    if (out.some((o) => o.ref_type === w.ref_type && o.ref_id === w.ref_id)) continue;
    const near = R.filter((x) => !used.has(x.id) && x._t && Math.abs(x._t.min - hmToMin(w.slot)) <= 30)
      .sort((a, b) => Math.abs(a._t.min - hmToMin(w.slot)) - Math.abs(b._t.min - hmToMin(w.slot)));
    if (near.length) { used.add(near[0].id); out.push({ ...w, video_id: near[0].id, how: 'time' }); }
    else missing.push({ ref_type: w.ref_type, ref_id: w.ref_id, slot: w.slot, code: w.code });
  }
  return { matched: out.map(({ test, ...x }) => x), missing };
}

// ---------- Graph API ----------
async function graph(env, path, { method = 'GET', params = {}, token } = {}) {
  const u = new URL(graphBase(env) + path);
  const form = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...(token ? { access_token: token } : {}) })) {
    if (v === undefined || v === null) continue;
    (method === 'GET' ? u.searchParams : form).set(k, String(v));
  }
  const r = await fetch(u, method === 'GET' ? {} : { method, body: form });
  let d; try { d = await r.json(); } catch { d = {}; }
  if (!r.ok || d.error) throw new FbError('Facebook: ' + (d.error?.message || `HTTP ${r.status}`), r.status >= 500 ? 502 : 400);
  return d;
}

// ---------- settings ----------
async function getFb(db) {
  const { results } = await db.prepare("SELECT key, value FROM settings WHERE key LIKE 'fb_%'").all();
  return Object.fromEntries(results.map((r) => [r.key, r.value]));
}
async function setFb(db, obj) {
  const rows = Object.entries(obj);
  await db.batch(rows.map(([k, v]) => v === null
    ? db.prepare('DELETE FROM settings WHERE key=?').bind(k)
    : db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, String(v))));
}

export async function fbStatus(db) {
  const s = await getFb(db);
  const exp = Number(s.fb_token_expires || 0);
  return {
    connected: !!s.fb_page_token, page_id: s.fb_page_id || null, page_name: s.fb_page_name || null,
    expires: s.fb_page_token ? (exp ? new Date(exp * 1000).toISOString() : 'never') : null,
    scopes: s.fb_token_scopes ? s.fb_token_scopes.split(',') : [],
    last_run: s.fb_last_run ? JSON.parse(s.fb_last_run) : null,
  };
}

// Lưu token: nhận token người dùng hoặc token Page (dán từ Graph API Explorer).
// Có App ID + App Secret → đổi sang token dài hạn; token Page lấy từ token người dùng dài hạn KHÔNG hết hạn.
export async function saveToken(db, env, input) {
  let token = String(input.token || '').trim();
  if (input.disconnect) { await setFb(db, { fb_page_token: null, fb_page_id: null, fb_page_name: null, fb_token_expires: null, fb_token_scopes: null }); return fbStatus(db); }
  if (!/^[A-Za-z0-9_|.-]{40,}$/.test(token)) throw new FbError('Token không hợp lệ — dán nguyên chuỗi token (bắt đầu bằng EAA…)');
  const appId = String(input.app_id || '').trim(), appSecret = String(input.app_secret || '').trim();
  const notes = [];
  if (appId && appSecret) {
    try {
      const x = await graph(env, '/oauth/access_token', { params: { grant_type: 'fb_exchange_token', client_id: appId, client_secret: appSecret, fb_exchange_token: token } });
      if (x.access_token) { token = x.access_token; notes.push('đã đổi sang token dài hạn'); }
    } catch (e) { notes.push('không đổi được token dài hạn (' + e.message + ')'); }
  }
  // Token người dùng → lấy token Page; token Page → dùng luôn
  let page = null;
  try {
    const acc = await graph(env, '/me/accounts', { params: { fields: 'id,name,access_token', limit: 100 }, token });
    const list = acc.data || [];
    const wantId = String(input.page_id || '').trim();
    page = wantId ? list.find((p) => p.id === wantId) : list.length === 1 ? list[0] : null;
    if (!page && list.length) {
      throw new FbError('Tài khoản quản lý nhiều Page, nhập Page ID cần dùng: ' + list.map((p) => `${p.name} (${p.id})`).join(', '));
    }
  } catch (e) {
    if (e instanceof FbError && /nhiều Page/.test(e.message)) throw e;
  }
  if (!page) {
    const me = await graph(env, '/me', { params: { fields: 'id,name' }, token });
    page = { id: me.id, name: me.name, access_token: token };
  }
  // Kiểm tra hạn + quyền của token Page
  let expires = 0, scopes = [];
  try {
    const dbg = await graph(env, '/debug_token', { params: { input_token: page.access_token }, token: appId && appSecret ? `${appId}|${appSecret}` : page.access_token });
    expires = Number(dbg.data?.expires_at || 0); scopes = dbg.data?.scopes || [];
    if (dbg.data?.type && dbg.data.type !== 'PAGE') throw new FbError('Token chưa phải token của Page — trong Graph API Explorer chọn đúng Page ở mục "User or Page"');
  } catch (e) { if (e instanceof FbError && /chưa phải token/.test(e.message)) throw e; }
  const need = ['pages_manage_engagement', 'pages_read_engagement'];
  const lack = scopes.length ? need.filter((x) => !scopes.includes(x)) : [];
  if (lack.length) throw new FbError('Token thiếu quyền: ' + lack.join(', ') + ' — tick thêm quyền rồi bấm Generate Access Token lại');
  await setFb(db, { fb_page_token: page.access_token, fb_page_id: page.id, fb_page_name: page.name || '', fb_token_expires: expires, fb_token_scopes: scopes.join(',') });
  return { ...(await fbStatus(db)), notes };
}

// ---------- bình luận ----------
async function listReels(env, pageId, token) {
  const out = new Map();
  for (const edge of ['video_reels', 'videos']) {
    try {
      const d = await graph(env, `/${pageId}/${edge}`, { params: { fields: 'id,description,created_time', limit: 50 }, token });
      for (const v of d.data || []) if (!out.has(v.id)) out.set(v.id, v);
    } catch (e) { if (edge === 'videos' && !out.size) throw e; }
  }
  return [...out.values()];
}

// Bình luận link cho mọi Reel đã đăng trong ngày `day` (mặc định: hôm qua). Idempotent.
export async function commentDay(db, env, { day, dry = false, tz = 'Asia/Ho_Chi_Minh', today, before } = {}) {
  const s = await getFb(db);
  if (!s.fb_page_token) throw new FbError('Chưa kết nối Facebook — vào trang quản lý, tab Facebook, dán token Page', 409);
  if (!day) {
    const t = new Date(Date.parse((today || localParts(Date.now(), tz).day) + 'T00:00:00Z') - 86400_000);
    day = t.toISOString().slice(0, 10);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new FbError('day phải dạng YYYY-MM-DD');
  const token = s.fb_page_token, pageId = s.fb_page_id;

  const { results: posts } = await db.prepare(
    `SELECT p.id, p.code, p.slot, p.caption, pr.link FROM posts p JOIN products pr ON pr.code=p.code
     WHERE p.day=? AND p.status IN ('scheduled','posted') AND p.facebook_ref IS NOT NULL ORDER BY p.slot`).bind(day).all();
  const { results: colRows } = await db.prepare(
    "SELECT id, slot, caption, codes FROM collections WHERE day=? AND status IN ('scheduled','posted') AND facebook_ref IS NOT NULL").bind(day).all();
  const { results: prods } = await db.prepare('SELECT code, name, folder_name, link FROM products').all();
  const P = new Map(prods.map((p) => [p.code, p]));
  const cols = colRows.map((c) => ({ ...c, items: String(c.codes || '').split(',').map((x) => x.trim()).filter(Boolean)
    .map((code) => ({ code, name: shortName(P.get(code)?.name || P.get(code)?.folder_name), link: P.get(code)?.link })) }));
  const { results: done } = await db.prepare('SELECT ref_type, ref_id FROM fb_comments WHERE day=?').bind(day).all();
  const isDone = (t, id) => done.some((d) => d.ref_type === t && d.ref_id === id);
  // `before` ('YYYY-MM-DD HH:MM', lượt tự động): bỏ qua bài chưa đủ thời gian chờ sau giờ đăng
  const due = (x) => !before || `${day} ${x.slot}` <= before;
  const todoPosts = posts.filter((p) => !isDone('post', p.id) && due(p)), todoCols = cols.filter((c) => !isDone('collection', c.id) && due(c));

  const res = { day, page: s.fb_page_name || pageId, dry, commented: [], already: done.length, missing: [], errors: [] };
  if (todoPosts.length || todoCols.length) {
    // Reel đã bình luận cho bài khác thì không ghép lại
    const { results: usedRows } = await db.prepare('SELECT fb_video_id FROM fb_comments WHERE day=?').bind(day).all();
    const usedReels = new Set(usedRows.map((r) => r.fb_video_id));
    const reels = (await listReels(env, pageId, token)).filter((r) => !usedReels.has(r.id));
    const { matched, missing } = matchReels({ day, tz, posts: todoPosts, cols: todoCols, reels, onlyCol: cols.length === 1 });
    res.missing = missing;
    for (const m of matched) {
      const row = { ref_type: m.ref_type, ref_id: m.ref_id, code: m.code, slot: m.slot, video_id: m.video_id, how: m.how, message: m.message };
      if (dry) { res.commented.push(row); continue; }
      try {
        // Page đã tự bình luận link vào Reel này rồi (vd chạy tay) → chỉ ghi nhận, không bình luận lại
        let existing = null;
        try {
          const c = await graph(env, `/${m.video_id}/comments`, { params: { fields: 'id,message,from{id}', limit: 100, filter: 'stream' }, token });
          existing = (c.data || []).find((x) => x.from?.id === pageId && /shopee\.vn|mã \d{4}/i.test(x.message || ''));
        } catch { /* không đọc được bình luận thì vẫn bình luận */ }
        const r = existing || await graph(env, `/${m.video_id}/comments`, { method: 'POST', params: { message: m.message }, token });
        await db.prepare('INSERT OR IGNORE INTO fb_comments(ref_type, ref_id, day, fb_video_id, comment_id, message) VALUES (?,?,?,?,?,?)')
          .bind(m.ref_type, m.ref_id, day, m.video_id, r.id || null, m.message).run();
        res.commented.push({ ...row, comment_id: r.id, existed: !!existing });
      } catch (e) { res.errors.push({ ...row, error: e.message }); }
    }
  }
  if (!dry) await setFb(db, { fb_last_run: JSON.stringify({ at: new Date().toISOString(), day, commented: res.commented.length, missing: res.missing.length, errors: res.errors.length }) });
  return res;
}

function shortName(n) {
  n = String(n || '').trim();
  return n.length > 28 ? n.slice(0, 27).replace(/\s+\S*$/, '') : n;
}

// Ảnh xem trước của 1 link, lấy qua trình quét link của Facebook (giống khi dán link vào bài đăng).
// Shopee chặn request từ máy chủ Cloudflare nhưng cho Facebook đọc thẻ og:image.
export async function fbLinkPreview(db, env, url) {
  const s = await getFb(db);
  if (!s.fb_page_token) return null;
  const d = await graph(env, '/', { method: 'POST', params: { id: url, scrape: 'true' }, token: s.fb_page_token });
  const img = Array.isArray(d.image) ? d.image[0] : d.image;
  const image = typeof img === 'string' ? img : img?.url || img?.secure_url || null;
  return { image: image && /^https:\/\//.test(image) ? image : null, title: d.title || null, raw: d };
}
