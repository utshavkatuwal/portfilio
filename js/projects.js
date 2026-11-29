import { $, $$, createScope } from './utils/dom.js';
import { prefersReducedMotion, EASE_OUT } from './utils/motion.js';

export function initProjects() {
  const scope = createScope();
  const group = $('[data-filters]');
  const status = $('[data-filter-status]');
  const projects = $$('[data-projects] > [data-tags]');
  if (!group) return scope;
  const buttons = $$('button', group);
  const running = new Set();

  function apply(filter) {
    running.forEach((animation) => animation.cancel());
    running.clear();
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    const shown = projects.filter((project) => {
      const match = filter === 'all' || project.dataset.tags.split(' ').includes(filter);
      project.hidden = !match;
      return match;
    });
    status.textContent = `Showing ${shown.length} of ${projects.length} projects.`;
    if (prefersReducedMotion()) return;
    shown.forEach((project, i) => {
      const animation = project.animate(
        [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
        { duration: 360, delay: i * 45, easing: EASE_OUT, fill: 'backwards' },
      );
      running.add(animation);
      animation.addEventListener('finish', () => running.delete(animation));
    });
  }

  buttons.forEach((button) => scope.listen(button, 'click', () => apply(button.dataset.filter)));
  group.classList.add('is-ready');
  scope.add(() => running.forEach((animation) => animation.cancel()));
  return scope;
}
