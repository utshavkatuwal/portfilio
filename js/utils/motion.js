/** Single source of truth for the visitor's motion preference. */
const query = window.matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = () => query.matches;

/** Calls `listener(reduced)` whenever the preference changes. Returns an unsubscribe. */
export function onMotionPreferenceChange(listener) {
  const handler = (event) => listener(event.matches);
  query.addEventListener('change', handler);
  return () => query.removeEventListener('change', handler);
}

export const EASE_OUT = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
