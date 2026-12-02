import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../lib/useAuth.js';
import './AuthForm.css';

// From Google Cloud Console (APIs & Services > Credentials > OAuth client ID, "Web application").
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** What signing in with Google shares, shown wherever someone logs in. */
export function PreviewNote({ className = '' }) {
  return (
    <p className={`auth-note ${className}`.trim()}>
      <b>Google accounts only.</b> Pit Box only keeps your first name and an account ID, never your
      email or password, plus the drivers and teams you follow so they show up on every device.
    </p>
  );
}

// Load Google's sign-in script once, the first time a button is shown.
let gisReady = null;
function loadGoogle() {
  gisReady ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) { resolve(window.google); return; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve(window.google);
    s.onerror = () => { gisReady = null; reject(new Error("Google sign-in couldn't load. Check your connection or ad blocker, then try again.")); };
    document.head.append(s);
  });
  return gisReady;
}
// Safari's pop-up blocking can stop Google's sign-in window from opening or reporting back, so
// Safari signs in by going to Google and coming back instead (api/auth.js handles the return).
export function prefersRedirect(ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  return /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg\/|OPR\/|Android/.test(ua);
}
const REDIRECT = prefersRedirect();

// Google calls one callback for the whole page; it goes to whichever button is on screen.
let onCredential = null;
let initialized = false;

/**
 * "Sign in with Google" for the top-bar box and the /login page. Signing in the first time
 * creates the account, so there's no separate sign up. `onDone(name)` runs after a pop-up
 * sign-in; after a redirect sign-in (Safari) the page reloads at `next` (default: this page).
 */
export default function AuthForm({ onDone, next, compact = false, error: startError = null }) {
  const { signInWithGoogle } = useAuth();
  const buttonRef = useRef(null);
  const doneRef = useRef(onDone);
  const [error, setError] = useState(startError);
  const [busy, setBusy] = useState(false);

  useEffect(() => { doneRef.current = onDone; }, [onDone]);

  // Redirect sign-in leaves the page, so remember where to come back to.
  useEffect(() => {
    if (!REDIRECT) return;
    try { sessionStorage.setItem('pitbox.authNext', next ?? window.location.pathname + window.location.search); } catch { /* blocked storage */ }
  }, [next]);

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let live = true;
    const mine = async ({ credential }) => {
      setBusy(true);
      setError(null);
      try {
        const account = await signInWithGoogle(credential);
        doneRef.current?.(account.name);
      } catch (err) {
        if (live) setError(err);
      } finally {
        if (live) setBusy(false);
      }
    };
    onCredential = mine;
    loadGoogle().then(
      (google) => {
        if (!live || !buttonRef.current) return;
        if (!initialized) {
          google.accounts.id.initialize({
            client_id: CLIENT_ID,
            callback: (response) => onCredential?.(response),
            ...(REDIRECT
              ? { ux_mode: 'redirect', login_uri: `${window.location.origin}/api/auth` }
              : { ux_mode: 'popup' }),
            auto_select: false,
            cancel_on_tap_outside: true,
          });
          initialized = true;
        }
        google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: Math.min(400, Math.max(200, buttonRef.current.offsetWidth || 280)),
        });
      },
      (err) => { if (live) setError(err); },
    );
    return () => {
      live = false;
      if (onCredential === mine) onCredential = null;
    };
  }, [signInWithGoogle]);

  return (
    <div className={`auth-form${compact ? ' auth-form--compact' : ''}`}>
      {CLIENT_ID ? (
        <div ref={buttonRef} className="auth-form__google" aria-busy={busy || undefined} />
      ) : (
        <p className="auth-form__error" role="alert">Google sign-in isn't set up on this copy of Pit Box yet.</p>
      )}
      {busy && <p className="muted auth-form__status" role="status">Signing you in…</p>}
      <p className="auth-form__error" role="alert">{error?.message}</p>
      <PreviewNote />
    </div>
  );
}
