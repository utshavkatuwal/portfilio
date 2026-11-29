/**
 * Photo gallery. Slots with a file become photographs that open in a viewer;
 * slots without one are drawn as clearly empty frames (or hidden, see config).
 */
import { $, $$, createScope } from './utils/dom.js';
import { galleryItems, galleryCategories } from './data/gallery.js';

const make = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};

export function initGallery(config, items = galleryItems) {
  const scope = createScope();
  const section = $('[data-gallery-section]');
  if (!section) return scope;

  const slots = items.map((item) => ({
    ...item,
    src: item.src || (item.file?.trim() ? `/gallery/${encodeURIComponent(item.file.trim())}` : ''),
  }));
  const photos = () => slots.filter((slot) => slot.src);
  const shown = config.gallery.showEmptySlots ? slots : photos();

  if (!shown.length) {
    if (config.gallery.hideWhenEmpty) {
      section.remove();
      $('[data-gallery-link]')?.remove();
    }
    return scope;
  }

  const list = $('[data-gallery]', section);
  const filters = $('[data-gallery-filters]', section);
  const dialog = $('[data-lightbox]', section);
  const image = $('[data-lightbox-image]', dialog);
  const caption = $('[data-lightbox-caption]', dialog);
  const slotFor = new WeakMap(); // photo button -> its slot
  let viewing = [];
  let position = 0;
  $('[data-gallery-empty]', section).hidden = true;

  function show(index) {
    position = (index + viewing.length) % viewing.length;
    const slot = viewing[position];
    image.src = slot.src;
    image.alt = slot.alt || slot.title;
    caption.textContent = slot.title;
  }

  function emptyFrame(slot) {
    const frame = make('div', 'photo photo--empty');
    frame.append(make('span', 'photo__title', slot.title), make('span', 'photo__note', 'Photo coming soon'));
    return frame;
  }

  function photoFrame(slot) {
    const button = make('button', 'photo');
    button.type = 'button';
    const img = make('img');
    Object.assign(img, { loading: 'lazy', decoding: 'async', alt: slot.alt || slot.title });
    img.style.objectPosition = slot.position || 'center';
    // A mistyped file name shows an empty frame instead of a broken image.
    img.addEventListener('error', () => {
      console.warn(`Gallery: could not load "${slot.src}". Check the file name in js/data/gallery.js.`);
      slot.src = '';
      button.replaceWith(emptyFrame(slot));
    }, { once: true });
    img.src = slot.src;
    button.append(img, make('span', 'photo__caption', slot.title));
    button.addEventListener('click', () => {
      viewing = $$('button.photo', list).map((el) => slotFor.get(el));
      show(viewing.indexOf(slot));
      dialog.showModal(); // native dialog: focus trapping, Escape and focus return
    });
    slotFor.set(button, slot);
    return button;
  }

  function render(category) {
    const visible = category === 'all' ? shown : photos().filter((slot) => slot.category === category);
    list.replaceChildren(...visible.map((slot) => {
      const entry = make('li');
      entry.append(slot.src ? photoFrame(slot) : emptyFrame(slot));
      return entry;
    }));
    // The editorial layout is designed for exactly six; other counts use an even grid.
    list.classList.toggle('gallery--feature', visible.length === 6);
    $$('button', filters).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
  }

  const categories = [...new Set(photos().map((slot) => slot.category))].filter((c) => galleryCategories[c]);
  if (categories.length > 1) {
    filters.hidden = false;
    filters.replaceChildren(...['all', ...categories].map((category) => {
      const button = make('button', '', category === 'all' ? 'Everything' : galleryCategories[category]);
      button.type = 'button';
      button.dataset.filter = category;
      scope.listen(button, 'click', () => render(category));
      return button;
    }));
  }

  scope.listen($('[data-lightbox-close]', dialog), 'click', () => dialog.close());
  scope.listen($('[data-lightbox-prev]', dialog), 'click', () => show(position - 1));
  scope.listen($('[data-lightbox-next]', dialog), 'click', () => show(position + 1));
  scope.listen(dialog, 'keydown', (event) => {
    if (event.key === 'ArrowLeft') show(position - 1);
    if (event.key === 'ArrowRight') show(position + 1);
  });
  scope.listen(dialog, 'click', (event) => { if (event.target === dialog) dialog.close(); });

  render('all');
  return scope;
}
