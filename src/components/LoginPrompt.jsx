import { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { followGate } from '../lib/followGate.js';
import { PreviewNote } from './AuthForm.jsx';
import './LoginPrompt.css';

/** The pop-up a logged-out follow click opens: log in or sign up to save that driver or team to My Pit Wall. */
export default function LoginPrompt() {
  const target = useSyncExternalStore(followGate.subscribe, followGate.get, followGate.get);
  // The top bar stays usable while it's open, so going to another page closes it.
  const { pathname } = useLocation();
  useEffect(() => followGate.close(), [pathname]);
  return createPortal(
    <AnimatePresence>{target && <PromptBox key={`${target.kind}:${target.id}`} target={target} />}</AnimatePresence>,
    document.body,
  );
}

function PromptBox({ target }) {
  const { pathname, search } = useLocation();
  const next = encodeURIComponent(pathname + search);
  const firstRef = useRef(null);

  // Focus the dialog on open, give focus back to the star on close, and close on Escape.
  useEffect(() => {
    const back = document.activeElement;
    firstRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') followGate.close(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (back instanceof HTMLElement && back.isConnected) back.focus();
    };
  }, []);

  const go = () => {
    followGate.remember();
    followGate.close();
  };

  return (
    <motion.div
      className="pw-gate pw-gate--prompt"
      onClick={(e) => { if (e.target === e.currentTarget) followGate.close(); }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="pw-gate__box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-gate-title"
        aria-describedby="follow-gate-text"
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
      >
        <span className="tag">My Pit Wall</span>
        <h2 id="follow-gate-title">Save {target.label} to My Pit Wall</h2>
        <div id="follow-gate-text" className="pw-gate__text">
          <p>
            Log in or sign up to follow drivers and teams. Everyone you follow shows up on My Pit Wall, with
            their standings, recent results, points race and news in one place.
          </p>
          <p className="muted">We'll save {target.label} as soon as you're in.</p>
        </div>
        <div className="pw-gate__actions">
          <Link ref={firstRef} className="btn btn--primary" to={`/login?next=${next}`} onClick={go}>Log in</Link>
          <Link className="btn" to={`/login?mode=signup&next=${next}`} onClick={go}>Sign up</Link>
        </div>
        <PreviewNote />
        <button type="button" className="pw-gate__later" onClick={() => followGate.close()}>Not now</button>
      </motion.div>
    </motion.div>
  );
}
