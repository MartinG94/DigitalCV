import { maxPdfBytes, pdfPartBytes } from '../../../../shared/pdf.mjs';
import React from 'react';
import { h, EmptyState, LoadingState, StatusMessage } from '../../components/ui.js';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { getDraft, saveDraft } from '../../services/adminService.js';
import { DraftToolbar } from '../../components/admin/DraftToolbar.jsx';
import { CvExportEditor } from '../../components/admin/CvExportEditor.jsx';
import { LabEditor } from '../../components/admin/LabEditor.jsx';
import { EnglishEditor } from '../../components/admin/EnglishEditor.jsx';
import { experimentErrors, labPath } from '../../../../shared/experiments.mjs';
import { exportError, exportOptions } from '../../../../shared/cvExport.mjs';
import { ProjectLayoutEditor } from '../../components/admin/ProjectLayoutEditor.jsx';
import { editableProjects } from '../../../../shared/projectLayout.mjs';
import { resourceLabels, formatDate } from '../../components/admin/PublishButton.jsx';
import { StudyPlanEditor, emptyStudyPlan } from '../../components/admin/StudyPlanEditor.jsx';
import { analyzeStudyPlan } from '../../../../shared/studyPlan.mjs';
import { mediaErrors } from '../../../../shared/media.mjs';
import { caseErrors, caseFields, caseTextLimit, stepLimit } from '../../../../shared/caseStudy.mjs';

const resourceHelp = {
  english: 'Revisá la versión en inglés de la portada, los casos y el laboratorio. El CV automático usa estas mismas traducciones.',
  profile: 'Editá tus datos principales. Los textos de presentación y los enlaces se editan en Configuración.',
  experience: 'Roles laborales, responsabilidades y tecnologías usadas.',
  education: 'Elegí un programa para marcar las materias aprobadas, regularizadas o pendientes de cursar. Los cursos pueden quedar sin plan.',
  skills: 'Agrupá las habilidades por categoría. Para vincular una habilidad, agregala en Tecnologías de cada proyecto o experiencia donde la usaste.',
  projects: 'Ordená las tarjetas, elegí el ancho en escritorio y agregá un caso de estudio a cada proyecto. En celulares se conserva el orden.',
  experiments: 'Los dos primeros experimentos visibles aparecen en la portada. Guardá el borrador para probar cada página. Cambiar una dirección deja sin efecto el enlace anterior.',
  achievements: 'Certificaciones, logros e hitos verificables.',
  settings: 'Descarga del CV, presentación, contacto y disponibilidad del sitio.'
};

const fieldLabels = {
  ...caseFields,
  flow: 'Recorrido de la solución',
  name: 'Nombre',
  role: 'Rol profesional',
  location: 'Ubicación',
  headline: 'Presentación breve',
  summary: 'Resumen profesional',
  primaryTechnologies: 'Tecnologías principales',
  contact: 'Contacto',
  email: 'Email',
  linkedin: 'LinkedIn',
  github: 'GitHub',
  company: 'Empresa',
  position: 'Puesto',
  period: 'Periodo',
  responsibilities: 'Responsabilidades',
  technologies: 'Tecnologías',
  institution: 'Institución',
  institutionUrl: 'Sitio oficial de la institución',
  degree: 'Título o curso',
  details: 'Detalle',
  category: 'Categoría',
  items: 'Ítems',
  description: 'Descripción',
  githubUrl: 'URL GitHub',
  demoUrl: 'URL demo',
  status: 'Estado',
  video: 'Video del proyecto',
  image: 'Portada del video o captura principal',
  secondaryImage: 'Segunda captura móvil',
  title: 'Título',
  issuer: 'Emisor',
  date: 'Fecha',
  siteTitle: 'Título del sitio',
  heroSubtitle: 'Subtítulo principal',
  aboutText: 'Texto sobre mí',
  primaryButtonText: 'Texto del botón de contacto',
  availability: 'Disponibilidad'
};

