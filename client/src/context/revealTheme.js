let current;

export function revealTheme(button, update) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }

  // El centro del botón también funciona cuando se activa con el teclado.
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  const overlay = document.querySelector('[data-theme-overlay]')?.getBoundingClientRect();
  const transition = document.startViewTransition(() => {
    if (overlay) root.style.setProperty('--overlay-origin', `${x - overlay.left}px ${y - overlay.top}px`);
    root.style.setProperty('--theme-x', x + 'px');
    root.style.setProperty('--theme-y', y + 'px');
    root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px');
    root.dataset.themeSwitch = '';
    update();
  });
  current = transition;

  // Un segundo clic puede interrumpir la captura anterior antes de que esté lista.
  transition.ready.catch(() => {});
  transition.finished.then(() => {
    if (current !== transition) return;
    current = undefined;
    delete root.dataset.themeSwitch;
    root.style.removeProperty('--overlay-origin');
    root.style.removeProperty('--theme-x');
    root.style.removeProperty('--theme-y');
    root.style.removeProperty('--theme-radius');
  });
}
