const { isDeepStrictEqual } = require('node:util');
const { database } = require('../config/database');
const { contentError, validateChanges } = require('./contentValidation');
const { stagePdf, storePdf, loadPdf, stageCertificate, checkCertificates } = require('./pdfRepository');
const { resumeContent, renderResume } = require('./resumePdf');

const resources = {
  profile: 'profile.json',
  experience: 'experience.json',
  education: 'education.json',
  skills: 'skills.json',
  projects: 'projects.json',
  experiments: 'experiments.json',
  english: 'english.json',
  achievements: 'achievements.json',
  settings: 'settings.json'
};

const names = Object.keys(resources);
const noEnglish = { enabled: false, entries: [] };
const pdfUrl = '/api/cv/download';

function serialize(content) {
  const json = JSON.stringify(content);
  if (Buffer.byteLength(json) > 1024 * 1024) throw contentError(413, 'El contenido del CV supera 1 MiB.');
  return json;
}

function pdfFields(settings) {
  if (/^https?:\/\//i.test(settings?.cvUrl)) {
    return { cvUrl: settings.cvUrl, cvFileName: settings.cvFileName, cvUpdatedAt: settings.cvUpdatedAt };
  }
  return { cvUrl: '', cvFileName: '', cvUpdatedAt: null };
}

function revisionConflict() {
  return contentError(409, 'El borrador cambió en otra sesión. Recargá los datos y revisá los cambios antes de continuar.');
}

function checkRevision(expected, current) {
  if (!Number.isSafeInteger(expected) || expected < 1) {
    throw contentError(400, 'Indicá la revisión del borrador.');
  }
  if (expected !== current) throw revisionConflict();
}

function describe(row) {
  if (!row) throw contentError(404, 'Falta inicializar el contenido. Ejecutá npm run migrate:json.');
  const content = JSON.parse(row.draft);
  const published = JSON.parse(row.published);
  // Las publicaciones anteriores no tienen laboratorio ni glosario.
  content.experiments ??= [];
  content.english ??= { enabled: false, entries: [] };
  if (published) published.english ??= noEnglish;
  if (published) published.experiments ??= [];
  return {
    content, revision: row.revision, savedAt: row.saved_at, publishedAt: row.published_at,
    hasPublished: Boolean(published),
    changedResources: names.filter(key => !isDeepStrictEqual(content[key], published?.[key])
      || (key === 'settings' && row.draft_pdf !== row.published_pdf))
  };
}

async function readState() {
  const db = await database();
  return (await db.execute('SELECT * FROM cv_publications WHERE id = 1')).rows[0];
}

async function readDraft() {
  return describe(await readState());
}

async function publishedContent(en) {
  const db = await database();
  const { rows } = await db.execute('SELECT published FROM cv_publications WHERE id = 1');
  if (!rows[0]?.published) throw contentError(404, 'El CV todavía no está publicado.');
  const content = JSON.parse(rows[0].published);
  if (en && !content.english?.enabled) throw contentError(404, 'English version unavailable.');
  return content;
}

async function readPublished(en = false) {
  const { publicVersion } = await import('../../shared/english.mjs');
  return publicVersion(await publishedContent(en), en);
}

// La revisión en el WHERE protege de escrituras entre la validación y el guardado,
// aunque el editor y el publicador lleguen a distintas instancias de Vercel.
async function updateState(sql, args, attachingPdf = false) {
  const db = await database();
  const { rows } = await db.execute({ sql, args });
  if (!rows.length && attachingPdf) {
    throw contentError(409, 'El borrador cambió o la carga del PDF venció. Revisá los cambios y volvé a guardar.');
  }
  if (!rows.length) throw revisionConflict();
  return describe(rows[0]);
}

async function checkDraftRevision(revision) {
  const current = await readState();
  checkRevision(revision, current?.revision);
}

async function stageDraftPdf(revision, bytes) {
  await checkDraftRevision(revision);
  return stagePdf(bytes, revision);
}