const fieldHelp = {
  problem: '¿Qué necesitaba resolver la persona que usa el sistema?',
  analysis: 'Opcional. ¿Qué descubriste al analizar el problema?',
  solution: 'Explicá la decisión que tomaste y cómo la implementaste.',
  flow: `Opcional. Escribí tres pasos, uno por línea, de hasta ${stepLimit} caracteres. Por ejemplo, turno, consulta y seguimiento.`,
  result: 'Describí el cambio concreto. Usá cifras solo si las verificaste.',
  validation: 'Opcional. ¿Cómo se puede comprobar el resultado?',
  primaryTechnologies: 'Una tecnología por línea. Se incluyen en Habilidades si no figuran en otra categoría.',
  responsibilities: 'Una responsabilidad por línea. Evita frases demasiado largas.',
  technologies: 'Una tecnología por línea. Usá el mismo nombre que en Habilidades para vincular esta ficha.',
  items: 'Un item por línea.',
  githubUrl: 'Usa una URL completa, por ejemplo https://github.com/usuario/proyecto.',
  demoUrl: 'Usa una URL completa si el proyecto tiene demo publica.',
  video: 'URL directa o ruta a un MP4 o WebM. Recomendamos un recorrido de 12 a 18 segundos sin sonido.',
  image: 'Se muestra antes de reproducir el video. Si no hay video, se puede ampliar la captura.',
  secondaryImage: 'Opcional. Usá dos capturas verticales para mostrar pantallas de una app.',
  institutionUrl: 'URL a la que lleva el nombre de la institución.'
};

const placeholders = {
  email: 'nombre@dominio.com',
  linkedin: 'https://www.linkedin.com/in/usuario',
  github: 'https://github.com/usuario',
  githubUrl: 'https://github.com/usuario/proyecto',
  demoUrl: 'https://proyecto.com',
  video: '/previews/mi-proyecto.mp4',
  period: 'Ene 2024 - Actualidad',
  status: 'En desarrollo',
  availability: 'Escuchando propuestas'
};

const requiredFields = {
  profile: ['name', 'role'],
  settings: ['siteTitle', 'email'],
  experience: ['company', 'position'],
  education: ['institution', 'degree'],
  skills: ['category'],
  projects: ['name', 'status'],
  achievements: ['title']
};

const templates = {
  experience: {
    company: '',
    position: '',
    period: '',
    location: '',
    summary: '',
    responsibilities: [],
    technologies: []
  },
  education: {
    institution: '',
    institutionUrl: '',
    degree: '',
    period: '',
    location: '',
    details: ''
  },
  skills: {
    category: '',
    items: []
  },
  projects: {
    name: '',
    description: '',
    technologies: [],
    githubUrl: '',
    demoUrl: '',
    status: 'En desarrollo',
    columns: 1,
    video: '',
    image: '',
    secondaryImage: ''
  },
  achievements: {
    title: '',
    issuer: '',
    date: '',
    description: ''
  }
};


function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function ensureObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function fieldLabel(key) {
  return fieldLabels[key] || key.replace(/([A-Z])/g, ' $1');
}

function isLongField(key, value) {
  return key.toLowerCase().includes('summary') || key.toLowerCase().includes('description') || key.toLowerCase().includes('details') || String(value || '').length > 90;
}

function isEmptyObject(value) {
  if (value instanceof File) return false;
  return value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((entry) => {
    if (Array.isArray(entry)) return entry.length === 0;
    if (entry && typeof entry === 'object') return isEmptyObject(entry);
    return entry === '' || entry === null || entry === undefined;
  });
}

function validateResource(resource, payload) {
  if (resource === 'english') return {};
  if (resource === 'experiments') return experimentErrors(payload);
  const errors = {};
  const required = requiredFields[resource] || [];

  if (Array.isArray(payload)) {
    payload.forEach((item, index) => {
      if (isEmptyObject(item)) return;
      if (resource === 'projects') {
        for (const [field, error] of Object.entries(caseErrors(item.caseStudy))) {
          errors[`${index}.caseStudy.${field}`] = error;
        }
      }
      for (const [field, error] of Object.entries(mediaErrors(resource, item))) {
        errors[`${index}.${field}`] = error;
      }
      required.forEach((field) => {
        if (!String(item?.[field] || '').trim()) {
          errors[`${index}.${field}`] = `${fieldLabel(field)} es obligatorio.`;
        }
      });
      if (resource === 'education' && item.studyPlan) {
        const plan = analyzeStudyPlan(item.studyPlan);
        for (const [field, message] of Object.entries(plan.errors)) {
          errors[`${index}.studyPlan.${field}`] = message;
        }
      }
    });
  } else {
    required.forEach((field) => {
      if (!String(payload?.[field] || '').trim()) {
        errors[field] = `${fieldLabel(field)} es obligatorio.`;
      }
    });
  }

  return errors;
}

