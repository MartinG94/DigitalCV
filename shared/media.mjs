// Se admiten recursos propios y de otros sitios web.
export function isMediaUrl(value) {
  if (typeof value !== 'string' || !value || /[\s\\]/.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isProjectVideo(value) {
  if (!isMediaUrl(value)) return false;
  try {
    return /\.(mp4|webm)$/i.test(new URL(value, 'https://portfolio.invalid').pathname);
  } catch {
    return false;
  }
}

export function mediaErrors(resource, item) {
  const fields = resource === 'education' ? ['institutionUrl']
    : resource === 'projects' ? ['image', 'secondaryImage'] : [];
  const errors = {};
  const video = item?.video;
  if (resource === 'projects' && video != null && video !== '' && !isProjectVideo(video)) {
    errors.video = 'Usá una ruta local o una URL directa a un archivo MP4 o WebM.';
  }
  for (const field of fields) {
    const value = item?.[field];
    if (value != null && value !== '' && !isMediaUrl(value)) {
      errors[field] = 'Usá una URL web o una ruta que empiece con /.';
    }
  }
  return errors;
}
