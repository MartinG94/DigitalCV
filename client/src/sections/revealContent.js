const blocks = [
  '.cv-heading', '.work-item', '.bio', '.job', '.education-card',
  '.toolkit > .toolkit-row', '.skill-explorer', '.milestone', '.lab-card', '.cv-contact .wrap > *'
].join(', ');

export function revealContent(root) {
  if (!window.IntersectionObserver) return;

  const nodes = [...root.querySelectorAll(blocks)];
  if (!nodes.length) return;
  const header = Math.round(root.previousElementSibling?.getBoundingClientRect().bottom ?? 0);
  const bottomInset = Math.min(100, Math.round(window.innerHeight * 0.18));
  // Al subir con el menú móvil, el título queda cerca de la barra fija.
  const topInset = Math.min(48, bottomInset);

  function prepare(node, above) {
    node.dataset.reveal = 'waiting';
    node.dataset.from = above ? 'top' : 'bottom';
    node.style.removeProperty('--reveal-delay');
  }

  // Al salir se espera hasta perder de vista el bloque entero. Al entrar se deja
  // un margen para que la animación se vea sin parpadear cerca de los bordes.
  const exits = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting) prepare(target, boundingClientRect.bottom <= header);
    }
  }, { rootMargin: `-${header}px 0px 0px` });

  const entrances = new IntersectionObserver(entries => {
    const entering = entries.filter(({ target, isIntersecting }) =>
      isIntersecting && target.dataset.reveal === 'waiting'
    );
    if (entering[0]?.target.dataset.from === 'top') {
      entering.sort((a, b) => b.boundingClientRect.top - a.boundingClientRect.top);
    }
    entering.forEach(({ target }, index) => {
      target.style.setProperty('--reveal-delay', `${Math.min(index, 3) * 100}ms`);
      target.dataset.reveal = 'visible';
    });
  }, { rootMargin: `-${header + topInset}px 0px -${bottomInset}px` });

  function clearReveal(node) {
    delete node.dataset.reveal;
    delete node.dataset.from;
    node.style.removeProperty('--reveal-delay');
  }

  function showOnFocus(event) {
    const node = event.target.closest('[data-reveal]');
    if (node) clearReveal(node);
  }

  function cleanup() {
    entrances.disconnect();
    exits.disconnect();
    root.removeEventListener('focusin', showOnFocus);
    nodes.forEach(clearReveal);
  }

  // Respetar el contenido ya visible al llegar desde un enlace a una sección.
  const positions = nodes.map(node => node.getBoundingClientRect());
  nodes.forEach((node, index) => {
    const { top, bottom } = positions[index];
    if (bottom <= header || top >= window.innerHeight - bottomInset) prepare(node, bottom <= header);
    exits.observe(node);
    entrances.observe(node);
  });
  root.addEventListener('focusin', showOnFocus);
  return cleanup;
}
