/** Static SVG drawing of the same procedural graph, for browsers without WebGL. */
import { rotationMatrix, rotatePoint } from './math.js';

const NS = 'http://www.w3.org/2000/svg';

export function renderFallback(container, graph) {
  const matrix = rotationMatrix(0, 0);
  const points = graph.nodes.map((node) => {
    const [x, y, z] = rotatePoint(matrix, node);
    return { x: 200 + x * 168, y: 200 - y * 168, front: (z + 1) / 2 };
  });
  const element = (name, attributes) => {
    const el = document.createElementNS(NS, name);
    Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
    return el;
  };
  const svg = element('svg', { viewBox: '0 0 400 400', 'aria-hidden': 'true', focusable: 'false' });
  svg.append(element('circle', { cx: 200, cy: 200, r: 181, class: 'fallback-ring' }));
  graph.edges.forEach(([a, b]) => {
    const p = points[a];
    const q = points[b];
    svg.append(element('line', {
      x1: p.x.toFixed(1), y1: p.y.toFixed(1), x2: q.x.toFixed(1), y2: q.y.toFixed(1),
      class: 'fallback-edge', opacity: (0.06 + ((p.front + q.front) / 2) ** 2 * 0.45).toFixed(2),
    }));
  });
  points.forEach((p, i) => {
    svg.append(element('circle', {
      cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: i === graph.root ? 4 : 1.1 + p.front * 0.8,
      class: i === graph.root ? 'fallback-root' : 'fallback-node', opacity: (0.15 + p.front ** 2 * 0.8).toFixed(2),
    }));
  });
  container.replaceChildren(svg);
}
