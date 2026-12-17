import React from 'react';
import { ArrowUpRight, Download, LayoutDashboard, Menu, Moon, Sun, X } from 'lucide-react';
import { h } from './ui.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { trackEvent } from '../services/trackingService.js';

const links = [
  ['inicio', 'Inicio'], ['proyectos', 'Proyectos'], ['sobre-mi', 'Sobre mí'],
  ['experiencia', 'Experiencia'], ['formacion', 'Formación'], ['habilidades', 'Habilidades'],
  ['logros', 'Logros'], ['contacto', 'Contacto']
];

export function Header({ profile, preview, sections }) {
  const auth = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState('inicio');
  const menu = React.useRef(null);
  const header = React.useRef(null);
  const cv = profile.contact?.cvPdf;
  const contact = !cv && sections.includes('contacto');
  const themeLabel = theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  React.useEffect(() => {
    const targets = sections.map(id => document.getElementById(id)).filter(Boolean);
    const check = () => {
      if (!header.current) return;
      const edge = header.current.getBoundingClientRect().bottom + window.innerHeight * 0.22;
      const last = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const current = last ? targets.at(-1) : targets.findLast(node => node.getBoundingClientRect().top <= edge);
      setActive(current?.id || 'inicio');
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [sections]);

  React.useEffect(() => {
    if (!open) return;
    function close(event) {
      if (!header.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        menu.current?.focus();
      }
    }
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
    };
  }, [open]);

  function navigate(id, label) {
    setOpen(false);
    trackEvent({ type: 'click', target: 'nav', label, section: id });
  }

  return h('header', { className: 'site-header', ref: header },
    h('a', { href: '#contenido', className: 'skip-nav' }, 'Saltar al contenido'),
    h('div', { className: 'wrap top-line' },
      h('a', { href: '#inicio', className: 'wordmark', 'aria-label': 'MG · Inicio', onClick: () => setOpen(false) },
        'MG', h('span', null, '.')),
      h('button', {
        ref: menu, type: 'button', className: 'round-link menu-trigger', 'aria-expanded': open,
        'aria-controls': 'site-nav', 'aria-label': open ? 'Cerrar menú' : 'Abrir menú', onClick: () => setOpen(!open)
      }, h(open ? X : Menu, { size: 23 })),
      h('nav', { id: 'site-nav', className: open ? 'site-nav is-open' : 'site-nav', 'aria-label': 'Navegación principal' },
        ...links.filter(([id]) => sections.includes(id) && !(contact && id === 'contacto')).map(([id, label]) =>
          h('a', { key: id, href: `#${id}`, 'aria-current': active === id ? 'location' : undefined,
            onClick: () => navigate(id, label) }, label)
        )
      ),
      h('div', { className: 'site-tools' },
        !preview && auth.status === 'authenticated' && h('a', { className: 'round-link', href: '/admin', 'aria-label': 'Panel de administración' },
          h(LayoutDashboard, { size: 19 })),
        h('button', { className: 'round-link', type: 'button', onClick: toggleTheme, 'aria-label': themeLabel, title: themeLabel },
          h(theme === 'dark' ? Sun : Moon, { size: 20 })),
        cv ? h('a', { className: 'portfolio-btn compact', href: cv, 'aria-label': 'Descargar CV', download: preview ? 'CV-borrador.pdf' : true,
          onClick: () => { setOpen(false); trackEvent({ type: 'click', target: 'cv-download', label: 'Header CV PDF' }); } },
          h(Download, { size: 16 }), h('span', null, h('span', { className: 'download-prefix' }, 'Descargar '), 'CV'))
          : contact && h('a', { className: 'portfolio-btn compact', href: '#contacto', onClick: () => navigate('contacto', 'Contacto') },
            'Contacto', h(ArrowUpRight, { size: 17 }))
      )
    )
  );
}
