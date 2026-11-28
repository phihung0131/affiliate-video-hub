// Đăng nhập trang quản lý bằng mật khẩu.
// - Mật khẩu: PBKDF2-SHA256 (100k vòng). Mặc định lấy từ env.ADMIN_PW (hash công khai trong wrangler.toml),
//   đổi mật khẩu trên trang quản lý thì lưu vào D1 (settings.admin_pw) và được ưu tiên.
// - Phiên: cookie HttpOnly ký HMAC bằng khoá ngẫu nhiên lưu trong D1 (không nằm trong repo).
// - Chống dò: sai quá 8 lần trong 15 phút thì khoá đăng nhập 15 phút.

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
const ITER = 100000;
const COOKIE = 'avh_s';
const SESSION_DAYS = 30;

async function getSetting(db, key) {
  return (await db.prepare('SELECT value FROM settings WHERE key=?').bind(key).first())?.value ?? null;
}
async function setSetting(db, key, value) {
  await db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();
}

export async function hashPassword(pw, saltHex) {
  const salt = saltHex ? unhex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITER }, key, 256);
  return `pbkdf2$${ITER}$${hex(salt)}$${hex(bits)}`;
}

function eq(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function verifyPassword(pw, stored) {
  const [, iter, salt] = String(stored || '').split('$');
  if (!salt || Number(iter) !== ITER) return false;
  return eq(await hashPassword(pw, salt), stored);
}

async function sessionKey(db) {
  let k = await getSetting(db, 'session_secret');
  if (!k) { k = hex(crypto.getRandomValues(new Uint8Array(32))); await setSetting(db, 'session_secret', k); }
  return crypto.subtle.importKey('raw', unhex(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function sign(db, payload) {
  return hex(await crypto.subtle.sign('HMAC', await sessionKey(db), enc.encode(payload)));
}

export async function isLoggedIn(request, db) {
  const c = (request.headers.get('Cookie') || '').match(new RegExp(`${COOKIE}=([^;]+)`))?.[1];
  if (!c) return false;
  const [exp, ver, sig] = c.split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  const cur = (await getSetting(db, 'session_version')) || '1';
  if (ver !== cur) return false;
  return eq(await sign(db, `${exp}.${ver}`), sig);
}

async function storedHash(db, env) {
  return (await getSetting(db, 'admin_pw')) || env.ADMIN_PW || null;
}

export async function login(request, db, env) {
  const now = Math.floor(Date.now() / 1000);
  const lock = JSON.parse((await getSetting(db, 'login_fail')) || '{"n":0,"t":0}');
  if (lock.n >= 8 && now - lock.t < 900) return { ok: false, msg: 'Sai quá nhiều lần, thử lại sau 15 phút' };
  const form = await request.formData();
  const pw = String(form.get('password') || '');
  const ok = pw.length > 0 && (await verifyPassword(pw, await storedHash(db, env)));
  if (!ok) {
    const n = now - lock.t < 900 ? lock.n + 1 : 1;
    await setSetting(db, 'login_fail', JSON.stringify({ n, t: now }));
    return { ok: false, msg: 'Sai mật khẩu' };
  }
  await setSetting(db, 'login_fail', '{"n":0,"t":0}');
  const exp = now + SESSION_DAYS * 86400;
  const ver = (await getSetting(db, 'session_version')) || '1';
  const val = `${exp}.${ver}.${await sign(db, `${exp}.${ver}`)}`;
  return { ok: true, cookie: `${COOKIE}=${val}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}` };
}

export const logoutCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export async function changePassword(db, env, current, next) {
  if (!(await verifyPassword(String(current || ''), await storedHash(db, env)))) return 'Mật khẩu hiện tại không đúng';
  if (String(next || '').length < 10) return 'Mật khẩu mới tối thiểu 10 ký tự';
  await setSetting(db, 'admin_pw', await hashPassword(String(next)));
  // đăng xuất mọi phiên cũ
  const v = Number((await getSetting(db, 'session_version')) || '1') + 1;
  await setSetting(db, 'session_version', String(v));
  return null;
}
