import { motion } from 'framer-motion';
import { useBookmarks } from '../lib/useBookmarks.js';
import { useAuth } from '../lib/useAuth.js';
import { followGate } from '../lib/followGate.js';

/**
 * A labelled follow toggle. Pass `label` for a plain chip (quick-pick lists), or `name` to have
 * the text say what it does: "Follow Lando Norris", then "Following Lando Norris".
 */
export default function FollowChip({ kind, id, label, name, color }) {
  const { has } = useBookmarks();
  const { user } = useAuth();
  const on = Boolean(user) && has(kind, id);
  return (
    <motion.button
      type="button"
      className={`follow-chip${on ? ' is-on' : ''}`}
      style={{ '--team': color }}
      // With `name`, the words themselves change, so a pressed state would say it twice.
      aria-pressed={name ? undefined : on}
      // Logged out, this opens the log-in prompt instead of following.
      onClick={() => followGate.toggle(kind, id, name ?? label)}
      whileTap={{ scale: 0.94 }}
    >
      <span aria-hidden="true">{on ? '★' : '☆'}</span> {name ? `${on ? 'Following' : 'Follow'} ${name}` : label}
    </motion.button>
  );
}
