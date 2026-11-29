/** Mounts the hero network: WebGL when possible, a static SVG otherwise. */
import { createGraph } from './globe/graph.js';
import { GlobeCore } from './globe/GlobeCore.js';
import { renderFallback } from './globe/fallback.js';

export function initScene(root = document) {
  const stage = root.querySelector('[data-globe]');
  if (!stage) return null;

  const compact = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const graph = createGraph({ count: compact ? 130 : 230 });
  const canvas = stage.querySelector('canvas');
  const fallback = stage.querySelector('[data-globe-fallback]');
  const readout = stage.querySelector('[data-globe-readout]');
  const hint = root.querySelector('[data-globe-hint]');

  const setStatus = (status) => {
    stage.dataset.state = status;
    if (status !== 'ready' && !fallback.firstChild) renderFallback(fallback, graph);
    if (hint) hint.hidden = status !== 'ready';
    if (status === 'ready') stage.setAttribute('tabindex', '0');
    else stage.removeAttribute('tabindex');
  };

  try {
    const globe = new GlobeCore({ stage, canvas, readout, graph, compact, onStatus: setStatus });
    setStatus('ready');
    stage.globe = globe; // handy for debugging from the console
    return globe;
  } catch (error) {
    console.warn('Network globe: using the static fallback.', error.message);
    setStatus('unsupported');
    return null;
  }
}
