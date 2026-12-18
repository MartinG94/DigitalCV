const express = require('express');
const path = require('node:path');
const multer = require('multer');
const { requireAuth, signAdminToken } = require('../middleware/authMiddleware');
const { sendPdf } = require('../utils/sendPdf');
const { certificatePreview } = require('../services/certificatePreview');
const {
  resources, stageDraftPdf, readDraft, saveDraft, publishDraft, readPdf, stageDraftCertificate, readCertificate
} = require('../services/contentRepository');
const { contentError } = require('../services/contentValidation');

const router = express.Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

async function uploadPdf(field, req, res, next) {
  const { maxPdfBytes, pdfPartBytes } = await import('../../shared/pdf.mjs');
  const maxSize = field === 'cv' ? maxPdfBytes : pdfPartBytes;
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSize + 1, fields: 1, fieldSize: 1024 * 1024 },
    fileFilter: (_req, file, callback) => {
      if (file.mimetype !== 'application/pdf' || path.extname(file.originalname).toLowerCase() !== '.pdf') {
        return callback(contentError(400, 'El archivo debe ser un PDF.'));
      }
      callback(null, true);
    }
  }).single(field);
  upload(req, res, error => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return next(contentError(400, `El archivo no debe superar los ${field === 'cv' ? '5' : '2,5'} MiB.`));
    }
    next(error.isContentError ? error : contentError(400, 'No se pudo leer la carga del PDF.'));
  });
}

const uploadCv = uploadPdf.bind(null, 'cv');
const uploadCertificate = uploadPdf.bind(null, 'certificate');

router.post('/login', (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    const adminUser = process.env.ADMIN_USER;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminUser || !adminPassword) {
      return res.status(500).json({ message: 'ADMIN_USER y ADMIN_PASSWORD deben estar configurados.' });
    }

    if (username !== adminUser || password !== adminPassword) {
      return res.status(401).json({ message: 'Credenciales invalidas.' });
    }

    res.json({ token: signAdminToken(username), user: { username } });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: { username: req.admin.username } });
});

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});

router.get('/draft', requireAuth, async (_req, res) => {
  res.json(await readDraft());
});

router.post('/draft/cv/part', requireAuth, uploadCv, async (req, res) => {
  const prefixId = await stageDraftPdf(Number(req.body?.revision), req.file?.buffer);
  res.status(201).json({ prefixId });
});

router.put('/draft', requireAuth, uploadCv, async (req, res) => {
  let payload = req.body;
  if (req.is('multipart/form-data')) {
    try {
      payload = JSON.parse(req.body.payload);
    } catch {
      throw contentError(400, 'Datos del borrador inválidos.');
    }
  }
  if (!Number.isSafeInteger(payload?.revision)) throw contentError(400, 'Falta la revisión del borrador.');
  res.json(await saveDraft(payload.changes, payload.revision, req.file?.buffer, payload.prefixId));
});

router.get('/draft/cv', requireAuth, async (req, res) => {
  const en = req.query.lang === 'en';
  const file = await readPdf(Number(req.query.revision), en);
  await sendPdf(res, file, en ? 'CV-draft-EN.pdf' : 'CV-borrador.pdf');
});

router.post('/draft/certificates', requireAuth, uploadCertificate, async (req, res) => {
  const certificateId = await stageDraftCertificate(Number(req.body?.revision), req.file?.buffer);
  res.status(201).json({ certificateId });
});

router.get('/draft/certificates/:id', requireAuth, async (req, res) => {
  const file = await readCertificate(req.params.id, Number(req.query.revision));
  await sendPdf(res, file, 'certificado.pdf', { inline: true });
});

router.get('/draft/certificates/:id/preview.webp', requireAuth, async (req, res) => {
  const image = await certificatePreview(req.params.id, Number(req.query.revision));
  res.type('image/webp').send(image);
});

router.post('/publish', requireAuth, async (req, res) => {
  res.json(await publishDraft(req.body?.revision));
});

// Compatibilidad con los clientes que editan un único recurso.
router.post('/settings/cv', requireAuth, uploadCv, async (req, res) => {
  if (!req.file) throw contentError(400, 'Tenés que seleccionar un archivo PDF.');
  const draft = await saveDraft({}, undefined, req.file.buffer);
  res.json(draft.content.settings);
});

router.get('/content', requireAuth, async (_req, res) => {
  res.json((await readDraft()).content);
});

router.get('/content/:resource', requireAuth, async (req, res) => {
  if (!Object.hasOwn(resources, req.params.resource)) throw contentError(404, 'Recurso no encontrado.');
  const draft = await readDraft();
  res.json(draft.content[req.params.resource]);
});

router.put('/content/:resource', requireAuth, async (req, res) => {
  const resource = req.params.resource;
  const draft = await saveDraft({ [resource]: req.body });
  res.json(draft.content[resource]);
});

module.exports = router;
