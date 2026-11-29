import { initNavigation } from './navigation.js';
import { initScene } from './scene.js';
import { initAnimations } from './animations.js';
import { initSkills } from './skills.js';
import { initProjects } from './projects.js';
import { initGallery } from './gallery.js';
import { initContact } from './contact.js';
import { siteConfig } from './config.js';

/** One failing module must not take the rest of the page down with it. */
function run(name, init) {
  try {
    return init();
  } catch (error) {
    console.error(`Could not start "${name}":`, error);
    return null;
  }
}

// Gallery first: it may remove a section that navigation would otherwise track.
run('gallery', () => initGallery(siteConfig));
run('navigation', initNavigation);
run('skills', initSkills);
run('projects', initProjects);
run('contact', () => initContact(siteConfig));
run('animations', initAnimations);
run('globe', initScene);

run('year', () => {
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
});
