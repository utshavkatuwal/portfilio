/**
 * Procedural network on a unit sphere. Pure data: no DOM, no WebGL.
 * Deterministic for a given seed, so every visit shows the same topology.
 */
import { normalize, dot } from './math.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGraph({ count = 200, neighbours = 3, seed = 977 } = {}) {
  const random = seededRandom(seed);
  const golden = Math.PI * (3 - Math.sqrt(5));

  // Fibonacci lattice gives even coverage; jitter stops it looking mechanical.
  const nodes = Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const jitter = 2.4 / Math.sqrt(count);
    return normalize([
      Math.cos(theta) * radius + (random() - 0.5) * jitter,
      y + (random() - 0.5) * jitter,
      Math.sin(theta) * radius + (random() - 0.5) * jitter,
    ]);
  });

  const edges = [];
  const adjacency = nodes.map(() => new Set());
  const connect = (a, b) => {
    if (a === b || adjacency[a].has(b)) return;
    adjacency[a].add(b);
    adjacency[b].add(a);
    edges.push([a, b]);
  };

  nodes.forEach((node, i) => {
    const nearest = nodes
      .map((other, j) => [j, dot(node, other)])
      .filter(([j]) => j !== i)
      .sort((p, q) => q[1] - p[1]);
    // Most nodes get two or three links; the variation reads as a real topology.
    const roll = random();
    const links = roll < 0.15 ? 1 : roll < 0.8 ? neighbours - 1 : neighbours + 1;
    nearest.slice(0, links).forEach(([j]) => connect(i, j));
  });

  // A few long-haul links give the mesh a backbone instead of a uniform lattice.
  for (let made = 0, tries = 0; made < Math.round(count * 0.09) && tries < count * 20; tries += 1) {
    const a = Math.floor(random() * count);
    const b = Math.floor(random() * count);
    const closeness = dot(nodes[a], nodes[b]);
    if (closeness > 0.4 && closeness < 0.84) {
      connect(a, b);
      made += 1;
    }
  }

  // Bridge any isolated clusters so every node has a route to the root.
  for (;;) {
    const reached = new Set(breadthFirst(adjacency, 0).order);
    if (reached.size === count) break;
    let best = null;
    for (const a of reached) {
      for (let b = 0; b < count; b += 1) {
        if (reached.has(b)) continue;
        const closeness = dot(nodes[a], nodes[b]);
        if (!best || closeness > best[2]) best = [a, b, closeness];
      }
    }
    connect(best[0], best[1]);
  }

  // The root is the node nearest the initial camera-facing point.
  const facing = normalize([-0.25, 0.3, 0.92]);
  let root = 0;
  nodes.forEach((node, i) => {
    if (dot(node, facing) > dot(nodes[root], facing)) root = i;
  });

  const tree = breadthFirst(adjacency, root);

  return {
    nodes,
    edges,
    adjacency,
    root,
    /** Shortest path (fewest hops) from `index` back to the root, inclusive. */
    routeToRoot(index) {
      const path = [index];
      while (path[path.length - 1] !== root) path.push(tree.parent[path[path.length - 1]]);
      return path;
    },
    random,
  };
}

function breadthFirst(adjacency, start) {
  const parent = new Array(adjacency.length).fill(-1);
  const seen = new Set([start]);
  const order = [start];
  for (let head = 0; head < order.length; head += 1) {
    for (const next of adjacency[order[head]]) {
      if (seen.has(next)) continue;
      seen.add(next);
      parent[next] = order[head];
      order.push(next);
    }
  }
  return { parent, order };
}
