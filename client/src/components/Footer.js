import { useLanguage } from '../context/Language.js';
import { ArrowUp } from 'lucide-react';
import { h } from './ui.js';

export function Footer({ profile }) {
  const { t } = useLanguage();
  return h('footer', { className: 'site-footer' },
    h('div', { className: 'wrap' },
      h('span', null, `© ${new Date().getFullYear()} ${profile.name}`),
      h('a', { href: '#inicio' }, t('Volver arriba', 'Back to top'), h(ArrowUp, { size: 16 }))
    )
  );
}
