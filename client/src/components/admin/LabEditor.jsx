import React from 'react';
import { ArrowDown, ArrowUp, Eye, Plus, Trash2 } from 'lucide-react';
import { labDemos, labLimits, labPath, suggestSlug } from '../../../../shared/experiments.mjs';

function ExperimentFields({ item, index, errors, update }) {
  function field(key, label, rows, hint) {
    const path = index + '.' + key;
    const id = 'experiment-' + index + '-' + key;
    const error = errors[path];
    const list = key === 'technologies';
    const Control = rows ? 'textarea' : 'input';
    return (
      <label key={key} className={'form-label' + (error ? ' has-error' : '')} htmlFor={id}>
        <span>{label}</span>
        <Control id={id} className="form-control" rows={rows} maxLength={labLimits[key]}
          spellCheck={['code', 'slug', 'demoUrl', 'repoUrl'].includes(key) ? false : undefined}
          value={list ? (item[key] || []).join('\n') : item[key] || ''}
          aria-invalid={Boolean(error)} aria-describedby={id + '-hint'}
          onChange={event => update({ [key]: list ? event.target.value.split('\n') : event.target.value })}
          onBlur={() => {
            if (list) update({ technologies: (item.technologies || []).map(name => name.trim()).filter(Boolean) });
            if (key === 'title' && !item.slug) update({ slug: suggestSlug(item.title) });
          }} />
        <small className={error ? 'field-error' : 'field-help'} id={id + '-hint'}>{error || hint}</small>
      </label>
    );
  }

  return (
    <div className="lab-fields">
      <div className="admin-form-grid">
        {field('title', 'Título', undefined, 'Al salir de este campo se sugiere una dirección si está vacía.')}
        {field('slug', 'Dirección del experimento', undefined, labPath(item.slug || 'mi-experimento'))}
      </div>
      {field('summary', 'Resumen', 2, 'Aparece en las tarjetas y en la descripción para buscadores. Hasta 280 caracteres.')}
      {field('body', 'Cómo funciona', 7, 'Explicá el problema, la solución y cómo probarla. Separá los párrafos con una línea vacía.')}
      <div className="admin-form-grid">
        {field('technologies', 'Tecnologías', 3, 'Opcional. Una por línea.')}
        <label className="form-label">
          <span>Demo interactiva</span>
          <select className="form-select" value={item.demo || ''} onChange={event => update({ demo: event.target.value })}>
            <option value="">Sin demo integrada</option>
            {Object.entries(labDemos).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
          </select>
          <small className="field-help">También podés enlazar una demo externa.</small>
        </label>
      </div>
      {field('code', 'Fragmento de código', 5, 'Opcional. Se muestra como texto. Revisá que no contenga datos privados ni credenciales.')}
      <div className="admin-form-grid">
        {field('demoUrl', 'Enlace a la demo', undefined, 'Opcional. URL completa de la demostración.')}
        {field('repoUrl', 'Enlace al código fuente', undefined, 'Opcional. Usá un repositorio público.')}
      </div>
      <label className="case-enable">
        <input type="checkbox" checked={item.visible} onChange={event => update({ visible: event.target.checked })} />
        Mostrar este experimento al publicar
      </label>
    </div>
  );
}

export function LabEditor({ items, errors, onChange, onPreview, dirty }) {
  const list = React.useRef(null);
  function edit(index) {
    requestAnimationFrame(() => {
      const editor = list.current?.querySelectorAll('details')[index];
      if (!editor) return;
      editor.open = true;
      editor.querySelector('input').focus();
    });
  }
  function add() {
    onChange([...items, { title: '', slug: '', summary: '', body: '', technologies: [], demo: '',
      code: '', demoUrl: '', repoUrl: '', visible: true }]);
    edit(items.length);
  }
  function move(index, to) {
    const next = [...items];
    next.splice(to, 0, ...next.splice(index, 1));
    onChange(next);
    edit(to);
  }
  function remove(item, index) {
    if (window.confirm('¿Quitar «' + (item.title || 'Nuevo experimento') + '»? La página se retirará al publicar.')) {
      onChange(items.filter((_, i) => i !== index));
    }
  }
  React.useLayoutEffect(() => {
    list.current.querySelectorAll('[aria-invalid="true"]').forEach(field => { field.closest('details').open = true; });
  }, [errors]);
  return (
    <div className="lab-editor" ref={list}>
      <div className="lab-edit-heading">
        <strong>{items.length === 1 ? '1 experimento' : items.length + ' experimentos'}</strong>
        <button className="btn" type="button" onClick={add}><Plus size={18} aria-hidden="true" />Agregar experimento</button>
      </div>
      {items.length === 0 && <p>Creá la primera ficha para mostrar el laboratorio en el portfolio.</p>}
      {items.map((item, index) => (
        <details key={index} className="admin-edit-card">
          <summary>
            <strong>{index + 1}. {item.title || 'Nuevo experimento'}</strong>
            <span>{item.visible ? 'Visible al publicar' : 'Oculto'}</span>
            <small>{labPath(item.slug || '…')}</small>
          </summary>
          <div className="lab-edit-controls">
            <button type="button" className="btn btn-outline btn-small" disabled={!index} onClick={() => move(index, index - 1)}>
              <ArrowUp aria-hidden="true" size={16} />Subir
            </button>
            <button type="button" className="btn btn-outline btn-small" disabled={index === items.length - 1} onClick={() => move(index, index + 1)}>
              <ArrowDown aria-hidden="true" size={16} />Bajar
            </button>
            <button type="button" className="btn btn-secondary btn-small" disabled={dirty} onClick={() => onPreview(item.slug)}>
              <Eye aria-hidden="true" size={16} />Ver borrador
            </button>
            <button type="button" className="btn btn-outline btn-small" onClick={() => remove(item, index)}>
              <Trash2 aria-hidden="true" size={16} />Quitar
            </button>
          </div>
          <ExperimentFields item={item} index={index} errors={errors}
            update={fields => onChange(items.map((entry, i) => i === index ? { ...entry, ...fields } : entry))} />
        </details>
      ))}
    </div>
  );
}
