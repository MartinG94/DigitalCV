// Cada envío deja margen para hasta 1 MiB de cambios y el formulario multipart.
export const maxPdfBytes = 5 * 1024 * 1024;
export const pdfPartBytes = maxPdfBytes / 2;
