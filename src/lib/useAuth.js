import { useSyncExternalStore } from 'react';
import { auth } from './authStore.js';
import { followSync } from './followSync.js';

/** The signed-in account's first name (or null), the account itself, plus the actions. */
export function useAuth() {
  const account = useSyncExternalStore(auth.subscribe, auth.get, auth.get);
  return { user: account?.name ?? null, account, signInWithGoogle: auth.signInWithGoogle, logOut: auth.logOut };
}

/** Follow sync status for the signed-in account (see followSync). */
export function useFollowSync() {
  const status = useSyncExternalStore(followSync.subscribe, followSync.get, followSync.get);
  return { status, retry: followSync.retry };
}

/** Only same-site paths, so ?next= can't send someone off to another site. */
export function safeNext(next, fallback = '/pit-wall') {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
