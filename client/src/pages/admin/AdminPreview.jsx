import React from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Home } from '../Home.jsx';
import { LabPage } from '../LabPage.jsx';
import { LanguageProvider } from '../../context/Language.js';
import { inEnglish } from '../../../../shared/english.mjs';
import { LoadingState, StatusMessage } from '../../components/ui.js';
import { PublishButton, formatDate } from '../../components/admin/PublishButton.jsx';
import { getDraft, getDraftPdf, getDraftCertificate } from '../../services/adminService.js';
import { isCertificateId } from '../../../../shared/pdf.mjs';

export function AdminPreview({ lab = false }) {
  const { slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const en = new URLSearchParams(location.search).get('lang') === 'en';
  // Los enlaces internos de la portada cambian el hash y pueden perder el estado de navegación.
  const origin = React.useRef(location.state);
  const [draft, setDraft] = React.useState(null);
  const [pdfUrl, setPdfUrl] = React.useState('');
  const [certificates, setCertificates] = React.useState(new Map());
  const [error, setError] = React.useState('');
  const [published, setPublished] = React.useState(false);

  React.useEffect(() => {
    window.scrollTo(0, 0);
    let active = true;
    let url;
    const links = new Map();
    async function load() {
      const snapshot = await getDraft();
      if (!active) return;
      if (lab) {
        setDraft(snapshot);
        return;
      }
      if (snapshot.content.settings?.cvUrl === '/api/cv/download' &&
          (!en || snapshot.content.settings.cvExport?.mode === 'auto')) {
        // Los enlaces de descarga no pueden enviar el token del panel.
        const file = await getDraftPdf(snapshot.revision, en);
        if (!active) return;
        url = URL.createObjectURL(file);
        setPdfUrl(url);
      }
      for (const { certificateId } of snapshot.content.achievements || []) {
        if (!isCertificateId(certificateId) || links.has(certificateId)) continue;
        const [file, cover] = await Promise.all([
          getDraftCertificate(certificateId, snapshot.revision),
          getDraftCertificate(certificateId, snapshot.revision, true).catch(() => null)
        ]);
        if (!active) return;
        links.set(certificateId, {
          pdf: URL.createObjectURL(file),
          image: cover && URL.createObjectURL(cover)
        });
      }
      setCertificates(links);
      setDraft(snapshot);
    }
    load().catch(err => { if (active) setError(err.message); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
      for (const { pdf, image } of links.values()) {
        URL.revokeObjectURL(pdf);
        if (image) URL.revokeObjectURL(image);
      }
    };
  }, [lab, en]);

  const back = () => {
    const state = origin.current;
    const route = ['/admin', '/admin/content', '/admin/settings', '/admin/projects', '/admin/lab'].includes(state?.from)
      ? state.from : lab ? '/admin/lab' : '/admin/content';
    navigate(route, { replace: true, state: { section: state?.section } });
  };

  if (error) return (
    <main className="loading-screen">
      <StatusMessage tone="danger">{error}</StatusMessage>
      <button type="button" className="btn" onClick={back}>Volver al editor</button>
    </main>
  );
  if (!draft) return <main className="loading-screen"><LoadingState title="Preparando vista previa" /></main>;

  const content = en ? inEnglish(draft.content) : draft.content;
  const data = { ...content, settings: { ...content.settings, cvUrl: pdfUrl || (en ? '' : content.settings.cvUrl) } };

  return (
    <div className="preview-page">
      <div className="preview-bar">
        <button type="button" className="btn btn-outline" onClick={back}>
          {origin.current?.from === '/admin' ? 'Volver al resumen' : 'Volver al editor'}
        </button>
        <div role="status">
          <strong>{published ? 'CV publicado' : 'Vista previa privada'}
            {pdfUrl && <> · <a href={pdfUrl} target="_blank" rel="noopener noreferrer">Ver PDF</a></>}
          </strong>
          <span>{draft.changedResources.length ? `Borrador del ${formatDate(draft.savedAt)}` : 'Coincide con la portada'}</span>
        </div>
        <PublishButton draft={draft} onPublished={result => { setDraft(result); setPublished(true); }} />
      </div>
      <LanguageProvider en={en} available>
        {lab ? <LabPage data={data} preview slug={slug} /> : <Home data={data} preview certificates={certificates} />}
      </LanguageProvider>
    </div>
  );
}
