import { createProgram, createBuffer, bindAttribute, COLOURS } from './gl.js';

const VERTEX = `
attribute vec3 aPosition;
attribute float aSize;
attribute float aState;
uniform mat4 uProjection;
uniform mat4 uRotation;
uniform float uDistance;
uniform float uScale;
varying float vDepth;
varying float vState;
void main() {
  vec4 p = uRotation * vec4(aPosition, 1.0);
  vDepth = p.z;
  vState = aState;
  p.z -= uDistance;
  gl_Position = uProjection * p;
  float emphasis = 1.0 + step(0.5, aState) * 0.45 + step(1.5, aState) * 0.45;
  gl_PointSize = aSize * uScale * emphasis * (0.82 + 0.28 * vDepth);
}`;

const FRAGMENT = `
precision mediump float;
uniform vec3 uColour;
uniform vec3 uSignal;
varying float vDepth;
varying float vState;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float front = smoothstep(-0.6, 0.8, vDepth);
  float disc = 1.0 - smoothstep(0.72, 1.0, d);
  /* state: 0 idle, 1 on route / key node, 2 hovered or root (drawn as a ring) */
  float ring = step(1.5, vState);
  float shape = mix(disc, max(1.0 - smoothstep(0.30, 0.46, d), disc * smoothstep(0.55, 0.68, d)), ring);
  float lit = step(0.5, vState);
  float alpha = shape * mix(mix(0.16, 0.92, front), 0.45 + 0.55 * front, lit);
  vec3 colour = mix(uColour, uSignal, lit);
  gl_FragColor = vec4(colour * alpha, alpha);
}`;

export class NodeLayer {
  constructor(graph) {
    this.graph = graph;
    const count = graph.nodes.length;
    this.data = new Float32Array(count * 4); // x, y, z, size
    graph.nodes.forEach((node, i) => {
      const degree = graph.adjacency[i].size;
      this.data.set([...node, 3.1 + Math.max(0, degree - 2) * 1.1], i * 4);
    });
    // A handful of well-connected nodes carry the accent colour at rest.
    this.keyNodes = graph.nodes
      .map((_, i) => i)
      .sort((a, b) => graph.adjacency[b].size - graph.adjacency[a].size || a - b)
      .filter((_, rank) => rank % 3 === 0)
      .slice(0, Math.round(count * 0.05));
    this.state = new Float32Array(count);
    this.highlight();
  }

  highlight(route = [], hovered = -1) {
    this.state.fill(0);
    this.keyNodes.forEach((i) => { this.state[i] = 1; });
    route.forEach((i) => { this.state[i] = 1; });
    this.state[this.graph.root] = 2;
    if (hovered >= 0) this.state[hovered] = 2;
    this.dirty = true;
  }

  init(gl) {
    this.program = createProgram(gl, VERTEX, FRAGMENT);
    this.dataBuffer = createBuffer(gl, this.data);
    this.stateBuffer = createBuffer(gl, this.state, gl.DYNAMIC_DRAW);
    this.attributes = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      size: gl.getAttribLocation(this.program, 'aSize'),
      state: gl.getAttribLocation(this.program, 'aState'),
    };
    this.uniforms = Object.fromEntries(
      ['uProjection', 'uRotation', 'uDistance', 'uScale', 'uColour', 'uSignal']
        .map((name) => [name, gl.getUniformLocation(this.program, name)]),
    );
  }

  draw(gl, view) {
    gl.useProgram(this.program);
    if (this.dirty) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.stateBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.state);
      this.dirty = false;
    }
    bindAttribute(gl, this.attributes.position, this.dataBuffer, 3, 16, 0);
    bindAttribute(gl, this.attributes.size, this.dataBuffer, 1, 16, 12);
    bindAttribute(gl, this.attributes.state, this.stateBuffer, 1);
    gl.uniformMatrix4fv(this.uniforms.uProjection, false, view.projection);
    gl.uniformMatrix4fv(this.uniforms.uRotation, false, view.rotation);
    gl.uniform1f(this.uniforms.uDistance, view.distance);
    gl.uniform1f(this.uniforms.uScale, view.pointScale);
    gl.uniform3fv(this.uniforms.uColour, COLOURS.node);
    gl.uniform3fv(this.uniforms.uSignal, COLOURS.signal);
    gl.drawArrays(gl.POINTS, 0, this.graph.nodes.length);
  }

  dispose(gl) {
    gl.deleteBuffer(this.dataBuffer);
    gl.deleteBuffer(this.stateBuffer);
    gl.deleteProgram(this.program);
  }
}
