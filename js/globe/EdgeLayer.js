import { createProgram, createBuffer, bindAttribute, COLOURS } from './gl.js';
import { slerp } from './math.js';

const SEGMENTS = 12;

const VERTEX = `
attribute vec3 aPosition;
attribute float aHighlight;
uniform mat4 uProjection;
uniform mat4 uRotation;
uniform float uDistance;
varying float vDepth;
varying float vHighlight;
void main() {
  vec4 p = uRotation * vec4(aPosition, 1.0);
  vDepth = p.z;
  vHighlight = aHighlight;
  p.z -= uDistance;
  gl_Position = uProjection * p;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec3 uColour;
uniform vec3 uSignal;
uniform float uOpacity;
varying float vDepth;
varying float vHighlight;
void main() {
  float front = smoothstep(-0.7, 0.9, vDepth);
  float alpha = mix(0.05, 0.40, front) * uOpacity;
  alpha = mix(alpha, 0.35 + 0.6 * front, vHighlight);
  vec3 colour = mix(uColour, uSignal, vHighlight);
  gl_FragColor = vec4(colour * alpha, alpha);
}`;

/** Point on the arc between two nodes; longer links lift slightly off the surface. */
export function arcPoint(a, b, t) {
  const p = slerp(a, b, t);
  const span = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Short links hug the sphere; only long-haul links rise visibly above it.
  const lift = 1 + Math.sin(Math.PI * t) * span * span * 0.04;
  return [p[0] * lift, p[1] * lift, p[2] * lift];
}

export class EdgeLayer {
  constructor(graph) {
    this.graph = graph;
    this.vertexCount = graph.edges.length * SEGMENTS * 2;
    this.positions = new Float32Array(this.vertexCount * 3);
    this.highlight = new Float32Array(this.vertexCount);
    this.dirty = false;

    let v = 0;
    graph.edges.forEach(([a, b]) => {
      for (let s = 0; s < SEGMENTS; s += 1) {
        for (const t of [s / SEGMENTS, (s + 1) / SEGMENTS]) {
          this.positions.set(arcPoint(graph.nodes[a], graph.nodes[b], t), v * 3);
          v += 1;
        }
      }
    });

    this.edgeIndex = new Map(graph.edges.map(([a, b], i) => [key(a, b), i]));
  }

  init(gl) {
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    this.positionBuffer = createBuffer(gl, this.positions);
    this.highlightBuffer = createBuffer(gl, this.highlight, gl.DYNAMIC_DRAW);
    this.attributes = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      highlight: gl.getAttribLocation(this.program, 'aHighlight'),
    };
    this.uniforms = Object.fromEntries(
      ['uProjection', 'uRotation', 'uDistance', 'uColour', 'uSignal', 'uOpacity']
        .map((name) => [name, gl.getUniformLocation(this.program, name)]),
    );
  }

  /** Light up the links that make up a route (array of node indices). */
  highlightRoute(route = []) {
    this.highlight.fill(0);
    for (let i = 0; i < route.length - 1; i += 1) {
      const edge = this.edgeIndex.get(key(route[i], route[i + 1]));
      if (edge === undefined) continue;
      const start = edge * SEGMENTS * 2;
      this.highlight.fill(1, start, start + SEGMENTS * 2);
    }
    this.dirty = true;
  }

  draw(gl, view) {
    gl.useProgram(this.program);
    if (this.dirty) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.highlightBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.highlight);
      this.dirty = false;
    }
    bindAttribute(gl, this.attributes.position, this.positionBuffer, 3);
    bindAttribute(gl, this.attributes.highlight, this.highlightBuffer, 1);
    gl.uniformMatrix4fv(this.uniforms.uProjection, false, view.projection);
    gl.uniformMatrix4fv(this.uniforms.uRotation, false, view.rotation);
    gl.uniform1f(this.uniforms.uDistance, view.distance);
    gl.uniform3fv(this.uniforms.uColour, COLOURS.line);
    gl.uniform3fv(this.uniforms.uSignal, COLOURS.signal);
    gl.uniform1f(this.uniforms.uOpacity, 1);
    gl.drawArrays(gl.LINES, 0, this.vertexCount);
  }

  dispose(gl) {
    gl.deleteBuffer(this.positionBuffer);
    gl.deleteBuffer(this.highlightBuffer);
    gl.deleteProgram(this.program);
  }
}

const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
