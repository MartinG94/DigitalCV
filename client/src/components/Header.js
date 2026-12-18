import { useLanguage, LanguageLink } from '../context/Language.js';
import React from 'react';
import { ArrowUpRight, Download, LayoutDashboard, Menu, Moon, Sun, X } from 'lucide-react';
import { h } from './ui.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { trackEvent } from '../services/trackingService.js';

const englishLabels = {
  inicio: 'Home', experiencia: 'Experience', proyectos: 'Projects', 'sobre-mi': 'About',
  formacion: 'Education', habilidades: 'Skills', logros: 'Achievements', lab: 'Lab', contacto: 'Contact'
};
const spanishLabels = {
  inicio: 'Inicio', experiencia: 'Experiencia', proyectos: 'Proyectos', 'sobre-mi': 'Sobre mí',
  formacion: 'Formación', habilidades: 'Habilidades', logros: 'Logros', lab: 'Lab', contacto: 'Contacto'
};

export function Header({ profile, preview, sections }) {
  const { t, en } = useLanguage();
  const auth = useAuth();
  const labels = en ? englishLabels : spanishLabels;
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState('inicio');
  const menu = React.useRef(null);
  const header = React.useRef(null);
  const cv = profile.contact?.cvPdf;
  const contact = !cv && sections.includes('contacto');
  const themeLabel = theme === 'dark' ? t('Cambiar a modo claro', 'Switch to light mode') : t('Cambiar a modo oscuro', 'Switch to dark mode');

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
    h('a', { href: '#contenido', className: 'skip-nav' }, t('Saltar al contenido', 'Skip to content')),
    h('div', { className: 'wrap top-line' },
      h('a', { href: '#inicio', className: 'wordmark', 'aria-label': t('MG · Inicio', 'MG · Home'), onClick: () => setOpen(false) },
        'MG', h('span', null, '.')),
      h('button', {
        ref: menu, type: 'button', className: 'round-link menu-trigger', 'aria-expanded': open,
        'aria-controls': 'site-nav', 'aria-label': open ? t('Cerrar menú', 'Close menu') : t('Abrir menú', 'Open menu'), onClick: () => setOpen(!open)
      }, h(open ? X : Menu, { size: 23 })),
      h('nav', { id: 'site-nav', className: open ? 'site-nav is-open' : 'site-nav', 'aria-label': t('Navegación principal', 'Main navigation') },
        ...sections.filter(id => !(contact && id === 'contacto')).map(id =>
          h('a', { key: id, href: `#${id}`, 'aria-current': active === id ? 'location' : undefined,
            onClick: () => navigate(id, labels[id]) }, labels[id])
        ),
        !preview && auth.status === 'authenticated' && h('a', { className: 'mobile-admin', href: '/admin' },
          t('Panel de administración', 'Admin panel'))
      ),
      h('div', { className: 'site-tools' },
        h(LanguageLink, { section: active, preview }),
        !preview && auth.status === 'authenticated' && h('a', { className: 'round-link', href: '/admin', 'aria-label': t('Panel de administración', 'Admin panel') },
          h(LayoutDashboard, { size: 19 })),
        h('button', { className: 'round-link', type: 'button', onClick: toggleTheme, 'aria-label': themeLabel, title: themeLabel },
          h(theme === 'dark' ? Sun : Moon, { size: 20 })),
        cv ? h('a', { className: 'portfolio-btn compact', href: cv, 'aria-label': t('Descargar CV', 'Download CV'), download: preview ? (en ? 'CV-draft-EN.pdf' : 'CV-borrador.pdf') : true,
          onClick: () => { setOpen(false); trackEvent({ type: 'click', target: 'cv-download', label: 'Header CV PDF' }); } },
          h(Download, { size: 16 }), h('span', null, h('span', { className: 'download-prefix' }, t('Descargar ', 'Download ')), 'CV'))
          : contact && h('a', { className: 'portfolio-btn compact', href: '#contacto', onClick: () => navigate('contacto', labels.contacto) },
            labels.contacto, h(ArrowUpRight, { size: 17 }))
      )
    )
  );
}
