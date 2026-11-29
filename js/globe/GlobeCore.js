import { EdgeLayer } from './EdgeLayer.js';
import { NodeLayer } from './NodeLayer.js';
import { PulseSystem } from './PulseSystem.js';
import { InteractionManager } from './InteractionManager.js';
import { createProgram, createBuffer, bindAttribute, COLOURS } from './gl.js';
import { perspective, rotationMatrix, rotatePoint } from './math.js';
import { createScope } from '../utils/dom.js';
import { prefersReducedMotion, onMotionPreferenceChange } from '../utils/motion.js';

const DISTANCE = 4; // fixed camera distance; nothing ever changes it
const FILL = 0.84; // share of the shorter canvas side taken by the sphere
const AUTO_SPIN = 0.045; // radians per second

const RING_VERTEX = `
attribute vec2 aPosition;
uniform mat4 uProjection;
uniform float uDistance;
void main() { gl_Position = uProjection * vec4(aPosition, -uDistance, 1.0); }`;
const RING_FRAGMENT = `
precision mediump float;
uniform vec3 uColour;
uniform float uAlpha;
void main() { gl_FragColor = vec4(uColour * uAlpha, uAlpha); }`;

/** Static frame around the sphere: one horizon circle and sparse degree ticks. */
function frameGeometry() {
  const points = [];
  const circle = (radius, i, n) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  };
  for (let i = 0; i < 180; i += 1) points.push(...circle(1.075, i, 180), ...circle(1.075, i + 1, 180));
  for (let i = 0; i < 72; i += 1) {
    const outer = i % 6 === 0 ? 1.135 : 1.105;
    points.push(...circle(1.09, i, 72), ...circle(outer, i, 72));
  }
  return new Float32Array(points);
}

