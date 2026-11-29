/**
 * The page's motion system. Content is always visible; motion only decorates it.
 *  - one entrance sequence for the hero (pure CSS, see style.css)
 *  - section rules that draw across as each section arrives, like a link coming up
 * Everything is skipped for visitors who prefer reduced motion.
 */
import { $$, createScope } from './utils/dom.js';
import { prefersReducedMotion, onMotionPreferenceChange } from './utils/motion.js';

export function initAnimations() {
  const scope = createScope();
  const root = document.documentElement;
  const targets = $$('[data-reveal]');
  let observer = null;

  function enable() {
    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-linked');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -15% 0px' });
    targets.forEach((target) => observer.observe(target));
    root.classList.add('motion');
  }

  function disable() {
    observer?.disconnect();
    observer = null;
    root.classList.remove('motion');
  }

  if (!prefersReducedMotion()) enable();
  scope.add(onMotionPreferenceChange((reduced) => (reduced ? disable() : enable())));
  scope.add(disable);
  return scope;
}
