// El usuario puede iniciar la animación sin cambiar sus preferencias del sistema.
const loadScene = () => import('./stackScene.js');

export function mountStack(figure, canvas, onStatus, load = loadScene) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const controller = new AbortController();
  const { signal } = controller;
  const options = { signal, passive: true };
  let visible = !('IntersectionObserver' in window);
  let inPage = true;
  let manual = false;
  let paused = false;
  let loading = false;
  let scene;
  let frame;
  let last;
  let dirty = true;
  const target = { x: 0, y: 0, spread: 0, layer: -1 };
  const pose = { x: 0, y: 0, spread: 0, active: [0, 0, 0], time: 0 };
  const staticOnly = () => reduced.matches && !manual;

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = last = undefined;
  }

  function dispose() {
    controller.abort();
    observer?.disconnect();
    resize.disconnect();
    stop();
    scene?.dispose();
    scene = null;
  }

  function fallback() {
    if (signal.aborted) return;
    dispose();
    onStatus(manual ? 'unsupported' : 'unavailable');
  }

  function draw(now) {
    frame = undefined;
    const dt = last === undefined ? 0 : Math.min((now - last) / 1000, 0.05);
    last = now;
    try {
      if (dirty) scene.resize();
      if (!paused) {
        const ease = 1 - Math.exp(-7 * dt);
        pose.time += dt;
        for (const key of ['x', 'y', 'spread']) pose[key] += (target[key] - pose[key]) * ease;
        pose.active.forEach((value, i) => {
          pose.active[i] += ((i === target.layer ? 1 : 0) - value) * ease;
        });
      }
      scene.render(pose);
      if (dirty) onStatus(paused ? 'paused' : 'playing');
      dirty = false;
      if (!paused) frame = requestAnimationFrame(draw);
    } catch {
      fallback();
    }
  }

  async function start() {
    loading = true;
    if (manual) onStatus('loading');
    try {
      const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
      if (!context) return fallback();
      const { createStack } = await load();
      if (signal.aborted) return;
      const result = await createStack(canvas, context, signal);
      if (signal.aborted) return result?.dispose();
      scene = result;
      sync();
    } catch {
      fallback();
    }
  }

  function sync() {
    if (signal.aborted) return;
    if (staticOnly()) {
      stop();
      onStatus('static');
      dirty = true;
      return;
    }
    if (!visible || !inPage || document.hidden || (paused && !dirty)) {
      stop();
      return;
    }
    if (!scene && !loading) start();
    if (scene && frame === undefined) frame = requestAnimationFrame(draw);
  }

  function scroll() {
    if (!visible || staticOnly() || paused) return;
    const rect = figure.getBoundingClientRect();
    target.spread = Math.min(1, Math.max(0, (100 - rect.top) / (rect.height * 0.7)));
  }

  function move(event) {
    if (staticOnly() || paused || event.pointerType === 'touch') return;
    const rect = figure.getBoundingClientRect();
    target.x = (event.clientX - rect.left) / rect.width * 2 - 1;
    target.y = (event.clientY - rect.top) / rect.height * 2 - 1;
  }

  function center() { target.x = target.y = 0; }

  function bindPointer() {
    if (pointer.matches && !staticOnly()) {
      figure.addEventListener('pointermove', move, options);
      figure.addEventListener('pointerleave', center, options);
    } else {
      figure.removeEventListener('pointermove', move);
      figure.removeEventListener('pointerleave', center);
      center();
    }
  }

  const observer = visible ? null : new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    scroll();
    sync();
  });
  const resize = new ResizeObserver(() => { dirty = true; scroll(); sync(); });
  observer?.observe(figure);
  resize.observe(canvas);
  document.addEventListener('visibilitychange', sync, options);
  window.addEventListener('pagehide', () => { inPage = false; stop(); }, options);
  window.addEventListener('pageshow', () => { inPage = true; sync(); }, options);
  window.addEventListener('scroll', scroll, options);
  canvas.addEventListener('webglcontextlost', fallback, options);
  pointer.addEventListener('change', bindPointer, options);
  reduced.addEventListener('change', () => {
    manual = false;
    bindPointer();
    scroll();
    sync();
  }, options);
  bindPointer();
  sync();

  return {
    select(layer) { target.layer = layer; },
    pause(value) {
      paused = value;
      if (!paused && reduced.matches) manual = true;
      if (scene) onStatus(paused ? 'paused' : 'playing');
      bindPointer();
      scroll();
      sync();
    },
    dispose
  };
}
