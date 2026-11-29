import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../lib/useAuth.js';
import AuthForm from './AuthForm.jsx';
import './AccountMenu.css';

/**
 * Far right of the top bar on wide screens: LOGIN, or the username once logged in. Opens a small
 * box with the log in / sign up form, or (logged in) a link to the pit wall and Log out.
 * Phones get the same through the menu instead (see Layout).
 */
export default function AccountMenu() {
  const { user, logOut } = useAuth();
  const { pathname } = useLocation();
  // Remembers the page it was opened on, so navigating closes it.
  const [openFor, setOpenFor] = useState(null);
  const open = openFor === pathname;
  const [mode, setMode] = useState('login');
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  const close = (focusButton = true) => {
    setOpenFor(null);
    if (focusButton) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setOpenFor(null); buttonRef.current?.focus(); } };
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpenFor(null); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const toggle = () => {
    if (open) { setOpenFor(null); return; }
    setMode('login');
    setOpenFor(pathname);
  };

  return (
    <div className="account" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={`tab account__button${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="account-box"
        aria-label={user ? `Account: ${user}` : undefined}
        onClick={toggle}
      >
        <span className="account__name">{user ?? 'Login'}</span>
        <span className="account__caret" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="account-box"
            className="account__box"
            role="dialog"
            aria-label={user ? 'Your account' : mode === 'signup' ? 'Sign up' : 'Log in'}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {user ? (
              <div className="account__signed-in">
                <p className="account__who"><span className="muted">Logged in as</span> <b>{user}</b></p>
                <Link className="btn btn--primary" to="/pit-wall" onClick={() => close(false)}>My Pit Wall</Link>
                <button type="button" className="btn" onClick={async () => { await logOut(); close(); }}>Log out</button>
              </div>
            ) : (
              <>
                <h2 className="account__title">{mode === 'signup' ? 'Sign up' : 'Log in'}</h2>
                <AuthForm compact autoFocus mode={mode} onMode={setMode} onDone={() => close()} />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
