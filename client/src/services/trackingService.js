export function trackEvent(event) {
  if (window.location.pathname.toLowerCase().startsWith('/admin')) return Promise.resolve(null);

  const payload = {
    path: window.location.pathname,
    ...event
  };

  return fetch('/api/interaction', {
    method: 'POST',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true
  }).catch((error) => {
    if (location.hostname === 'localhost') {
      console.debug('No se pudo registrar la interaccion.', error);
    }
    return null;
  });
}
