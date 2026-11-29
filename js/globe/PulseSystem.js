import { createProgram, createBuffer, bindAttribute, COLOURS } from './gl.js';
import { arcPoint } from './EdgeLayer.js';

const TRAIL = 10; // line segments behind each packet
const TRAIL_LENGTH = 0.55; // in hops

const VERTEX = `
attribute vec3 aPosition;
attribute float aAlpha;
uniform mat4 uProjection;
uniform mat4 uRotation;
uniform float uDistance;
uniform float uPointSize;
varying float vAlpha;
void main() {
  vec4 p = uRotation * vec4(aPosition, 1.0);
  vAlpha = aAlpha * mix(0.12, 1.0, smoothstep(-0.5, 0.7, p.z));
  p.z -= uDistance;
  gl_Position = uProjection * p;
  gl_PointSize = uPointSize;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec3 uColour;
uniform float uRound;
varying float vAlpha;
void main() {
  float shape = 1.0;
  if (uRound > 0.5) shape = 1.0 - smoothstep(0.5, 1.0, length(gl_PointCoord - 0.5) * 2.0);
  float alpha = vAlpha * shape;
  gl_FragColor = vec4(uColour * alpha, alpha);
}`;

/**
 * Packets travelling hop by hop along real links of the graph. Purely
 * illustrative motion; nothing here represents network traffic.
 */
export class PulseSystem {
  constructor(graph, count) {
    this.graph = graph;
    this.pulses = Array.from({ length: count }, (_, i) => this.spawn({}, i / count));
    this.trails = new Float32Array(count * TRAIL * 2 * 4);
    this.heads = new Float32Array(count * 4);
  }

  spawn(pulse, progress = 0) {
    const { graph } = this;
    let route = [];
    while (route.length < 4) {
      route = graph.routeToRoot(Math.floor(graph.random() * graph.nodes.length)).slice(0, 8);
    }
    pulse.route = route;
    pulse.position = progress * (route.length - 1);
    pulse.speed = 0.8 + graph.random() * 0.7; // hops per second
    return pulse;
  }

  sample(route, at) {
    const clamped = Math.min(Math.max(at, 0), route.length - 1);
    const hop = Math.min(Math.floor(clamped), route.length - 2);
    return arcPoint(this.graph.nodes[route[hop]], this.graph.nodes[route[hop + 1]], clamped - hop);
  }

  update(delta) {
    this.pulses.forEach((pulse, p) => {
      pulse.position += pulse.speed * delta;
      if (pulse.position - TRAIL_LENGTH > pulse.route.length - 1) this.spawn(pulse);
      const end = pulse.route.length - 1;
      const headVisible = pulse.position <= end ? 1 : 0;
      this.heads.set([...this.sample(pulse.route, pulse.position), headVisible], p * 4);
      for (let s = 0; s < TRAIL; s += 1) {
        for (let k = 0; k < 2; k += 1) {
          const f = (s + k) / TRAIL;
          const at = pulse.position - TRAIL_LENGTH * f;
          const alpha = at < 0 || at > end ? 0 : (1 - f) * 0.9;
          this.trails.set([...this.sample(pulse.route, at), alpha], (p * TRAIL * 2 + s * 2 + k) * 4);
        }
      }
    });
    this.dirty = true;
  }

  init(gl) {
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    this.trailBuffer = createBuffer(gl, this.trails, gl.DYNAMIC_DRAW);
    this.headBuffer = createBuffer(gl, this.heads, gl.DYNAMIC_DRAW);
    this.attributes = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      alpha: gl.getAttribLocation(this.program, 'aAlpha'),
    };
    this.uniforms = Object.fromEntries(
      ['uProjection', 'uRotation', 'uDistance', 'uPointSize', 'uColour', 'uRound']
        .map((name) => [name, gl.getUniformLocation(this.program, name)]),
    );
    this.dirty = true;
  }

  draw(gl, view) {
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.uniforms.uProjection, false, view.projection);
    gl.uniformMatrix4fv(this.uniforms.uRotation, false, view.rotation);
    gl.uniform1f(this.uniforms.uDistance, view.distance);
    gl.uniform1f(this.uniforms.uPointSize, 5 * view.pointScale);
    gl.uniform3fv(this.uniforms.uColour, COLOURS.signal);

    const parts = [
      [this.trailBuffer, this.trails, gl.LINES, 0],
      [this.headBuffer, this.heads, gl.POINTS, 1],
    ];
    for (const [buffer, data, mode, round] of parts) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (this.dirty) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      bindAttribute(gl, this.attributes.position, buffer, 3, 16, 0);
      bindAttribute(gl, this.attributes.alpha, buffer, 1, 16, 12);
      gl.uniform1f(this.uniforms.uRound, round);
      gl.drawArrays(mode, 0, data.length / 4);
    }
    this.dirty = false;
  }

  dispose(gl) {
    gl.deleteBuffer(this.trailBuffer);
    gl.deleteBuffer(this.headBuffer);
    gl.deleteProgram(this.program);
  }
}
