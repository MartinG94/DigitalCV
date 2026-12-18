import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CodeXml, Copy, FlaskConical, Moon, Sun } from 'lucide-react';
import { labPath, visibleExperiments } from '../../../shared/experiments.mjs';
import { LabCards, LabTags } from '../components/LabSection.jsx';
import { StackIllustration } from '../components/StackIllustration.jsx';
import { Footer } from '../components/Footer.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { trackEvent } from '../services/trackingService.js';

function ThemeDemo() {
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  function tryTheme(event) {
    toggleTheme(event, event.detail ? { x: event.clientX, y: event.clientY } : undefined);
  }
  return (
    <button type="button" className="lab-theme-demo" onClick={tryTheme}>
      <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
      <strong>Probar el modo {theme === 'dark' ? 'claro' : 'oscuro'}</strong>
      <span>Elegí cualquier punto del recuadro</span>
    </button>
  );
}

function ExampleCode({ code }) {
  const [status, setStatus] = React.useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('Copiado');
    } catch {
      setStatus('Seleccioná el texto para copiarlo.');
    }
  }
  const Icon = status === 'Copiado' ? Check : Copy;
  return (
    <section className="lab-snippet">
      <div>
        <h2>Fragmento de código</h2>
        <button type="button" className="social-link" onClick={copy} aria-live="polite">
          <Icon size={16} aria-hidden="true" />{status || 'Copiar'}
        </button>
      </div>
      <pre tabIndex={0} aria-label="Código del experimento"><code>{code}</code></pre>
    </section>
  );
}

function Experiment({ item, preview }) {
  return (
    <article>
      <div className={'lab-lead' + (item.demo ? ' with-demo' : '')}>
        <div>
          <div className="lab-type"><FlaskConical size={17} aria-hidden="true" />
            {preview && !item.visible ? 'Experimento oculto' : 'Experimento'}</div>
          <h1>{item.title}</h1>
          <p>{item.summary}</p>
          <LabTags items={item.technologies} />
          <div className="lab-links">
            {item.demoUrl && <a className="portfolio-btn primary" href={item.demoUrl} target="_blank" rel="noopener noreferrer">
              Abrir demo <ArrowUpRight size={18} aria-hidden="true" /></a>}
            {item.repoUrl && <a className="social-link" href={item.repoUrl} target="_blank" rel="noopener noreferrer">
              <CodeXml size={19} aria-hidden="true" />Ver código fuente <ArrowUpRight size={16} aria-hidden="true" /></a>}
          </div>
        </div>
        {item.demo === 'architecture' && <StackIllustration />}
        {item.demo === 'theme' && <ThemeDemo />}
      </div>
      <div className="lab-notes">
        <h2>Cómo funciona</h2>
        {item.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
        {item.code && <ExampleCode code={item.code} />}
      </div>
    </article>
  );
}

export function LabPage({ data, slug, preview = false }) {
  const { profile, experiments = [] } = data;
  const listed = visibleExperiments(experiments);
  const item = (preview ? experiments : listed).find(entry => entry.slug === slug);
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  const title = item?.title || (slug ? 'Experimento no disponible' : 'Laboratorio tecnológico');
  const back = labPath('', preview);
  const home = preview ? '/admin/preview#lab' : '/#lab';
  React.useEffect(() => {
    const previous = document.title;
    document.title = (preview ? 'Vista previa · ' : '') + title + ' | ' + profile.name;
    const timer = setTimeout(() => {
      if (!preview && (!slug || item)) trackEvent({ type: 'page_view', section: 'lab', label: title });
    }, 0);
    return () => { clearTimeout(timer); document.title = previous; };
  }, [preview, title, profile.name, slug, item]);

  return (
    <div className="portfolio lab-page" id="inicio">
      <header className="site-header">
        <a className="skip-nav" href="#contenido">Saltar al contenido</a>
        <div className="wrap top-line">
          <a className="wordmark" href={home} aria-label="Volver al portfolio">MG<span aria-hidden="true">.</span></a>
          <a className="social-link" href={slug ? back : home}>
            <ArrowLeft size={17} aria-hidden="true" />{slug ? 'Laboratorio' : 'Portfolio'}
          </a>
          <button type="button" className="round-link" onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
            <Icon size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className="wrap" id="contenido" tabIndex={-1}>
        {item ? <>
          <Experiment item={item} preview={preview} />
          <a className="social-link lab-all" href={back}>Ver todos los experimentos <ArrowRight size={18} aria-hidden="true" /></a>
        </> : <>
          <div className="lab-lead">
            <div className="lab-type"><FlaskConical size={18} aria-hidden="true" />{profile.name}</div>
            <h1>{title}</h1>
          </div>
          {!slug && listed.length > 0 ? <LabCards experiments={listed} preview={preview} /> :
            <p>{slug ? 'Revisá la dirección o volvé al laboratorio.' : 'Todavía no hay experimentos visibles.'}</p>}
        </>}
      </main>
      <Footer profile={profile} />
    </div>
  );
}