async function stageDraftCertificate(revision, bytes) {
  await checkDraftRevision(revision);
  return stageCertificate(bytes, revision);
}

// El mismo PDF que el administrador revisa queda vinculado al publicar.
// Un cambio en datos excluidos no debería reemplazar el archivo.
async function preparePdf(draft, previous, savedAt, file) {
  const old = previous?.settings;
  const settings = draft.settings = { ...draft.settings };
  if (!settings.cvExport && old?.cvExport) settings.cvExport = old.cvExport;
  if (file && settings.cvExport) settings.cvExport = { ...settings.cvExport, mode: 'manual' };
  const mode = settings.cvExport?.mode;
  if (mode === 'off') {
    Object.assign(settings, pdfFields(null));
    return null;
  }
  if (mode === 'auto') {
    const content = await resumeContent(draft);
    if (old?.cvExport?.mode !== 'auto' || !isDeepStrictEqual(content, await resumeContent(previous))) {
      file = await renderResume(content);
    }
  }
  if (file) {
    Object.assign(settings, { cvUrl: pdfUrl, cvFileName: 'cv.pdf', cvUpdatedAt: savedAt });
    return file;
  }
  const fields = old
    ? { cvUrl: old.cvUrl, cvFileName: old.cvFileName, cvUpdatedAt: old.cvUpdatedAt }
    : pdfFields(settings);
  if (mode === 'manual' && (!fields.cvUrl || old?.cvExport?.mode === 'auto')) {
    throw contentError(400, 'Seleccioná un PDF para la descarga manual.');
  }
  Object.assign(settings, fields);
  return null;
}

async function saveDraft(changes, revision, file, prefixId) {
  const keys = Object.keys(changes || {});
  if (keys.some(key => !names.includes(key))) throw contentError(404, 'Recurso no encontrado.');
  if (!keys.length && !file) throw contentError(400, 'No hay cambios para guardar.');
  if (prefixId !== undefined && !file) throw contentError(400, 'Falta la parte final del PDF.');
  const values = await validateChanges(changes, keys, { skipEmptyRows: true });
  const current = await readDraft();
  if (revision !== undefined) checkRevision(revision, current.revision);
  const parts = await checkCertificates(values.achievements, current.content.achievements, current.revision);
  const draft = { ...current.content, ...values };
  const savedAt = new Date().toISOString();
  if (file && !draft.settings) throw contentError(400, 'Primero completá la configuración.');
  if (file && values.settings?.cvExport && values.settings.cvExport.mode !== 'manual') {
    throw contentError(400, 'Elegí la opción de subir un PDF para adjuntar un archivo.');
  }
  file = await preparePdf(draft, current.content, savedAt, file);
  const remove = draft.settings.cvExport?.mode === 'off';
  const json = serialize(draft);
  const pdf = file ? await storePdf(file, current.revision, prefixId) : null;
  if (pdf) parts.push(...pdf);
  // Comprobar las partes y vincularlas en la misma escritura, incluso si otra
  // instancia limpió una carga temporaria después de validar el archivo.
  return updateState(
    `UPDATE cv_publications SET revision = revision + 1, draft = ?, saved_at = ?,
       draft_pdf = CASE WHEN ? THEN NULL ELSE COALESCE(?, draft_pdf) END
     WHERE id = 1 AND revision = ?
       AND NOT EXISTS (
         SELECT 1 FROM json_each(?) AS part
         LEFT JOIN cv_pdf_parts AS stored ON stored.id = part.value
         WHERE stored.id IS NULL
       ) RETURNING *`,
    [json, savedAt, Number(remove), pdf && JSON.stringify(pdf), current.revision, JSON.stringify(parts)], parts.length > 0
  );
}

