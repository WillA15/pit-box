// Following needs an account. A star or follow chip clicked while logged out opens the log-in
// prompt instead, and remembers what was clicked so it can be saved once the person is in.
import { auth as defaultAuth } from './authStore.js';
import { bookmarks as defaultBookmarks } from './bookmarkStore.js';

const PENDING_KEY = 'pitbox.pendingFollow.v1';
const PENDING_TTL = 30 * 60 * 1000; // a follow asked for half an hour ago is no longer wanted

export function createFollowGate({ auth, bookmarks, storage, now = Date.now }) {
  const listeners = new Set();
  let prompt = null; // { kind, id, label } while the log-in prompt is open
  const emit = () => listeners.forEach((fn) => fn());

  const readPending = () => {
    try {
      const p = JSON.parse(storage?.getItem(PENDING_KEY) ?? 'null');
      return p && typeof p.kind === 'string' && typeof p.id === 'string' && now() - p.at < PENDING_TTL ? p : null;
    } catch { return null; }
  };
  const writePending = (p) => {
    try { if (p) storage?.setItem(PENDING_KEY, JSON.stringify(p)); else storage?.removeItem?.(PENDING_KEY); } catch { /* blocked storage */ }
  };

  /** Logged in now: follow whatever was clicked before (without un-following it if it's already there). */
  function onAuthChange() {
    if (!auth.get()) return;
    const p = prompt ?? readPending();
    writePending(null);
    if (p && (p.kind === 'drivers' || p.kind === 'teams') && !bookmarks.has(p.kind, p.id)) bookmarks.toggle(p.kind, p.id);
    if (prompt) { prompt = null; emit(); }
  }
  auth.subscribe(onAuthChange);
  // Already logged in when the page loads (a redirect sign-in): save what was clicked before.
  onAuthChange();

  return {
    get: () => prompt,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Follow/unfollow when logged in (returns true); otherwise open the prompt (returns false). */
    toggle(kind, id, label) {
      if (auth.get()) {
        bookmarks.toggle(kind, id);
        return true;
      }
      prompt = { kind, id, label };
      emit();
      return false;
    },
    /** The person chose Log in: keep the follow for after they're in (it's on another page). */
    remember() {
      if (prompt) writePending({ ...prompt, at: now() });
    },
    close() {
      if (!prompt) return;
      prompt = null;
      emit();
    },
  };
}

function sessionStore() {
  try { return typeof window !== 'undefined' ? window.sessionStorage : null; } catch { return null; }
}

export const followGate = createFollowGate({ auth: defaultAuth, bookmarks: defaultBookmarks, storage: sessionStore() });
