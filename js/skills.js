/**
 * Selectable skill areas. One set of markup serves both layouts: a list with a
 * side panel on wide screens and an accordion on narrow ones (see CSS).
 * Without JavaScript every panel stays visible.
 */
import { $, $$, createScope } from './utils/dom.js';

export function initSkills() {
  const scope = createScope();
  const { listen } = scope;
  const container = $('[data-skills]');
  if (!container) return scope;
  const tabs = $$('.skill__tab', container);
  const tools = $$('[data-toolkit] [data-tool]');
  const wide = window.matchMedia('(min-width: 861px)');
  let selected = 0;

  /** Pass -1 to close everything (narrow layout only). */
  function select(index) {
    selected = index;
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-expanded', String(active));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
    });
    const related = index < 0 ? [] : tabs[index].dataset.tools.split(' ');
    tools.forEach((tool) => {
      const on = related.includes(tool.dataset.tool);
      tool.classList.toggle('is-related', on);
      let note = $('.visually-hidden', tool);
      if (on && !note) {
        note = document.createElement('span');
        note.className = 'visually-hidden';
        note.textContent = ' (related to the selected area)';
        tool.append(note);
      } else if (!on && note) note.remove();
    });
    // The side panel is positioned absolutely, so reserve its height.
    const panel = index < 0 ? null : document.getElementById(tabs[index].getAttribute('aria-controls'));
    container.style.setProperty('--panel-height', wide.matches && panel ? `${panel.offsetHeight}px` : '0px');
  }

  tabs.forEach((tab, i) => {
    listen(tab, 'click', () => select(!wide.matches && selected === i ? -1 : i));
    listen(tab, 'keydown', (event) => {
      const last = tabs.length - 1;
      const next = {
        ArrowDown: i === last ? 0 : i + 1,
        ArrowUp: i === 0 ? last : i - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus();
      select(next);
    });
  });
  listen(wide, 'change', () => select(Math.max(selected, 0)));
  listen(window, 'resize', () => select(selected));

  container.classList.add('is-enhanced');
  select(0);
  document.fonts?.ready.then(() => select(selected));
  return scope;
}
