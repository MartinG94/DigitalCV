import React from 'react';
import { PublishButton, formatDate, sectionNames } from './PublishButton.jsx';

export function DraftToolbar({ draft, unsaved, saving, onSave, onPreview, onPublished }) {
  const pending = draft.changedResources.length > 0;
  const dirty = unsaved.length > 0;
  const state = dirty ? 'Cambios sin guardar' : pending ? 'Borrador privado' : 'Publicado';
  let summary = draft.publishedAt ? `Última publicación el ${formatDate(draft.publishedAt)}` : 'La portada está al día.';
  if (dirty) summary = `Guardá para revisar y publicar · ${sectionNames(unsaved)}`;
  else if (!draft.hasPublished) summary = 'El CV todavía no está publicado.';
  else if (pending) summary = `Por publicar · ${sectionNames(draft.changedResources)}`;

  return (
    <section className="draft-toolbar" aria-label="Publicación del CV">
      <div className="draft-status" role="status">
        <div>
          <strong className={dirty || pending ? 'is-pending' : ''}>{state}</strong>
          {!dirty && pending && <time dateTime={draft.savedAt}>{formatDate(draft.savedAt)}</time>}
        </div>
        <span>{summary}</span>
      </div>
      <div className="publish-actions">
        <button type="button" className={dirty ? 'btn' : 'btn btn-secondary'} disabled={!dirty || saving} onClick={onSave}>
          {saving ? 'Guardando…' : 'Guardar borrador'}
        </button>
        <button type="button" className="btn btn-outline" disabled={dirty || saving} onClick={onPreview}>
          Vista previa
        </button>
        <PublishButton draft={draft} disabled={dirty || saving} onPublished={onPublished} />
      </div>
    </section>
  );
}
