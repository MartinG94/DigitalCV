import React from 'react';
import { translationFields, translations } from '../../../../shared/english.mjs';

export function EnglishEditor({ data, onChange }) {
  const { english } = data;
  const [query, setQuery] = React.useState('');
  const [group, setGroup] = React.useState('');
  const [pending, setPending] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const fields = translationFields(data);
  const entries = translations(english);
  const groups = [...new Set(fields.map(field => field.group))];
  const required = fields.filter(field => !field.optional);
  const missing = ({ source, limit }) => !entries.get(source)?.trim() || entries.get(source).length > limit;
  const count = required.filter(missing).length;
  const search = query.trim().toLowerCase();

  function edit(source, text) {
    const next = new Map(entries);
    if (text) next.set(source, text);
    else next.delete(source);
    onChange({ ...english, entries: [...next].map(([source, text]) => ({ source, text })) });
  }

  return (
    <div className="english-editor">
      <label className="case-enable">
        <input type="checkbox" checked={english.enabled}
          onChange={event => onChange({ ...english, enabled: event.target.checked })} />
        Ofrecer la versión en inglés al publicar
      </label>
      <div>
        <strong aria-live="polite">{required.length - count} de {required.length} textos obligatorios completos</strong>
        <p>El mismo texto se traduce una vez, aunque aparezca en varias fichas. Si cambia el original, revisá su nueva entrada. Los términos opcionales conservan el original si los dejás vacíos.</p>
        <p>Guardá el borrador y elegí «Vista previa» para ver la versión en inglés. Podés guardar traducciones parciales. Para publicarlas completá todos los textos obligatorios.</p>
      </div>
      <div className="language-filters" onFocus={() => setEditing(null)}>
        <input type="search" className="form-control" placeholder="Buscar en ambos idiomas" aria-label="Buscar en ambos idiomas"
          value={query} onChange={event => setQuery(event.target.value)} />
        <select className="form-select" value={group} onChange={event => setGroup(event.target.value)} aria-label="Sección a traducir">
          <option value="">Todas las secciones</option>
          {groups.map(name => <option key={name}>{name}</option>)}
        </select>
        <label><input type="checkbox" checked={pending} onChange={event => setPending(event.target.checked)} /> Solo pendientes</label>
      </div>
      {groups.filter(name => !group || name === group).map(name => {
        const items = fields.filter(item => item.group === name && (editing === item.source || (
          (!pending || (!item.optional && missing(item))) &&
          (!search || [item.source, entries.get(item.source)].some(text => text?.toLowerCase().includes(search))))));
        if (!items.length) return null;
        const remaining = items.filter(item => !item.optional && missing(item)).length;
        return (
          <details className="admin-edit-card" key={name} open={Boolean(group || search || pending)}>
            <summary><strong>{name}</strong> · {items.length}{remaining ? ' · Pendientes ' + remaining : ''}</summary>
            {items.map(({ source, optional, limit }) => (
              <label className="translation-row" key={source}>
                <span>{source}<small>{optional ? 'Opcional' : 'Español'}</small></span>
                <textarea className="form-control" lang="en" maxLength={limit}
                  onFocus={() => setEditing(source)}
                  onBlur={event => {
                    const text = event.target.value;
                    if (text !== text.trim()) edit(source, text.trim());
                  }}
                  rows={Math.min(12, Math.max(2, Math.ceil(source.length / 50)))}
                  placeholder={optional ? 'Keep original' : 'English translation'}
                  value={entries.get(source) || ''} onChange={event => edit(source, event.target.value)} />
              </label>
            ))}
          </details>
        );
      })}
      <p className="no-translations">No hay textos que coincidan con estos filtros.</p>
    </div>
  );
}
