import { useLanguage, LanguageLink } from '../context/Language.js';
import React from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CodeXml, Copy, FlaskConical, Moon, Sun } from 'lucide-react';
import { languagePath } from '../../../shared/english.mjs';
import { labPath, visibleExperiments } from '../../../shared/experiments.mjs';
import { LabCards, LabTags } from '../components/LabSection.jsx';
import { StackIllustration } from '../components/StackIllustration.jsx';
import { Footer } from '../components/Footer.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { trackEvent } from '../services/trackingService.js';

function ThemeDemo() {
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  function tryTheme(event) {
    toggleTheme(event, event.detail ? { x: event.clientX, y: event.clientY } : undefined);
  }
  return (
    <button type="button" className="lab-theme-demo" onClick={tryTheme}>
      <Icon size={56} strokeWidth={1.4} aria-hidden="true" />
      <strong>{theme === 'dark' ? t('Probar el modo claro', 'Try light mode') : t('Probar el modo oscuro', 'Try dark mode')}</strong>
      <span>{t('Elegí cualquier punto del recuadro', 'Choose any point inside the panel')}</span>
    </button>
  );
}

function ExampleCode({ code }) {
  const { t } = useLanguage();
  const [status, setStatus] = React.useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus(t('Copiado', 'Copied'));
    } catch {
      setStatus(t('Seleccioná el texto para copiarlo.', 'Select the text to copy it.'));
    }
  }
  const Icon = status === t('Copiado', 'Copied') ? Check : Copy;
  return (
    <section className="lab-snippet">
      <div>
        <h2>{t('Fragmento de código', 'Code sample')}</h2>
        <button type="button" className="social-link" onClick={copy} aria-live="polite">
          <Icon size={16} aria-hidden="true" />{status || t('Copiar', 'Copy')}
        </button>
      </div>
      <pre tabIndex={0} aria-label={t('Código del experimento', 'Experiment code')}><code>{code}</code></pre>
    </section>
  );
}

function Experiment({ item, preview }) {
  const { t } = useLanguage();
  return (
    <article>
      <div className={'lab-lead' + (item.demo ? ' with-demo' : '')}>
        <div>
          <div className="lab-type"><FlaskConical size={17} aria-hidden="true" />
            {preview && !item.visible ? t('Experimento oculto', 'Hidden experiment') : t('Experimento', 'Experiment')}</div>
          <h1>{item.title}</h1>
          <p>{item.summary}</p>
          <LabTags items={item.technologies} />
          <div className="lab-links">
            {item.demoUrl && <a className="portfolio-btn primary" href={item.demoUrl} target="_blank" rel="noopener noreferrer">
              {t('Abrir demo', 'Open demo')} <ArrowUpRight size={18} aria-hidden="true" /></a>}
            {item.repoUrl && <a className="social-link" href={item.repoUrl} target="_blank" rel="noopener noreferrer">
              <CodeXml size={19} aria-hidden="true" />{t('Ver código fuente', 'View source code')} <ArrowUpRight size={16} aria-hidden="true" /></a>}
          </div>
        </div>
        {item.demo === 'architecture' && <StackIllustration />}
        {item.demo === 'theme' && <ThemeDemo />}
      </div>
      <div className="lab-notes">
        <h2>{t('Cómo funciona', 'How it works')}</h2>
        {item.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
        {item.code && <ExampleCode code={item.code} />}
      </div>
    </article>
  );
}

export function LabPage({ data, slug, preview = false }) {
  const { t, en } = useLanguage();
  const { profile, experiments = [] } = data;
  const listed = visibleExperiments(experiments);
  const item = (preview ? experiments : listed).find(entry => entry.slug === slug);
  const { theme, toggleTheme } = useTheme();
  const Icon = theme === 'dark' ? Sun : Moon;
  const title = item?.title || (slug ? t('Experimento no disponible', 'Experiment unavailable') : t('Laboratorio tecnológico', 'Technology lab'));
  const back = languagePath(labPath(), en, preview);
  const home = languagePath('/', en, preview) + '#lab';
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
        <a className="skip-nav" href="#contenido">{t('Saltar al contenido', 'Skip to content')}</a>
        <div className="wrap top-line">
          <a className="wordmark" href={home} aria-label={t('Volver al portfolio', 'Back to portfolio')}>MG<span aria-hidden="true">.</span></a>
          <a className="social-link" href={slug ? back : home}>
            <ArrowLeft size={17} aria-hidden="true" />{slug ? t('Laboratorio', 'Lab') : 'Portfolio'}
          </a>
          <LanguageLink path={labPath(slug)} preview={preview} />
          <button type="button" className="round-link" onClick={toggleTheme}
            aria-label={theme === 'dark' ? t('Cambiar a modo claro', 'Switch to light mode') : t('Cambiar a modo oscuro', 'Switch to dark mode')}>
            <Icon size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <main className="wrap" id="contenido" tabIndex={-1}>
        {item ? <>
          <Experiment item={item} preview={preview} />
          <a className="social-link lab-all" href={back}>{t('Ver todos los experimentos', 'All experiments')} <ArrowRight size={18} aria-hidden="true" /></a>
        </> : <>
          <div className="lab-lead">
            <div className="lab-type"><FlaskConical size={18} aria-hidden="true" />{profile.name}</div>
            <h1>{title}</h1>
          </div>
          {!slug && listed.length > 0 ? <LabCards experiments={listed} preview={preview} /> :
            <p>{slug ? t('Revisá la dirección o volvé al laboratorio.', 'Check the address or go back to the lab.') : t('Todavía no hay experimentos visibles.', 'No experiments are available yet.')}</p>}
        </>}
      </main>
      <Footer profile={profile} />
    </div>
  );
}