export class GlobeCore {
  constructor({ stage, canvas, readout, graph, compact, onStatus }) {
    Object.assign(this, { stage, canvas, readout, graph, compact, onStatus });
    this.gl = canvas.getContext('webgl', {
      alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power',
    });
    if (!this.gl) throw new Error('WebGL is not available');

    this.yaw = 0;
    this.pitch = 0;
    this.velocity = 0;
    this.hovered = -1;
    this.width = 0;
    this.height = 0;
    this.frame = 0;
    this.lastTime = 0;
    this.lost = false;
    this.onScreen = true;
    this.reduced = prefersReducedMotion();
    this.frameInterval = compact ? 1000 / 32 : 0;

    this.edges = new EdgeLayer(graph);
    this.nodes = new NodeLayer(graph);
    this.pulses = new PulseSystem(graph, compact ? 6 : 14);
    this.ring = frameGeometry();
    this.initGPU();

    this.tick = this.tick.bind(this);
    this.scope = createScope();
    const { listen, add } = this.scope;

    listen(canvas, 'webglcontextlost', (event) => {
      event.preventDefault(); // required, or the browser never restores it
      this.lost = true;
      this.stop();
      this.setHover(-1);
      this.onStatus('lost');
    });
    listen(canvas, 'webglcontextrestored', () => {
      this.lost = false;
      this.initGPU();
      this.resize();
      this.onStatus('ready');
      this.start();
    });
    listen(document, 'visibilitychange', () => (document.hidden ? this.stop() : this.start()));

    const resizeObserver = new ResizeObserver(() => this.resize());
    resizeObserver.observe(stage);
    add(() => resizeObserver.disconnect());

    const visibility = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      if (this.onScreen) this.start(); else this.stop();
    });
    visibility.observe(stage);
    add(() => visibility.disconnect());

    add(onMotionPreferenceChange((reduced) => {
      this.reduced = reduced;
      this.velocity = 0;
      this.stop();
      this.start();
    }));

    this.interaction = new InteractionManager(stage, this);
    this.resize();
    this.start();
  }

  initGPU() {
    const { gl } = this;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    this.edges.init(gl);
    this.nodes.init(gl);
    this.pulses.init(gl);
    this.ringProgram = createProgram(gl, RING_VERTEX, RING_FRAGMENT);
    this.ringBuffer = createBuffer(gl, this.ring);
    this.ringAttribute = gl.getAttribLocation(this.ringProgram, 'aPosition');
    this.ringUniforms = Object.fromEntries(
      ['uProjection', 'uDistance', 'uColour', 'uAlpha']
        .map((name) => [name, gl.getUniformLocation(this.ringProgram, name)]),
    );
    this.nodes.dirty = true;
    this.edges.dirty = true;
  }

  resize() {
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, this.compact ? 1.5 : 2);
    this.width = width;
    this.height = height;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    const aspect = width / height;
    // The field of view adapts to the box; the camera distance does not.
    const halfTan = Math.tan(Math.asin(1 / DISTANCE)) / (FILL * Math.min(1, aspect));
    this.focal = height / 2 / halfTan;
    this.sphereRadius = this.focal * Math.tan(Math.asin(1 / DISTANCE));
    this.projection = perspective(2 * Math.atan(halfTan), aspect, 0.1, 20);
    this.pointScale = ratio * Math.max(0.75, Math.min(1.25, this.sphereRadius / 260));
    this.render();
  }

  /** Screen position (CSS px) and depth of a node. */
  project(index, matrix = rotationMatrix(this.yaw, this.pitch)) {
    const [x, y, z] = rotatePoint(matrix, this.graph.nodes[index]);
    const scale = this.focal / (DISTANCE - z);
    return { x: this.width / 2 + x * scale, y: this.height / 2 - y * scale, depth: z };
  }

  isOnSphere(x, y) {
    return Math.hypot(x - this.width / 2, y - this.height / 2) <= this.sphereRadius * 1.08;
  }

  pick(x, y, radius) {
    let best = -1;
    let bestDistance = radius;
    const matrix = rotationMatrix(this.yaw, this.pitch);
    for (let i = 0; i < this.graph.nodes.length; i += 1) {
      const p = this.project(i, matrix);
      if (p.depth < 0.15) continue; // only the near hemisphere is hoverable
      const distance = Math.hypot(p.x - x, p.y - y);
      if (distance < bestDistance) { best = i; bestDistance = distance; }
    }
    return best;
  }

  setHover(index) {
    if (index === this.hovered) return;
    this.hovered = index;
    const route = index >= 0 ? this.graph.routeToRoot(index) : [];
    this.nodes.highlight(route, index);
    this.edges.highlightRoute(route);
    this.updateReadout(route);
    this.requestRender();
  }

  updateReadout(route) {
    const { readout, hovered } = this;
    if (hovered < 0) { readout.hidden = true; return; }
    const links = this.graph.adjacency[hovered].size;
    const hops = route.length - 1;
    readout.querySelector('[data-readout="name"]').textContent = `Node ${String(hovered).padStart(3, '0')}`;
    readout.querySelector('[data-readout="detail"]').textContent = hops === 0
      ? `Root node, ${links} links`
      : `${links} links, ${hops} ${hops === 1 ? 'hop' : 'hops'} to root`;
    readout.hidden = false;
    const p = this.project(hovered);
    const x = Math.min(Math.max(p.x + 14, 8), this.width - readout.offsetWidth - 8);
    const y = Math.min(Math.max(p.y - readout.offsetHeight - 10, 8), this.height - readout.offsetHeight - 8);
    readout.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  rotateBy(yaw, pitch, maxPitch) {
    if (this.hovered >= 0) this.setHover(-1);
    this.yaw += yaw;
    this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch + pitch));
    this.requestRender();
  }

  /** When the loop is idle (reduced motion), draw exactly one frame. */
  requestRender() {
    if (this.frame || this.pendingRender) return;
    this.pendingRender = requestAnimationFrame(() => {
      this.pendingRender = 0;
      this.render();
    });
  }

  get shouldAnimate() {
    return !this.reduced && !this.lost && this.onScreen && !document.hidden;
  }

  start() {
    if (this.frame) return;
    if (!this.shouldAnimate) { this.requestRender(); return; }
    this.lastTime = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  tick(time) {
    this.frame = requestAnimationFrame(this.tick);
    if (this.lastTime && time - this.lastTime < this.frameInterval - 2) return;
    const delta = this.lastTime ? Math.min(0.05, (time - this.lastTime) / 1000) : 1 / 60;
    this.lastTime = time;
    if (!this.interaction.dragging && this.hovered < 0) {
      this.yaw += (AUTO_SPIN + this.velocity) * delta;
      this.velocity *= Math.exp(-3.2 * delta);
    }
    this.pulses.update(delta);
    this.render();
  }

  render() {
    const { gl } = this;
    if (this.lost || !this.projection) return;
    const view = {
      projection: this.projection,
      rotation: rotationMatrix(this.yaw, this.pitch),
      distance: DISTANCE,
      pointScale: this.pointScale,
    };
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.ringProgram);
    // Attribute slots are shared between programs, so disable unused ones.
    for (let i = 1; i < 4; i += 1) gl.disableVertexAttribArray(i);
    bindAttribute(gl, this.ringAttribute, this.ringBuffer, 2);
    gl.uniformMatrix4fv(this.ringUniforms.uProjection, false, view.projection);
    gl.uniform1f(this.ringUniforms.uDistance, DISTANCE);
    gl.uniform3fv(this.ringUniforms.uColour, COLOURS.line);
    gl.uniform1f(this.ringUniforms.uAlpha, 0.2);
    gl.drawArrays(gl.LINES, 0, this.ring.length / 2);

    this.edges.draw(gl, view);
    this.nodes.draw(gl, view);
    if (!this.reduced) this.pulses.draw(gl, view);
  }

  destroy() {
    this.stop();
    cancelAnimationFrame(this.pendingRender);
    this.interaction.destroy();
    this.scope.destroy();
    this.edges.dispose(this.gl);
    this.nodes.dispose(this.gl);
    this.pulses.dispose(this.gl);
    this.gl.deleteBuffer(this.ringBuffer);
    this.gl.deleteProgram(this.ringProgram);
  }
}
