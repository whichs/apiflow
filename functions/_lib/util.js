// Crypto, sessions, cookies for APIFLOW Pages Functions
export const PBKDF2_ITER = 100000;
export const SESSION_TTL = 60 * 60 * 24 * 14;
const enc = new TextEncoder();
export const now = () => Math.floor(Date.now() / 1000);
export const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randomToken = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function sha256(s) {
  return b64url(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}
export async function hashPassword(pw, saltB64, iter = PBKDF2_ITER) {
  const salt = saltB64
    ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
    key,
    256,
  );
  return { hash: b64(bits), salt: b64(salt), iter };
}
export function safeEqual(a, b) {
  a = String(a);
  b = String(b);
  let r = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return r === 0;
}
export function json(data, status = 200, headers = {}) {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const [k, v] of Object.entries(headers || {})) {
    if (k.toLowerCase() === 'set-cookie') {
      (Array.isArray(v) ? v : v ? [v] : []).forEach((c) => h.append('Set-Cookie', c));
    } else if (v != null && v !== '') h.set(k, String(v));
  }
  return new Response(JSON.stringify(data), { status, headers: h });
}
export const err = (status, code, extra = {}) => json({ error: code, ...extra }, status);
export function getCookie(req, name) {
  const c = req.headers.get('cookie') || '';
  for (const p of c.split(/;\s*/)) {
    const i = p.indexOf('=');
    if (i > 0 && p.slice(0, i) === name) return decodeURIComponent(p.slice(i + 1));
  }
  return null;
}
export const COOKIE = 'apiflow_sess';
export function cookieDomainSuffix(req) {
  try {
    const host = new URL(req.url).hostname.toLowerCase();
    if (host === 'aogroupai.com' || host.endsWith('.aogroupai.com')) return '; Domain=.aogroupai.com';
  } catch {}
  return '';
}
export function sessionCookie(token, maxAge, req) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}${cookieDomainSuffix(req)}`;
}
export function clearSessionCookie(req) {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0${cookieDomainSuffix(req)}`;
}
export async function createSession(env, userId, req) {
  const token = randomToken(32);
  const t = now();
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(await sha256(token), userId, t + SESSION_TTL, t)
    .run();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(t).run();
  return { token, cookie: sessionCookie(token, SESSION_TTL, req) };
}
export async function getSessionUser(env, req) {
  const token = getCookie(req, COOKIE);
  if (!token) return null;
  const t = now();
  const row = await env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? LIMIT 1`,
  )
    .bind(await sha256(token), t)
    .first();
  return row || null;
}
export async function destroySession(env, req) {
  const token = getCookie(req, COOKIE);
  if (token) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  }
  return clearSessionCookie(req);
}
export function publicUser(row) {
  if (!row) return null;
  let roles = [];
  let profile = {};
  try { roles = JSON.parse(row.roles || '[]'); } catch { roles = []; }
  try { profile = JSON.parse(row.profile || '{}'); } catch { profile = {}; }
  return {
    id: row.id,
    name: row.name || profile.name || '',
    email: row.email || '',
    phone: row.phone || profile.phone || '',

    telegram: profile.telegram || '',
    wallet: profile.wallet || '',
    inviteCode: profile.inviteCode || '',
    referredBy: profile.referredBy,
    createdAt: row.created_at,
    lastLoginAt: profile.lastLoginAt,
    roles,
    status: row.status || 'active',
    agentStatus: profile.agentStatus || 'none',
    twoFactorEnabled: !!profile.twoFactorEnabled,
    resellerMarkup: profile.resellerMarkup,
    googleLinked: !!row.google_sub,
    xLinked: !!row.x_sub,
    xUsername: row.x_username || null,
  };
}
