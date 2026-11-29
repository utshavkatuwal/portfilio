/**
 * Contact form with three honest modes, chosen from js/config.js:
 *  endpoint — POSTs JSON; reports success only on a 2xx answer
 *  mailto   — opens a draft in the visitor's email app; nothing is sent by the site
 *  none     — validates, says plainly that nothing was sent, offers to copy the text
 */
import { $, createScope } from './utils/dom.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const RULES = {
  name: (v) => (v.length < 2 ? 'Enter your name (at least 2 characters).' : ''),
  email: (v) => (!EMAIL.test(v) ? 'Enter an email address like name@example.com.' : ''),
  message: (v) => (v.length < 10 ? 'Write a message of at least 10 characters.' : ''),
};

export function initContact(config) {
  const scope = createScope();
  const form = $('[data-contact-form]');
  if (!form) return scope;
  const { listen } = scope;
  const { email, timeoutMs } = config.contact;
  let formEndpoint = config.contact.formEndpoint.trim();
  if (formEndpoint && !/^(https:\/\/|\/)/.test(formEndpoint)) {
    console.warn('contact.formEndpoint must be a full https:// link, e.g. https://formspree.io/f/abcdwxyz');
    formEndpoint = '';
  }
  const mode = formEndpoint ? 'endpoint' : email ? 'mailto' : 'none';
  const submit = $('[data-submit]', form);
  const copy = $('[data-copy]', form);
  const status = $('[data-form-status]', form);
  const notice = $('[data-form-notice]', form);
  const count = $('[data-count]', form);
  const fields = Object.keys(RULES).map((name) => form.elements.namedItem(name));
  let controller = null;

  if (email) {
    const link = $('[data-email-link]');
    link.href = `mailto:${email}`;
    link.textContent = email;
    $('[data-email-row]').hidden = false;
  }

  const copyText = {
    endpoint: ['', 'Send message'],
    mailto: ['This form opens a draft in your email app. Nothing is sent until you send it from there.', 'Open email draft'],
    none: ['This form isn’t connected yet, so it can’t send messages. Please reach me on LinkedIn; you can write here and copy your message across.', 'Check message'],
  }[mode];
  notice.textContent = copyText[0];
  notice.hidden = !copyText[0];
  submit.textContent = copyText[1];
  submit.disabled = false;
  form.dataset.mode = mode;
  if (mode === 'none') {
    console.info('Contact form is not configured. Set contact.formEndpoint or contact.email in js/config.js.');
  }

  function say(message, kind = '') {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function validate(field) {
    const message = RULES[field.name](field.value.trim());
    document.getElementById(`cf-${field.name}-error`).textContent = message;
    field.setAttribute('aria-invalid', String(Boolean(message)));
    return !message;
  }

  const values = () => Object.fromEntries(fields.map((f) => [f.name, f.value.trim()]));
  const plainText = ({ name, email: from, message }) => `${message}\n\nFrom: ${name} (${from})`;

  fields.forEach((field) => {
    listen(field, 'blur', () => { if (field.value) validate(field); });
    listen(field, 'input', () => {
      if (field.getAttribute('aria-invalid') === 'true') validate(field);
      if (field.name === 'message') count.textContent = `${field.value.length} of ${field.maxLength} characters`;
      copy.hidden = true;
      say('');
    });
  });

  async function post(data) {
    controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    submit.disabled = true;
    submit.textContent = 'Sending…';
    say('Sending your message…');
    try {
      const response = await fetch(formEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`the server answered with status ${response.status}`);
      form.reset();
      fields.forEach((f) => f.removeAttribute('aria-invalid'));
      count.textContent = '0 of 2000 characters';
      say('Message sent. Thank you for getting in touch.', 'success');
    } catch (error) {
      const reason = error.name === 'AbortError' ? 'the server took too long to answer'
        : error.message.startsWith('the server') ? error.message : 'the server could not be reached';
      say(`Your message was not sent: ${reason}. Your text is still here. Try again, or copy it and send it on LinkedIn.`, 'error');
      copy.hidden = false;
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
      submit.textContent = copyText[1];
    }
  }

  listen(form, 'submit', (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    copy.hidden = true;
    const invalid = fields.filter((field) => !validate(field));
    if (invalid.length) {
      say(`Check ${invalid.length === 1 ? 'the highlighted field' : `the ${invalid.length} highlighted fields`}.`, 'error');
      invalid[0].focus();
      return;
    }
    // A ticked trap box means an automated submission. It is a checkbox because
    // browser autofill and password managers fill hidden text fields.
    if (form.elements.namedItem('botcheck').checked) {
      say('Your message was not sent: the spam check was triggered. Reload the page and try again, or use LinkedIn.', 'error');
      return;
    }
    const data = values();
    if (mode === 'endpoint') {
      post(data);
    } else if (mode === 'mailto') {
      const subject = encodeURIComponent(`Portfolio message from ${data.name}`);
      window.location.href = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(plainText(data))}`;
      say('Asked your email app to open a draft. The message is not sent until you send it there. If nothing opened, copy it instead.');
      copy.hidden = false;
    } else {
      say('Not sent. This form has no delivery service yet. Copy your message and send it to me on LinkedIn.', 'error');
      copy.hidden = false;
    }
  });

  listen(copy, 'click', async () => {
    try {
      await navigator.clipboard.writeText(plainText(values()));
      say('Copied. Paste it into a LinkedIn message to send it.');
    } catch {
      form.elements.namedItem('message').select();
      say('Copying was blocked. Your message is selected so you can copy it by hand.', 'error');
    }
  });

  scope.add(() => controller?.abort());
  return scope;
}
