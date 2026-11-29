import { $, $$, createScope } from './utils/dom.js';

export function initNavigation() {
  const scope = createScope();
  const { listen } = scope;
  const header = $('[data-header]');
  const button = $('[data-menu-button]');
  const label = $('[data-menu-label]');
  const nav = $('[data-nav]');
  const links = $$('a[href^="#"]', nav);
  const sections = links.map((link) => $(link.getAttribute('href'))).filter(Boolean);
  const background = [$('main'), $('.site-footer'), $('.brand'), $('.skip-link')].filter(Boolean);
  const mobile = window.matchMedia('(max-width: 860px)');
  let open = false;

  function setOpen(next, { restoreFocus = false } = {}) {
    open = next;
    button.setAttribute('aria-expanded', String(next));
    label.textContent = next ? 'Close' : 'Menu';
    document.documentElement.classList.toggle('menu-open', next);
    // While the menu covers the page, keep focus and screen readers inside it.
    background.forEach((el) => { el.inert = next; });
    if (restoreFocus) button.focus();
  }

  listen(button, 'click', () => setOpen(!open));
  listen(document, 'keydown', (event) => {
    if (open && event.key === 'Escape') setOpen(false, { restoreFocus: true });
  });
  listen(mobile, 'change', () => { if (!mobile.matches && open) setOpen(false); });
  // Closing before the browser follows the anchor lets focus and scrolling work.
  links.forEach((link) => listen(link, 'click', () => { if (open) setOpen(false); }));

  let queued = 0;
  function update() {
    queued = 0;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
    const marker = window.innerHeight * 0.35;
    let current = sections[0];
    sections.forEach((section) => {
      if (section.getBoundingClientRect().top <= marker) current = section;
    });
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atEnd && window.scrollY > 0) current = sections[sections.length - 1];
    links.forEach((link) => {
      if (link.getAttribute('href') === `#${current.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  const schedule = () => { if (!queued) queued = requestAnimationFrame(update); };
  listen(window, 'scroll', schedule, { passive: true });
  listen(window, 'resize', schedule);
  scope.add(() => cancelAnimationFrame(queued));
  update();

  return scope;
}