function FormField({ fieldKey, value, onChange, error, path }) {
  const label = fieldLabel(fieldKey);
  const help = fieldHelp[fieldKey];
  const inputId = `field-${path.replace(/[^a-z0-9_-]+/gi, '-')}`;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const describedBy = [help ? helpId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  if (Array.isArray(value)) {
    return h(
      'label',
      { className: `form-label${error ? ' has-error' : ''}`, htmlFor: inputId },
      h('span', null, label),
      h('textarea', {
        id: inputId,
        className: 'form-control',
        rows: 4,
        value: value.join('\n'),
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(error),
        placeholder: placeholders[fieldKey] || '',
        onChange: (event) => onChange(event.target.value.split('\n')),
        onBlur: () => onChange(value.map(item => item.trim()).filter(Boolean))
      }),
      help && h('small', { id: helpId, className: 'field-help' }, help),
      error && h('small', { id: errorId, className: 'field-error' }, error)
    );
  }

  return h(
    'label',
    { className: `form-label${error ? ' has-error' : ''}`, htmlFor: inputId },
    h('span', null, label),
    isLongField(fieldKey, value) || Object.hasOwn(caseFields, fieldKey)
      ? h('textarea', {
        id: inputId,
        className: 'form-control',
        rows: 4,
        maxLength: Object.hasOwn(caseFields, fieldKey) ? caseTextLimit : undefined,
        value: value || '',
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(error),
        placeholder: placeholders[fieldKey] || '',
        onChange: (event) => onChange(event.target.value)
      })
      : h('input', {
        id: inputId,
        className: 'form-control',
        value: value || '',
        'aria-describedby': describedBy,
        'aria-invalid': Boolean(error),
        placeholder: placeholders[fieldKey] || '',
        onChange: (event) => onChange(event.target.value)
      }),
    help && h('small', { id: helpId, className: 'field-help' }, help),
    error && h('small', { id: errorId, className: 'field-error' }, error)
  );
}

function ObjectEditor({ value, onChange, errors = {}, pathPrefix = '', hidden = [] }) {
  const safeValue = ensureObject(value);

  return h(
    'div',
    { className: 'admin-form-grid' },
    ...Object.entries(safeValue).map(([key, fieldValue]) => {
      const path = pathPrefix ? `${pathPrefix}.${key}` : key;

      if (hidden.includes(path) || ['cvUrl', 'cvPdf', 'cvUpdatedAt', 'cvFileName'].includes(key)) return null;
      if (fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)) {
        return h(
          'fieldset',
          { className: 'admin-fieldset', key },
          h('legend', null, fieldLabel(key)),
          h(ObjectEditor, {
            value: fieldValue,
            errors,
            pathPrefix: path,
            hidden,
            onChange: (updated) => onChange({ ...safeValue, [key]: updated })
          })
        );
      }

      return h(FormField, {
        key,
        fieldKey: key,
        value: fieldValue,
        path,
        error: errors[path],
        onChange: (updated) => onChange({ ...safeValue, [key]: updated })
      });
    })
  );
}

const emptyCase = { problem: '', analysis: '', solution: '', flow: [], result: '', validation: '' };

function CaseEditor({ item, index, errors, onChange }) {
  const study = item.caseStudy;
  function toggle(enabled) {
    const next = { ...item };
    if (enabled) {
      next.caseStudy = clone(emptyCase);
    } else {
      if (!isEmptyObject(study) && !window.confirm('¿Quitar el caso de estudio de esta ficha? El cambio se aplicará al guardar el borrador.')) return;
      delete next.caseStudy;
    }
    onChange(next);
  }
  return h('fieldset', { className: 'admin-fieldset case-editor' },
    h('legend', null, 'Caso de estudio'),
    h('label', { className: 'case-enable' },
      h('input', { type: 'checkbox', checked: Boolean(study), onChange: event => toggle(event.target.checked) }),
      'Incluir «Cómo lo resolví» en la tarjeta'
    ),
    study && h('p', { className: 'field-help' },
      `Cada texto admite hasta ${caseTextLimit} caracteres. Omití nombres de clientes, datos personales y enlaces internos.`),
    study && h(ObjectEditor, {
      value: { ...emptyCase, ...study },
      pathPrefix: `${index}.caseStudy`, errors,
      onChange: caseStudy => onChange({ ...item, caseStudy })
    })
  );
}

