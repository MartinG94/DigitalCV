const blocks = [
  '.cv-heading', '.work-item', '.bio', '.job', '.education-card',
  '.toolkit-row', '.milestone', '.cv-contact .wrap > *'
].join(', ');

export function revealContent(root) {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if (!window.IntersectionObserver || !reduced || reduced.matches) return;

  // Dejá intacto lo que ya está a la vista, incluso al entrar por un enlace directo.
  const pending = [...root.querySelectorAll(blocks)].filter(node =>
    node.getBoundingClientRect().top >= window.innerHeight
  );
  if (!pending.length) return;

  const observer = new IntersectionObserver(entries => {
    let delay = 0;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || target.dataset.reveal !== 'waiting') continue;
      observer.unobserve(target);
      target.style.setProperty('--reveal-delay', `${delay}ms`);
      target.dataset.reveal = 'visible';
      delay = Math.min(150, delay + 75);
    }
  }, { rootMargin: '0px 0px -16px' });

  function showOnFocus(event) {
    const node = event.target.closest('[data-reveal]');
    if (!node) return;
    observer.unobserve(node);
    delete node.dataset.reveal;
    node.style.removeProperty('--reveal-delay');
  }

  function cleanup() {
    observer.disconnect();
    reduced.removeEventListener('change', cleanup);
    root.removeEventListener('focusin', showOnFocus);
    for (const node of pending) {
      delete node.dataset.reveal;
      node.style.removeProperty('--reveal-delay');
    }
  }

  for (const node of pending) {
    node.dataset.reveal = 'waiting';
    observer.observe(node);
  }
  root.addEventListener('focusin', showOnFocus);
  reduced.addEventListener('change', cleanup);
  return cleanup;
}
