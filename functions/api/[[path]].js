import {
  json, err, hashPassword, safeEqual, randomToken, sha256, now,
  getCookie, createSession, getSessionUser, destroySession, publicUser,
  COOKIE, clearSessionCookie,
} from '../_lib/util.js';
import seed from '../seed.json';

const ORIGIN = 'https://apiflow.aogroupai.com';
// Google / X 登录先暂停，等正式上线再打开。改回 true 即恢复。
const SOCIAL_LOGIN_ENABLED = false;
const googleOn = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const xOn = (env) => !!(env.X_CLIENT_ID && env.X_CLIENT_SECRET);

const redirectTo = (loc, cookies = []) => {
  const h = new Headers({ location: loc, 'cache-control': 'no-store' });
  cookies.forEach((c) => h.append('set-cookie', c));
  return new Response(null, { status: 302, headers: h });
};

function stripPasswords(state) {
  if (!state || !Array.isArray(state.users)) return state;
  return {
    ...state,
    users: state.users.map((u) => ({ ...u, password: '' })),
  };
}

async function ensureSchema(env) {
  // Idempotent bootstrap for fresh D1
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT, phone TEXT, name TEXT NOT NULL DEFAULT '',
    password_hash TEXT, password_salt TEXT, password_iter INTEGER,
    google_sub TEXT, x_sub TEXT, x_username TEXT,
    roles TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL DEFAULT 'active',
    profile TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS app_state (
    id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL
  )`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS oauth_pending (
    state TEXT PRIMARY KEY, provider TEXT NOT NULL, verifier TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'login', created_at INTEGER NOT NULL
  )`).run();
}

async function readState(env) {
  const row = await env.DB.prepare('SELECT data FROM app_state WHERE id = ?').bind('main').first();
  if (!row) return null;
  try { return JSON.parse(row.data); } catch { return null; }
}

async function writeState(env, state) {
  const cleaned = stripPasswords(state);
  const t = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO app_state (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
  ).bind('main', JSON.stringify(cleaned), t).run();
  return cleaned;
}