async function publishDraft(revision) {
  const row = await readState();
  const draft = describe(row);
  checkRevision(revision, draft.revision);
  if (!draft.changedResources.length) throw contentError(409, 'El CV ya está publicado sin cambios pendientes.');
  await validateChanges(draft.content, names);
  const { publicationError, inEnglish } = await import('../../shared/english.mjs');
  const languageError = publicationError(draft.content);
  if (languageError) throw contentError(400, languageError);
  if (draft.content.english.enabled && draft.content.settings.cvExport?.mode === 'auto') {
    await renderResume(await resumeContent(inEnglish(draft.content), true));
  }
  await checkCertificates(draft.content.achievements, draft.content.achievements);
  if (draft.content.settings.cvUrl === pdfUrl && !(await loadPdf(JSON.parse(row.draft_pdf)))) {
    throw contentError(409, 'Falta el PDF del borrador. Volvé a cargarlo antes de publicar.');
  }
  return updateState(
    `UPDATE cv_publications SET revision = revision + 1, published = draft, published_pdf = draft_pdf, published_at = ?
     WHERE id = 1 AND revision = ? RETURNING *`,
    [new Date().toISOString(), revision]
  );
}

// Reutilizar solo la última descarga pública en inglés de esta instancia.
// Siempre consultar la publicación vigente antes de usar la copia en memoria.
let lastEnglishPdf;

async function readPdf(revision, en = false) {
  const preview = revision !== undefined;
  if (en) {
    const draft = preview && await readDraft();
    if (preview) checkRevision(revision, draft.revision);
    const content = preview ? draft.content : await publishedContent(true);
    if (content.settings.cvExport?.mode !== 'auto') throw contentError(404, 'English CV unavailable.');
    const { inEnglish } = await import('../../shared/english.mjs');
    const cv = await resumeContent(inEnglish(content), true);
    if (!preview && isDeepStrictEqual(cv, lastEnglishPdf?.cv)) return lastEnglishPdf.file;
    const file = await renderResume(cv);
    if (!preview) lastEnglishPdf = { cv, file };
    return file;
  }
  const db = await database();
  const { rows } = await db.execute(preview
    ? 'SELECT revision, draft_pdf AS pdf FROM cv_publications WHERE id = 1'
    : 'SELECT published_pdf AS pdf FROM cv_publications WHERE id = 1');
  if (preview) checkRevision(revision, rows[0]?.revision);
  const pdf = await loadPdf(JSON.parse(rows[0]?.pdf ?? null));
  if (!pdf) throw contentError(404, 'CV PDF no encontrado.');
  return pdf;
}

async function readCertificate(id, revision) {
  const { isCertificateId } = await import('../../shared/pdf.mjs');
  const preview = revision !== undefined;
  const draft = preview && await readDraft();
  if (preview) checkRevision(revision, draft.revision);
  const content = preview ? draft.content : await readPublished();
  if (isCertificateId(id) && content.achievements?.some(item => item.certificateId === id)) {
    const bytes = await loadPdf([id]);
    if (bytes) return bytes;
  }
  throw contentError(404, 'Certificado no encontrado.');
}

async function importDraft(seed, overwrite) {
  const db = await database();
  const existing = await readState();
  if (!existing) {
    const draft = await validateChanges({ experiments: [], english: noEnglish, ...seed }, names);
    await checkCertificates(draft.achievements);
    const savedAt = new Date().toISOString();
    const file = await preparePdf(draft, null, savedAt);
    const pdf = file && await storePdf(file, 1);
    const result = await db.execute({
      sql: `INSERT INTO cv_publications(id, revision, draft, saved_at, draft_pdf) VALUES (1, 1, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING`,
      args: [serialize(draft), savedAt, pdf && JSON.stringify(pdf)]
    });
    return result.rowsAffected ? 'inserted' : 'skipped';
  }
  const { content, revision } = describe(existing);
  const changes = Object.fromEntries(Object.entries(seed).filter(([name]) => overwrite || !content[name]));
  if (!Object.keys(changes).length) return 'skipped';
  await saveDraft(changes, revision);
  return 'updated';
}

module.exports = {
  resources, importDraft, readPublished, readDraft, saveDraft, publishDraft,
  readPdf, stageDraftPdf, readCertificate, stageDraftCertificate
};
