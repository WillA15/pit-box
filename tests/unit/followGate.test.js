import { describe, it, expect } from 'vitest';
import { createAuthStore } from '../../src/lib/authStore.js';
import { createBookmarkStore } from '../../src/lib/bookmarkStore.js';
import { createFollowGate } from '../../src/lib/followGate.js';

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};

function setup(now = () => 1000) {
  const local = memoryStorage();
  const bookmarks = createBookmarkStore(local);
  const auth = createAuthStore(local, (id) => bookmarks.switchAccount(id), { verify: async () => ({ id: '1001', name: 'Fan' }) });
  const gate = createFollowGate({ auth, bookmarks, storage: memoryStorage(), now });
  return { auth, bookmarks, gate };
}

describe('followGate', () => {
  it('logged out: opens the prompt instead of following', () => {
    const { gate, bookmarks } = setup();
    expect(gate.toggle('drivers', 'norris', 'Lando Norris')).toBe(false);
    expect(gate.get()).toEqual({ kind: 'drivers', id: 'norris', label: 'Lando Norris' });
    expect(bookmarks.has('drivers', 'norris')).toBe(false);
    gate.close();
    expect(gate.get()).toBe(null);
  });

  it('logged in: follows and unfollows straight away', async () => {
    const { gate, auth, bookmarks } = setup();
    await auth.signInWithGoogle('token');
    expect(gate.toggle('teams', 'ferrari', 'Ferrari')).toBe(true);
    expect(bookmarks.has('teams', 'ferrari')).toBe(true);
    gate.toggle('teams', 'ferrari', 'Ferrari');
    expect(bookmarks.has('teams', 'ferrari')).toBe(false);
    expect(gate.get()).toBe(null);
  });

  it('saves the clicked driver after logging in from the prompt', async () => {
    const { gate, auth, bookmarks } = setup();
    gate.toggle('drivers', 'norris', 'Lando Norris');
    gate.remember();
    gate.close();
    await auth.signInWithGoogle('token');
    expect(bookmarks.has('drivers', 'norris')).toBe(true);
  });

  it('never un-follows something already saved on the account', async () => {
    const { gate, auth, bookmarks } = setup();
    await auth.signInWithGoogle('token');
    gate.toggle('drivers', 'norris', 'Lando Norris');
    await auth.logOut();
    gate.toggle('drivers', 'norris', 'Lando Norris');
    gate.remember();
    await auth.signInWithGoogle('token');
    expect(bookmarks.has('drivers', 'norris')).toBe(true);
  });

  it('forgets a follow that was asked for too long ago, or dismissed with Not now', async () => {
    let t = 0;
    const { gate, auth, bookmarks } = setup(() => t);
    gate.toggle('drivers', 'norris', 'Lando Norris');
    gate.remember();
    gate.close();
    t = 31 * 60 * 1000;
    gate.toggle('teams', 'ferrari', 'Ferrari');
    gate.close(); // Not now: nothing remembered
    await auth.signInWithGoogle('token');
    expect(bookmarks.has('drivers', 'norris')).toBe(false);
    expect(bookmarks.has('teams', 'ferrari')).toBe(false);
  });
});

describe('followGate after a redirect sign-in', () => {
  it('saves the follow that was clicked before leaving for Google', async () => {
    const local = memoryStorage();
    const session = memoryStorage();
    const bookmarks = createBookmarkStore(local);
    const before = createFollowGate({ auth: createAuthStore(local, (id) => bookmarks.switchAccount(id)), bookmarks, storage: session, now: () => 1000 });
    before.toggle('drivers', 'norris', 'Lando Norris');
    before.remember();
    // Back from Google: the account is already saved when the page loads.
    local.setItem('pitbox.session.v2', JSON.stringify({ id: '1001', name: 'Fan' }));
    const bm = createBookmarkStore(local);
    createFollowGate({ auth: createAuthStore(local, (id) => bm.switchAccount(id)), bookmarks: bm, storage: session, now: () => 2000 });
    expect(bm.has('drivers', 'norris')).toBe(true);
  });
});