function ArrayEditor({ resource, value, errors, onChange }) {
  const items = ensureArray(value);
  const education = resource === 'education';
  const addItem = (withPlan = false) => {
    const item = clone(templates[resource] || {});
    if (withPlan) item.studyPlan = emptyStudyPlan();
    onChange([...items, item]);
    if (education || resource === 'projects') {
      const field = education ? 'institution' : 'name';
      requestAnimationFrame(() => document.getElementById(`field-${items.length}-${field}`)?.focus());
    }
  };
  const updateItem = (index, item) => onChange(items.map((entry, currentIndex) => (currentIndex === index ? item : entry)));
  const removeItem = (index) => {
    const label = items[index]?.degree || items[index]?.name || items[index]?.title || items[index]?.company || items[index]?.category || `Registro ${index + 1}`;

    if (!window.confirm(`Eliminar "${label}"? La eliminación quedará en el borrador cuando guardes.`)) return;

    onChange(items.filter((_entry, currentIndex) => currentIndex !== index));
  };

  return h(
    'div',
    { className: 'admin-list-editor' },
    h(
      'div',
      { className: 'admin-editor-toolbar' },
      h('p', { className: 'muted' }, items.length ? `${items.length} ${items.length === 1 ? 'registro' : 'registros'} en esta sección.` : 'Todavía no hay registros.'),
      education
        ? h('div', { className: 'education-actions' },
          h('button', { className: 'btn btn-secondary btn-small', type: 'button', onClick: () => addItem(true) }, 'Agregar carrera'),
          h('button', { className: 'btn btn-outline btn-small', type: 'button', onClick: () => addItem() }, 'Agregar curso'))
        : h('button', { className: 'btn btn-secondary btn-small', type: 'button', onClick: () => addItem() },
          resource === 'projects' ? 'Agregar proyecto' : `Agregar ${resourceLabels[resource] || 'registro'}`)
    ),
    resource === 'projects' && items.length > 0 && h(ProjectLayoutEditor, {
      projects: items, onChange, onUpdate: updateItem
    }),
    items.length
      ? items.map((item, index) =>
        h(
          'article',
          { className: 'admin-edit-card', key: `${resource}-${index}` },
          h(
            'div',
            { className: 'admin-edit-card-header' },
            h('strong', null, item.name || item.title || item.company || item.category || item.degree || `Registro ${index + 1}`),
            h('button', { className: 'btn btn-outline btn-small btn-danger-ghost', type: 'button', onClick: () => removeItem(index) }, 'Eliminar')
          ),
          h(ObjectEditor, {
            value: education || resource === 'projects' ? { ...templates[resource], ...item } : item,
            errors,
            hidden: [`${index}.studyPlan`, `${index}.certificateId`, `${index}.certificateFile`,
              resource === 'projects' && `${index}.columns`, resource === 'projects' && `${index}.caseStudy`],
            pathPrefix: String(index),
            onChange: (updated) => updateItem(index, updated)
          }),
          resource === 'projects' && h(CaseEditor, {
            item, index, errors, onChange: updated => updateItem(index, updated)
          }),
          resource === 'achievements' && h(PdfUpload, {
            certificate: true, saved: item.certificateId, file: item.certificateFile,
            onChange: certificateFile => updateItem(index, { ...item, certificateFile: certificateFile || undefined }),
            onRemove: () => updateItem(index, { ...item, certificateId: undefined })
          }),
          education && h(StudyPlanEditor, {
            item, index, errors,
            onChange: (updated) => updateItem(index, updated)
          })
        )
      )
      : h(EmptyState, { title: 'Sin registros', message: 'Agregá el primer registro para completar esta sección.' })
  );
}

