import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../lib/useAuth.js';
import { PASSWORD_MIN, USERNAME_RULE } from '../lib/authStore.js';
import './AuthForm.css';

/** Accounts have no server yet: say so wherever someone logs in or signs up. */
export function PreviewNote({ className = '' }) {
  return (
    <p className={`auth-note ${className}`.trim()}>
      <b>Preview:</b> accounts aren't really saved yet. Yours only works in this browser on this device,
      and passwords aren't checked, so don't reuse a real one.
    </p>
  );
}

/**
 * Username + password form for logging in or signing up. Used in the top-bar box and on the
 * /login page. `mode` is 'login' or 'signup'; `onMode` switches it; `onDone(username)` runs after success.
 */
export default function AuthForm({ mode, onMode, onDone, autoFocus = false, compact = false }) {
  const { logIn, signUp } = useAuth();
  const id = useId();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const userRef = useRef(null);
  const passRef = useRef(null);
  const signingUp = mode === 'signup';

  useEffect(() => { if (autoFocus) userRef.current?.focus(); }, [autoFocus]);

  const switchMode = (m) => { setError(null); onMode(m); };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const name = await (signingUp ? signUp : logIn)(username, password);
      onDone?.(name);
    } catch (err) {
      setError(err);
      (err.field === 'password' ? passRef : userRef).current?.focus();
    } finally {
      setBusy(false);
    }
  }

  const errorId = `${id}-error`;
  const fieldProps = (field) => ({
    'aria-invalid': error?.field === field || undefined,
    'aria-describedby': [error?.field === field && errorId, signingUp && `${id}-${field}-hint`].filter(Boolean).join(' ') || undefined,
  });

  return (
    <form className={`auth-form${compact ? ' auth-form--compact' : ''}`} onSubmit={submit} noValidate>
      <div className="auth-form__field">
        <label htmlFor={`${id}-user`}>Username</label>
        <input
          ref={userRef}
          id={`${id}-user`}
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          {...fieldProps('username')}
        />
        {signingUp && <small id={`${id}-username-hint`} className="muted">{USERNAME_RULE}</small>}
      </div>
      <div className="auth-form__field">
        <label htmlFor={`${id}-pass`}>Password</label>
        <input
          ref={passRef}
          id={`${id}-pass`}
          name="password"
          type="password"
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          {...fieldProps('password')}
        />
        {signingUp && <small id={`${id}-password-hint`} className="muted">At least {PASSWORD_MIN} characters</small>}
      </div>
      <p id={errorId} className="auth-form__error" role="alert">{error?.message}</p>
      <div className="auth-form__actions">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {signingUp ? 'Sign up' : 'Log in'}
        </button>
        <button type="button" className="btn" onClick={() => switchMode(signingUp ? 'login' : 'signup')}>
          {signingUp ? 'Log in instead' : 'Sign up'}
        </button>
      </div>
      <PreviewNote />
    </form>
  );
}
