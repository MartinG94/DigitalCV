const requiredFields = {
  profile: ['name', 'role'],
  settings: ['siteTitle', 'email'],
  experience: ['company', 'position'],
  education: ['institution', 'degree'],
  skills: ['category'],
  projects: ['name', 'status'],
  achievements: ['title']
};

function isEmptyObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((entry) => {
    if (Array.isArray(entry)) return entry.length === 0;
    if (entry && typeof entry === 'object') return isEmptyObject(entry);
    return entry === '' || entry === null || entry === undefined;
  });
}

function validateUrl(value, fieldName) {
  if (!value || typeof value !== 'string') return null;
  if (value.startsWith('/')) return null;

  try {
    const url = new URL(value);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? null : `${fieldName} debe usar http, https o mailto.`;
  } catch (_error) {
    return `${fieldName} no es una URL válida.`;
  }
}

function collectUrlErrors(value, path = '') {
  if (!value || typeof value !== 'object') return [];

  if (Array.isArray(value)) {
    return value.flatMap((item, index) => collectUrlErrors(item, `${path}[${index}]`));
  }

  return Object.entries(value).flatMap(([key, entry]) => {
    const currentPath = path ? `${path}.${key}` : key;
    const shouldValidate = /url$/i.test(key) || ['linkedin', 'github', 'cvPdf'].includes(key);

    if (shouldValidate && typeof entry === 'string') {
      const error = validateUrl(entry, currentPath);
      return error ? [error] : [];
    }

    return collectUrlErrors(entry, currentPath);
  });
}

async function validateResource(resource, payload) {
  if (resource === 'english') {
    const { englishError } = await import('../../shared/english.mjs');
    const error = englishError(payload);
    return error ? [error] : [];
  }
  if (resource === 'experiments') {
    const { experimentErrors } = await import('../../shared/experiments.mjs');
    return Object.entries(experimentErrors(payload)).map(([field, message]) => 'Laboratorio ' + field + ' · ' + message);
  }
  if (payload === null || payload === undefined) {
    return [`Falta el contenido de ${resource}.`];
  }

  if (['experience', 'education', 'skills', 'projects', 'achievements'].includes(resource) && !Array.isArray(payload)) {
    return [`${resource} debe ser una lista.`];
  }

  if (['profile', 'settings'].includes(resource) && (typeof payload !== 'object' || Array.isArray(payload))) {
    return [`${resource} debe ser un objeto.`];
  }

  const required = requiredFields[resource] || [];
  const requiredErrors = [];
  if (resource === 'settings' && payload.interactiveSkills !== undefined && typeof payload.interactiveSkills !== 'boolean') {
    requiredErrors.push('Indicá si las habilidades interactivas están activadas o desactivadas.');
  }
  if (resource === 'settings' && payload.cvExport !== undefined) {
    const { exportError } = await import('../../shared/cvExport.mjs');
    const error = exportError(payload.cvExport);
    if (error) requiredErrors.push(error);
  }

  if (Array.isArray(payload)) {
    const { mediaErrors } = await import('../../shared/media.mjs');
    const { columnOptions } = await import('../../shared/projectLayout.mjs');
    const { caseErrors } = await import('../../shared/caseStudy.mjs');
    payload.forEach((item, index) => {
      if (resource === 'projects') {
        for (const [key, error] of Object.entries(caseErrors(item?.caseStudy))) {
          const field = key === 'caseStudy' ? '' : '.' + key;
          requiredErrors.push(`projects[${index}].caseStudy${field} · ${error}`);
        }
      }
      if (resource === 'projects' && item?.columns !== undefined && !columnOptions.includes(item.columns)) {
        requiredErrors.push(`projects[${index}].columns debe ser 1 o 2.`);
      }
      if (resource === 'achievements' && item?.certificateFile !== undefined) {
        requiredErrors.push(`achievements[${index}] · Adjuntá el PDF por separado.`);
      }
      for (const [field, error] of Object.entries(mediaErrors(resource, item))) {
        requiredErrors.push(`${resource}[${index}].${field} · ${error}`);
      }
      required.forEach((field) => {
        if (typeof item?.[field] !== 'string' || !item[field].trim()) {
          requiredErrors.push(`${resource}[${index}].${field} es obligatorio.`);
        }
      });
    });
  } else {
    required.forEach((field) => {
      if (typeof payload?.[field] !== 'string' || !payload[field].trim()) {
        requiredErrors.push(`${field} es obligatorio.`);
      }
    });
  }

  return [...requiredErrors, ...collectUrlErrors(payload)];
}

function contentError(status, message, errors) {
  return Object.assign(new Error(message), { status, errors, isContentError: true });
}

async function normalizeEducation(items, errors) {
  const { analyzeStudyPlan } = await import('../../shared/studyPlan.mjs');
  return items.map((item, index) => {
    if (item?.studyPlan === undefined) return item;
    const plan = analyzeStudyPlan(item.studyPlan);
    for (const [field, error] of Object.entries(plan.errors)) {
      errors.push(`education[${index}].studyPlan.${field} · ${error}`);
    }
    const studyPlan = { totalSubjects: plan.totalSubjects, approvedSubjects: plan.approvedSubjects };
    if (plan.curriculum) studyPlan.curriculum = plan.curriculum.id;
    if (plan.curriculum && plan.tracksRegularity) studyPlan.regularizedSubjects = plan.regularizedSubjects;
    return { ...item, studyPlan };
  });
}

async function validateChanges(changes, names, { skipEmptyRows = false } = {}) {
  if (!changes || Array.isArray(changes) || typeof changes !== 'object') {
    throw contentError(400, 'Cambios inválidos.');
  }
  const result = {};
  const errors = [];
  for (const name of names) {
    const value = changes[name];
    const payload = skipEmptyRows && Array.isArray(value) ? value.filter(item => !isEmptyObject(item)) : value;
    errors.push(...await validateResource(name, payload));
    result[name] = name === 'education' && Array.isArray(payload) ? await normalizeEducation(payload, errors) : payload;
  }
  if (errors.length) throw contentError(400, 'Revisá el contenido del CV.', errors);
  return result;
}

module.exports = { contentError, validateChanges };