function PdfUpload({ certificate, saved, savedAt, file, onChange, onRemove }) {
  const [error, setError] = React.useState('');
  const limit = certificate ? pdfPartBytes : maxPdfBytes;
  const size = certificate ? '2,5 MiB' : '5 MiB';
  const select = event => {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (selected.type !== 'application/pdf' || !selected.name.toLowerCase().endsWith('.pdf') || !selected.size || selected.size > limit) {
      event.target.value = '';
      setError(`Seleccioná un archivo PDF de hasta ${size}.`);
      return;
    }
    setError('');
    onChange(selected);
  };

  return h(
    'fieldset',
    { className: 'admin-fieldset admin-cv-section' },
    h('legend', null, certificate ? 'Diploma en PDF' : 'CV en PDF'),
    h('p', { className: 'muted' }, certificate
      ? 'Opcional. Podés revisar el PDF en la vista previa. Al publicar, cualquiera podrá abrirlo.'
      : 'El archivo se guarda junto con el borrador. Podés descargarlo en la vista previa.'),
    saved && h('p', null, 'PDF guardado', savedAt && ` el ${formatDate(savedAt)}`),
    h(StatusMessage, { tone: 'danger' }, error),
    h('div', { className: 'admin-cv-upload' },
      !file && h('label', { className: 'form-label' },
        h('span', null, `${certificate && saved ? 'Reemplazar' : 'Archivo'} PDF de hasta ${size}`),
        h('input', { className: 'form-control', type: 'file', accept: 'application/pdf,.pdf', onChange: select })
      ),
      saved && onRemove && !file && h('button', {
        type: 'button', className: 'btn btn-outline btn-small', onClick: onRemove
      }, 'Quitar PDF'),
      file && h('strong', { className: 'selected-file' }, `Por guardar · ${file.name}`),
      file && h('button', { type: 'button', className: 'btn btn-outline', onClick: () => onChange(null) }, 'Cancelar selección')
    )
  );
}

function ResourceEditor({ resource, data, errors, onChange }) {
  const value = data[resource];
  if (Array.isArray(value)) return h(ArrayEditor, { resource, value, errors, onChange });
  // Home da prioridad a Configuración. Ocultamos los valores de respaldo que esta reemplaza.
  const settings = data.settings || {};
  const hidden = resource === 'settings' ? ['cvExport', 'interactiveSkills'] : resource === 'profile' ? [
    settings.heroSubtitle && 'headline',
    settings.aboutText && 'summary',
    ...['email', 'linkedin', 'github'].filter(key => settings[key]).map(key => `contact.${key}`)
  ] : [];
  if (value?.contact && Object.keys(value.contact).every(key => key === 'cvPdf' || hidden.includes(`contact.${key}`))) {
    hidden.push('contact');
  }
  return h(ObjectEditor, { value, errors, onChange, hidden });
}

