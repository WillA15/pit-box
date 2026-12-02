import { describe, it, expect, vi } from 'vitest';
import { createAuthStore, AuthError } from '../../src/lib/authStore.js';
import { createBookmarkStore } from '../../src/lib/bookmarkStore.js';
import { safeNext } from '../../src/lib/useAuth.js';

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

describe('authStore (Google sign-in)', () => {
  const google = (profile = { id: '1001', name: 'Lando' }) => vi.fn(async (token) => {
    if (token !== 'good-token') throw new AuthError("Google couldn't confirm that sign-in.");
    return profile;
  });

  it('signs in with a checked Google token, remembers it, and logs out', async () => {
    const storage = memoryStorage();
    const onAccount = vi.fn();
    const verify = google();
    const auth = createAuthStore(storage, onAccount, { verify });
    const fn = vi.fn();
    auth.subscribe(fn);
    expect(auth.get()).toBe(null);
    await expect(auth.signInWithGoogle('good-token')).resolves.toEqual({ id: '1001', name: 'Lando' });
    expect(verify).toHaveBeenCalledWith('good-token');
    expect(createAuthStore(storage).get()).toEqual({ id: '1001', name: 'Lando' });
    await auth.logOut();
    expect(auth.get()).toBe(null);
    expect(fn).toHaveBeenCalledTimes(2);
    // Follows are keyed by the Google account ID, not the name.
    expect(onAccount.mock.calls.map((c) => c[0])).toEqual([null, '1001', null]);
    // The token itself is never stored.
    expect([...storage.m.values()].join()).not.toContain('good-token');
  });

  it('stays logged out when Google does not confirm the sign-in', async () => {
    const auth = createAuthStore(memoryStorage(), () => {}, { verify: google() });
    await expect(auth.signInWithGoogle('forged')).rejects.toThrow(/couldn't confirm/);
    await expect(auth.signInWithGoogle('')).rejects.toThrow(/cancelled/);
    const odd = createAuthStore(memoryStorage(), () => {}, { verify: async () => ({ name: 'no id' }) });
    await expect(odd.signInWithGoogle('good-token')).rejects.toBeInstanceOf(AuthError);
    expect(auth.get()).toBe(null);
  });

  it('clears the old username/password preview accounts', () => {
    const storage = memoryStorage();
    storage.setItem('pitbox.session.v1', JSON.stringify({ username: 'old' }));
    storage.setItem('pitbox.accounts.v1', JSON.stringify(['old']));
    const auth = createAuthStore(storage);
    expect(auth.get()).toBe(null);
    expect(storage.getItem('pitbox.session.v1')).toBe(null);
    expect(storage.getItem('pitbox.accounts.v1')).toBe(null);
  });

  it('survives corrupt or missing storage', async () => {
    const broken = { getItem: () => '{oops', setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    const auth = createAuthStore(broken, () => {}, { verify: google() });
    expect(auth.get()).toBe(null);
    await expect(auth.signInWithGoogle('good-token')).resolves.toEqual({ id: '1001', name: 'Lando' });
    expect(createAuthStore(null).get()).toBe(null);
  });
});

describe('bookmarks per account', () => {
  it('a new account takes over the guest follows; each account keeps its own', () => {
    const storage = memoryStorage();
    const bm = createBookmarkStore(storage);
    bm.toggle('drivers', 'norris');
    bm.switchAccount('Alice');
    expect(bm.get().drivers).toEqual(['norris']);
    bm.toggle('teams', 'ferrari');
    bm.switchAccount(null);
    expect(bm.get()).toEqual({ drivers: [], teams: [] });
    bm.switchAccount('bob');
    expect(bm.get()).toEqual({ drivers: [], teams: [] });
    bm.toggle('drivers', 'hamilton');
    bm.switchAccount('alice');
    expect(bm.get()).toEqual({ drivers: ['norris'], teams: ['ferrari'] });
    expect(createBookmarkStore(storage).get()).toEqual({ drivers: [], teams: [] });
  });
});

describe('safeNext', () => {
  it('only allows paths on this site', () => {
    expect(safeNext('/tracks')).toBe('/tracks');
    expect(safeNext('//evil.example')).toBe('/pit-wall');
    expect(safeNext('https://evil.example')).toBe('/pit-wall');
    expect(safeNext(null)).toBe('/pit-wall');
  });
});
