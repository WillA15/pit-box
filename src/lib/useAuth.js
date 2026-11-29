import { useSyncExternalStore } from 'react';
import { auth } from './authStore.js';

/** The signed-in username (or null), plus the actions. */
export function useAuth() {
  const user = useSyncExternalStore(auth.subscribe, auth.get, auth.get);
  return { user, logIn: auth.logIn, signUp: auth.signUp, logOut: auth.logOut };
}

/** Only same-site paths, so ?next= can't send someone off to another site. */
export function safeNext(next, fallback = '/pit-wall') {
  return typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
