const { randomUUID } = require('node:crypto');
const { database } = require('../config/database');
const { contentError } = require('./contentValidation');

const lifetime = 15 * 60 * 1000;
// Una solicitud que validó la primera parte justo al vencer todavía puede
// estar guardando la segunda. La limpieza deja margen para completar esa escritura.
const cleanupAfter = lifetime + 60 * 1000;

function validPdf(file, maxPdfBytes) {
  return file?.length <= maxPdfBytes && file.subarray(0, 5).toString() === '%PDF-'
    && file.subarray(-1024).includes('%%EOF');
}

// Las partes son inmutables. Sólo se hacen visibles al cambiar la referencia
// en cv_publications, en la misma sentencia que guarda o publica el contenido.
async function storePart(bytes, revision) {
  const db = await database();
  const id = randomUUID();
  const now = Date.now();
  await db.batch([
    {
      sql: `DELETE FROM cv_pdf_parts WHERE created_at < ?
            AND id NOT IN (SELECT value FROM cv_publications, json_each(draft_pdf)
                           UNION SELECT value FROM cv_publications, json_each(published_pdf))`,
      args: [now - cleanupAfter]
    },
    { sql: 'INSERT INTO cv_pdf_parts(id, revision, bytes, created_at) VALUES (?, ?, ?, ?)', args: [id, revision, bytes, now] }
  ], 'write');
  return id;
}

async function stagePdf(bytes, revision) {
  const { pdfPartBytes } = await import('../../shared/pdf.mjs');
  if (bytes?.length !== pdfPartBytes || bytes.subarray(0, 5).toString() !== '%PDF-') {
    throw contentError(400, 'Primera parte del PDF inválida.');
  }
  return storePart(bytes, revision);
}

async function storePdf(file, revision, prefixId) {
  const { maxPdfBytes, pdfPartBytes } = await import('../../shared/pdf.mjs');
  const ids = [];
  if (prefixId !== undefined) {
    if (!file?.length || file.length > pdfPartBytes || typeof prefixId !== 'string') {
      throw contentError(400, 'Parte final del PDF inválida.');
    }
    const db = await database();
    const { rows } = await db.execute({
      sql: 'SELECT bytes FROM cv_pdf_parts WHERE id = ? AND revision = ? AND created_at >= ?',
      args: [prefixId, revision, Date.now() - lifetime]
    });
    if (!rows.length) throw contentError(409, 'La carga del PDF venció. Volvé a guardar el borrador.');
    const prefix = Buffer.from(rows[0].bytes);
    if (prefix.length !== pdfPartBytes || !validPdf(Buffer.concat([prefix, file]), maxPdfBytes)) {
      throw contentError(400, 'El archivo debe ser un PDF válido.');
    }
    ids.push(prefixId);
  } else {
    if (!validPdf(file, maxPdfBytes)) throw contentError(400, 'El archivo debe ser un PDF válido.');
    if (file.length > pdfPartBytes) {
      ids.push(await storePart(file.subarray(0, pdfPartBytes), revision));
      file = file.subarray(pdfPartBytes);
    }
  }
  ids.push(await storePart(file, revision));
  return JSON.stringify(ids);
}

async function loadPdf(reference) {
  if (!reference) return null;
  const { maxPdfBytes } = await import('../../shared/pdf.mjs');
  const db = await database();
  const chunks = [];
  for (const id of JSON.parse(reference)) {
    const { rows } = await db.execute({ sql: 'SELECT bytes FROM cv_pdf_parts WHERE id = ?', args: [id] });
    if (!rows.length) return null;
    chunks.push(Buffer.from(rows[0].bytes));
  }
  const file = Buffer.concat(chunks);
  return validPdf(file, maxPdfBytes) ? file : null;
}

module.exports = { stagePdf, storePdf, loadPdf };
