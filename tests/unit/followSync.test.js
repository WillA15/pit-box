import { describe, it, expect, vi } from 'vitest';
import { createAuthStore } from '../../src/lib/authStore.js';
import { createBookmarkStore } from '../../src/lib/bookmarkStore.js';
import { createFollowSync } from '../../src/lib/followSync.js';

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

// A pretend /api/follows that keeps one account's list, and can be told to fail.
function fakeServer(start = { drivers: [], teams: [] }) {
  const server = { list: start, down: false, signedOut: false, puts: 0 };
  server.fetcher = vi.fn(async (url, { method, headers, body }) => {
    expect(url).toBe('/api/follows');
    expect(headers.authorization).toBe('Bearer sess-1');
    if (server.down) throw new TypeError('offline');
    if (server.signedOut) return { ok: false, status: 401, json: async () => ({ error: 'signed_out' }) };
    if (method === 'PUT') { server.list = JSON.parse(body); server.puts += 1; }
    return { ok: true, status: 200, json: async () => server.list };
  });
  return server;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup({ server, signedIn = false, local = memoryStorage() } = {}) {
  if (signedIn) local.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Fan', session: 'sess-1' }));
  const bookmarks = createBookmarkStore(local);
  const auth = createAuthStore(local, (id) => bookmarks.switchAccount(id), {
    verify: async () => ({ id: '1001', name: 'Fan', session: 'sess-1' }),
    endSession: vi.fn(),
  });
  const sync = createFollowSync({ auth, bookmarks, storage: local, fetcher: server.fetcher, delay: 0 });
  return { auth, bookmarks, sync, local };
}

describe('followSync', () => {
  it('signing in combines this device with the account and sends the result up', async () => {
    const server = fakeServer({ drivers: ['norris'], teams: [] });
    const { auth, bookmarks, sync } = setup({ server });
    bookmarks.toggle('drivers', 'hamilton'); // followed as a guest on this device
    expect(sync.get()).toBe('off');
    await auth.signInWithGoogle('token');
    await flush(); await flush();
    expect(bookmarks.get()).toEqual({ drivers: ['norris', 'hamilton'], teams: [] });
    expect(server.list).toEqual({ drivers: ['norris', 'hamilton'], teams: [] });
    expect(sync.get()).toBe('synced');
  });

  it("opening the site on another device shows the account's list", async () => {
    const server = fakeServer({ drivers: ['verstappen'], teams: ['ferrari'] });
    const { bookmarks, sync } = setup({ server, signedIn: true });
    await flush();
    expect(bookmarks.get()).toEqual({ drivers: ['verstappen'], teams: ['ferrari'] });
    expect(server.puts).toBe(0);
    expect(sync.get()).toBe('synced');
  });

  it('follows and unfollows go up to the account', async () => {
    const server = fakeServer({ drivers: ['norris'], teams: [] });
    const { bookmarks } = setup({ server, signedIn: true });
    await flush();
    bookmarks.toggle('drivers', 'norris');
    bookmarks.toggle('teams', 'mclaren');
    await new Promise((r) => setTimeout(r, 5));
    expect(server.list).toEqual({ drivers: [], teams: ['mclaren'] });
    expect(server.puts).toBe(1); // quick edits are sent together
  });

  it('keeps edits made while offline and sends them instead of overwriting them', async () => {
    const server = fakeServer({ drivers: ['norris'], teams: [] });
    const local = memoryStorage();
    const first = setup({ server, signedIn: true, local });
    await flush();
    server.down = true;
    first.bookmarks.toggle('drivers', 'piastri');
    await new Promise((r) => setTimeout(r, 5));
    expect(first.sync.get()).toBe('error');
    // Later, back online: the page is opened again.
    server.down = false;
    const again = setup({ server, local });
    await flush(); await flush();
    expect(again.bookmarks.get().drivers).toEqual(['norris', 'piastri']);
    expect(server.list.drivers).toEqual(['norris', 'piastri']);
  });

  it('a session the server no longer knows turns sync off but keeps you logged in', async () => {
    const server = fakeServer();
    server.signedOut = true;
    const { auth, sync } = setup({ server, signedIn: true });
    await flush();
    expect(sync.get()).toBe('signed_out');
    expect(auth.get()).toEqual({ id: '1001', name: 'Fan' });
  });

  it('signed in without a session (no store on the site): follows stay local', async () => {
    const fetcher = vi.fn(async () => ({ ok: false, status: 503, json: async () => ({ error: 'not_configured' }) }));
    const local = memoryStorage();
    local.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Fan' }));
    const { sync, bookmarks } = setup({ server: { fetcher }, local });
    bookmarks.toggle('drivers', 'norris');
    await flush(); await flush();
    expect(sync.get()).toBe('local');
    expect(fetcher).toHaveBeenCalledTimes(1); // only the one check, never a PUT
  });

  it('signed in from before sync existed: asks to sign in again, and that turns sync on', async () => {
    const server = fakeServer({ drivers: ['verstappen'], teams: [] });
    const inner = server.fetcher;
    server.fetcher = vi.fn(async (url, opts) => (opts.headers.authorization
      ? inner(url, opts)
      : { ok: false, status: 401, json: async () => ({ error: 'signed_out' }) }));
    const local = memoryStorage();
    local.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Fan' }));
    const { auth, bookmarks, sync } = setup({ server, local });
    bookmarks.toggle('drivers', 'norris');
    await flush(); await flush();
    expect(sync.get()).toBe('needs_signin');
    await auth.signInWithGoogle('token');
    await flush(); await flush();
    expect(sync.get()).toBe('synced');
    expect(server.list).toEqual({ drivers: ['verstappen', 'norris'], teams: [] });
  });

  it('logging out ends the session on the server', async () => {
    const server = fakeServer();
    const local = memoryStorage();
    local.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Fan', session: 'sess-1' }));
    const endSession = vi.fn();
    const bookmarks = createBookmarkStore(local);
    const auth = createAuthStore(local, (id) => bookmarks.switchAccount(id), { endSession });
    const sync = createFollowSync({ auth, bookmarks, storage: local, fetcher: server.fetcher, delay: 0 });
    await flush();
    await auth.logOut();
    expect(endSession).toHaveBeenCalledWith('sess-1');
    expect(sync.get()).toBe('off');
  });
});