export function AdminContent({ initialResource = 'profile' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const dirty = useOutletContext();
  const returned = location.state?.section ?? new URLSearchParams(location.search).get('section');
  const [active, setActive] = React.useState(Object.hasOwn(resourceLabels, returned) ? returned : initialResource);
  const [draft, setDraft] = React.useState(null);
  const [data, setData] = React.useState(null);
  const [file, setFile] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState({});
  const [message, setMessage] = React.useState(null);

  const applyDraft = React.useCallback((snapshot, success) => {
    const content = { ...snapshot.content, projects: editableProjects(ensureArray(snapshot.content.projects)) };
    setDraft({ ...snapshot, content });
    setData(content);
    setFile(null);
    setErrors({});
    setMessage(success ? { tone: 'success', text: success } : null);
  }, []);

  const loadContent = React.useCallback(async () => {
    setLoading(true);
    try {
      applyDraft(await getDraft());
    } catch (error) {
      setMessage({ tone: 'danger', text: error.message });
    } finally {
      setLoading(false);
    }
  }, [applyDraft]);

  React.useEffect(() => { loadContent(); }, [loadContent]);

  const modified = data ? Object.keys(resourceLabels).filter(key =>
    JSON.stringify(data[key]) !== JSON.stringify(draft.content[key])
  ) : [];
  const unsaved = file && !modified.includes('settings') ? [...modified, 'settings'] : modified;
  const hasChanges = unsaved.length > 0;

  React.useEffect(() => {
    dirty.current = hasChanges;
    const warn = event => {
      event.preventDefault();
      event.returnValue = true;
    };
    if (hasChanges) window.addEventListener('beforeunload', warn);
    return () => {
      dirty.current = false;
      window.removeEventListener('beforeunload', warn);
    };
  }, [hasChanges, dirty]);

  function changeTab(resource) {
    setActive(resource);
    setErrors({});
    setMessage(null);
  }

  function saveError(text) {
    setMessage({ tone: 'danger', text });
    window.scrollTo(0, 0);
  }

  async function save() {
    const changes = {};
    if (modified.includes('settings') && data.settings.cvExport) {
      const options = data.settings.cvExport;
      const missing = options.mode === 'manual' && !file && exportOptions(draft.content.settings).mode !== 'manual';
      const error = missing ? 'Seleccioná el PDF que querés subir.' : exportError(options);
      if (error) {
        setActive('settings');
        setErrors({ cvExport: error });
        saveError(error);
        return;
      }
    }
    for (const resource of modified) {
      const payload = data[resource];
      const nextErrors = validateResource(resource, payload);
      if (Object.keys(nextErrors).length) {
        setActive(resource);
        setErrors(nextErrors);
        saveError(`Revisá los campos marcados en ${resourceLabels[resource]}.`);
        requestAnimationFrame(() => document.querySelector('.cv-editor [aria-invalid="true"]')?.focus());
        return;
      }
      changes[resource] = Array.isArray(payload) ? payload.filter(item => !isEmptyObject(item)) : payload;
    }

    setSaving(true);
    setMessage(null);
    try {
      applyDraft(await saveDraft(changes, draft.revision, file), 'Borrador guardado. El sitio público sigue igual.');
      window.scrollTo(0, 0);
    } catch (error) {
      saveError(error.message);
    } finally {
      setSaving(false);
    }
  }

  function confirmDiscard() {
    return !hasChanges || window.confirm('¿Descartar los cambios sin guardar de todas las secciones?');
  }

  function preview(slug) {
    const route = active === 'experiments' ? labPath(slug, true)
      : active === 'english' ? '/admin/preview?lang=en' : '/admin/preview';
    navigate(route, { state: { from: location.pathname, section: active } });
  }

  if (loading) return h(LoadingState, { title: 'Cargando borrador' });
  if (!draft) return h('section', null,
    h(StatusMessage, { tone: 'danger' }, message?.text),
    h('button', { className: 'btn btn-secondary', type: 'button', onClick: loadContent }, 'Reintentar')
  );

  return h(
    'section',
    { className: 'cv-editor' },
    h(DraftToolbar, {
      draft, unsaved, saving,
      onSave: save,
      onPreview: () => preview(),
      onPublished: result => applyDraft(result, 'Portfolio publicado. Los cambios ya están disponibles en el sitio.')
    }),
    message && h(StatusMessage, { tone: message.tone }, message.text),
    h(
      'div',
      { className: 'admin-tabs', role: 'tablist', 'aria-label': 'Secciones editables' },
      ...Object.keys(resourceLabels).map(resource =>
        h('button', {
          key: resource,
          type: 'button',
          role: 'tab',
          'aria-selected': active === resource,
          className: active === resource ? 'active' : '',
          onClick: () => changeTab(resource)
        }, resourceLabels[resource], unsaved.includes(resource) && h('span', { 'aria-label': 'sin guardar' }, ' •'))
      )
    ),
    h('div', { className: 'admin-page-title' },
      h('div', null, h('h1', null, resourceLabels[active]), h('p', null, resourceHelp[active]))
    ),
    h(
      'fieldset',
      { className: 'admin-panel', disabled: saving },
      active === 'settings' && h(CvExportEditor, {
        data, error: errors.cvExport,
        onChange: cvExport => {
          setFile(null);
          setErrors({});
          setMessage(null);
          setData({ ...data, settings: { ...data.settings, cvExport } });
        }
      }, h(PdfUpload, {
        saved: exportOptions(draft.content.settings).mode === 'manual' && data.settings.cvUrl,
        savedAt: draft.content.settings.cvUpdatedAt,
        file,
        onChange: selected => { setFile(selected); setErrors({}); setMessage(null); }
      })),
      active === 'english' ? h(EnglishEditor, {
        data,
        onChange: english => {
          setData(current => ({ ...current, english }));
          setMessage(null);
        }
      }) : active === 'experiments' ? h(LabEditor, {
        items: data.experiments, errors, dirty: hasChanges, onPreview: preview,
        onChange: experiments => {
          setData(current => ({ ...current, experiments }));
          if (Object.keys(errors).length) setErrors(experimentErrors(experiments));
          setMessage(null);
        }
      }) : h(ResourceEditor, {
        key: active, resource: active, data, errors,
        onChange: value => {
          setData(current => ({ ...current, [active]: value }));
          if (Object.keys(errors).length) setErrors(validateResource(active, value));
          setMessage(null);
        }
      }),
      h('div', { className: 'admin-save-row' },
        h('button', {
          type: 'button', className: 'btn btn-secondary', disabled: !hasChanges,
          onClick: () => { if (confirmDiscard()) applyDraft(draft); }
        }, 'Descartar cambios sin guardar'),
        h('button', {
          type: 'button', className: 'btn btn-outline',
          onClick: () => { if (confirmDiscard()) loadContent(); }
        }, 'Recargar datos')
      )
    )
  );
}