async function upsertAuthUser(env, user, passwordPlain) {
  const t = new Date().toISOString();
  const profile = {
    phone: user.phone || '',
    telegram: user.telegram || '',
    wallet: user.wallet || '',
    inviteCode: user.inviteCode || '',
    referredBy: user.referredBy,
    lastLoginAt: user.lastLoginAt,
    agentStatus: user.agentStatus || 'none',
    twoFactorEnabled: !!user.twoFactorEnabled,
    resellerMarkup: user.resellerMarkup,
  };
  let password_hash = null, password_salt = null, password_iter = null;
  if (passwordPlain) {
    const h = await hashPassword(passwordPlain);
    password_hash = h.hash; password_salt = h.salt; password_iter = h.iter;
  }
  const existing = await env.DB.prepare('SELECT id, password_hash FROM users WHERE id = ?').bind(user.id).first();
  if (existing) {
    if (!passwordPlain) {
      await env.DB.prepare(
        `UPDATE users SET email=?, phone=?, name=?, roles=?, status=?, profile=?, updated_at=? WHERE id=?`,
      ).bind(user.email || null, user.phone || null, user.name || '', JSON.stringify(user.roles || []), user.status || 'active', JSON.stringify(profile), t, user.id).run();
    } else {
      await env.DB.prepare(
        `UPDATE users SET email=?, phone=?, name=?, password_hash=?, password_salt=?, password_iter=?, roles=?, status=?, profile=?, updated_at=? WHERE id=?`,
      ).bind(user.email || null, user.phone || null, user.name || '', password_hash, password_salt, password_iter, JSON.stringify(user.roles || []), user.status || 'active', JSON.stringify(profile), t, user.id).run();
    }
  } else {
    if (!password_hash && passwordPlain) {
      const h = await hashPassword(passwordPlain);
      password_hash = h.hash; password_salt = h.salt; password_iter = h.iter;
    }
    await env.DB.prepare(
      `INSERT INTO users (id, email, phone, name, password_hash, password_salt, password_iter, roles, status, profile, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(user.id, user.email || null, user.phone || null, user.name || '', password_hash, password_salt, password_iter, JSON.stringify(user.roles || []), user.status || 'active', JSON.stringify(profile), user.createdAt || t, t).run();
  }
}

async function bootstrapIfNeeded(env) {
  const existing = await readState(env);
  if (existing) return existing;
  const state = structuredClone(seed);
  state.currentUserId = null;
  for (const u of state.users || []) {
    await upsertAuthUser(env, u, u.password || 'demo1234');
  }
  return await writeState(env, state);
}

function findUserInState(state, id) {
  return (state.users || []).find((u) => u.id === id) || null;
}

function mergeUserIntoState(state, user) {
  const idx = state.users.findIndex((u) => u.id === user.id);
  const entry = { ...user, password: '' };
  if (idx >= 0) state.users[idx] = { ...state.users[idx], ...entry, password: '' };
  else state.users.push(entry);
  return state;
}

async function bodyJson(req) {
  try { return await req.json(); } catch { return null; }
}

// ---------- Privacy: per-viewer projection and authorized merge ----------
const arr = (v) => (Array.isArray(v) ? v : []);
const clone = (v) => structuredClone(v);
const byId = (list) => new Map(arr(list).map((x) => [x && x.id, x]));
const rolesOf = (row) => { try { return JSON.parse(row.roles || '[]'); } catch { return []; } };
const isAdminRow = (row) => rolesOf(row).includes('admin');

function stripPw(obj) {
  if (Array.isArray(obj)) return obj.map(stripPw);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (/password/i.test(k)) continue;
      out[k] = stripPw(v);
    }
    return out;
  }
  return obj;
}

function publicUserView(u) {
  return { id: u.id, name: u.name || '', email: '', phone: '', telegram: '', wallet: '', inviteCode: '',
    createdAt: u.createdAt, roles: [], status: u.status || 'active' };
}
function privateUserView(u) {
  const { password, ...rest } = u;
  return { ...rest };
}

function viewFor(state, row) {
  const s = stripPw(clone(state));
  const uid = row ? row.id : null;
  const admin = row ? isAdminRow(row) : false;
  const out = { currentUserId: uid, resources: arr(s.resources), users: [], requests: [], usage: [], withdrawals: [],
    referrals: [], notifications: [], favorites: [], agentApplications: [], auditLogs: [] };
  // 站点公开内容（公告、常见问题、规则数字）：对所有访客公开，仅按白名单字段透出
  for (const k of ['announcements', 'faqs', 'faqCategories']) if (Array.isArray(s[k])) out[k] = s[k];
  if (s.rules && typeof s.rules === 'object' && !Array.isArray(s.rules)) out.rules = s.rules;
  if (admin) {
    out.users = arr(s.users).map(privateUserView);
    for (const k of ['requests', 'usage', 'withdrawals', 'referrals', 'notifications', 'agentApplications', 'auditLogs']) out[k] = arr(s[k]);
    out.favorites = arr((s.favoritesByUser || {})[uid]);
    return out;
  }
  out.users = arr(s.users).map((u) => (u.id === uid ? privateUserView(u) : publicUserView(u)));
  if (!uid) return out;
  const referred = new Set(arr(s.users).filter((u) => u.referredBy === uid).map((u) => u.id));
  out.requests = arr(s.requests).filter((r) => r.buyerId === uid || r.supplierId === uid);
  out.usage = arr(s.usage).filter((r) => r.ownerId === uid);
  out.withdrawals = arr(s.withdrawals).filter((r) => r.userId === uid);
  out.referrals = arr(s.referrals).filter((r) => r.referrerId === uid || r.inviteeId === uid || referred.has(r.inviteeId));
  out.notifications = arr(s.notifications).filter((n) => n.userId === uid);
  out.agentApplications = arr(s.agentApplications).filter((a) => a.userId === uid);
  out.auditLogs = arr(s.auditLogs).filter((l) => l.userId === uid);
  out.favorites = arr((s.favoritesByUser || {})[uid] ?? s.favorites);
  return out;
}

const pick = (src, keys) => { const o = {}; for (const k of keys) if (src && k in src) o[k] = src[k]; return o; };
const SELF_PROFILE = ['name', 'email', 'phone', 'telegram', 'wallet', 'twoFactorEnabled', 'resellerMarkup'];

function mergeState(stored, incoming, row) {
  const s = clone(stored);
  const inc = incoming || {};
  const uid = row.id;
  const admin = isAdminRow(row);
  s.favoritesByUser = s.favoritesByUser || {};
  const me = arr(s.users).find((u) => u.id === uid);
  const myRoles = me ? arr(me.roles) : rolesOf(row);

  const incUsers = byId(inc.users);
  if (admin) {
    if (Array.isArray(inc.users)) {
      const incIds = new Set(incUsers.keys());
      s.users = arr(s.users).filter((u) => incIds.has(u.id) || u.id === uid);
    }
    for (const [id, iu] of incUsers) {
      if (!id) continue;
      const i = s.users.findIndex((u) => u.id === id);
      const clean = { ...iu }; delete clean.password;
      if (i >= 0) s.users[i] = { ...s.users[i], ...clean, id, password: '' };
      else s.users.push({ ...clean, id, password: '' });
    }
  } else if (me) {
    const iu = incUsers.get(uid);
    if (iu) {
      Object.assign(me, pick(iu, SELF_PROFILE));
      const want = new Set(arr(iu.roles).filter((r) => r === 'supplier' || r === 'demander'));
      const kept = arr(me.roles).filter((r) => r !== 'supplier' && r !== 'demander');
      me.roles = [...kept, ...want];
      if (me.roles.length === 0) me.roles = ['demander'];
      if (iu.agentStatus === 'pending' && me.agentStatus !== 'approved') me.agentStatus = 'pending';
    }
  }

  const isPlatformOwnedRes = (r) =>
    r && r.source === 'platform' && (r.ownerId === 'platform' || !r.ownerId);
  if (Array.isArray(inc.resources)) {
    const incRes = byId(inc.resources);
    if (admin) {
      s.resources = inc.resources.map((r) => ({ ...r }));
    } else {
      const supplier = myRoles.includes('supplier');
      // 非管理员不得删改平台自有或他人资源；只能管理自己上架的
      s.resources = arr(s.resources).filter((r) => !(r.ownerId === uid && !incRes.has(r.id)));
      for (const ir of inc.resources) {
        if (!ir || !ir.id) continue;
        if (isPlatformOwnedRes(ir)) continue; // 忽略伪造的平台自有写入
        const i = s.resources.findIndex((r) => r.id === ir.id);
        if (i >= 0) {
          if (isPlatformOwnedRes(s.resources[i])) continue;
          if (s.resources[i].ownerId === uid && supplier) {
            const cur = s.resources[i];
            // 供给方自己的上架来源固定为平台；来源标签/链接沿用已存值，不能借编辑改成外部来源。
            // 同步目录里挂在该账号名下的 paofu / apikey 记录保留其同步来源与标签。
            const synced = cur.source === 'paofu' || cur.source === 'apikey';
            s.resources[i] = {
              ...ir,
              id: ir.id,
              ownerId: uid,
              source: synced ? cur.source : 'platform',
              sourceLabel: synced ? cur.sourceLabel : (cur.sourceLabel || '平台自营 · 供给方上架'),
              sourceUrl: synced ? cur.sourceUrl : (cur.sourceUrl ?? ''),
            };
          }
        } else if (supplier && ir.ownerId === uid) {
          // 供给方新建的上架来源一律为平台
          s.resources.unshift({
            ...ir,
            ownerId: uid,
            source: 'platform',
            sourceLabel: '平台自营 · 供给方上架',
            sourceUrl: '',
          });
        }
      }
    }
  }

  if (Array.isArray(inc.requests)) {
    if (admin) {
      s.requests = inc.requests.map((r) => ({ ...r }));
    } else {
      const resIds = new Set(arr(s.resources).map((r) => r.id));
      for (const ir of inc.requests) {
        const i = s.requests.findIndex((r) => r.id === ir.id);
        if (i < 0) {
          if (ir.buyerId === uid) s.requests.unshift({ ...ir, buyerId: uid, status: 'pending' });
        } else {
          const cur = s.requests[i];
          if (cur.supplierId === uid && cur.status === 'pending' && ['confirmed', 'rejected', 'completed'].includes(ir.status)) {
            s.requests[i] = { ...cur, status: ir.status, updatedAt: ir.updatedAt || new Date().toISOString() };
          }
        }
      }
      s.requests = s.requests.filter((r) => resIds.has(r.resourceId) || r.supplierId !== uid);
    }
  }

  if (Array.isArray(inc.withdrawals)) {
    const incW = byId(inc.withdrawals);
    for (const iw of inc.withdrawals) {
      const i = s.withdrawals.findIndex((w) => w.id === iw.id);
      if (i < 0) {
        if (admin || iw.userId === uid) s.withdrawals.unshift(admin ? { ...iw } : { ...iw, userId: uid, status: 'processing', processedAt: undefined });
      } else if (admin) {
        s.withdrawals[i] = { ...s.withdrawals[i], ...pick(iw, ['status', 'processedAt', 'reference']) };
      }
    }
    if (admin) s.withdrawals = s.withdrawals.filter((w) => incW.has(w.id));
  }

  if (Array.isArray(inc.agentApplications)) {
    for (const ia of inc.agentApplications) {
      const i = s.agentApplications.findIndex((a) => a.id === ia.id);
      if (i < 0) {
        if (admin || ia.userId === uid) s.agentApplications.unshift(admin ? { ...ia } : { ...ia, userId: uid, status: 'pending' });
      } else if (admin) {
        s.agentApplications[i] = { ...s.agentApplications[i], ...pick(ia, ['status']) };
      }
    }
  }

  if (Array.isArray(inc.notifications)) {
    const incN = byId(inc.notifications);
    for (const n of inc.notifications) {
      const i = s.notifications.findIndex((x) => x.id === n.id);
      if (i < 0) {
        if (n && n.id && typeof n.userId === 'string') s.notifications.unshift({ ...n });
      } else if (s.notifications[i].userId === uid || admin) {
        s.notifications[i] = { ...s.notifications[i], read: !!n.read };
      }
    }
    if (!admin) s.notifications = s.notifications.filter((n) => n.userId !== uid || incN.has(n.id));
  }

  if (Array.isArray(inc.auditLogs)) {
    const known = new Set(arr(s.auditLogs).map((l) => l.id));
    const fresh = inc.auditLogs.filter((l) => l && l.id && !known.has(l.id));
    for (const l of fresh.reverse()) s.auditLogs.unshift(admin ? { ...l } : { ...l, userId: uid });
    s.auditLogs = s.auditLogs.slice(0, 1000);
  }

  if (admin) {
    if (Array.isArray(inc.usage)) s.usage = inc.usage;
    if (Array.isArray(inc.referrals)) s.referrals = inc.referrals;
  }

  if (Array.isArray(inc.favorites)) s.favoritesByUser[uid] = inc.favorites.filter((f) => typeof f === 'string');

  for (const u of arr(s.users)) u.password = '';
  s.currentUserId = null;
  return s;
}

export async function onRequest(context) {
  const { request: req, env } = context;
  if (!env.DB) return err(500, 'db_missing');
  await ensureSchema(env);
  await bootstrapIfNeeded(env);

  const url = new URL(req.url);
  let path = url.pathname.replace(/^\/api/, '') || '/';
  if (!path.startsWith('/')) path = '/' + path;
  const method = req.method.toUpperCase();

  // Health
  if (path === '/health' && method === 'GET') {
    return json({ ok: true, google: SOCIAL_LOGIN_ENABLED && googleOn(env), x: SOCIAL_LOGIN_ENABLED && xOn(env) });
  }

  if (path === '/auth/config' && method === 'GET') {
    return json({ google: SOCIAL_LOGIN_ENABLED && googleOn(env), x: SOCIAL_LOGIN_ENABLED && xOn(env) });
  }

  // Me
  if (path === '/auth/me' && method === 'GET') {
    const row = await getSessionUser(env, req);
    if (!row) return json({ user: null });
    return json(stripPw({ user: publicUser(row) }));
  }

  // Logout
  if (path === '/auth/logout' && method === 'POST') {
    const cookie = await destroySession(env, req);
    return json({ ok: true }, 200, { 'set-cookie': cookie });
  }

  // Password login
  if (path === '/auth/login' && method === 'POST') {
    const body = await bodyJson(req);
    const account = String(body?.account || '').trim();
    const password = String(body?.password || '');
    if (!account || !password) return err(400, 'invalid');
    const row = await env.DB.prepare(
      `SELECT * FROM users WHERE lower(email) = lower(?) OR phone = ? LIMIT 1`,
    ).bind(account, account).first();
    if (!row || !row.password_hash) return err(401, 'bad_credentials');
    if (row.status === 'disabled') return err(403, 'disabled');
    const h = await hashPassword(password, row.password_salt, row.password_iter || 100000);
    if (!safeEqual(h.hash, row.password_hash)) return err(401, 'bad_credentials');
    const sess = await createSession(env, row.id, req);
    return json(stripPw({ ok: true, user: publicUser(row) }), 200, { 'set-cookie': sess.cookie });
  }

  // Register
  if (path === '/auth/register' && method === 'POST') {
    const body = await bodyJson(req);
    const email = String(body?.email || '').trim().toLowerCase();
    const phone = String(body?.phone || '').trim();
    const password = String(body?.password || '');
    const name = String(body?.name || '').trim() || (email ? email.split('@')[0] : '用户');
    const roles = Array.isArray(body?.roles) ? body.roles.filter((r) => r === 'supplier' || r === 'demander') : ['demander'];
    if (roles.length === 0) roles.push('demander');
    if ((!email && !phone) || password.length < 6) return err(400, 'invalid');
    if (email) {
      const exists = await env.DB.prepare('SELECT id FROM users WHERE lower(email)=lower(?)').bind(email).first();
      if (exists) return err(409, 'email_taken');
    }
    const id = 'u_' + randomToken(8);
    const t = new Date().toISOString();
    const user = {
      id, name, email, phone, password: '', telegram: '', wallet: '',
      inviteCode: (name || 'USER').slice(0, 4).toUpperCase() + Math.floor(Math.random() * 9000 + 1000),
      createdAt: t, roles, status: 'active', agentStatus: 'none',
    };
    await upsertAuthUser(env, user, password);
    const state = (await readState(env)) || stripPasswords(structuredClone(seed));
    mergeUserIntoState(state, user);
    await writeState(env, state);
    const sess = await createSession(env, id, req);
    const row = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    return json(stripPw({ ok: true, user: publicUser(row) }), 200, { 'set-cookie': sess.cookie });
  }

  // ---- Google OAuth ----
  if (path === '/auth/google/start' && method === 'GET') {
    if (!SOCIAL_LOGIN_ENABLED || !googleOn(env)) return err(404, 'google_not_configured');
    const mode = url.searchParams.get('mode') === 'register' ? 'register' : 'login';
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = await sha256(verifier);
    await env.DB.prepare(
      'INSERT INTO oauth_pending (state, provider, verifier, mode, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(state, 'google', verifier, mode, now()).run();
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: ORIGIN + '/api/auth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      access_type: 'online',
      prompt: 'select_account',
    });
    return redirectTo('https://accounts.google.com/o/oauth2/v2/auth?' + q);
  }

  if (path === '/auth/google/callback' && method === 'GET') {
    const back = (code) => redirectTo(ORIGIN + '/login?oauth_err=' + encodeURIComponent(code));
    if (!SOCIAL_LOGIN_ENABLED || !googleOn(env)) return back('google_not_configured');
    const st = url.searchParams.get('state') || '';
    const pending = await env.DB.prepare('SELECT * FROM oauth_pending WHERE state=? AND provider=?')
      .bind(st, 'google').first();
    await env.DB.prepare('DELETE FROM oauth_pending WHERE state=?').bind(st).run();
    if (!pending) return back('google_failed');
    if (url.searchParams.get('error') || !url.searchParams.get('code')) return back('google_cancelled');
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        code: url.searchParams.get('code'),
        grant_type: 'authorization_code',
        redirect_uri: ORIGIN + '/api/auth/google/callback',
        code_verifier: pending.verifier,
      }),
    });
    if (!tokenRes.ok) return back('google_failed');
    const tokens = await tokenRes.json();
    const uiRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { authorization: 'Bearer ' + tokens.access_token },
    });
    if (!uiRes.ok) return back('google_failed');
    const info = await uiRes.json();
    if (!info.email || info.email_verified === false) return back('google_unverified');
    const sub = String(info.sub || '');
    const email = String(info.email || '').toLowerCase();
    let row = await env.DB.prepare('SELECT * FROM users WHERE google_sub=?').bind(sub).first();
    if (!row) row = await env.DB.prepare('SELECT * FROM users WHERE lower(email)=lower(?)').bind(email).first();
    const t = new Date().toISOString();
    if (!row) {
      const id = 'u_' + randomToken(8);
      const user = {
        id,
        name: info.name || email.split('@')[0],
        email,
        phone: '',
        password: '',
        telegram: '',
        wallet: '',
        inviteCode: 'G' + Math.floor(Math.random() * 900000 + 100000),
        createdAt: t,
        roles: ['demander'],
        status: 'active',
      };
      await upsertAuthUser(env, user, null);
      await env.DB.prepare('UPDATE users SET google_sub=?, updated_at=? WHERE id=?').bind(sub, t, id).run();
      const state = (await readState(env)) || stripPasswords(structuredClone(seed));
      mergeUserIntoState(state, user);
      state.currentUserId = id;
      await writeState(env, state);
      row = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    } else {
      await env.DB.prepare('UPDATE users SET google_sub=COALESCE(google_sub, ?), email=COALESCE(email, ?), updated_at=? WHERE id=?')
        .bind(sub, email, t, row.id).run();
      row = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(row.id).first();
      const state = await readState(env);
      if (state) {
        await writeState(env, state);
      }
    }
    const sess = await createSession(env, row.id, req);
    return redirectTo(ORIGIN + '/account', [sess.cookie]);
  }

  // ---- X OAuth ----
  if (path === '/auth/x/start' && method === 'GET') {
    if (!SOCIAL_LOGIN_ENABLED || !xOn(env)) return err(404, 'x_not_configured');
    const mode = url.searchParams.get('mode') === 'register' ? 'register' : 'login';
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = await sha256(verifier);
    await env.DB.prepare(
      'INSERT INTO oauth_pending (state, provider, verifier, mode, created_at) VALUES (?, ?, ?, ?, ?)',
    ).bind(state, 'x', verifier, mode, now()).run();
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: env.X_CLIENT_ID,
      redirect_uri: ORIGIN + '/api/auth/x/callback',
      scope: 'users.read tweet.read offline.access',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    });
    return redirectTo('https://x.com/i/oauth2/authorize?' + q);
  }

  if (path === '/auth/x/callback' && method === 'GET') {
    const back = (code) => redirectTo(ORIGIN + '/login?oauth_err=' + encodeURIComponent(code));
    if (!SOCIAL_LOGIN_ENABLED || !xOn(env)) return back('x_not_configured');
    const st = url.searchParams.get('state') || '';
    const pending = await env.DB.prepare('SELECT * FROM oauth_pending WHERE state=? AND provider=?')
      .bind(st, 'x').first();
    await env.DB.prepare('DELETE FROM oauth_pending WHERE state=?').bind(st).run();
    if (!pending) return back('x_failed');
    if (url.searchParams.get('error') || !url.searchParams.get('code')) return back('x_cancelled');
    const basic = 'Basic ' + btoa(`${encodeURIComponent(env.X_CLIENT_ID)}:${encodeURIComponent(env.X_CLIENT_SECRET)}`);
    const tokenRes = await fetch('https://api.x.com/2/oauth2/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: basic },
      body: new URLSearchParams({
        code: url.searchParams.get('code'),
        grant_type: 'authorization_code',
        redirect_uri: ORIGIN + '/api/auth/x/callback',
        code_verifier: pending.verifier,
      }),
    });
    if (!tokenRes.ok) return back('x_failed');
    const tokens = await tokenRes.json();
    const uiRes = await fetch('https://api.x.com/2/users/me?user.fields=profile_image_url,name,username', {
      headers: { authorization: 'Bearer ' + tokens.access_token },
    });
    if (!uiRes.ok) return back('x_failed');
    const payload = await uiRes.json();
    const xUser = payload.data || {};
    const sub = String(xUser.id || '');
    const username = String(xUser.username || '');
    if (!sub) return back('x_failed');
    let row = await env.DB.prepare('SELECT * FROM users WHERE x_sub=?').bind(sub).first();
    const t = new Date().toISOString();
    if (!row) {
      const id = 'u_' + randomToken(8);
      const email = `x-${sub}@users.invalid`;
      const user = {
        id,
        name: xUser.name || username || 'X User',
        email,
        phone: '',
        password: '',
        telegram: '',
        wallet: '',
        inviteCode: 'X' + Math.floor(Math.random() * 900000 + 100000),
        createdAt: t,
        roles: ['demander'],
        status: 'active',
      };
      await upsertAuthUser(env, user, null);
      await env.DB.prepare('UPDATE users SET x_sub=?, x_username=?, updated_at=? WHERE id=?')
        .bind(sub, username, t, id).run();
      const state = (await readState(env)) || stripPasswords(structuredClone(seed));
      mergeUserIntoState(state, user);
      state.currentUserId = id;
      await writeState(env, state);
      row = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
    } else {
      await env.DB.prepare('UPDATE users SET x_username=?, updated_at=? WHERE id=?').bind(username, t, row.id).run();
      const state = await readState(env);
      if (state) { state.currentUserId = row.id; await writeState(env, state); }
    }
    const sess = await createSession(env, row.id, req);
    return redirectTo(ORIGIN + '/account', [sess.cookie]);
  }

  // Admin: refresh paofu/apikey catalog from seed without touching platform-owned or supplier listings
  if (path === '/admin/sync-external' && method === 'POST') {
    const row = await getSessionUser(env, req);
    if (!row) return err(401, 'auth_required');
    if (!isAdminRow(row)) return err(403, 'admin_required');
    const state = await readState(env);
    if (!state) return err(500, 'state_missing');
    const catalog = arr(seed.resources).filter((r) => r && (r.source === 'paofu' || r.source === 'apikey'));
    const kept = arr(state.resources).filter((r) => !(r && (r.source === 'paofu' || r.source === 'apikey')));
    const existingExt = new Map(
      arr(state.resources)
        .filter((r) => r && (r.source === 'paofu' || r.source === 'apikey'))
        .map((r) => [r.id, r]),
    );
    const mergedExt = catalog.map((item) => {
      const prev = existingExt.get(item.id);
      if (!prev) return { ...item };
      return {
        ...item,
        status: prev.status,
        views: prev.views ?? item.views,
        favoriteCount: prev.favoriteCount ?? item.favoriteCount,
        ownerId: prev.ownerId ?? item.ownerId,
        ownerName: prev.ownerName ?? item.ownerName,
      };
    });
    state.resources = [...kept, ...mergedExt];
    const logs = arr(state.auditLogs);
    logs.unshift({
      id: 'log_' + Date.now().toString(36),
      userId: row.id,
      userName: row.name || '',
      action: '同步外部目录',
      detail: '刷新 ' + catalog.length + ' 条 paofu/apikey 数据，平台自有未改动',
      createdAt: new Date().toISOString(),
    });
    state.auditLogs = logs.slice(0, 1000);
    await writeState(env, state);
    return json(stripPw({
      ok: true,
      synced: catalog.length,
      keptPlatformOrSupplier: kept.length,
      state: viewFor(state, row),
    }));
  }

  // State
  if (path === '/state' && method === 'GET') {
    const state = await readState(env);
    const row = await getSessionUser(env, req);
    return json(stripPw({ state: state ? viewFor(state, row) : null, user: publicUser(row) }));
  }

  if (path === '/state' && method === 'PUT') {
    const row = await getSessionUser(env, req);
    if (!row) return err(401, 'auth_required');
    const body = await bodyJson(req);
    if (!body || !body.state || typeof body.state !== 'object') return err(400, 'invalid');
    const stored = await readState(env);
    const merged = mergeState(stored, body.state, row);
    if (isAdminRow(row)) {
      const before = byId(stored.users);
      const afterIds = new Set(arr(merged.users).map((u) => u.id));
      for (const u of arr(merged.users)) {
        const b = before.get(u.id);
        if (!b || JSON.stringify(stripPw(b)) !== JSON.stringify(stripPw(u))) await upsertAuthUser(env, u, null);
      }
      for (const b of arr(stored.users)) {
        if (!afterIds.has(b.id)) {
          await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(b.id).run();
          await env.DB.prepare('DELETE FROM users WHERE id=?').bind(b.id).run();
        }
      }
    } else {
      const me = findUserInState(merged, row.id);
      if (me) await upsertAuthUser(env, me, null);
    }
    await writeState(env, merged);
    return json(stripPw({ ok: true, state: viewFor(merged, row) }));
  }

  return err(404, 'not_found');
}
