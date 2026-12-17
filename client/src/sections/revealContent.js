const blocks = [
  '.cv-heading', '.work-item', '.bio', '.job', '.education-card',
  '.toolkit-row', '.milestone', '.cv-contact .wrap > *'
].join(', ');

export function revealContent(root) {
  if (!window.IntersectionObserver) return;

  // Esperar a que haya espacio para ver la entrada, también en pantallas bajas.
  const inset = Math.min(100, Math.round(window.innerHeight * 0.18));
  const pending = [...root.querySelectorAll(blocks)].filter(node =>
    node.getBoundingClientRect().top >= window.innerHeight - inset
  );
  if (!pending.length) return;

  const observer = new IntersectionObserver(entries => {
    let delay = 0;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || target.dataset.reveal !== 'waiting') continue;
      observer.unobserve(target);
      target.style.setProperty('--reveal-delay', `${delay}ms`);
      target.dataset.reveal = 'visible';
      delay = Math.min(300, delay + 100);
    }
  }, { rootMargin: `0px 0px -${inset}px` });

  function showOnFocus(event) {
    const node = event.target.closest('[data-reveal]');
    if (!node) return;
    observer.unobserve(node);
    delete node.dataset.reveal;
    node.style.removeProperty('--reveal-delay');
  }

  function cleanup() {
    observer.disconnect();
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
  return cleanup;
}
