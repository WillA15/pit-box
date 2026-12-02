import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import follows from '../../api/follows.js';
import logout from '../../api/logout.js';
import auth from '../../api/auth.js';
import { createSession, validFollows } from '../../api/_store.js';

// A pretend Upstash REST endpoint (a Map), plus Google's tokeninfo for /api/auth.
let db;
function stubNetwork() {
  db = new Map();
  vi.stubGlobal('fetch', vi.fn(async (url, init) => {
    if (String(url).startsWith('https://oauth2.googleapis.com/tokeninfo')) {
      return { ok: true, json: async () => ({ aud: 'client-123', iss: 'accounts.google.com', exp: String(Date.now() / 1000 + 600), sub: '1001', given_name: 'Lando' }) };
    }
    expect(url).toBe('https://store.example');
    expect(init.headers.authorization).toBe('Bearer store-token');
    const [cmd, key, value] = JSON.parse(init.body);
    const result = cmd === 'SET' ? (db.set(key, value), 'OK') : cmd === 'GET' ? db.get(key) ?? null : (db.delete(key), 1);
    return { ok: true, json: async () => ({ result }) };
  }));
}

const call = async (handler, { method = 'GET', body, token } = {}) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b ? JSON.parse(b) : undefined; } };
  await handler({ method, body, headers: token ? { authorization: `Bearer ${token}` } : {} }, res);
  return res;
};

beforeEach(() => {
  vi.stubEnv('KV_REST_API_URL', 'https://store.example');
  vi.stubEnv('KV_REST_API_TOKEN', 'store-token');
  vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
  stubNetwork();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('/api/follows', () => {
  it('saves and returns an account\'s follows with its session', async () => {
    const token = await createSession('1001');
    expect((await call(follows, { token })).body).toEqual({ drivers: [], teams: [], empty: true });
    const put = await call(follows, { method: 'PUT', token, body: { drivers: ['norris', 'norris', 'piastri'], teams: ['mclaren'] } });
    expect(put.statusCode).toBe(200);
    const got = await call(follows, { token });
    expect(got.body).toEqual({ drivers: ['norris', 'piastri'], teams: ['mclaren'] });
    expect(got.headers['cache-control']).toBe('no-store');
    // Only a hash of the session token is stored.
    expect([...db.keys()].join()).not.toContain(token);
  });

  it('refuses requests without a valid session, and bad lists', async () => {
    expect((await call(follows)).statusCode).toBe(401);
    expect((await call(follows, { token: 'x'.repeat(43) })).statusCode).toBe(401);
    const token = await createSession('1001');
    expect((await call(follows, { method: 'PUT', token, body: { drivers: 'norris', teams: [] } })).statusCode).toBe(400);
    expect((await call(follows, { method: 'PUT', token, body: { drivers: Array.from({ length: 61 }, (_, i) => `d${i}`), teams: [] } })).statusCode).toBe(400);
    expect((await call(follows, { method: 'DELETE', token })).statusCode).toBe(405);
  });

  it('logging out ends the session', async () => {
    const token = await createSession('1001');
    expect((await call(logout, { method: 'POST', token })).statusCode).toBe(204);
    expect((await call(follows, { token })).statusCode).toBe(401);
  });

  it('says so when no store is set up', async () => {
    vi.stubEnv('KV_REST_API_URL', '');
    expect((await call(follows, { token: 'whatever-token-123456789' })).statusCode).toBe(503);
  });

  it('only keeps plain ids', () => {
    expect(validFollows({ drivers: ['max_verstappen', '<b>', 7], teams: ['red_bull'] })).toEqual({ drivers: ['max_verstappen'], teams: ['red_bull'] });
    expect(validFollows({ drivers: [] })).toBe(null);
  });
});

describe('/api/auth with a store', () => {
  it('starts a session that /api/follows accepts', async () => {
    const res = await call(auth, { method: 'POST', body: { credential: 'tok' } });
    expect(res.body).toMatchObject({ id: '1001', name: 'Lando' });
    expect(typeof res.body.session).toBe('string');
    expect((await call(follows, { token: res.body.session })).statusCode).toBe(200);
  });
});
