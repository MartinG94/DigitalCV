import React from 'react';
import { StatusMessage } from '../ui.js';
import { publishDraft } from '../../services/adminService.js';
import { publicationError } from '../../../../shared/english.mjs';

export const resourceLabels = {
  profile: 'Perfil',
  experience: 'Experiencia',
  education: 'Formación',
  skills: 'Habilidades',
  projects: 'Proyectos',
  experiments: 'Laboratorio',
  achievements: 'Logros',
  english: 'Inglés',
  settings: 'Configuración'
};

export function sectionNames(resources) {
  return resources.map(name => resourceLabels[name]).join(', ');
}

export function formatDate(date) {
  return new Date(date).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short', hour12: false });
}

export function PublishButton({ draft, disabled, onPublished }) {
  const dialog = React.useRef(null);
  const [publishing, setPublishing] = React.useState(false);
  const [error, setError] = React.useState('');
  const pending = draft.changedResources;
  const issue = publicationError(draft.content);
  const diplomas = draft.content.achievements?.filter(item => item.certificateId) || [];

  async function confirm() {
    setPublishing(true);
    try {
      const result = await publishDraft(draft.revision);
      dialog.current.close();
      onPublished(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <>
      <button className="btn" type="button" disabled={disabled || publishing || !pending.length}
        onClick={() => { setError(''); dialog.current.showModal(); }}>
        Publicar cambios
      </button>
      <dialog ref={dialog} className="publish-dialog" aria-labelledby="confirm-publication"
        onCancel={event => { if (publishing) event.preventDefault(); }}>
        <span className="eyebrow">Portada pública</span>
        <h2 id="confirm-publication">¿Publicar el portfolio completo?</h2>
        <p>Quienes visiten el sitio verán la versión guardada el {formatDate(draft.savedAt)}.</p>
        <div className="publish-summary">
          <strong>{draft.hasPublished ? 'Secciones con cambios' : 'Primera publicación'}</strong>
          <p>{sectionNames(pending)}</p>
          {draft.content.settings?.cvUrl && <small>{draft.content.settings.cvExport?.mode === 'auto'
            ? draft.content.english?.enabled ? 'El CV se podrá descargar en español e inglés.' : 'Cualquiera podrá descargar el CV generado con los datos elegidos.'
            : 'Incluye el CV en PDF.'}</small>}
          {diplomas.map((item, index) => (
            <small key={index}>El PDF de «{item.title}» será público.</small>
          ))}
        </div>
        <StatusMessage tone="danger">{issue || error}</StatusMessage>
        <div className="publish-actions">
          <button type="button" className="btn btn-outline" disabled={publishing}
            onClick={() => dialog.current.close()}>Cancelar</button>
          <button type="button" className="btn" disabled={Boolean(issue) || publishing} onClick={confirm}>
            {publishing ? 'Publicando…' : 'Confirmar publicación'}
          </button>
        </div>
      </dialog>
    </>
  );
}
