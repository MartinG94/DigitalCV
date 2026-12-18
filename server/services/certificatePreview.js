const { readCertificate } = require('./contentRepository');
const { contentError } = require('./contentValidation');

let library;
let lastPreview;

async function renderCover(bytes) {
  // El lector de PDF y el codificador se cargan solo para esta ruta.
  const { PDFiumLibrary } = require('@hyzyla/pdfium');
  const sharp = require('sharp');
  library ??= PDFiumLibrary.init().catch(error => {
    library = null;
    throw error;
  });
  const document = await (await library).loadDocument(bytes);
  try {
    const page = document.getPage(0);
    const { originalWidth, originalHeight } = page.getOriginalSize();
    const side = Math.max(originalWidth, originalHeight);
    if (!Number.isFinite(side) || Math.min(originalWidth, originalHeight) <= 0) {
      throw contentError(422, 'Tamaño de página inválido.');
    }
    const { width, height, data } = await page.render({ scale: 1600 / side, colorSpace: 'RGBA' });
    return await sharp(data, { raw: { width, height, channels: 4 } })
      .flatten({ background: '#fff' })
      .webp({ quality: 90, smartSubsample: true })
      .toBuffer();
  } finally {
    document.destroy();
  }
}

async function certificatePreview(id, revision) {
  // Cada PDF es inmutable. Verificar su publicación o revisión antes de reusar la imagen.
  const bytes = await readCertificate(id, revision);
  if (lastPreview?.id !== id) {
    const image = renderCover(bytes).catch(() => {
      if (lastPreview?.id === id) lastPreview = null;
      throw contentError(422, 'No se pudo generar la vista previa del diploma.');
    });
    lastPreview = { id, image };
  }
  return lastPreview.image;
}

module.exports = { certificatePreview };
