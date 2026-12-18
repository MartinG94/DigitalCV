import { pdfPartBytes } from '../../../shared/pdf.mjs';
import { getToken } from './authService.js';

const defaultTimeout = 8000;

async function request(url, { asBlob, timeout = defaultTimeout, ...options } = {}) {
  const token = getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  let response;

  try {
    response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
  } catch (error) {
    const message = error.name === 'AbortError'
      ? 'La solicitud demoro demasiado.'
      : 'No se pudo conectar con el servidor. Puede estar bloqueado por el navegador.';
    const networkError = new Error(message);
    networkError.cause = error;
    networkError.isNetworkError = true;
    throw networkError;
  } finally {
    clearTimeout(timer);
  }

  if (response.ok && asBlob) return response.blob();

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = data.errors ? ` ${data.errors.join(' ')}` : '';
    const error = new Error(`${data.message || `Error ${response.status}`}${detail}`);
    error.status = response.status;
    error.isAuthError = response.status === 401 || response.status === 403;
    throw error;
  }

  return data;
}

export function getDraft() {
  return request('/api/admin/draft');
}

export async function saveDraft(changes, revision, file) {
  if (changes.achievements?.some(item => item.certificateFile)) {
    const achievements = [];
    for (const { certificateFile, ...item } of changes.achievements) {
      if (certificateFile) {
        const form = new FormData();
        form.append('revision', String(revision));
        form.append('certificate', certificateFile, 'certificado.pdf');
        const result = await request('/api/admin/draft/certificates', { method: 'POST', body: form, timeout: 30000 });
        item.certificateId = result.certificateId;
      }
      achievements.push(item);
    }
    changes = { ...changes, achievements };
  }
  if (!file) return request('/api/admin/draft', { method: 'PUT', body: JSON.stringify({ changes, revision }) });

  const payload = { changes, revision };
  if (file.size > pdfPartBytes) {
    const first = new FormData();
    first.append('revision', String(revision));
    first.append('cv', file.slice(0, pdfPartBytes, 'application/pdf'), 'cv.pdf');
    const upload = await request('/api/admin/draft/cv/part', { method: 'POST', body: first, timeout: 30000 });
    payload.prefixId = upload.prefixId;
    file = file.slice(pdfPartBytes, file.size, 'application/pdf');
  }
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  form.append('cv', file, 'cv.pdf');
  return request('/api/admin/draft', { method: 'PUT', body: form, timeout: 30000 });
}

export function getDraftPdf(revision, en = false) {
  return request(`/api/admin/draft/cv?revision=${revision}${en ? '&lang=en' : ''}`, { asBlob: true, timeout: 30000 });
}

export function getDraftCertificate(id, revision, preview = false) {
  const path = `/api/admin/draft/certificates/${id}${preview ? '/preview.webp' : ''}`;
  return request(`${path}?revision=${revision}`, { asBlob: true, timeout: 30000 });
}

export function publishDraft(revision) {
  return request('/api/admin/publish', { method: 'POST', body: JSON.stringify({ revision }) });
}

export function getStatsSummary(days = 0, full = false) {
  return request('/api/admin/metrics/summary?days=' + days + (full ? '&recent=50' : ''));
}

export function getRecentEvents(limit = 50) {
  return request(`/api/admin/metrics/recent?limit=${limit}`);
}
