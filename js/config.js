/**
 * Site configuration — the only file you need to edit for contact details.
 * Leave a value as an empty string to keep that feature honestly switched off.
 */
export const siteConfig = {
  contact: {
    // TODO(confirm): your public email address, e.g. "you@yourdomain.com".
    // When empty, no email link is shown anywhere on the site.
    email: '',

    // ▼▼ PASTE YOUR FORMSPREE LINK BETWEEN THE QUOTES to get messages by email.
    // Example shape: 'https://formspree.io/f/abcdwxyz'
    // (Any service that accepts a JSON POST of { name, email, message } and
    // answers 2xx on success also works.) When empty, the form opens an email
    // draft (if `email` is set) or tells the visitor it cannot send yet.
    formEndpoint: 'https://formspree.io/f/mljbkklk',

    // How long to wait for the endpoint before reporting a failure.
    timeoutMs: 12000,
  },

  gallery: {
    // true: photo slots without a file show as "Photo coming soon" frames.
    // false: only real photos are shown (recommended once you have added them).
    showEmptySlots: true,

    // Applies when there is nothing at all to show.
    // true: remove the Gallery section and its navigation link while it has no images.
    // false: show an intentional empty state.
    hideWhenEmpty: false,
  },

  profiles: {
    github: 'https://github.com/utshavkatuwal',
    linkedin: 'https://www.linkedin.com/in/utshav-katuwal-69184b416/',
  },
};
