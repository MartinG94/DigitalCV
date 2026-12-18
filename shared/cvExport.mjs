export const cvSections = {
  profile: 'Perfil profesional',
  experience: 'Experiencia profesional',
  skills: 'Habilidades',
  projects: 'Proyectos destacados',
  education: 'Formación académica',
  achievements: 'Logros y certificaciones'
};

export const cvContacts = {
  location: 'Ubicación', email: 'Correo', github: 'GitHub', linkedin: 'LinkedIn'
};

export function exportOptions(settings) {
  return settings.cvExport ?? {
    mode: settings.cvUrl ? 'manual' : 'off',
    sections: Object.keys(cvSections),
    contacts: Object.keys(cvContacts)
  };
}

function validList(list, choices) {
  return Array.isArray(list) && new Set(list).size === list.length &&
    list.every(key => typeof key === 'string' && Object.hasOwn(choices, key));
}

export function exportError(options) {
  if (!options || !['auto', 'manual', 'off'].includes(options.mode) ||
    Object.keys(options).some(key => !['mode', 'sections', 'contacts'].includes(key)) ||
    !validList(options.sections, cvSections) || !validList(options.contacts, cvContacts)) {
    return 'Revisá las opciones del CV en PDF.';
  }
  if (options.mode === 'auto' && !options.sections.length) return 'Elegí al menos una sección para el PDF.';
}

// La portada y el documento priorizan los mismos campos del editor.
export function displayProfile(profile, settings) {
  return {
    ...profile,
    headline: settings.heroSubtitle || profile.headline,
    summary: settings.aboutText || profile.summary,
    contact: {
      ...profile.contact,
      email: settings.email || profile.contact?.email,
      linkedin: settings.linkedin || profile.contact?.linkedin,
      github: settings.github || profile.contact?.github,
      cvPdf: settings.cvUrl || ''
    }
  };
}
