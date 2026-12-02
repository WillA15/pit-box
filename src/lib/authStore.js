// Accounts: Google Sign-In only. Google's button hands the page a signed ID token; /api/auth
// checks it with Google and answers with the account's ID, first name and (when the site has a
// follows store) a session token, kept in localStorage. followSync uses the session to keep
// follows the same on every device; without one they stay in this browser (see bookmarkStore).
import { bookmarks } from './bookmarkStore.js';

const SESSION_KEY = 'pitbox.session.v2';
// Left over from the old username/password preview; cleared on load.
const OLD_KEYS = ['pitbox.session.v1', 'pitbox.accounts.v1'];

export class AuthError extends Error {}

/** Ask our API to check the Google ID token. Resolves with { id, name }. */
export async function verifyWithServer(credential) {
  let res;
  try {
    res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
  } catch {
    throw new AuthError("Couldn't reach Pit Box to finish signing in. Check your connection and try again.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new AuthError(
      body.error === 'not_configured'
        ? "Google sign-in isn't set up on this copy of Pit Box yet."
        : "Google couldn't confirm that sign-in. Please try again.",
    );
  }
  return body;
}

const isProfile = (p) => typeof p?.id === 'string' && p.id && typeof p.name === 'string';
const pick = (p) => (typeof p.session === 'string' && p.session ? { id: p.id, name: p.name, session: p.session } : { id: p.id, name: p.name });

/** Tell the server to end a session (best effort: signing out here works either way). */
function endSessionOnServer(session) {
  if (!session || typeof fetch === 'undefined') return;
  fetch('/api/logout', { method: 'POST', headers: { authorization: `Bearer ${session}` }, keepalive: true }).catch(() => {});
}

export function createAuthStore(storage, onAccount = () => {}, { verify = verifyWithServer, endSession = endSessionOnServer } = {}) {
  const listeners = new Set();
  const read = () => {
    try {
      const s = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null');
      return isProfile(s) ? pick(s) : null;
    } catch { return null; }
  };
  const write = (v) => {
    try { if (v == null) storage?.removeItem?.(SESSION_KEY); else storage?.setItem(SESSION_KEY, JSON.stringify(v)); } catch { /* storage blocked */ }
  };
  try { OLD_KEYS.forEach((k) => storage?.removeItem?.(k)); } catch { /* storage blocked */ }

  let user = read();
  onAccount(user?.id ?? null);

  const set = (next) => {
    user = next;
    write(next);
    onAccount(next?.id ?? null);
    listeners.forEach((fn) => fn());
  };

  return {
    /** { id, name, session? } of the signed-in Google account, or null. */
    get: () => user,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Finish a Google sign-in with the ID token from Google's button. */
    async signInWithGoogle(credential) {
      if (!credential) throw new AuthError('Google sign-in was cancelled.');
      const profile = await verify(credential);
      if (!isProfile(profile)) throw new AuthError("Google couldn't confirm that sign-in. Please try again.");
      set(pick(profile));
      return user;
    },
    async logOut() {
      // Stop Google from signing the same account straight back in.
      try { globalThis.google?.accounts?.id?.disableAutoSelect(); } catch { /* script not loaded */ }
      endSession(user?.session);
      set(null);
    },
    /** Re-read storage (another tab logged in or out). */
    refresh() {
      const next = read();
      if (next?.id !== user?.id || next?.session !== user?.session) { user = next; onAccount(next?.id ?? null); listeners.forEach((fn) => fn()); }
    },
    /** The server no longer knows this session (it expired or was signed out elsewhere). */
    dropSession() {
      if (!user?.session) return;
      set({ id: user.id, name: user.name });
    },
  };
}

const safeStorage = (() => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
})();

export const auth = createAuthStore(safeStorage, (id) => bookmarks.switchAccount(id));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === SESSION_KEY) auth.refresh(); });
}
