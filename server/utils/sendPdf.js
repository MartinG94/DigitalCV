const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

// Una respuesta en streaming también permite descargar los PDF de más de 4,5 MB.
function sendPdf(res, bytes, filename, { inline = false } = {}) {
  res.type('application/pdf');
  if (inline) res.set('Content-Disposition', `inline; filename="${filename}"`);
  else res.attachment(filename);
  function* chunks() {
    const size = 64 * 1024;
    for (let start = 0; start < bytes.length; start += size) yield bytes.subarray(start, start + size);
  }
  return pipeline(Readable.from(chunks()), res);
}

module.exports = { sendPdf };
