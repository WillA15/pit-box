import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import './FollowPrompt.css';

/**
 * Shown when a "followed only" filter is picked but nothing it filters by is followed yet: points to the Pit Wall.
 * `text` says what following would show on this page; closing it (button, Esc or a click outside)
 * calls onClose, which should turn the filter back off.
 */
export default function FollowPrompt({ open, onClose, text, title = 'Your Pit Wall is empty', dismissLabel = 'Not now' }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="panel follow-prompt"
      aria-labelledby="follow-prompt-h"
      onClose={() => open && onClose()}
      onClick={(e) => e.target === e.currentTarget && ref.current.close()} // a click on the backdrop
    >
      <h2 id="follow-prompt-h">{title}</h2>
      <p className="muted">
        {text} Tap ☆ next to anyone on the grid, or pick them on your Pit Wall.
      </p>
      <div className="follow-prompt__actions">
        <Link className="btn btn--primary" to="/pit-wall">Build your Pit Wall</Link>
        <button type="button" className="btn btn--outline" onClick={() => ref.current.close()}>{dismissLabel}</button>
      </div>
    </dialog>
  );
}
