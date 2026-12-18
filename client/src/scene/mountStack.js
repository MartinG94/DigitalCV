import { architectures } from './architectures.js';
import { themeTransitionActive, themeTransitionEvent } from '../context/revealTheme.js';

const loadScene = () => import('./stackScene.js');

export function mountStack(figure, canvas, onStatus, load = loadScene) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const dock = canvas.parentElement;
  let surface = figure;
  const controller = new AbortController();
  const { signal } = controller;
  const options = { signal, passive: true };
  let visible = !('IntersectionObserver' in window);
  let inPage = true;
  let paused = false;
  let loading = false;
  let scene;
  let design = architectures[0];
  let transition = 0;
  let frame;
  let last;
  let dirty = true;
  const target = { x: 0, y: 0, spread: 0, layer: -1, highlight: -1 };
  const pose = { x: 0, y: 0, spread: 0, active: [0, 0, 0], highlight: [0, 0, 0], level: 0, time: 0 };

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = last = undefined;
  }

  function dispose() {
    controller.abort();
    observer?.disconnect();
    resize.disconnect();
    figure.removeAttribute('data-detached');
    canvas.style.removeProperty('transform');
    stop();
    scene?.dispose();
    scene = null;
  }

  function fallback() {
    if (signal.aborted) return;
    dispose();
    onStatus('unavailable');
  }

  function draw(now) {
    frame = undefined;
    const dt = last === undefined ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    try {
      if (dirty) scene.resize(surface);
      if (!paused) {
        const ease = 1 - Math.exp(-9 * dt);
        transition = Math.max(0, transition - dt / 0.65);
        // La preferencia del sistema atenúa el movimiento sin interrumpir la escena.
        const intensity = reduced.matches ? 0.55 : 1;
        pose.time += dt * intensity;
        for (const key of ['x', 'y', 'spread']) {
          pose[key] += (target[key] * intensity - pose[key]) * ease;
        }
      }
      const focus = paused || reduced.matches ? 1 : 1 - Math.exp(-5.5 * dt);
      pose.active.forEach((value, i) => {
        pose.active[i] += ((i === target.layer ? 1 : 0) - value) * focus;
        pose.highlight[i] += ((i === target.highlight ? 1 : 0) - pose.highlight[i]) * focus;
      });
      if (target.layer >= 0) pose.level += (target.layer - pose.level) * focus;
      const pulse = reduced.matches || paused ? 0 : 0.44 * Math.sin(Math.PI * transition) ** 2;
      scene.render(pulse ? { ...pose, spread: Math.min(1, pose.spread + pulse) } : pose);
      if (dirty) onStatus(paused ? 'paused' : 'playing');
      dirty = false;
      if (!paused) frame = requestAnimationFrame(draw);
    } catch {
      fallback();
    }
  }

  async function start() {
    loading = true;
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
      if (!context) return fallback();
      const { createStack } = await load();
      if (signal.aborted) return;
      const initial = design;
      const result = await createStack(canvas, context, signal, initial);
      if (signal.aborted) return result?.dispose();
      scene = result;
      if (initial !== design) changeArchitecture(design);
      sync();
    } catch {
      fallback();
    }
  }

  async function changeArchitecture(next) {
    design = next;
    if (!scene) return;
    try {
      if (await scene.changeArchitecture(next)) {
        transition = paused || reduced.matches ? 0 : 1;
        dirty = true;
        sync();
      }
    } catch {
      if (next === design) fallback();
    }
  }

  function sync() {
    if (signal.aborted) return;
    // El barrido usa el último fotograma en ambas capturas. No cambiar la
    // pausa del usuario ni acumular tiempo de animación durante el cambio.
    if (!visible || !inPage || document.hidden || themeTransitionActive() || (paused && !dirty)) {
      stop();
      return;
    }
    if (!scene && !loading) start();
    if (scene && frame === undefined) frame = requestAnimationFrame(draw);
  }

  function place() {
    const home = figure.getBoundingClientRect();
    if (!home.height) return;
    const corner = dock.getBoundingClientRect();
    if (!corner.width) return;
    const inHeader = corner.top < window.innerHeight / 2;
    const start = inHeader ? corner.bottom + 16 : 64;
    const distance = inHeader ? start + home.height * 0.92 : home.height * 0.9;
    const progress = paused ? 0 : Math.min(1, Math.max(0, (start - home.top) / distance));
    const next = progress === 1 ? dock : figure;
    if (next === dock && surface === dock) return;

    // La figura conserva su lugar en la grilla. El mismo canvas se traslada
    // desde esa caja hasta la esquina, también al desplazarse hacia arriba.
    const remaining = 1 - progress * progress * (3 - 2 * progress);
    const size = inHeader ? remaining : remaining * remaining;
    const dx = (home.left - corner.left) * size;
    // En móvil la pieza se achica debajo del menú antes de subir junto a MG.
    const dy = inHeader && progress > 0
      ? (start - corner.top) * (1 - progress ** 3)
      : (home.top - corner.top) * remaining;
    const scale = 1 + (home.width / corner.width - 1) * size;
    canvas.style.transform = next === dock ? 'none' : `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
    figure.toggleAttribute('data-detached', progress > 0.25);
    target.spread = 4 * remaining * (1 - remaining);
    if (surface !== next) {
      surface = next;
      dirty = true;
    }
  }

  function move(event) {
    if (paused || event.pointerType === 'touch') return;
    target.x = Math.max(-1, Math.min(1, event.clientX / window.innerWidth * 2 - 1));
    target.y = Math.max(-1, Math.min(1, event.clientY / window.innerHeight * 2 - 1));
  }

  function center() { target.x = target.y = 0; }

  function bindPointer() {
    if (pointer.matches) {
      window.addEventListener('pointermove', move, options);
      document.addEventListener('pointerleave', center, options);
      window.addEventListener('blur', center, options);
    } else {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', center);
      window.removeEventListener('blur', center);
      center();
    }
  }

  const observer = visible ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const resize = new ResizeObserver(() => { dirty = true; place(); sync(); });
  place();
  observer?.observe(canvas);
  resize.observe(figure);
  resize.observe(dock);
  document.addEventListener('visibilitychange', sync, options);
  document.addEventListener(themeTransitionEvent, sync, options);
  window.addEventListener('pagehide', () => { inPage = false; stop(); }, options);
  window.addEventListener('pageshow', () => { inPage = true; place(); sync(); }, options);
  window.addEventListener('scroll', place, options);
  window.addEventListener('resize', place, options);
  canvas.addEventListener('webglcontextlost', fallback, options);
  pointer.addEventListener('change', bindPointer, options);
  bindPointer();
  sync();

  return {
    changeArchitecture,
    pick(x, y) {
      if (!scene || surface === dock) return -1;
      return scene.pick(x, y);
    },
    select(layer, highlight = layer) {
      if (target.layer === layer && target.highlight === highlight) return;
      if (layer >= 0 && Math.max(...pose.active) < 0.01) pose.level = layer;
      target.layer = layer;
      target.highlight = highlight;
      if (paused) {
        dirty = true;
        sync();
      }
    },
    pause(value) {
      paused = value;
      if (scene) onStatus(paused ? 'paused' : 'playing');
      place();
      sync();
    },
    dispose
  };
}
