import { PREVIEW_PASSWORD, USER_IDS } from './seed';
import { db, deleteWhere, insertRow, latency, sleep, uuid } from './store';
import type { AnyRow } from './types';

export type PreviewRole = 'admin' | 'member' | 'guest';

const ROLE_USER_IDS: Record<Exclude<PreviewRole, 'guest'>, string> = {
  admin: USER_IDS.malit,
  member: USER_IDS.ana,
};
const ROLE_STORAGE_KEY = 'tambayan-preview-role';
const SESSION_TTL_SECONDS = 3600;

type AuthEvent = 'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT' | 'USER_UPDATED';
interface PreviewSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at: number;
  token_type: 'bearer';
  user: AnyRow | null;
}
type AuthListener = (event: AuthEvent, session: PreviewSession | null) => void;
type TokenRecord = { userId: string; refreshToken: string; expiresAt: number };
type Current = { userId: string; accessToken: string };

const tokens = new Map<string, TokenRecord>();
const passwords = new Map<string, string>(db.profiles.map((profile): [string, string] => [profile.id, PREVIEW_PASSWORD]));
const userMeta = new Map<string, AnyRow>();
const listeners = new Map<number, AuthListener>();
let listenerSeq = 0;
let current: Current | null = null;

function isRole(value: string | null): value is PreviewRole {
  return value === 'admin' || value === 'member' || value === 'guest';
}

function resolveRole(): PreviewRole {
  if (typeof window === 'undefined') return 'admin';
  const fromUrl = new URLSearchParams(window.location.search).get('as');
  if (isRole(fromUrl)) {
    window.sessionStorage.setItem(ROLE_STORAGE_KEY, fromUrl);
    return fromUrl;
  }
  const stored = window.sessionStorage.getItem(ROLE_STORAGE_KEY);
  return isRole(stored) ? stored : 'admin';
}

function mintSession(userId: string): { accessToken: string; refreshToken: string } {
  const accessToken = `tok-${uuid()}`;
  const refreshToken = `ref-${uuid()}`;
  tokens.set(accessToken, {
    userId,
    refreshToken,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  });
  return { accessToken, refreshToken };
}

function buildUser(userId: string) {
  const profile = db.profiles.find(row => row.id === userId);
  if (!profile) return null;
  return {
    id: profile.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: profile.email,
    email_confirmed_at: profile.updated_at,
    phone: '',
    created_at: profile.updated_at,
    updated_at: profile.updated_at,
    last_sign_in_at: profile.updated_at,
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { username: profile.username, ...userMeta.get(userId) },
    identities: [
      {
        id: profile.id,
        user_id: profile.id,
        provider: 'email',
        identity_data: { sub: profile.id, email: profile.email },
      },
    ],
  };
}

function buildSession(accessToken: string): PreviewSession | null {
  const record = tokens.get(accessToken);
  if (!record) return null;
  return {
    access_token: accessToken,
    refresh_token: record.refreshToken,
    expires_in: SESSION_TTL_SECONDS,
    expires_at: record.expiresAt,
    token_type: 'bearer' as const,
    user: buildUser(record.userId),
  };
}

function currentSession() {
  return current ? buildSession(current.accessToken) : null;
}

function notify(event: AuthEvent): void {
  for (const listener of [...listeners.values()]) {
    setTimeout(() => listener(event, currentSession()), 0);
  }
}

function setCurrent(userId: string, accessToken: string): void {
  current = { userId, accessToken };
  notify('SIGNED_IN');
}

const findByEmail = (email: string) =>
  db.profiles.find(profile => profile.email.toLowerCase() === email.trim().toLowerCase());

const authError = (message: string, status: number) => ({ message, status, name: 'AuthApiError' });

const startRole = resolveRole();
if (startRole !== 'guest') {
  const startUserId = ROLE_USER_IDS[startRole];
  current = { userId: startUserId, accessToken: mintSession(startUserId).accessToken };
}

export function currentUserId(): string | null {
  return current?.userId ?? null;
}

