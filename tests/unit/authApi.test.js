import { describe, it, expect, vi, afterEach } from 'vitest';
import handler from '../../api/auth.js';

const call = async (body, { method = 'POST', headers = {} } = {}) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.raw = b; try { this.body = JSON.parse(b); } catch { /* html */ } } };
  await handler({ method, body, headers }, res);
  return res;
};
// Google's redirect sign-in: a form post with a CSRF value that must match the cookie.
const formPost = (body, cookie) => call(body, { headers: { 'content-type': 'application/x-www-form-urlencoded', cookie } });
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

  it('redirect sign-in (Safari): saves the account in the browser and goes back', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
    tokeninfo({ ...good, given_name: '</script><b>' });
    const res = await formPost({ credential: 'tok', g_csrf_token: 'abc' }, 'other=1; g_csrf_token=abc');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.raw).toContain("localStorage.setItem('pitbox.session.v2'");
    expect(res.raw).toContain('1001');
    expect(res.raw).toContain('location.replace(n)');
    // A name can't break out of the script.
    expect(res.raw).not.toContain('</script><b>');
  });

  it('redirect sign-in refuses a missing or mismatched CSRF value, and bad tokens go back to log in', async () => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client-123');
    tokeninfo(good);
    const forged = await formPost({ credential: 'tok', g_csrf_token: 'abc' }, 'g_csrf_token=xyz');
    expect(forged.statusCode).toBe(400);
    expect(forged.raw).toContain('/login?error=google');
    expect(forged.raw).not.toContain('localStorage.setItem');
    expect((await formPost({ credential: 'tok', g_csrf_token: 'abc' })).statusCode).toBe(400);
    tokeninfo({ ...good, aud: 'someone-else' });
    const wrong = await formPost({ credential: 'tok', g_csrf_token: 'abc' }, 'g_csrf_token=abc');
    expect(wrong.statusCode).toBe(401);
    expect(wrong.raw).toContain('/login?error=google');
  });
});
