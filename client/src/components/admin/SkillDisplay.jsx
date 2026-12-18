import React from 'react';
import { useNavigate } from 'react-router-dom';
import { getDraft, saveDraft } from '../../services/adminService.js';
import { StatusMessage } from '../ui.js';
import { PublishButton, sectionNames } from './PublishButton.jsx';

export function SkillDisplay({ onPublished }) {
  const navigate = useNavigate();
  const [draft, setDraft] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const enabled = draft?.content.settings.interactiveSkills === true;

  async function load() {
    setDraft(null);
    setError('');
    try {
      setDraft(await getDraft());
    } catch (err) {
      setError(err.message);
    }
  }

  React.useEffect(() => { load(); }, []);

  async function toggle() {
    setSaving(true);
    setError('');
    try {
      const settings = { ...draft.content.settings, interactiveSkills: !enabled };
      setDraft(await saveDraft({ settings }, draft.revision));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const pending = draft?.changedResources.length > 0;
  const preview = () => navigate('/admin/preview#habilidades', { state: { from: '/admin' } });
  return (
    <section className="admin-panel skill-display" aria-labelledby="display-title">
      <div>
        <h2 id="display-title">Habilidades interactivas</h2>
        <button type="button" role="switch" aria-checked={enabled} aria-labelledby="display-title"
          aria-describedby="display-description" disabled={!draft || saving || Boolean(error)} onClick={toggle} />
      </div>
      {draft && (
        <>
          <p id="display-description">{enabled
            ? 'Buscador, filtros y ejemplos de uso en proyectos y experiencias.'
            : 'Lista clásica de categorías con los íconos de cada habilidad.'}
            {' '}El interruptor guarda el cambio en el borrador.</p>
          <div className="skill-display-actions">
            <span role="status">{saving ? 'Guardando…' : pending
              ? 'Por publicar · ' + sectionNames(draft.changedResources)
              : 'Coincide con la portada'}</span>
            <button className="btn btn-outline" type="button" disabled={saving} onClick={preview}>Ver habilidades</button>
            <PublishButton draft={draft} disabled={saving || Boolean(error)} onPublished={snapshot => {
              setDraft(snapshot);
              onPublished(snapshot);
            }} />
          </div>
        </>
      )}
      {!draft && !error && <span role="status">Cargando configuración…</span>}
      <StatusMessage tone="danger">{error}</StatusMessage>
      {error && <button className="btn btn-outline" type="button" onClick={load}>Recargar borrador</button>}
    </section>
  );
}
