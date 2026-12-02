import { useSyncExternalStore } from 'react';
import { auth } from './authStore.js';

/** The signed-in account's first name (or null), the account itself, plus the actions. */
export function useAuth() {
  const account = useSyncExternalStore(auth.subscribe, auth.get, auth.get);
  return { user: account?.name ?? null, account, signInWithGoogle: auth.signInWithGoogle, logOut: auth.logOut };
}

/** Only same-site paths, so ?next= can't send someone off to another site. */
export function safeNext(next, fallback = '/pit-wall') {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
