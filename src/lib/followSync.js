// Keeps a signed-in account's follows the same on every device, through /api/follows.
// The browser's copy (bookmarkStore) stays the one the page reads, so it works instantly and
// offline; this module copies edits up to the server and the server's list down.
//   - Signing in on a device: what's here and what's on the account are combined.
//   - Opening the site (or coming back to the tab): the account's list replaces this one,
//     unless there are edits here the server hasn't got yet; then those are sent up instead.
//   - Each follow / unfollow is sent up a moment later.
import { auth as defaultAuth } from './authStore.js';
import { bookmarks as defaultBookmarks } from './bookmarkStore.js';

const DIRTY = 'pitbox.followSync.unsent'; // per account: edits made here that the server hasn't confirmed
const REFRESH_AFTER = 30 * 1000;

const merge = (a, b) => ({
  drivers: [...new Set([...a.drivers, ...b.drivers])],
  teams: [...new Set([...a.teams, ...b.teams])],
});
const sameList = (a, b) => a.drivers.join() === b.drivers.join() && a.teams.join() === b.teams.join();

/**
 * status: 'off' (signed out), 'local' (signed in, but the site has no follows store), 'syncing',
 * 'synced', 'error' (couldn't reach the server; tries again on the next change), 'signed_out'
 * (the server ended the session) or 'needs_signin' (signed in from before sync existed, so this
 * device has no session). Signing in again turns sync back on in the last two cases.
 */
export function createFollowSync({ auth, bookmarks, storage, fetcher = (...a) => fetch(...a), delay = 400, now = Date.now }) {
  const listeners = new Set();
  let status = 'off';
  let account = null; // { id, session } while syncing
  let timer = null;
  let edits = 0;
  let lastPull = 0;
  let storeCheck = null; // does the site have a follows store? (asked once, without a session)

  const setStatus = (s) => { if (s !== status) { status = s; listeners.forEach((fn) => fn()); } };
  const dirtyKey = (id) => `${DIRTY}:${id}`;
  const isDirty = (id) => { try { return storage?.getItem(dirtyKey(id)) === '1'; } catch { return false; } };
  const setDirty = (id, on) => { try { if (on) storage?.setItem(dirtyKey(id), '1'); else storage?.removeItem?.(dirtyKey(id)); } catch { /* blocked storage */ } };

  async function api(method, body) {
    const res = await fetcher('/api/follows', {
      method,
      headers: { authorization: `Bearer ${account.session}`, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) throw Object.assign(new Error('signed_out'), { signedOut: true });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function failed(err, me) {
    if (account !== me) return;
    if (err.signedOut) {
      account = null;
      setStatus('signed_out');
      auth.dropSession();
      return;
    }
    setStatus('error');
  }

  async function push() {
    clearTimeout(timer);
    const me = account;
    if (!me) return;
    const sent = bookmarks.get();
    const editsAtSend = edits;
    setStatus('syncing');
    try {
      await api('PUT', { drivers: sent.drivers, teams: sent.teams });
      if (account !== me) return;
      if (edits === editsAtSend) setDirty(me.id, false);
      setStatus('synced');
    } catch (err) {
      failed(err, me);
    }
  }

  async function pull(mode) {
    const me = account;
    if (!me) return;
    const editsBefore = edits;
    lastPull = now();
    setStatus('syncing');
    try {
      const server = await api('GET');
      if (account !== me) return;
      const here = bookmarks.get();
      if (mode === 'signin') {
        const both = merge(server, here);
        bookmarks.replace(both);
        if (!sameList(both, server)) { setDirty(me.id, true); await push(); return; }
      } else if (isDirty(me.id) || edits !== editsBefore) {
        await push();
        return;
      } else {
        bookmarks.replace(server);
      }
      setStatus('synced');
    } catch (err) {
      failed(err, me);
    }
  }

  bookmarks.onEdit(() => {
    edits += 1;
    if (!account) return;
    setDirty(account.id, true);
    clearTimeout(timer);
    timer = setTimeout(push, delay);
  });

  function onAuth(initial) {
    const user = auth.get();
    const next = user?.session ? { id: user.id, session: user.session } : null;
    if (next && account && next.id === account.id && next.session === account.session) return;
    clearTimeout(timer);
    account = next;
    if (!account) {
      if (!user) { setStatus('off'); return; }
      if (status === 'signed_out') return;
      setStatus('local');
      checkStore(user.id);
      return;
    }
    pull(initial ? 'load' : 'signin');
  }
  // Signed in without a session: if the site does sync (it answers 401, not 503), this sign-in is
  // from before sync existed, so ask the person to sign in again instead of quietly staying local.
  function checkStore(id) {
    storeCheck ??= Promise.resolve()
      .then(() => fetcher('/api/follows', { method: 'GET', headers: {} }))
      .then((res) => res.status === 401, () => false);
    storeCheck.then((ready) => {
      if (ready && !account && status === 'local' && auth.get()?.id === id) setStatus('needs_signin');
    });
  }

  auth.subscribe(() => onAuth(false));
  onAuth(true);

  return {
    get: () => status,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Fetch the account's latest list (e.g. coming back to the tab), at most every 30 seconds. */
    refresh({ force = false } = {}) {
      if (account && (force || now() - lastPull > REFRESH_AFTER)) return pull('load');
      return Promise.resolve();
    },
    /** Try again after an error. */
    retry: () => (isDirty(account?.id) ? push() : pull('load')),
  };
}

const safeStorage = (() => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
})();

export const followSync = createFollowSync({ auth: defaultAuth, bookmarks: defaultBookmarks, storage: safeStorage });

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') followSync.refresh();
  });
  window.addEventListener('online', () => { if (followSync.get() === 'error') followSync.retry(); });
}
