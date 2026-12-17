// El usuario puede iniciar la animación sin cambiar sus preferencias del sistema.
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
    figure.removeAttribute('data-detached');
    canvas.style.removeProperty('transform');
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
      if (dirty) scene.resize(surface);
      if (!paused) {
        const ease = 1 - Math.exp(-9 * dt);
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
      surface = figure;
      figure.removeAttribute('data-detached');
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

  function place() {
    if (staticOnly()) return;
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
    if (staticOnly() || paused || event.pointerType === 'touch') return;
    target.x = Math.max(-1, Math.min(1, event.clientX / window.innerWidth * 2 - 1));
    target.y = Math.max(-1, Math.min(1, event.clientY / window.innerHeight * 2 - 1));
  }

  function center() { target.x = target.y = 0; }

  function bindPointer() {
    if (pointer.matches && !staticOnly()) {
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
  window.addEventListener('pagehide', () => { inPage = false; stop(); }, options);
  window.addEventListener('pageshow', () => { inPage = true; place(); sync(); }, options);
  window.addEventListener('scroll', place, options);
  window.addEventListener('resize', place, options);
  canvas.addEventListener('webglcontextlost', fallback, options);
  pointer.addEventListener('change', bindPointer, options);
  reduced.addEventListener('change', () => {
    manual = false;
    bindPointer();
    place();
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
      place();
      sync();
    },
    dispose
  };
}
