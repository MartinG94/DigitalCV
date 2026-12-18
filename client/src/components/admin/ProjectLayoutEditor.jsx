import React from 'react';
import { ArrowDown, ArrowUp, Pencil } from 'lucide-react';
import { columnOptions } from '../../../../shared/projectLayout.mjs';

export function ProjectLayoutEditor({ projects, onChange, onUpdate }) {
  const list = React.useRef(null);
  const [announcement, setAnnouncement] = React.useState('');

  function move(index, step, name) {
    const to = index + step;
    const next = projects.slice();
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
    setAnnouncement(`${name}, posición ${to + 1} de ${next.length}.`);
    requestAnimationFrame(() => {
      const row = list.current?.children[to];
      const button = row?.querySelector(`[data-step="${step}"]:enabled`) || row?.querySelector('[data-step]:enabled');
      button?.focus();
    });
  }

  function edit(index) {
    const field = document.getElementById(`field-${index}-name`);
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center' });
  }

  return (
    <section className="project-layout" aria-labelledby="layout-heading">
      <h2 id="layout-heading">Orden y tamaño</h2>
      <ol ref={list}>
        {projects.map((project, index) => {
          const name = project.name || `Proyecto ${index + 1}`;
          return (
            <li key={index} className={project.columns === 2 ? 'layout-wide' : ''}>
              <button className="layout-name" type="button" onClick={() => edit(index)}
                aria-label={`Editar ficha de ${name}`} title="Ir a la ficha">
                <span>{String(index + 1).padStart(2, '0')}</span>
                {name}
                <Pencil size={14} aria-hidden="true" />
              </button>
              <div className="layout-controls">
                <select aria-label={`Ancho de ${name}`} value={project.columns}
                  onChange={event => onUpdate(index, { ...project, columns: Number(event.target.value) })}>
                  {columnOptions.map(size => (
                    <option key={size} value={size}>{size === 1 ? '1 columna' : '2 columnas'}</option>
                  ))}
                </select>
                <button type="button" data-step="-1" aria-label={`Subir ${name}`} title="Subir"
                  disabled={index === 0} onClick={() => move(index, -1, name)}>
                  <ArrowUp size={17} aria-hidden="true" />
                </button>
                <button type="button" data-step="1" aria-label={`Bajar ${name}`} title="Bajar"
                  disabled={index === projects.length - 1} onClick={() => move(index, 1, name)}>
                  <ArrowDown size={17} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <span className="visually-hidden" role="status">{announcement}</span>
    </section>
  );
}
