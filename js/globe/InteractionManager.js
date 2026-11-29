import { createScope } from '../utils/dom.js';

const MAX_PITCH = 1.1;
const HIT_RADIUS = 14; // CSS pixels

/**
 * Pointer and keyboard input for the globe.
 *
 * Contract: there is deliberately no `wheel` listener anywhere, so the wheel
 * (with or without Ctrl/Cmd) behaves exactly as on the rest of the page and
 * the camera distance never changes. Touch uses `touch-action: pan-y
 * pinch-zoom` (see CSS): vertical swipes scroll, pinch zooms the page, and only
 * horizontal swipes reach this class.
 */
export class InteractionManager {
  constructor(element, globe) {
    this.element = element;
    this.globe = globe;
    this.dragging = null;
    this.scope = createScope();
    const { listen } = this.scope;

    listen(element, 'pointerdown', (e) => this.start(e));
    listen(element, 'pointermove', (e) => this.move(e));
    listen(element, 'pointerup', (e) => this.end(e));
    listen(element, 'pointercancel', (e) => this.end(e, true));
    listen(element, 'lostpointercapture', (e) => this.end(e));
    listen(element, 'pointerleave', (e) => {
      // Touch fires pointerleave on lift, which would erase the tapped node.
      if (e.pointerType === 'mouse' && !this.dragging) globe.setHover(-1);
    });
    listen(element, 'keydown', (e) => this.key(e));
    listen(element, 'blur', () => globe.setHover(-1));
    listen(window, 'scroll', () => { if (globe.hovered >= 0) globe.setHover(-1); }, { passive: true });
  }

  local(event) {
    const box = this.element.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  start(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const [x, y] = this.local(event);
    if (!this.globe.isOnSphere(x, y)) return;
    if (event.pointerType === 'mouse') event.preventDefault(); // no text selection mid-drag
    this.element.setPointerCapture(event.pointerId);
    this.dragging = {
      id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, velocity: 0, travel: 0,
    };
    this.element.classList.add('is-dragging');
    this.globe.velocity = 0;
    this.globe.setHover(-1);
  }

  move(event) {
    const drag = this.dragging;
    if (drag && event.pointerId === drag.id) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      const dt = Math.max(1, event.timeStamp - drag.time);
      const yaw = dx * 0.0062;
      const pitch = event.pointerType === 'touch' ? 0 : dy * 0.0045;
      drag.travel += Math.hypot(dx, dy);
      this.globe.rotateBy(yaw, pitch, MAX_PITCH);
      drag.velocity = (yaw / dt) * 1000;
      Object.assign(drag, { x: event.clientX, y: event.clientY, time: event.timeStamp });
      return;
    }
    if (event.pointerType !== 'mouse') return;
    const [x, y] = this.local(event);
    this.element.classList.toggle('is-over-sphere', this.globe.isOnSphere(x, y));
    this.globe.setHover(this.globe.pick(x, y, HIT_RADIUS));
  }

  end(event, cancelled = false) {
    const drag = this.dragging;
    if (!drag || event.pointerId !== drag.id) return;
    this.dragging = null;
    this.element.classList.remove('is-dragging');
    const flicked = !cancelled && event.timeStamp - drag.time < 80;
    this.globe.velocity = flicked ? Math.max(-3, Math.min(3, drag.velocity)) : 0;
    // A tap on touch screens reveals the node under the finger.
    if (event.pointerType === 'touch' && !cancelled && drag.travel < 8) {
      const [x, y] = this.local(event);
      this.globe.setHover(this.globe.pick(x, y, HIT_RADIUS * 1.6));
    }
  }

  key(event) {
    // Only left/right are claimed; up/down keep scrolling the page.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.key === 'ArrowLeft' ? -0.2 : event.key === 'ArrowRight' ? 0.2 : 0;
    if (!step) return;
    event.preventDefault();
    this.globe.rotateBy(step, 0, MAX_PITCH);
  }

  destroy() {
    this.scope.destroy();
  }
}
