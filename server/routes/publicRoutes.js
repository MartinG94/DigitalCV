const { sendPdf } = require('../utils/sendPdf');
const { certificatePreview } = require('../services/certificatePreview');
const express = require('express');
const { resources, readPublished, readPdf, readCertificate } = require('../services/contentRepository');

const router = express.Router();
const publicResources = Object.keys(resources).filter(name => name !== 'english');

async function downloadCv(req, res) {
  const en = req.query.lang === 'en';
  const file = await readPdf(undefined, en);
  res.set('Content-Language', en ? 'en' : 'es-AR');
  res.set('Cache-Control', 'no-cache');
  await sendPdf(res, file, en ? 'CV-Martin-Guillen-EN.pdf' : 'CV-Martin-Guillen.pdf');
}

router.get('/cv/download', downloadCv);

router.get('/certificates/:id', async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
  const file = await readCertificate(req.params.id);
  await sendPdf(res, file, 'certificado.pdf', { inline: true });
});

router.get('/certificates/:id/preview.webp', async (req, res) => {
  res.set({ 'Cache-Control': 'private, no-cache', 'X-Robots-Tag': 'noindex' });
  const image = await certificatePreview(req.params.id);
  res.type('image/webp').send(image);
});

router.get('/cv', async (req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.json(await readPublished(req.query.lang === 'en'));
});

publicResources.forEach(resource => {
  router.get(`/${resource}`, async (req, res) => {
    const content = await readPublished(req.query.lang === 'en');
    if (!Object.hasOwn(content, resource)) return res.sendStatus(404);
    res.set('Cache-Control', 'no-cache');
    res.json(content[resource]);
  });
});

router.get('/', (_req, res) => {
  res.json({
    name: 'DigitalCV API',
    endpoints: ['/api/cv', ...publicResources.map(resource => `/api/${resource}`)]
  });
});

module.exports = { router, downloadCv };
