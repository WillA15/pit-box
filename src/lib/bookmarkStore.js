// Followed drivers/teams, kept in localStorage: one list for a guest and one per account.
// For a signed-in account, followSync keeps the list in step with the server: it listens for
// edits (onEdit) and puts the server's copy in with replace().
const KEY = 'pitbox.bookmarks.v1';
const EMPTY = Object.freeze({ drivers: [], teams: [] });

export function createBookmarkStore(storage) {
  const listeners = new Set();
  const editListeners = new Set();
  let key = KEY; // guest follows; each account gets its own key (see switchAccount)
  let state = read();

  function read(k = key) {
    try {
      const raw = JSON.parse(storage?.getItem(k) ?? 'null');
      if (raw && Array.isArray(raw.drivers) && Array.isArray(raw.teams)) return { drivers: raw.drivers, teams: raw.teams };
    } catch { /* corrupt or blocked storage: start empty */ }
    return EMPTY;
  }
  function write(next) {
    state = next;
    try { storage?.setItem(key, JSON.stringify(next)); } catch { /* storage full or blocked */ }
    listeners.forEach((fn) => fn());
  }
  // A change the person made here (not one that came from the server).
  function edit(next) {
    write(next);
    editListeners.forEach((fn) => fn(state));
  }

  return {
    get: () => state,
    has: (kind, id) => state[kind].includes(id),
    toggle(kind, id) {
      const list = state[kind];
      edit({ ...state, [kind]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
    },
    clear: () => edit(EMPTY),
    /** Put in a list from the server (doesn't count as an edit). */
    replace(next) {
      const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
      if (same(next.drivers, state.drivers) && same(next.teams, state.teams)) return;
      write({ drivers: [...next.drivers], teams: [...next.teams] });
    },
    /** Called with the new list after each follow, unfollow or clear made on this device. */
    onEdit(fn) {
      editListeners.add(fn);
      return () => editListeners.delete(fn);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /**
     * Switch to an account's follows (or back to the guest's with null). Signing in takes over
     * whatever the guest followed on this device, added to the account's own list.
     */
    switchAccount(username) {
      const next = username ? `${KEY}:${username.toLowerCase()}` : KEY;
      if (next === key) return;
      const guest = read(KEY);
      key = next;
      if (next !== KEY && guest.drivers.length + guest.teams.length > 0) {
        const mine = read();
        write({
          drivers: [...new Set([...mine.drivers, ...guest.drivers])],
          teams: [...new Set([...mine.teams, ...guest.teams])],
        });
        try { storage?.removeItem?.(KEY); } catch { /* blocked storage */ }
        return;
      }
      state = read();
      listeners.forEach((fn) => fn());
    },
    owns: (k) => k === KEY || k.startsWith(`${KEY}:`),
    /** Re-read storage (e.g. another tab changed it). */
    refresh() {
      state = read();
      listeners.forEach((fn) => fn());
    },
  };
}

const safeStorage = (() => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
})();

export const bookmarks = createBookmarkStore(safeStorage);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key && bookmarks.owns(e.key)) bookmarks.refresh(); });
}
