import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { h } from '../../components/ui.js';
import { SkillDisplay } from '../../components/admin/SkillDisplay.jsx';
import { InterestReport } from '../../components/admin/InterestReport.jsx';

export function AdminDashboard() {
  const navigate = useNavigate();
  const [publishedRevision, setPublishedRevision] = useState(0);
  return h(
    'section',
    null,
    h(InterestReport, { key: publishedRevision }),
    h(SkillDisplay, { onPublished: draft => setPublishedRevision(draft.revision) }),
    h(
      'div',
      { className: 'admin-action-row' },
      h('button', { className: 'btn', type: 'button', onClick: () => navigate('/admin/content') }, 'Editar contenido'),
      h('button', { className: 'btn btn-secondary', type: 'button', onClick: () => navigate('/admin/preview', { state: { from: '/admin' } }) }, 'Vista previa completa')
    )
  );
}
