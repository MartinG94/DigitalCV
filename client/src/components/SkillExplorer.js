import React from 'react';
import { ArrowUpRight, BriefcaseBusiness, ChevronDown, ChevronRight, FolderOpen, Search, X } from 'lucide-react';
import { h, SkillBadge } from './ui.js';
import { matchesSkill, skillCatalog, skillKey } from './skillLinks.js';
import { trackEvent } from '../services/trackingService.js';

function SkillEntry({ skill, open }) {
  const badge = h(SkillBadge, { skill: skill.name });
  if (!skill.uses.length) return badge;
  const jobs = skill.uses.filter(use => use.kind === 'experiencia').length;
  const projects = skill.uses.length - jobs;
  const count = [
    projects && (projects === 1 ? '1 proyecto' : projects + ' proyectos'),
    jobs && (jobs === 1 ? '1 experiencia' : jobs + ' experiencias')
  ].filter(Boolean).join(' · ');

  // Sin JavaScript el desplegable mantiene los enlaces a las fichas originales.
  return h('details', { className: 'skill-entry' },
    h('summary', {
      onClick: event => open(event, skill), 'aria-haspopup': 'dialog',
      'aria-label': skill.name + ' · ' + count
    }, badge, h('small', null, count),
    h('small', { className: 'skill-count-short' }, jobs && projects ? skill.uses.length + ' ejemplos' : count),
    h(ChevronRight, { size: 17, 'aria-hidden': true })),
    h('div', { className: 'skill-links' }, ...skill.uses.map(use =>
      h('a', { key: use.id, href: '#' + use.id }, use.title)))
  );
}

function SkillDialog({ skill, dialog, select }) {
  const id = React.useId();
  React.useLayoutEffect(() => {
    if (!skill) return;
    const node = dialog.current;
    if (!node.open) node.showModal();
    node.scrollTop = 0;
    node.querySelector('h3').focus({ preventScroll: true });
  }, [skill, dialog]);

  function group(kind, label, Icon) {
    const uses = skill.uses.filter(use => use.kind === kind);
    if (!uses.length) return null;
    return h('div', { className: 'skill-uses' },
      h('h4', null, h(Icon, { size: 17, 'aria-hidden': true }), label),
      ...uses.map(use => h('a', {
        key: use.id, href: '#' + use.id, onClick: () => {
          dialog.current.close();
          if (kind === 'proyecto') {
            trackEvent({ type: 'click', target: 'project-skill', section: 'habilidades', label: 'project:' + use.title });
          }
        }
      },
      h('strong', null, use.title, h(ArrowUpRight, { size: 18, 'aria-hidden': true })),
      use.detail && h('small', null, use.detail),
      use.text && h('p', null, use.text)))
    );
  }

  const related = skill && [...skill.related].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return h('dialog', {
    ref: dialog, className: 'skill-dialog', 'aria-labelledby': id,
    onClose: () => select(null),
    onClick: event => { if (event.target === event.currentTarget) dialog.current.close(); }
  }, skill && h('div', null,
    h('header', null,
      h('div', null, h('small', null, skill.category),
        h('h3', { id, tabIndex: -1 }, h(SkillBadge, { skill: skill.name }))),
      h('button', {
        type: 'button', className: 'round-link', 'aria-label': 'Cerrar detalle de habilidad',
        onClick: () => dialog.current.close()
      }, h(X, { size: 22, 'aria-hidden': true }))
    ),
    group('experiencia', 'Experiencia', BriefcaseBusiness),
    group('proyecto', 'Proyectos', FolderOpen),
    related.length > 0 && h('div', { className: 'skill-related' },
      h('h4', null, 'Habilidades relacionadas'),
      h('div', { className: 'tag-list' }, ...related.map(([other]) =>
        h('button', { key: other.key, type: 'button', onClick: () => select(other.key, 'skill-related') },
          h(SkillBadge, { skill: other.name }))))
    )
  ));
}

function resultMessage(matches, filtered) {
  const linked = matches.some(skill => skill.uses.length);
  if (!filtered) return linked ? 'Elegí una habilidad para ver dónde la usé.' : null;
  if (!matches.length) return 'No hay habilidades que coincidan con estos filtros.';
  const total = matches.length === 1 ? '1 habilidad' : matches.length + ' habilidades';
  return linked ? total : total + ' · Sin ejemplos vinculados por ahora.';
}

export function SkillExplorer({ skills, primary = [], projects, experience }) {
  const catalog = React.useMemo(() => skillCatalog({ skills, primary, projects, experience }),
    [skills, primary, projects, experience]);
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState('');
  const [active, setActive] = React.useState(null);
  const dialog = React.useRef(null);
  const search = React.useRef(null);
  const all = [...catalog.values()];
  const categories = [...new Set(all.map(skill => skill.category))];
  const filtered = Boolean(query.trim() || category);
  const matches = all.filter(skill => matchesSkill(skill, query.trim(), category));
  const main = new Set(primary.map(skillKey));
  const featured = filtered ? [] : matches.filter(skill => skill.uses.length)
    .sort((a, b) => Number(main.has(b.key)) - Number(main.has(a.key)) || b.uses.length - a.uses.length)
    .slice(0, 8);
  const rest = matches.filter(skill => !featured.includes(skill));

  function select(key, target = 'skill-open') {
    setActive(key);
    if (key !== null) {
      trackEvent({ type: 'click', target, section: 'habilidades', label: 'skill:' + catalog.get(key).name });
    }
  }

  function open(event, skill) {
    if (!dialog.current?.showModal) return;
    event.preventDefault();
    select(skill.key);
  }

  function reset() {
    setCategory('');
    setQuery('');
    search.current.focus();
  }

  const entry = skill => h(SkillEntry, { key: skill.key, skill, open });
  const groups = categories.map(name => {
    const items = rest.filter(skill => skill.category === name);
    return items.length > 0 && h('div', { key: name, className: 'toolkit-row' },
      h('h3', null, name), h('div', { className: 'tag-list' }, ...items.map(entry))
    );
  });

  return h('div', { className: 'skill-explorer' },
    h('div', { className: 'skill-filters' },
      h('label', null, h(Search, { size: 19, 'aria-hidden': true }),
        h('input', {
          ref: search, type: 'search', placeholder: 'Buscar habilidad', 'aria-label': 'Buscar habilidad',
          value: query, onChange: event => setQuery(event.target.value)
        })),
      h('select', {
        value: category, 'aria-label': 'Filtrar por categoría', onChange: event => setCategory(event.target.value)
      }, h('option', { value: '' }, 'Todas las categorías'),
      ...categories.map(name => h('option', { key: name, value: name }, name))),
      filtered && h('button', { type: 'button', onClick: reset }, 'Limpiar filtros')
    ),
    h('p', { role: 'status', className: 'skill-status' }, resultMessage(matches, filtered)),
    featured.length > 0 && h('div', { className: 'skill-grid' }, ...featured.map(entry)),
    featured.length && rest.length ? h('details', { className: 'skills-more' },
      h('summary', null, h('span', null, 'Ver más habilidades'), h('span', null, 'Ver menos'),
        h(ChevronDown, { size: 18, 'aria-hidden': true })),
      ...groups
    ) : groups,
    h(SkillDialog, { skill: catalog.get(active), dialog, select })
  );
}
