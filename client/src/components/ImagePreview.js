import { useLanguage } from '../context/Language.js';
import React from 'react';
import { Maximize2, Play, X } from 'lucide-react';
import { isMediaUrl, isProjectVideo } from '../../../shared/media.mjs';
import { h } from './ui.js';
import { observePlayback } from '../services/interestTracking.js';
import { trackEvent } from '../services/trackingService.js';

const compactVideos = new Map(import.meta.env?.VIDEO_PREVIEWS);

export function ImagePreview({ title, sources, diploma = false, video }) {
  const { t } = useLanguage();
  const dialog = React.useRef(null);
  const player = React.useRef(null);
  const [active, setActive] = React.useState(null);
  const [failed, setFailed] = React.useState([]);
  const [hover, setHover] = React.useState(false);
  const canPlay = isProjectVideo(video) && !failed.includes(video);
  React.useLayoutEffect(() => {
    if (active && canPlay && player.current) return observePlayback(player.current, title);
  }, [active, canPlay, title]);
  const preview = compactVideos.get(video);
  const images = [...new Set(sources)].filter(src =>
    (isMediaUrl(src) || (diploma && typeof src === 'string' && src.startsWith('blob:'))) && !failed.includes(src)
  );
  if (!images.length && !canPlay) return null;

  const pair = !canPlay && images.length > 1;
  const className = diploma ? 'diploma-visual' : pair ? 'work-visual phone-pair' : 'work-visual';
  const fail = src => setFailed(previous => [...previous, src]);
  return h('div', { className },
    ...(canPlay ? [video] : images).map((src, index) => {
      const description = canPlay || diploma ? title : t(`vista de ${title}`, `${title} preview`);
      const label = pair ? `${description} · ${t('Captura', 'Screenshot')} ${index + 1} ${t('de', 'of')} ${images.length}` : description;
      const poster = canPlay ? images[0] : src;
      return h('a', {
        href: src, className: canPlay ? 'preview-trigger video-trigger' : 'preview-trigger', key: src,
        'aria-label': canPlay ? t(`Reproducir video de ${title}`, `Play ${title} video`) : t(`Ampliar ${label}`, `Enlarge ${label}`), 'aria-haspopup': 'dialog',
        onPointerEnter: event => {
          if (canPlay && event.pointerType === 'mouse' && !navigator.connection?.saveData &&
              window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
            setHover(true);
          }
        },
        onPointerLeave: () => setHover(false),
        onClick: event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
          event.preventDefault();
          setHover(false);
          setActive({ src, label });
          dialog.current.showModal();
          if (!canPlay && !diploma) {
            trackEvent({ type: 'click', target: 'project-image', label: 'project:' + title, section: 'proyectos' });
          }
        }
      },
      poster && h('img', { src: poster, alt: label, loading: 'lazy', decoding: 'async', onError: () => fail(poster) }),
      canPlay && hover && !active && h('video', {
        src: preview || src, poster, loop: Boolean(preview), muted: true, autoPlay: true,
        playsInline: true, 'aria-hidden': true, tabIndex: -1,
        onError: () => setHover(false), onEnded: () => setHover(false)
      }),
      canPlay
        ? h('span', { className: 'video-play', 'aria-hidden': true }, h(Play, { size: 16, fill: 'currentColor' }), t('Ver video', 'Watch video'))
        : h('span', { className: 'preview-zoom', 'aria-hidden': true }, h(Maximize2, { size: 15 }))
      );
    }),
    h('dialog', {
      ref: dialog, className: 'image-viewer', 'aria-label': active?.label || title,
      onClose: () => setActive(null),
      onClick: event => { if (event.target === event.currentTarget) dialog.current.close(); }
    },
    h('div', { className: 'viewer-bar' },
      h('strong', null, active?.label),
      h('button', { type: 'button', 'aria-label': t('Cerrar vista ampliada', 'Close preview'),
        onClick: () => dialog.current.close() }, h(X, { size: 22 }))
    ),
    active && (canPlay
      ? h('video', {
        ref: player, src: active.src, poster: images[0], controls: true, playsInline: true, autoPlay: true, 'aria-label': title,
        onError: () => { dialog.current.close(); fail(video); }
      })
      : h('img', { src: active.src, alt: active.label })))
  );
}
