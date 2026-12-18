const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const path = require('node:path');
const { test } = require('node:test');
const fs = require('node:fs/promises');

test('ciclo editorial en una base libSQL aislada', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.NODE_ENV = 'production';
  process.env.ADMIN_USER = 'test';
  process.env.JWT_SECRET = randomUUID();
  const app = require('../server');
  const { database, closeDatabase } = require('../server/config/database');
  const { signAdminToken } = require('../server/middleware/authMiddleware');
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await closeDatabase();
  });
  await once(server, 'listening');
  const db = await database();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const token = signAdminToken('test');
  const get = route => fetch(origin + route);
  const admin = (route, method = 'GET', body) => {
    const form = body instanceof FormData;
    return fetch(origin + '/api/admin/' + route, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(!form && { 'Content-Type': 'application/json' }) },
      body: form ? body : JSON.stringify(body)
    });
  };
  const load = async () => (await admin('draft')).json();
  const publish = revision => admin('publish', 'POST', { revision });
  const save = (revision, changes) => admin('draft', 'PUT', { revision, changes });
  const { importJson: migrate } = require('../scripts/importJsonToTurso');
  const withPdf = (pdf, payload) => {
    const body = new FormData();
    if (payload) body.append('payload', JSON.stringify(payload));
    body.append('cv', new Blob([pdf], { type: 'application/pdf' }), 'cv.pdf');
    return body;
  };
  const publicPdf = '/api/cv/download';
  // Las traducciones del editor nunca forman parte de la respuesta completa.
  const withoutDictionary = ({ english, ...content }) => content;
  const legacyPdf = '/uploads/cv/cv.pdf';
  const firstPdf = '%PDF-1.4\nA\n%%EOF';
  const secondPdf = '%PDF-1.4\nB\n%%EOF';
  let original;

  await t.test('los ejemplos quedan privados hasta confirmar la primera publicación', async () => {
    await migrate();
    const initial = await load();
    assert.equal(initial.hasPublished, false);
    assert.equal(initial.content.settings.cvUrl, '');
    for (const route of ['/api/cv', '/api/profile', publicPdf, legacyPdf]) {
      assert.equal((await get(route)).status, 404);
    }
    assert.equal((await publish(initial.revision)).status, 200);
    assert.equal((await (await get('/api/cv')).json()).settings.cvUrl, '');
    assert.equal((await get(publicPdf)).status, 404);
    assert.equal((await publish((await load()).revision)).status, 409);
  });

  await t.test('solo un PDF válido y publicado habilita la descarga pública', async () => {
    const initial = await load();
    assert.equal((await admin('settings/cv', 'POST', withPdf('archivo incorrecto'))).status, 400);
    assert.equal((await admin('settings/cv', 'POST', withPdf('%PDF-1.4\ntruncado'))).status, 400);
    assert.equal((await load()).revision, initial.revision);
    assert.equal((await admin('settings/cv', 'POST', withPdf(firstPdf))).status, 200);
    const uploaded = await load();
    assert.equal((await get(publicPdf)).status, 404);
    assert.equal((await publish(initial.revision)).status, 409);
    const response = await publish(uploaded.revision);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).changedResources, []);
    original = await (await get('/api/cv')).json();
    assert.deepEqual(original, withoutDictionary(uploaded.content));
    assert.equal(await (await get(publicPdf)).text(), firstPdf);
  });

  await t.test('los campos de configuración no pueden sustituir el PDF de una revisión', async () => {
    const initial = await load();
    const settings = { ...initial.content.settings, cvUrl: '/otro.pdf', cvFileName: 'otro.pdf', cvUpdatedAt: null };
    const response = await save(initial.revision, { settings });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).content.settings, initial.content.settings);
    assert.deepEqual((await load()).changedResources, []);
  });

  await t.test('el PDF, las secciones y la portada mantienen la misma versión hasta publicar', async () => {
    const before = await load();
    const changes = { profile: { ...original.profile, name: 'Autor de prueba' }, education: [] };
    const saved = await admin('draft', 'PUT', withPdf(secondPdf, { revision: before.revision, changes }));
    assert.equal(saved.status, 200);
    const next = await saved.json();
    assert.deepEqual(next.changedResources, ['profile', 'education', 'settings']);
    await migrate();
    assert.deepEqual(await load(), next);
    assert.equal((await (await admin('content/profile')).json()).name, 'Autor de prueba');
    const pdf = await admin(`draft/cv?revision=${next.revision}`);
    assert.match(pdf.headers.get('cache-control'), /no-store/);
    assert.equal(await pdf.text(), secondPdf);
    assert.equal((await admin(`draft/cv?revision=${before.revision}`)).status, 409);
    assert.equal((await save(before.revision, { skills: [] })).status, 409);
    assert.equal((await publish(before.revision)).status, 409);
    assert.deepEqual(await (await get('/api/cv')).json(), original);
    for (const [key, value] of Object.entries(original)) {
      assert.deepEqual(await (await get('/api/' + key)).json(), value);
    }
    assert.equal(await (await get(legacyPdf)).text(), firstPdf);
    assert.equal((await publish(next.revision)).status, 200);
    assert.deepEqual(await (await get('/api/cv')).json(), withoutDictionary(next.content));
    assert.equal(await (await get(publicPdf)).text(), secondPdf);
    await migrate(true);
    assert.deepEqual(await (await get('/api/cv')).json(), withoutDictionary(next.content));
    assert.equal((await load()).content.profile.name, original.profile.name);
  });

  await t.test('una escritura simultánea no puede alterar la revisión que se confirma', async () => {
    const { revision, content } = await load();
    const previous = await (await get('/api/cv')).json();
    const [writing, posting] = await Promise.all([save(revision, { projects: [] }), publish(revision)]);
    assert.deepEqual([writing.status, posting.status].sort(), [200, 409]);
    assert.deepEqual(await (await get('/api/cv')).json(), posting.ok ? withoutDictionary(content) : previous);
    assert.equal((await load()).revision, revision + 1);
  });

  await t.test('la falta de un PDF y los datos inválidos bloquean la publicación sin perder el borrador', async () => {
    const previous = await (await get('/api/cv')).json();
    assert.equal((await admin('content/education', 'PUT', [{ degree: 'Otra', institution: 'Universidad' }])).status, 200);
    await db.execute('UPDATE cv_publications SET draft_pdf = NULL');
    const draft = await load();
    assert.equal((await publish(draft.revision)).status, 409);
    assert.deepEqual(await load(), draft);
    await db.execute("UPDATE cv_publications SET draft = json_set(draft, '$.profile.name', '')");
    assert.equal((await publish(draft.revision)).status, 400);
    assert.deepEqual(await (await get('/api/cv')).json(), previous);
    assert.equal(await (await get(publicPdf)).text(), secondPdf);
  });

  await t.test('el importador respeta la publicación, las ediciones y el PDF al repetir la importación', async () => {
    const old = await (await get('/api/cv')).json();
    const draft = await load();
    const edited = { ...old.profile, name: 'Nombre editado' };
    const result = await admin('draft', 'PUT', withPdf(firstPdf, {
      revision: draft.revision, changes: { profile: edited }
    }));
    assert.equal(result.status, 200);
    await migrate();
    assert.deepEqual((await load()).content.profile, edited);
    assert.deepEqual(await (await get('/api/cv')).json(), old);
    assert.equal(await (await get(publicPdf)).text(), secondPdf);
    assert.equal(await (await admin(`draft/cv?revision=${(await load()).revision}`)).text(), firstPdf);
  });

  await t.test('una carga vencida o eliminada entre solicitudes conserva ambos PDF y la revisión', async () => {
    const { stageDraftPdf, saveDraft } = require('../server/services/contentRepository');
    const { pdfPartBytes } = require('../shared/pdf.mjs');
    const before = await load();
    const part = Buffer.alloc(pdfPartBytes, 65);
    part.write('%PDF-1.7');
    const finish = id => saveDraft({}, before.revision, Buffer.from('%%EOF'), id);
    const expired = await stageDraftPdf(before.revision, part);
    await db.execute('UPDATE cv_pdf_parts SET created_at = 0');
    await assert.rejects(finish(expired), { status: 409 });

    // Al iniciar otra carga solo se deben limpiar las partes sin referencias.
    const staged = await stageDraftPdf(before.revision, part);
    const cleaned = await db.execute({ sql: 'SELECT id FROM cv_pdf_parts WHERE id = ?', args: [expired] });
    assert.equal(cleaned.rows.length, 0);
    // Simular una limpieza concurrente entre la validación y el guardado final.
    await db.execute(`CREATE TRIGGER remove_unlinked_part AFTER INSERT ON cv_pdf_parts
      BEGIN DELETE FROM cv_pdf_parts WHERE revision = NEW.revision AND id != NEW.id; END`);
    try {
      await assert.rejects(finish(staged), { status: 409 });
    } finally {
      await db.execute('DROP TRIGGER remove_unlinked_part');
    }
    assert.deepEqual(await load(), before);
    assert.equal(await (await get(publicPdf)).text(), secondPdf);
    assert.equal(await (await admin(`draft/cv?revision=${before.revision}`)).text(), firstPdf);
  });

  const stageCertificate = (revision, bytes) => {
    const form = new FormData();
    form.append('revision', String(revision));
    form.append('certificate', new Blob([bytes], { type: 'application/pdf' }), 'diploma.pdf');
    return admin('draft/certificates', 'POST', form);
  };

  await t.test('los diplomas requieren una carga válida de la revisión actual y no admiten partes del CV', async () => {
    const before = await load();
    const { revision } = before;
    const attach = certificateId => save(revision, { achievements: [{ title: 'Curso', certificateId }] });
    assert.equal((await stageCertificate(revision, '%PDF-1.5')).status, 400);
    assert.equal((await stageCertificate(revision - 1, firstPdf)).status, 409);
    const cv = (await db.execute('SELECT draft_pdf FROM cv_publications')).rows[0];
    assert.equal((await attach(JSON.parse(cv.draft_pdf)[0])).status, 400);
    assert.equal((await attach('cert-' + randomUUID())).status, 409);
    const { certificateId } = await (await stageCertificate(revision, firstPdf)).json();
    await db.execute({ sql: 'UPDATE cv_pdf_parts SET created_at = 0 WHERE id = ?', args: [certificateId] });
    assert.equal((await attach(certificateId)).status, 409);
    assert.deepEqual(await load(), before);
  });

  await t.test('el PDF de un logro respeta la vista previa, la publicación, el reemplazo y la baja', async () => {
    const diploma = '%PDF-1.4\nCurso\n%%EOF';
    const replacement = '%PDF-1.4\nOtro curso\n%%EOF';
    const path = id => '/api/certificates/' + id;
    const preview = (id, revision) => `draft/certificates/${id}?revision=${revision}`;
    const course = { title: 'Curso', issuer: 'Escuela' };
    const { revision } = await load();
    const staged = await stageCertificate(revision, diploma);
    assert.equal(staged.status, 201);
    const { certificateId: id } = await staged.json();
    assert.equal((await get(path(id))).status, 404);
    assert.equal((await admin(preview(id, revision))).status, 404);
    const draft = await (await save(revision, { achievements: [{ ...course, certificateId: id }] })).json();
    assert.equal((await get('/api/admin/' + preview(id, draft.revision))).status, 401);
    assert.equal((await admin(preview(id, revision))).status, 409);
    const privatePdf = await admin(preview(id, draft.revision));
    assert.match(privatePdf.headers.get('cache-control'), /no-store/);
    assert.equal(await privatePdf.text(), diploma);
    assert.equal((await get(path(id))).status, 404);
    assert.equal(await (await get(publicPdf)).text(), secondPdf);
    const published = await (await publish(draft.revision)).json();
    const publicFile = await get(path(id));
    assert.match(publicFile.headers.get('content-type'), /application\/pdf/);
    assert.match(publicFile.headers.get('content-disposition'), /^inline/);
    assert.match(publicFile.headers.get('cache-control'), /no-store/);
    assert.equal(await publicFile.text(), diploma);
    assert.equal(await (await get(publicPdf)).text(), firstPdf);

    const { certificateId } = await (await stageCertificate(published.revision, replacement)).json();
    const changed = await (await save(published.revision, { achievements: [{ ...course, certificateId }] })).json();
    assert.deepEqual(changed.changedResources, ['achievements']);
    // Una carga posterior limpia solo archivos que ya no usa ninguna versión.
    await db.execute('UPDATE cv_pdf_parts SET created_at = 0');
    await stageCertificate(changed.revision, firstPdf);
    assert.equal(await (await admin(preview(certificateId, changed.revision))).text(), replacement);
    assert.equal((await admin(preview(id, changed.revision))).status, 404);
    assert.equal((await get(path(certificateId))).status, 404);
    assert.equal(await (await get(path(id))).text(), diploma);
    const result = await (await publish(changed.revision)).json();
    assert.equal((await get(path(id))).status, 404);
    assert.equal(await (await get(path(certificateId))).text(), replacement);
    const removed = await (await save(result.revision, { achievements: [course] })).json();
    assert.equal((await get(path(certificateId))).status, 200);
    assert.equal((await publish(removed.revision)).status, 200);
    assert.equal((await get(path(certificateId))).status, 404);
    assert.equal(await (await get(publicPdf)).text(), firstPdf);
  });

  async function checkPublicEducation(expected) {
    assert.deepEqual(await (await get('/api/education')).json(), expected);
    assert.deepEqual((await (await get('/api/cv')).json()).education, expected);
  }

  await t.test('ambas rutas públicas ocultan el plan y su detalle incluso después de publicar', async () => {
    const course = { institution: 'Instituto', degree: 'Ingeniería' };
    const withDetails = { ...course, details: 'En Física II cursé el taller' };
    const regular = { curriculum: 'utn-frc-isi-2023', totalSubjects: 36, approvedSubjects: [], regularizedSubjects: ['Física II'] };
    const previous = await (await get('/api/education')).json();
    const saved = await save((await load()).revision, { education: [{ ...withDetails, studyPlan: regular }] });
    assert.equal(saved.status, 200);
    assert.deepEqual(await (await get('/api/education')).json(), previous);
    const draft = await saved.json();
    assert.deepEqual(draft.content.education[0].studyPlan, regular);
    assert.equal((await publish(draft.revision)).status, 200);
    await checkPublicEducation([course]);
    assert.deepEqual((await load()).content.education, [{ ...withDetails, studyPlan: regular }]);
    const upgraded = { ...regular, regularizedSubjects: [], approvedSubjects: [{ name: 'Física II' }] };
    const second = await save((await load()).revision, { education: [{ ...withDetails, studyPlan: upgraded }] });
    await checkPublicEducation([course]);
    assert.equal((await publish((await second.json()).revision)).status, 200);
    await checkPublicEducation([course]);
    assert.deepEqual((await load()).content.education, [{ ...withDetails, studyPlan: upgraded }]);
  });

  await t.test('el orden, los anchos y los casos de estudio solo cambian en la portada al publicar', async () => {
    const before = await load();
    const previous = (await (await get('/api/cv')).json()).projects;
    const projects = [
      { name: 'Aplicación móvil', status: 'Demo', columns: 1, video: '/previews/app.mp4',
        caseStudy: { problem: 'Mala señal', solution: 'Registro sin conexión', result: 'Acceso local' } },
      { name: 'Sistema de gestión', status: 'En desarrollo', columns: 2 }
    ];
    for (const columns of [0, 3, 1.5, '2', false, null]) {
      const invalid = await save(before.revision, { projects: [{ ...projects[0], columns }] });
      assert.equal(invalid.status, 400);
    }
    const response = await save(before.revision, { projects });
    assert.equal(response.status, 200);
    const draft = await load();
    assert.deepEqual(draft.content.projects, projects);
    assert.deepEqual((await (await get('/api/cv')).json()).projects, previous);
    assert.doesNotMatch(await (await get('/')).text(), /Registro sin conexión/);
    assert.equal((await publish(draft.revision)).status, 200);
    assert.deepEqual((await (await get('/api/cv')).json()).projects, projects);
    const html = await (await get('/')).text();
    assert.match(html, /Cómo lo resolví · Aplicación móvil.*Registro sin conexión/s);
    assert.match(html, /<article class="work-item" id="proyecto-1"[^>]*>.*?Aplicación móvil.*?<article class="work-item work-item-wide" id="proyecto-2"[^>]*>.*?Sistema de gestión/s);
  });

  await t.test('el interruptor de habilidades respeta el borrador, la revisión y la publicación en ambos sentidos', async () => {
    const initial = await load();
    const settings = initial.content.settings;
    const saveMode = (revision, interactiveSkills) => save(revision, { settings: { ...settings, interactiveSkills } });
    for (const invalid of ['false', 1, null, {}]) {
      assert.equal((await saveMode(initial.revision, invalid)).status, 400);
    }
    const visible = async () => {
      const html = await (await get('/')).text();
      const enabled = (await (await get('/api/cv')).json()).settings.interactiveSkills === true;
      assert.equal((await (await admin('metrics/summary')).json()).interactiveSkills, enabled);
      assert.equal(html.includes('class="skill-explorer"'), enabled);
      assert.equal(html.includes('class="toolkit"'), !enabled);
      return enabled;
    };
    for (const enabled of [true, false, true]) {
      const draft = await load();
      const before = await visible();
      if (before === enabled) continue;
      const result = await saveMode(draft.revision, enabled);
      assert.equal(result.status, 200);
      const next = await result.json();
      assert.deepEqual(next.changedResources, ['settings']);
      assert.deepEqual(next.content.settings, { ...settings, interactiveSkills: enabled });
      assert.equal(await visible(), before);
      assert.equal((await saveMode(draft.revision, before)).status, 409);
      assert.equal((await publish(next.revision)).status, 200);
      assert.equal(await visible(), enabled);
    }
  });

  await t.test('las aprobaciones y fechas por carrera siguen privadas y los cursos conservan su descripción', async () => {
    const subjects = Array.from({ length: 12 }, (_, i) => ({ name: `Materia ${i + 1}`, approvedAt: '2024-07-11' }));
    const education = [
      { institution: 'Instituto', degree: 'Sistemas', studyPlan: { totalSubjects: 40, approvedSubjects: subjects } },
      { institution: 'Instituto', degree: 'Diseño', studyPlan: { totalSubjects: 24, approvedSubjects: [subjects[0]] } },
      { institution: 'Centro', degree: 'Curso sin plan', details: 'Texto libre' }
    ];
    const first = await save((await load()).revision, { education });
    assert.equal(first.status, 200);
    assert.equal((await publish((await first.json()).revision)).status, 200);
    const visible = [
      { institution: 'Instituto', degree: 'Sistemas' },
      { institution: 'Instituto', degree: 'Diseño' },
      education[2]
    ];
    await checkPublicEducation(visible);
    const next = structuredClone(education);
    next[0].studyPlan.approvedSubjects.push({ name: 'Redes' });
    const saved = await save((await load()).revision, { education: next });
    assert.equal(saved.status, 200);
    const draft = await load();
    assert.deepEqual(draft.changedResources, ['education']);
    assert.deepEqual(draft.content.education, next);
    await checkPublicEducation(visible);
    assert.equal((await publish(draft.revision)).status, 200);
    await checkPublicEducation(visible);
    assert.deepEqual((await load()).content.education, next);

    const dated = structuredClone(next);
    dated[0].studyPlan.approvedSubjects.at(-1).approvedAt = '2024-12-10';
    const edit = await save((await load()).revision, { education: dated });
    assert.equal(edit.status, 200);
    assert.deepEqual((await load()).content.education, dated);
    await checkPublicEducation(visible);

    await db.execute("UPDATE cv_publications SET draft = json_set(draft, '$.education[0].studyPlan.totalSubjects', 8)");
    assert.equal((await publish((await load()).revision)).status, 400);
    await checkPublicEducation(visible);
  });
});

test('el importador de Turso conserva el borrador al abrir la misma base en otro proceso', async t => {
  // En Windows libSQL conserva el archivo abierto hasta que termina el proceso.
  const dir = await fs.mkdtemp('tmp-cv-dev-test-');
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const env = { ...process.env, TURSO_DATABASE_URL: `file:${dir}/test.db`, TURSO_AUTH_TOKEN: '' };
  const migrate = () => execFileSync(process.execPath, [
    path.join(__dirname, '../scripts/importJsonToTurso.js')
  ], { env, encoding: 'utf8' });
  assert.match(migrate(), /inserted/);
  assert.match(migrate(), /skipped/);
});
