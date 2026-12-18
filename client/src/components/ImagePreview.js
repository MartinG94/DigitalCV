import React from 'react';
import { Maximize2, X } from 'lucide-react';
import { isMediaUrl } from '../../../shared/media.mjs';
import { h } from './ui.js';

export function ImagePreview({ title, sources, diploma = false }) {
  const dialog = React.useRef(null);
  const [active, setActive] = React.useState(null);
  const [failed, setFailed] = React.useState([]);
  const images = [...new Set(sources)].filter(src =>
    (isMediaUrl(src) || (diploma && typeof src === 'string' && src.startsWith('blob:'))) && !failed.includes(src)
  );
  if (!images.length) return null;

  const pair = images.length > 1;
  const className = diploma ? 'diploma-visual' : pair ? 'work-visual phone-pair' : 'work-visual';
  return h('div', { className },
    ...images.map((src, index) => {
      const label = pair ? `${title} · Captura ${index + 1} de ${images.length}` : title;
      return h('a', {
        href: src, className: 'preview-trigger', key: src,
        'aria-label': `Ampliar ${label}`, 'aria-haspopup': 'dialog',
        onClick: event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
          event.preventDefault();
          setActive({ src, label });
          dialog.current.showModal();
        }
      },
      h('img', { src, alt: label, loading: 'lazy', decoding: 'async',
        onError: () => setFailed(previous => [...previous, src]) }),
      h('span', { className: 'preview-zoom', 'aria-hidden': true }, h(Maximize2, { size: 15 }))
      );
    }),
    h('dialog', {
      ref: dialog, className: 'image-viewer', 'aria-label': active?.label || title,
      onClose: () => setActive(null),
      onClick: event => { if (event.target === event.currentTarget) dialog.current.close(); }
    },
    h('div', { className: 'viewer-bar' },
      h('strong', null, active?.label),
      h('button', { type: 'button', 'aria-label': 'Cerrar vista ampliada',
        onClick: () => dialog.current.close() }, h(X, { size: 22 }))
    ),
    active && h('img', { src: active.src, alt: active.label }))
  );
}