export const auth = {
  async getSession() {
    await sleep(latency());
    return { data: { session: currentSession() }, error: null };
  },

  async getUser() {
    await sleep(latency());
    if (!current) return { data: { user: null }, error: authError('Auth session missing!', 400) };
    return { data: { user: buildUser(current.userId) }, error: null };
  },

  onAuthStateChange(callback: AuthListener) {
    const id = ++listenerSeq;
    listeners.set(id, callback);
    setTimeout(() => {
      if (listeners.has(id)) callback('INITIAL_SESSION', currentSession());
    }, 0);
    return {
      data: {
        subscription: {
          id: String(id),
          callback,
          unsubscribe: () => {
            listeners.delete(id);
          },
        },
      },
    };
  },

  async signInWithPassword({ email, password }: { email: string; password: string }) {
    await sleep(latency());
    const profile = findByEmail(email);
    if (!profile || passwords.get(profile.id) !== password) {
      return { data: { user: null, session: null }, error: authError('Invalid login credentials', 400) };
    }
    setCurrent(profile.id, mintSession(profile.id).accessToken);
    return { data: { user: buildUser(profile.id), session: currentSession() }, error: null };
  },

  async signUp({ email, password, options }: { email: string; password: string; options?: { data?: AnyRow } }) {
    await sleep(latency());
    if (findByEmail(email)) {
      return { data: { user: null, session: null }, error: authError('User already registered', 400) };
    }
    const id = uuid();
    const requested = options?.data?.username;
    const username = typeof requested === 'string' && requested ? requested : `pending_${id.replace(/-/g, '')}`;
    if (db.profiles.some(profile => profile.username === username)) {
      return { data: { user: null, session: null }, error: authError('Database error saving new user', 500) };
    }
    insertRow('profiles', { id, username, email, is_admin: false, avatar_url: null });
    passwords.set(id, password);
    userMeta.set(id, { ...options?.data, username });
    setCurrent(id, mintSession(id).accessToken);
    return { data: { user: buildUser(id), session: currentSession() }, error: null };
  },

  async signInWithOAuth({ provider }: { provider: string }) {
    await sleep(latency());
    return {
      data: { provider, url: null },
      error: authError('GitHub sign-in is unavailable in the design preview.', 400),
    };
  },

  async setSession({ access_token, refresh_token }: { access_token: string; refresh_token: string }) {
    await sleep(latency());
    const record = tokens.get(access_token);
    if (!record || record.refreshToken !== refresh_token) {
      return { data: { user: null, session: null }, error: authError('Invalid Refresh Token', 400) };
    }
    setCurrent(record.userId, access_token);
    return { data: { user: buildUser(record.userId), session: currentSession() }, error: null };
  },

  async signOut() {
    await sleep(latency());
    current = null;
    notify('SIGNED_OUT');
    return { error: null };
  },

  async updateUser({ data, password }: { data?: AnyRow; password?: string }) {
    await sleep(latency());
    if (!current) return { data: { user: null }, error: authError('Auth session missing!', 400) };
    const { userId } = current;
    if (password) passwords.set(userId, password);
    if (data) userMeta.set(userId, { ...userMeta.get(userId), ...data });
    notify('USER_UPDATED');
    return { data: { user: buildUser(userId) }, error: null };
  },
};

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

/** Serves the two server routes the client calls (sign-in, admin delete). Returns null for anything else. */
export async function handleAuxFetch(url: string, init?: RequestInit): Promise<Response | null> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const { pathname } = new URL(url, 'http://preview.local');

  if (method === 'POST' && pathname === '/api/auth/sign-in') {
    await sleep(latency());
    const body = JSON.parse(String(init?.body ?? '{}')) as { identifier?: string; password?: string };
    const identifier = (body.identifier ?? '').trim().toLowerCase();
    const profile = db.profiles.find(
      row => row.username.toLowerCase() === identifier || row.email.toLowerCase() === identifier,
    );
    if (!profile || passwords.get(profile.id) !== body.password) {
      return json({ error: 'Invalid login credentials' }, 401);
    }
    const { accessToken, refreshToken } = mintSession(profile.id);
    return json({ session: { access_token: accessToken, refresh_token: refreshToken } }, 200);
  }

  const deleteMatch = /^\/api\/admin\/users\/([^/]+)$/.exec(pathname);
  if (method === 'DELETE' && deleteMatch) {
    await sleep(latency());
    const bearer = /^Bearer (.+)$/.exec(new Headers(init?.headers).get('authorization') ?? '')?.[1];
    const requesterId = bearer ? tokens.get(bearer)?.userId : current?.userId;
    if (!db.profiles.some(profile => profile.id === requesterId && profile.is_admin)) {
      return json({ error: 'Not authorized' }, 403);
    }
    const targetId = decodeURIComponent(deleteMatch[1]);
    if (!db.profiles.some(profile => profile.id === targetId)) return json({ error: 'User not found' }, 404);
    deleteWhere('profiles', row => row.id === targetId);
    passwords.delete(targetId);
    userMeta.delete(targetId);
    for (const [token, record] of tokens) {
      if (record.userId === targetId) tokens.delete(token);
    }
    if (current?.userId === targetId) {
      current = null;
      notify('SIGNED_OUT');
    }
    return json({ success: true }, 200);
  }

  return null;
}
