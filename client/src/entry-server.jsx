import React from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { Home } from './pages/Home.jsx';
import { LabPage } from './pages/LabPage.jsx';
import { siteUrl, labPath } from '../../shared/experiments.mjs';
import template from '../dist/index.html?raw';

const canonical = siteUrl + '/';
const cover = new URL('previews/digitalcv.jpg', canonical).href;

// Un texto del panel puede contener etiquetas, incluso el cierre de un script.
function serialize(value) {
  return JSON.stringify(value).replaceAll('<', '\\u003c');
}

function Metadata({ data }) {
  const { profile = {}, settings = {} } = data;
  const title = settings.siteTitle || [profile.name, profile.role].filter(Boolean).join(' | ');
  const description = settings.heroSubtitle || profile.headline || profile.role;
  const sameAs = ['linkedin', 'github']
    .map(key => settings[key] || profile.contact?.[key])
    .filter(url => /^https?:\/\//i.test(url));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url: canonical,
    mainEntity: {
      '@type': 'Person',
      name: profile.name,
      jobTitle: profile.role,
      description,
      url: canonical,
      sameAs
    }
  };

  return (
    <>
      <title>{title}</title>
      <meta name="google-site-verification" content="NI59GCQbsOXmIUZ9HCBvn4OPXgVyVcF1YlvmMiIZmfU" />
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta property="og:type" content="profile" />
      <meta property="og:locale" content="es_AR" />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={cover} />
      <meta property="og:image:alt" content="Portada del portfolio de desarrollo de software" />
      <meta name="twitter:card" content="summary_large_image" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(schema) }} />
    </>
  );
}

function LabMetadata({ data, slug }) {
  const item = data.experiments.find(entry => entry.slug === slug);
  const heading = item?.title || 'Laboratorio tecnológico';
  const title = heading + ' | ' + data.profile.name;
  const url = siteUrl + labPath(slug);
  const description = item?.summary || 'Experimentos de software de ' + data.profile.name + ', con demostraciones y notas de implementación.';
  const schema = {
    '@context': 'https://schema.org', '@type': item ? 'TechArticle' : 'CollectionPage',
    headline: heading, name: heading, description, url, author: { '@type': 'Person', name: data.profile.name, url: canonical },
    keywords: item?.technologies?.join(', ')
  };
  return <>
    <title>{title}</title>
    <meta name="description" content={description} />
    <link rel="canonical" href={url} />
    <meta property="og:type" content={item ? 'article' : 'website'} />
    <meta property="og:locale" content="es_AR" />
    <meta property="og:url" content={url} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={cover} />
    <meta name="twitter:card" content="summary_large_image" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(schema) }} />
  </>;
}

export function renderPortfolio(content, { lab = false, slug } = {}) {
  // Sólo la página propia necesita el texto completo y el código del experimento.
  const experiments = (content.experiments || []).map(item => {
    if (lab && slug === item.slug) return item;
    const { title, summary, technologies, demo, visible } = item;
    return { title, slug: item.slug, summary, technologies, demo, visible };
  });
  const data = lab ? { profile: { name: content.profile.name }, experiments } : { ...content, experiments };
  const head = renderToStaticMarkup(lab ? <LabMetadata data={data} slug={slug} /> : <Metadata data={data} />);
  const html = renderToString(
    <ThemeProvider><AuthProvider>
      {lab ? <LabPage data={data} slug={slug} /> : <Home data={data} />}
    </AuthProvider></ThemeProvider>
  );
  // El navegador reutiliza exactamente la misma publicación al activar React.
  const snapshot = '<script type="application/json" id="public-cv">' + serialize(data) + '</script>';
  return template
    .replace('<title>DigitalCV</title>', () => head)
    .replace('<div id="root"></div>', () => '<div id="root">' + html + '</div>' + snapshot);
}
