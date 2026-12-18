import React from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { Home } from './pages/Home.jsx';
import { LabPage } from './pages/LabPage.jsx';
import { siteUrl, labPath } from '../../shared/experiments.mjs';
import { languagePath } from '../../shared/english.mjs';
import { LanguageProvider } from './context/Language.js';
import template from '../dist/index.html?raw';

const cover = new URL('previews/digitalcv.jpg', siteUrl).href;

// Un texto del panel puede contener etiquetas, incluso el cierre de un script.
function serialize(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function Metadata({ data, lab, slug, en }) {
  const { profile, settings = {}, hasEnglish } = data;
  const lang = en ? 'en' : 'es-AR';
  const home = siteUrl + languagePath('/', en);
  const path = lab ? labPath(slug) : '/';
  const canonical = siteUrl + languagePath(path, en);
  const item = lab && data.experiments.find(entry => entry.slug === slug);
  const heading = item?.title || (en ? 'Technology lab' : 'Laboratorio tecnológico');
  const title = lab ? heading + ' | ' + profile.name : settings.siteTitle || [profile.name, profile.role].filter(Boolean).join(' | ');
  const labDescription = en
    ? 'Software experiments by ' + profile.name + ', with interactive demos and implementation notes.'
    : 'Experimentos de software de ' + profile.name + ', con demostraciones y notas de implementación.';
  const description = lab ? item?.summary || labDescription : settings.heroSubtitle || profile.headline || profile.role;
  const sameAs = ['linkedin', 'github']
    .map(key => settings[key] || profile.contact?.[key])
    .filter(url => /^https?:\/\//i.test(url));
  const author = { '@type': 'Person', '@id': siteUrl + '/#profile', name: profile.name, url: home };
  const schema = {
    '@context': 'https://schema.org', url: canonical, inLanguage: lang, description,
    ...(lab ? {
      '@type': item ? 'TechArticle' : 'CollectionPage', headline: heading, name: heading, author,
      keywords: item?.technologies?.join(', '),
      hasPart: item ? undefined : data.experiments.map(entry => ({
        '@type': 'TechArticle', name: entry.title, url: siteUrl + languagePath(labPath(entry.slug), en)
      }))
    } : {
      '@type': 'ProfilePage', name: title,
      mainEntity: { ...author, jobTitle: profile.role, description, sameAs }
    })
  };
  return <>
    <title>{title}</title>
    {!lab && !en && <meta name="google-site-verification" content="NI59GCQbsOXmIUZ9HCBvn4OPXgVyVcF1YlvmMiIZmfU" />}
    <meta name="description" content={description} />
    <link rel="canonical" href={canonical} />
    {hasEnglish && <>
      <link rel="alternate" hrefLang="es" href={siteUrl + path} />
      <link rel="alternate" hrefLang="en" href={siteUrl + languagePath(path, true)} />
      <link rel="alternate" hrefLang="x-default" href={siteUrl + path} />
      <meta property="og:locale:alternate" content={en ? 'es_AR' : 'en_US'} />
    </>}
    <meta property="og:type" content={lab ? (item ? 'article' : 'website') : 'profile'} />
    <meta property="og:locale" content={en ? 'en_US' : 'es_AR'} />
    <meta property="og:url" content={canonical} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={cover} />
    <meta property="og:image:alt" content={en ? 'Software development portfolio' : 'Portada del portfolio de desarrollo de software'} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={cover} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(schema) }} />
  </>;
}

export function renderPortfolio(content, { lab = false, slug, en = false } = {}) {
  // Sólo la página propia necesita el texto completo y el código del experimento.
  const experiments = (content.experiments || []).map(item => {
    if (lab && slug === item.slug) return item;
    const { title, summary, technologies, demo, visible } = item;
    return { title, slug: item.slug, summary, technologies, demo, visible };
  });
  const data = lab ? { profile: { name: content.profile.name }, hasEnglish: content.hasEnglish, experiments } : { ...content, experiments };
  const head = renderToStaticMarkup(<Metadata data={data} lab={lab} slug={slug} en={en} />);
  const html = renderToString(
    <ThemeProvider><AuthProvider>
      <LanguageProvider en={en} available={data.hasEnglish}>
        {lab ? <LabPage data={data} slug={slug} /> : <Home data={data} />}
      </LanguageProvider>
    </AuthProvider></ThemeProvider>
  );
  // El navegador reutiliza exactamente la misma publicación al activar React.
  const snapshot = '<script type="application/json" id="public-cv">' + serialize(data) + '</script>';
  return template
    .replace('<html lang="es-AR">', en ? '<html lang="en">' : '<html lang="es-AR">')
    .replace('<title>DigitalCV</title>', () => head)
    .replace('<div id="root"></div>', () => '<div id="root">' + html + '</div>' + snapshot);
}
