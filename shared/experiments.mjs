import { isMediaUrl } from './media.mjs';

export const siteUrl = 'https://martinguillen.vercel.app';
export const labDemos = { architecture: 'Arquitecturas en 3D', theme: 'Transición de tema' };
export const labLimits = { title: 110, slug: 80, summary: 280, body: 12000, code: 6000, demoUrl: 500, repoUrl: 500 };
const allowed = new Set([...Object.keys(labLimits), 'technologies', 'demo', 'visible']);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function suggestSlug(title) {
  return title.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, labLimits.slug).replace(/^-|-$/g, '');
}

export function labPath(slug = '', preview = false) {
  return (preview ? '/admin/preview' : '') + '/lab' + (slug ? '/' + slug : '');
}

export function experimentErrors(items) {
  const errors = {};
  const slugs = new Map();
  if (!Array.isArray(items)) return { experiments: 'Se espera una lista de experimentos.' };
  items.forEach((item, i) => {
    const fail = (key, text) => { errors[i + '.' + key] = text; };
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      fail('title', 'Experimento inválido.');
      return;
    }
    for (const [field, max] of Object.entries(labLimits)) {
      const value = item[field];
      if (value !== undefined && (typeof value !== 'string' || value.length > max)) {
        fail(field, 'Usá un texto de hasta ' + max + ' caracteres.');
      } else if (['title', 'slug', 'summary', 'body'].includes(field) && !value?.trim()) {
        fail(field, 'Completá este campo.');
      }
    }
    if (typeof item.slug === 'string' && item.slug) {
      if (!slugPattern.test(item.slug)) {
        fail('slug', 'Usá letras minúsculas sin acentos, números y guiones entre palabras.');
      } else if (slugs.has(item.slug)) {
        const message = 'Cada experimento necesita una dirección diferente.';
        fail('slug', message);
        errors[slugs.get(item.slug) + '.slug'] = message;
      } else slugs.set(item.slug, i);
    }
    if (typeof item.visible !== 'boolean') fail('visible', 'Indicá si se mostrará al publicar.');
    if (item.demo !== undefined && (typeof item.demo !== 'string' || (item.demo && !Object.hasOwn(labDemos, item.demo)))) {
      fail('demo', 'Elegí una demostración disponible.');
    }
    for (const field of ['demoUrl', 'repoUrl']) {
      const value = item[field];
      if (value && (!isMediaUrl(value) || !/^https?:\/\//i.test(value))) fail(field, 'Usá una dirección web completa.');
    }
    if (item.technologies !== undefined && (!Array.isArray(item.technologies) || item.technologies.length > 16 ||
      item.technologies.some(name => typeof name !== 'string' || !name.trim() || name.length > 64))) {
      fail('technologies', 'Usá hasta 16 tecnologías de 1 a 64 caracteres cada una.');
    }
    if (Object.keys(item).some(key => !allowed.has(key))) fail('fields', 'Hay campos desconocidos.');
  });
  return errors;
}

export function visibleExperiments(items) {
  return (items || []).filter(item => item.visible === true);
}
