const JSON_HEADERS = { 'content-type': 'application/json' };

async function parse(res: Response) {
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export type AuthConfig = { google: boolean; x: boolean };

export async function fetchAuthConfig(): Promise<AuthConfig> {
  try {
    const res = await fetch('/api/auth/config', { credentials: 'include' });
    const body = await res.json();
    return { google: !!body.google, x: !!body.x };
  } catch {
    return { google: false, x: false };
  }
}

export async function fetchMe() {
  const { ok, data } = await parse(await fetch('/api/auth/me', { credentials: 'include' }));
  return ok ? data.user ?? null : null;
}

export async function fetchState() {
  const { ok, data } = await parse(await fetch('/api/state', { credentials: 'include' }));
  if (!ok) return null;
  return data as { state: any; user: any };
}

export async function putState(state: unknown, passwordPlain?: string) {
  return parse(
    await fetch('/api/state', {
      method: 'PUT',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ state, passwordPlain }),
    }),
  );
}

export async function apiLogin(account: string, password: string) {
  return parse(
    await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify({ account, password }),
    }),
  );
}

export async function apiRegister(input: Record<string, unknown>) {
  return parse(
    await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: JSON_HEADERS,
      body: JSON.stringify(input),
    }),
  );
}

export async function apiLogout() {
  return parse(await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }));
}

export function oauthStartUrl(provider: 'google' | 'x', mode: 'login' | 'register' = 'login') {
  return `/api/auth/${provider}/start?mode=${mode}`;
}
