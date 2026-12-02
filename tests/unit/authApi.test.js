import { describe, it, expect, vi, afterEach } from 'vitest';
import handler from '../../api/auth.js';

const call = async (body, { method = 'POST' } = {}) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
  await handler({ method, body }, res);
  return res;
};
const tokeninfo = (info, ok = true) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok, json: async () => info })));
const good = { aud: 'client-123', iss: 'https://accounts.google.com', exp: String(Math.floor(Date.now() / 1000) + 600), sub: '1001', given_name: 'Lando', email: 'x@example.com' };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('/api/auth', () => {
  it('returns only the account ID and first name for a valid token, never cached', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
    tokeninfo(good);
    const res = await call({ credential: 'tok' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ id: '1001', name: 'Lando' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('rejects tokens for another site, expired ones, and ones Google refuses', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
    tokeninfo({ ...good, aud: 'someone-else' });
    expect((await call({ credential: 'tok' })).statusCode).toBe(401);
    tokeninfo({ ...good, exp: '1000' });
    expect((await call({ credential: 'tok' })).statusCode).toBe(401);
    tokeninfo({ ...good, iss: 'evil.example' });
    expect((await call({ credential: 'tok' })).statusCode).toBe(401);
    tokeninfo({}, false);
    expect((await call({ credential: 'tok' })).statusCode).toBe(401);
  });

  it('needs a POST with a token, and a configured client ID', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
    expect((await call({}, { method: 'GET' })).statusCode).toBe(405);
    expect((await call({})).statusCode).toBe(400);
    vi.stubEnv('GOOGLE_CLIENT_ID', '');
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    const res = await call({ credential: 'tok' });
    expect(res.statusCode).toBe(503);
    expect(res.body.error).toBe('not_configured');
  });
});
