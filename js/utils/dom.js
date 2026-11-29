export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/**
 * Collects teardown functions so every module can remove what it added.
 * `listen` mirrors addEventListener and remembers how to undo it.
 */
export function createScope() {
  const cleanups = [];
  return {
    listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      cleanups.push(() => target.removeEventListener(type, handler, options));
    },
    add(cleanup) {
      cleanups.push(cleanup);
    },
    destroy() {
      while (cleanups.length) cleanups.pop()();
    },
  };
}
