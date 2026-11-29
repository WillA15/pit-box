// Followed drivers/teams, kept in localStorage: one list for a guest and one per account.
// The same interface (get / has / toggle / subscribe) can later be backed by a real server.
const KEY = 'pitbox.bookmarks.v1';
const EMPTY = Object.freeze({ drivers: [], teams: [] });

export function createBookmarkStore(storage) {
  const listeners = new Set();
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

  return {
    get: () => state,
    has: (kind, id) => state[kind].includes(id),
    toggle(kind, id) {
      const list = state[kind];
      write({ ...state, [kind]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
    },
    clear: () => write(EMPTY),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /**
     * Switch to an account's follows (or back to the guest's with null). The first time an
     * account is used it takes over whatever the guest had followed on this device.
     */
    switchAccount(username) {
      const next = username ? `${KEY}:${username.toLowerCase()}` : KEY;
      if (next === key) return;
      let fresh = false;
      try { fresh = next !== KEY && storage?.getItem(next) == null; } catch { /* blocked storage */ }
      const guest = read(KEY);
      key = next;
      if (fresh) {
        write(guest);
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

let safeStorage = null;
try { safeStorage = typeof window !== 'undefined' ? window.localStorage : null; } catch { safeStorage = null; }

export const bookmarks = createBookmarkStore(safeStorage);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key && bookmarks.owns(e.key)) bookmarks.refresh(); });
}
