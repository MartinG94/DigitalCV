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

export function mediaErrors(resource, item) {
  const fields = resource === 'education' ? ['institutionUrl']
    : resource === 'projects' ? ['image', 'secondaryImage'] : [];
  const errors = {};
  for (const field of fields) {
    const value = item?.[field];
    if (value != null && value !== '' && !isMediaUrl(value)) {
      errors[field] = 'Usá una URL web o una ruta que empiece con /.';
    }
  }
  return errors;
}
