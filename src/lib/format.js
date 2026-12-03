// Small shared text helpers.

/** "1 pt", "2 pts". */
export const pts = (n) => `${n} pt${Number(n) === 1 ? '' : 's'}`;

/** ordinal(1) -> "1st", ordinal(12) -> "12th", ordinal(22) -> "22nd". */
export const ordinal = (n) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th'}`;
};

/** plural(1, 'driver') -> "1 driver"; plural(3, 'driver') -> "3 drivers". */
export const plural = (n, word) => `${n} ${word}${Number(n) === 1 ? '' : 's'}`;

/**
 * "Updated 5:13 PM" for today, "Updated Nov 28, 5:13 PM" for an earlier day. One wording on every
 * page, whether the data came from the live feed or the saved snapshot.
 */
export function updatedLabel(when, now = new Date(), locale = undefined, word = 'Updated') {
  const d = new Date(when);
  if (Number.isNaN(d.getTime())) return `${word} recently`;
  const time = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `${word} ${time}`;
  const date = d.toLocaleDateString(locale, { month: 'short', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
  return `${word} ${date}, ${time}`;
}

/** "just now", "3h ago", "yesterday", "4 days ago". */
export function timeAgo(iso, now = new Date()) {
  const h = Math.round((now - Date.parse(iso)) / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
