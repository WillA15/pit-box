import { describe, it, expect, vi } from 'vitest';
import { createAuthStore } from '../../src/lib/authStore.js';
import { createBookmarkStore } from '../../src/lib/bookmarkStore.js';
import { safeNext } from '../../src/lib/useAuth.js';

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

describe('authStore', () => {
  it('signs up, logs out and logs back in (any case), notifying listeners', async () => {
    const storage = memoryStorage();
    const onAccount = vi.fn();
    const auth = createAuthStore(storage, onAccount);
    const fn = vi.fn();
    auth.subscribe(fn);
    expect(auth.get()).toBe(null);
    await expect(auth.signUp(' Pit_Fan ', 'password1')).resolves.toBe('Pit_Fan');
    expect(createAuthStore(storage).get()).toBe('Pit_Fan');
    await auth.logOut();
    expect(auth.get()).toBe(null);
    await auth.logIn('pit_fan', 'anything');
    expect(auth.get()).toBe('Pit_Fan');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onAccount.mock.calls.map((c) => c[0])).toEqual([null, 'Pit_Fan', null, 'Pit_Fan']);
    // Passwords are never stored.
    expect([...storage.m.values()].join()).not.toContain('password1');
  });

  it('explains what is wrong, naming the field', async () => {
    const auth = createAuthStore(memoryStorage());
    await expect(auth.logIn('', 'x')).rejects.toMatchObject({ field: 'username' });
    await expect(auth.logIn('ghost', 'x')).rejects.toMatchObject({ field: 'username', message: expect.stringMatching(/No account/) });
    await expect(auth.signUp('ab', 'password1')).rejects.toMatchObject({ field: 'username' });
    await expect(auth.signUp('has space', 'password1')).rejects.toMatchObject({ field: 'username' });
    await expect(auth.signUp('racer', 'short')).rejects.toMatchObject({ field: 'password' });
    await auth.signUp('racer', 'password1');
    await expect(auth.signUp('RACER', 'password1')).rejects.toMatchObject({ message: expect.stringMatching(/taken/) });
    await expect(auth.logIn('racer', '')).rejects.toMatchObject({ field: 'password' });
  });

  it('survives corrupt or missing storage', async () => {
    const broken = { getItem: () => '{oops', setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    const auth = createAuthStore(broken);
    expect(auth.get()).toBe(null);
    await expect(auth.signUp('racer', 'password1')).resolves.toBe('racer');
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
