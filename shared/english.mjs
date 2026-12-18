import { publicEducation } from './publicEducation.mjs';
import { visibleExperiments } from './experiments.mjs';
import { caseTextLimit, stepLimit } from './caseStudy.mjs';

export function languagePath(path, en, preview = false) {
  if (preview) return '/admin/preview' + (path === '/' ? '' : path) + (en ? '?lang=en' : '');
  return en ? '/en' + (path === '/' ? '' : path) : path;
}

// El texto original identifica su traducción aunque cambie el orden de las fichas.
// Usar la misma lista de campos para el editor, la validación y la vista pública.
function mapTexts(data, translate) {
  const copy = { ...data };
  function fields(item, group, keys, optional = false, limit = 12000) {
    const result = { ...item };
    const text = source => typeof source === 'string' && source.trim()
      ? translate(source, group, optional, limit) : source;
    for (const key of keys) {
      if (item[key] != null) result[key] = Array.isArray(item[key]) ? item[key].map(text) : text(item[key]);
    }
    return result;
  }
  const tags = (item, key = 'technologies') => fields(item, 'Tecnologías y términos', [key], true, 100);
  const { settings, profile } = data;
  const intro = 'Portada y SEO';
  const prefix = profile.name + ' | ';
  const keepName = settings.siteTitle?.startsWith(prefix);
  const page = keepName ? { ...settings, siteTitle: settings.siteTitle.slice(prefix.length) } : settings;
  copy.settings = fields(page, intro, ['siteTitle', 'heroSubtitle', 'aboutText', 'availability', 'primaryButtonText']);
  if (keepName) copy.settings.siteTitle = prefix + copy.settings.siteTitle;
  copy.profile = tags(fields(profile, intro, ['role', 'headline', 'summary']), 'primaryTechnologies');
  copy.experience = data.experience.map(item =>
    tags(fields(item, 'Experiencia', ['position', 'period', 'summary', 'responsibilities'])));
  copy.projects = data.projects.map(item => {
    const project = tags(fields(item, 'Proyectos', ['status', 'description']));
    if (item.caseStudy) {
      const group = 'Caso · ' + item.name;
      const study = fields(item.caseStudy, group, ['problem', 'analysis', 'solution', 'result', 'validation'], false, caseTextLimit);
      project.caseStudy = fields(study, group, ['flow'], false, stepLimit);
    }
    return project;
  });
  copy.education = data.education.map(publicEducation).map(item =>
    fields(item, 'Formación', ['degree', 'period', 'details']));
  copy.skills = data.skills.map(item => tags(fields(item, 'Habilidades', ['category']), 'items'));
  copy.achievements = data.achievements.map(item => fields(item, 'Logros', ['title', 'date', 'description']));
  copy.experiments = visibleExperiments(data.experiments).map(item => {
    const group = 'Laboratorio · ' + item.title;
    return tags(fields(fields(item, group, ['title', 'summary', 'body']), group, ['code'], true));
  });
  const names = 'Nombres y lugares';
  copy.profile = fields(copy.profile, names, ['location'], true);
  copy.experience = copy.experience.map(item => fields(item, names, ['company', 'location'], true));
  copy.education = copy.education.map(item => fields(item, names, ['institution', 'location'], true));
  copy.achievements = copy.achievements.map(item => fields(item, names, ['issuer'], true));
  copy.projects = copy.projects.map(item => fields(item, names, ['name'], true));
  return copy;
}

export function translationFields(data) {
  const fields = new Map();
  mapTexts(data, (source, group, optional, limit) => {
    const previous = fields.get(source);
    if (!previous) fields.set(source, { source, group, optional, limit });
    else {
      previous.limit = Math.min(limit, previous.limit);
      if (!optional) previous.optional = false;
    }
    return source;
  });
  return [...fields.values()];
}

export function englishError(value) {
  if (!value || typeof value.enabled !== 'boolean' || !Array.isArray(value.entries) ||
    Object.keys(value).some(key => key !== 'enabled' && key !== 'entries')) return 'Configuración de inglés inválida.';
  const seen = new Set();
  for (const entry of value.entries) {
    if (!entry || typeof entry.source !== 'string' || !entry.source.trim() || entry.source.length > 12000 ||
      typeof entry.text !== 'string' || !entry.text.trim() || entry.text.length > 12000 ||
      Object.keys(entry).length !== 2 || seen.has(entry.source)) return 'Revisá los textos en inglés y eliminá repeticiones.';
    seen.add(entry.source);
  }
}

export function translations(english) {
  return new Map(english?.entries.map(({ source, text }) => [source, text]));
}

export function publicationError(data) {
  if (!data.english?.enabled) return;
  const entries = translations(data.english);
  const fields = translationFields(data);
  if (fields.some(field => entries.get(field.source)?.length > field.limit)) {
    return 'Acortá los textos en inglés que superan el límite de su campo.';
  }
  const missing = fields.filter(field => !field.optional && !entries.has(field.source));
  if (missing.length) return 'Completá los textos pendientes en Inglés (' + missing.length + ') o desactivá esa versión antes de publicar.';
}

export function inEnglish(data) {
  const entries = translations(data.english);
  return mapTexts(data, source => entries.get(source) || source);
}

// El glosario puede conservar textos ya retirados. Nunca enviarlo al visitante.
export function publicVersion(content, en = false) {
  const { english, ...result } = en ? inEnglish(content) : content;
  if (english?.enabled) result.hasEnglish = true;
  result.experiments = visibleExperiments(result.experiments);
  if (Array.isArray(result.education)) result.education = result.education.map(publicEducation);
  if (result.settings) {
    const { cvExport, ...settings } = result.settings;
    if (en) {
      settings.cvUrl = cvExport?.mode === 'auto' ? '/api/cv/download?lang=en' : '';
      settings.cvFileName = settings.cvUrl ? 'CV-EN.pdf' : '';
    }
    result.settings = settings;
  }
  return result;
}
