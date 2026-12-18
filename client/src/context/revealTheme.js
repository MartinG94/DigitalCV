let current;
let firstReveal = true;

export const themeTransitionEvent = 'digitalcv:theme-transition';
export const themeTransitionActive = () => Boolean(current);

export function revealTheme(button, update, origin) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }

  // El centro del botón también funciona cuando se activa con el teclado.
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = origin?.x ?? left + width / 2;
  const y = origin?.y ?? top + height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  const transition = document.startViewTransition(() => {
    root.style.setProperty('--theme-x', x + 'px');
    root.style.setProperty('--theme-y', y + 'px');
    root.style.setProperty('--theme-radius', Math.ceil(radius) + 'px');
    root.dataset.themeSwitch = firstReveal ? 'first' : '';
    update();
  });
  current = transition;
  document.dispatchEvent(new Event(themeTransitionEvent));

  // Un segundo clic puede interrumpir la captura anterior antes de que esté lista.
  transition.ready.catch(() => {});
  function finish() {
    if (current !== transition) return;
    firstReveal = false;
    current = undefined;
    delete root.dataset.themeSwitch;
    root.style.removeProperty('--theme-x');
    root.style.removeProperty('--theme-y');
    root.style.removeProperty('--theme-radius');
    document.dispatchEvent(new Event(themeTransitionEvent));
  }
  transition.finished.then(finish, finish);
}
