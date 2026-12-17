import React from 'react';
import { SkillIcon } from './SkillIcon.js';

export const h = React.createElement;

export function SkillBadge({ skill }) {
  return h('span', { className: 'skill-badge' }, h(SkillIcon, { skill }), skill);
}

export function LoadingState({ title = 'Cargando...', message = 'Estamos preparando la informacion.' }) {
  return h(
    'div',
    { className: 'state-box state-loading', role: 'status', 'aria-live': 'polite' },
    h('div', { className: 'loader' }),
    h('strong', null, title),
    message && h('p', null, message)
  );
}

export function EmptyState({ title = 'Sin datos todavia', message, action }) {
  return h(
    'div',
    { className: 'state-box state-empty' },
    h('strong', null, title),
    message && h('p', null, message),
    action
  );
}

export function StatusMessage({ tone = 'info', children }) {
  if (!children) return null;

  const className = tone === 'success'
    ? 'alert alert-success'
    : tone === 'warning'
      ? 'alert alert-warning'
      : tone === 'danger'
        ? 'alert alert-danger'
        : 'alert alert-info';

  return h('div', { className, role: tone === 'danger' ? 'alert' : 'status' }, children);
}
