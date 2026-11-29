// Accounts, UI-only for now: there is no server yet, so this stands in for one on this device.
// It keeps the signed-in username and the list of usernames that have signed up in
// localStorage. Passwords are checked for shape but never stored or compared. Swap logIn /
// signUp / logOut for real API calls later; they already return Promises like a server would.
import { bookmarks } from './bookmarkStore.js';

const SESSION_KEY = 'pitbox.session.v1';
const ACCOUNTS_KEY = 'pitbox.accounts.v1';

export const USERNAME_RULE = '3–20 letters, numbers, dots, dashes or underscores';
export const PASSWORD_MIN = 8;
const USERNAME_RE = /^[a-z0-9._-]{3,20}$/i;

export class AuthError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field; // 'username' | 'password' | undefined
  }
}

export function createAuthStore(storage, onAccount = () => {}) {
  const listeners = new Set();
  const readJson = (k, fallback) => {
    try { return JSON.parse(storage?.getItem(k) ?? 'null') ?? fallback; } catch { return fallback; }
  };
  const writeJson = (k, v) => {
    try { if (v == null) storage?.removeItem?.(k); else storage?.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
  };
  const readUser = () => {
    const s = readJson(SESSION_KEY, null);
    return typeof s?.username === 'string' ? s.username : null;
  };
  const accounts = () => {
    const list = readJson(ACCOUNTS_KEY, []);
    return Array.isArray(list) ? list : [];
  };
  const known = (name) => accounts().some((a) => a.toLowerCase() === name.toLowerCase());

  let user = readUser();
  onAccount(user);

  const set = (next) => {
    user = next;
    writeJson(SESSION_KEY, next ? { username: next } : null);
    onAccount(next);
    listeners.forEach((fn) => fn());
  };

  function check(username, password, { creating }) {
    const name = username.trim();
    if (!name) throw new AuthError('Enter your username.', 'username');
    if (creating && !USERNAME_RE.test(name)) throw new AuthError(`Usernames are ${USERNAME_RULE}.`, 'username');
    if (!password) throw new AuthError('Enter your password.', 'password');
    if (creating && password.length < PASSWORD_MIN) throw new AuthError(`Use at least ${PASSWORD_MIN} characters.`, 'password');
    return name;
  }

  return {
    get: () => user,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async logIn(username, password) {
      const name = check(username, password, { creating: false });
      if (!known(name)) throw new AuthError('No account with that username. Sign up to create one.', 'username');
      set(accounts().find((a) => a.toLowerCase() === name.toLowerCase()));
      return user;
    },
    async signUp(username, password) {
      const name = check(username, password, { creating: true });
      if (known(name)) throw new AuthError('That username is taken. Log in instead?', 'username');
      writeJson(ACCOUNTS_KEY, [...accounts(), name]);
      set(name);
      return user;
    },
    async logOut() {
      set(null);
    },
    /** Re-read storage (another tab logged in or out). */
    refresh() {
      const next = readUser();
      if (next !== user) { user = next; onAccount(next); listeners.forEach((fn) => fn()); }
    },
  };
}

const safeStorage = (() => {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
})();

export const auth = createAuthStore(safeStorage, (name) => bookmarks.switchAccount(name));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === SESSION_KEY) auth.refresh(); });
}
