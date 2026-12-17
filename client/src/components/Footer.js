import { ArrowUp } from 'lucide-react';
import { h } from './ui.js';

export function Footer({ profile }) {
  return h('footer', { className: 'site-footer' },
    h('div', { className: 'wrap' },
      h('span', null, `© ${new Date().getFullYear()} ${profile.name}`),
      h('a', { href: '#inicio' }, 'Volver arriba', h(ArrowUp, { size: 16 }))
    )
  );
}
