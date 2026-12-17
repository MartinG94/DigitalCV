// Cada envío deja margen para hasta 1 MiB de cambios y el formulario multipart.
export const maxPdfBytes = 5 * 1024 * 1024;
export const pdfPartBytes = maxPdfBytes / 2;

// Un certificado se guarda en una sola parte, separada de las del CV.
export function isCertificateId(value) {
  return typeof value === 'string' && /^cert-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
}
