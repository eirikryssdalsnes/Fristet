// Kallene til Supabase: innlogging, og lesing og skriving av poster.
// Ingen lagring her. Økten sendes inn, og nye økter returneres.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const TIMEOUT_MS = 20000;

/** status er HTTP-koden, eller 0 når serveren ikke kunne nås. */
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function call(path, { method = 'GET', token, body, headers = {} } = {}) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(SUPABASE_URL + path, {
      method,
      cache: 'no-store',
      signal: abort.signal,
      headers: {
        apikey: SUPABASE_KEY,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers
      },
      body: body && JSON.stringify(body)
    });
    const text = await response.text();
    if (!response.ok) throw new ApiError(response.status, text.slice(0, 200));
    return text ? JSON.parse(text) : null;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, String(err));
  } finally {
    clearTimeout(timer);
  }
}

function toSession(answer) {
  return {
    accessToken: answer.access_token,
    refreshToken: answer.refresh_token,
    expiresAt: Date.now() + answer.expires_in * 1000,
    userId: answer.user.id,
    email: answer.user.email
  };
}

export async function signIn(email, password) {
  return toSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
}

export async function refresh(session) {
  return toSession(await call('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST', body: { refresh_token: session.refreshToken }
  }));
}

/** Avslutter økten på denne enheten. Andre enheter forblir innlogget. */
export function signOut(session) {
  return call('/auth/v1/logout?scope=local', { method: 'POST', token: session.accessToken });
}

/** Poster med høyere løpenummer enn rev, i rekkefølge. */
export function fetchAfter(token, rev, limit) {
  return call(`/rest/v1/records?select=store,data,rev&rev=gt.${rev}&order=rev.asc&limit=${limit}`, { token });
}

/** Lagrer poster. Har databasen en nyere utgave av en post, beholder den sin egen. */
export function push(token, changes) {
  return call('/rest/v1/records?on_conflict=user_id,store,id', {
    method: 'POST',
    token,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: changes.map(({ store, record }) => ({ store, id: record.id, data: record, updated_at: record.updatedAt }))
  });
}
