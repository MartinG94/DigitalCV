const { test } = require('node:test');
const assert = require('node:assert/strict');
const { PDFiumLibrary } = require('@hyzyla/pdfium');
const { importDraft, readPublished, readDraft, saveDraft, publishDraft, readPdf } =
  require('../server/services/contentRepository');
const { validateChanges } = require('../server/services/contentValidation');
const { resumeContent, renderResume } = require('../server/services/resumePdf');

const options = {
  mode: 'auto', sections: ['profile', 'projects', 'education', 'skills'], contacts: ['github']
};
const data = {
  profile: {
    name: 'José Pérez', role: 'Analista', location: 'Lugar privado', contact: { phone: 'TEL_PRIVADO' },
    headline: 'Texto anterior', primaryTechnologies: ['JavaScript']
  },
  settings: {
    siteTitle: 'Prueba', email: 'privado@example.org', heroSubtitle: 'Análisis de sistemas',
    github: 'https://github.com/prueba', linkedin: 'https://example.org/privado'
  },
  skills: [{ category: 'Datos', items: ['SQL'] }],
  projects: ['Primero', 'Segundo', 'Tercero'].map(name => ({ name, status: 'Publicado' })),
  experience: [{ company: 'Empresa excluida', position: 'Puesto' }],
  education: [{
    institution: 'Universidad', degree: 'Ingeniería', details: 'Detalle privado',
    studyPlan: { totalSubjects: 2, approvedSubjects: [{ name: 'Materia privada', approvedAt: '2020-01-15' }] }
  }],
  achievements: [{ title: 'Logro excluido' }]
};

async function inspect(bytes) {
  const library = await PDFiumLibrary.init();
  const doc = await library.loadDocument(bytes);
  try {
    const pages = [];
    for (let i = 0; i < doc.getPageCount(); i++) {
      const page = doc.getPage(i);
      const { originalWidth, originalHeight } = page.getOriginalSize();
      assert.equal(Math.round(originalWidth), 595);
      assert.equal(Math.round(originalHeight), 842);
      pages.push(page.getText());
    }
    return pages;
  } finally {
    doc.destroy();
    library.destroy();
  }
}

test('el CV automático es privado hasta publicar y cada descarga corresponde a la revisión elegida', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  t.after(require('../server/config/database').closeDatabase);
  await importDraft(data);
  await publishDraft(1);
  const settings = { ...data.settings, cvExport: options };
  const draft = await saveDraft({ settings }, 2);
  assert.equal(draft.content.settings.cvUrl, '/api/cv/download');
  await assert.rejects(readPdf(), { status: 404 });
  const bytes = await readPdf(draft.revision);
  const pages = await inspect(bytes);
  assert.equal(pages.length, 1);
  for (const part of ['José Pérez', 'Análisis de sistemas', 'github.com/prueba', 'JavaScript', 'SQL',
    'Primero', 'Segundo', 'Ingeniería', 'Universidad']) assert.ok(pages[0].includes(part), part);
  assert.doesNotMatch(pages[0], /privad|exclui|Tercero|anterior|2020-01-15|linkedin/i);
  await publishDraft(draft.revision);
  assert.deepEqual(await readPdf(), bytes);
  assert.equal((await readPublished()).settings.cvExport, undefined);
  const published = await readDraft();
  const hidden = await saveDraft({ education: [{ ...data.education[0], details: 'Otro detalle privado' }] }, published.revision);
  assert.deepEqual(hidden.changedResources, ['education']);
  assert.deepEqual(await readPdf(hidden.revision), bytes);
  const next = await saveDraft({ profile: { ...data.profile, role: 'Nuevo puesto' } }, hidden.revision);
  await assert.rejects(readPdf(hidden.revision), { status: 409 });
  assert.deepEqual(await readPdf(), bytes);
  const updated = await readPdf(next.revision);
  assert.match((await inspect(updated))[0], /Nuevo puesto/);
  const result = await publishDraft(next.revision);
  assert.deepEqual(await readPdf(), updated);
  const off = await saveDraft({ settings: { ...settings, cvExport: { ...options, mode: 'off' } } }, result.revision);
  assert.equal(off.content.settings.cvUrl, '');
  await assert.rejects(readPdf(off.revision), { status: 404 });
  assert.deepEqual(await readPdf(), updated);
  const disabled = await publishDraft(off.revision);
  await assert.rejects(readPdf(), { status: 404 });
  const manual = Buffer.from('%PDF-1.4\nmanual\n%%EOF');
  const upload = await saveDraft({}, disabled.revision, manual);
  assert.equal(upload.content.settings.cvExport.mode, 'manual');
  assert.deepEqual(await readPdf(upload.revision), manual);
});

test('las preferencias del PDF rechazan datos ajenos a la selección y secciones vacías', async () => {
  for (const patch of [{ contacts: ['phone'] }, { contacts: ['email', 'email'] }, { sections: [] },
    { sections: ['studyPlan'] }, { mode: 'otro' }, { file: '/privado.pdf' }]) {
    const settings = { ...data.settings, cvExport: { ...options, ...patch } };
    await assert.rejects(validateChanges({ settings }, ['settings']), { status: 400 });
  }
  await assert.rejects(resumeContent({
    ...data, projects: [], settings: { cvExport: { ...options, sections: ['projects'] } }
  }), { status: 400 });
});

test('un CV largo continúa en hojas A4 y conserva hasta el último registro', async () => {
  const education = Array.from({ length: 36 }, (_, n) => ({ degree: 'Estudio ' + n, institution: 'Academia' }));
  const cv = await resumeContent({ ...data, education, settings: { ...data.settings, cvExport: options } });
  const pages = await inspect(await renderResume(cv));
  assert.ok(pages.length > 1);
  assert.ok(pages.every(page => page.trim()));
  assert.match(pages.at(-1), /Estudio 35/);
});
