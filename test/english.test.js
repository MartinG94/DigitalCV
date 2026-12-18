const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { PDFiumLibrary } = require('@hyzyla/pdfium');
const { buildSummary } = require('../server/services/analyticsSummary');

test('las visitas al laboratorio inglés cuentan como páginas y la sección de portada por separado', () => {
  const events = ['/en', '/en/lab', '/en/lab/demo'].map(path => ({
    type: 'page_view', section: 'lab', path, createdAt: new Date().toISOString()
  }));
  const result = buildSummary(events);
  assert.equal(result.totalVisits, 2);
  assert.deepEqual(result.topSections, [{ label: 'lab', count: 1 }]);
});

test('las traducciones de ejemplo siguen al texto y conservan los vínculos al cambiar el orden', async () => {
  const { resources } = require('../server/services/contentRepository');
  const { skillCatalog, skillKey } = await import('../client/src/components/skillLinks.js');
  const { inEnglish, publicationError, translationFields } = await import('../shared/english.mjs');
  const sample = Object.fromEntries(Object.entries(resources).map(([key, file]) => [key, require('../server/data/' + file)]));
  const data = { ...sample, projects: [...sample.projects].reverse(), english: { ...sample.english, enabled: true } };
  assert.equal(publicationError(data), undefined);
  const en = inEnglish(data);
  assert.equal(en.projects.at(-1).name, 'DigitalCV');
  assert.equal(en.projects.at(-1).caseStudy.flow[1], 'Preview');
  assert.equal(en.experiments[0].title, '3D software architectures');
  assert.equal(skillKey('Automated testing'), skillKey('Pruebas automatizadas'));
  assert.ok(skillCatalog({ ...en, en: true }).get('react').uses.length > 0);
  assert.equal(translationFields(data).filter(item => item.source === 'React').length, 1);
  assert.equal(sample.projects[0].caseStudy.flow[1], 'Vista previa');
});

test('inglés mantiene el borrador privado y enlaza las versiones publicadas sin JavaScript', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.NODE_ENV = 'production';
  process.env.ADMIN_USER = 'prueba';
  process.env.JWT_SECRET = randomUUID();
  const { database, closeDatabase } = require('../server/config/database');
  const { importDraft, publishDraft, readDraft, saveDraft } = require('../server/services/contentRepository');
  const { signAdminToken } = require('../server/middleware/authMiddleware');
  const { siteUrl } = await import('../shared/experiments.mjs');
  const { translationFields } = await import('../shared/english.mjs');
  const library = await PDFiumLibrary.init();
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    library.destroy();
    await closeDatabase();
  });
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  const get = (path, options) => fetch(origin + path, options);
  const headers = { Authorization: 'Bearer ' + signAdminToken('prueba') };
  const download = '/api/cv/download?lang=en';
  const preview = '/api/admin/draft/cv?lang=en&revision=';
  async function pdf(response) {
    assert.equal(response.status, 200);
    const doc = await library.loadDocument(Buffer.from(await response.arrayBuffer()));
    try {
      assert.equal(doc.getPageCount(), 1);
      const text = doc.getPage(0).getText();
      assert.doesNotMatch(text, /privad|secreto|@example|original oculto/i);
      return text;
    } finally { doc.destroy(); }
  }

  await importDraft({
    profile: { name: 'Persona', role: 'Analista' },
    settings: { siteTitle: 'Persona | Sistemas', heroSubtitle: 'Software para salud', email: 'privado@example.org',
      cvExport: { mode: 'auto', contacts: [], sections: ['profile', 'education'] } },
    education: [{ degree: 'Ingeniería', institution: 'UTN', details: 'Detalle secreto',
      studyPlan: { totalSubjects: 2, approvedSubjects: [{ name: 'Materia privada' }] } }],
    projects: [], experience: [], skills: [], achievements: [],
    experiments: [
      { slug: 'demo', title: 'Ejemplo', summary: 'Resumen', body: 'Artículo', visible: true },
      { slug: 'privado', title: 'Original oculto', summary: 'Secreto', body: 'Secreto', visible: false }
    ]
  });
  await publishDraft(1);
  await (await database()).execute("UPDATE cv_publications SET draft=json_remove(draft,'$.english'), published=json_remove(published,'$.english')");
  const dictionary = {
    Sistemas: 'Systems', Analista: 'Analyst', 'Software para salud': 'Healthcare software',
    Ingeniería: 'Engineering', Ejemplo: 'Example', Resumen: 'Abstract', Artículo: 'Article </script><script>text</script>',
    'Original oculto': 'Hidden translation', 'Detalle secreto': 'Private details'
  };
  const english = { enabled: true, entries: Object.entries(dictionary).map(([source, text]) => ({ source, text })) };

  await t.test('el contenido anterior no se publica en inglés hasta completar y confirmar las traducciones', async () => {
    const draft = await readDraft();
    assert.deepEqual(draft.changedResources, []);
    assert.ok(!translationFields(draft.content).some(field => /secreto|privada|oculto/i.test(field.source)));
    for (const invalid of [{ enabled: 'yes' }, { ...english, entries: [null] },
      { ...english, entries: [...english.entries, english.entries[0]] }]) {
      await assert.rejects(saveDraft({ english: invalid }, 2), { status: 400 });
    }
    await saveDraft({ english: { ...english, entries: [] } }, 2);
    await assert.rejects(publishDraft(3), { status: 400 });
    const next = await saveDraft({ english }, 3);
    assert.deepEqual(next.changedResources, ['english']);
    for (const path of ['/en', '/en/lab', '/api/cv?lang=en', '/api/english', download]) {
      assert.equal((await get(path)).status, 404);
    }
    assert.doesNotMatch(await (await get('/')).text(), /hreflang|Healthcare software/i);
    assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /\/en/);
    assert.equal((await get(preview + 4)).status, 401);
    assert.equal((await get(preview + 3, { headers })).status, 409);
    assert.match(await pdf(await get(preview + 4, { headers })), /Healthcare software/);
    await publishDraft(4);
  });

  await t.test('cada par tiene enlaces recíprocos, canonical, idioma, título y datos estructurados', async () => {
    const sitemap = await (await get('/sitemap.xml')).text();
    assert.equal(sitemap.match(/<loc>/g).length, 6);
    assert.doesNotMatch(sitemap, /privado|admin/);
    for (const [es, en] of [['/', '/en'], ['/lab', '/en/lab'], ['/lab/demo', '/en/lab/demo']]) {
      for (const path of [es, en]) {
        const response = await get(path);
        assert.equal(response.status, 200);
        const lang = path === es ? 'es-AR' : 'en';
        assert.equal(response.headers.get('content-language'), lang);
        const html = await response.text();
        assert.ok(html.includes('<html lang="' + lang + '">'));
        assert.ok(html.includes('rel="canonical" href="' + siteUrl + path + '"'));
        for (const [code, alternate] of [['en', en], ['es', es], ['x-default', es]]) {
          assert.ok(html.toLowerCase().includes('hreflang="' + code + '" href="' + siteUrl + alternate + '"'));
        }
        assert.ok(html.includes('property="og:locale" content="' + (path === es ? 'es_AR' : 'en_US') + '"'));
        const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
        assert.equal(schema.inLanguage, lang);
        assert.equal(schema.url, siteUrl + path);
        assert.ok(sitemap.includes('<loc>' + siteUrl + path + '</loc>'));
        assert.doesNotMatch(html, /Detalle secreto|Materia privada|Original oculto|Hidden translation|Private details|studyPlan|<script>text/);
      }
    }
    const home = await (await get('/en')).text();
    assert.match(home, /<title>Persona \| Systems<\/title>/);
    assert.match(home, /<h2[^>]*>Education<\/h2>/);
    assert.match(home, /href="\/en\/lab\/demo"/);
    assert.match(home, /Save a draft/);
    assert.match(await (await get('/en/lab/demo')).text(), /Article &lt;\/script&gt;/);
    for (const path of ['/en/lab/privado', '/en/lab/demo/extra', '/en/missing']) {
      const response = await get(path);
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('x-robots-tag'), 'noindex');
    }
  });

  await t.test('las API y los PDF separan los dos idiomas y el glosario, incluso al retirar la versión', async () => {
    const data = await (await get('/api/cv?lang=en')).json();
    assert.equal(data.settings.cvUrl, download);
    assert.equal(data.settings.cvExport, undefined);
    assert.equal(data.english, undefined);
    assert.equal(data.experiments.length, 1);
    assert.deepEqual(data.education, [{ degree: 'Engineering', institution: 'UTN' }]);
    assert.equal((await (await get('/api/profile?lang=en')).json()).role, 'Analyst');
    assert.equal((await (await get('/api/profile')).json()).role, 'Analista');
    assert.match(await pdf(await get(download)), /Healthcare software/);
    assert.match(await pdf(await get('/api/cv/download')), /Software para salud/);
    await saveDraft({ english: { ...english, enabled: false } }, 5);
    assert.equal((await get('/en')).status, 200);
    await publishDraft(6);
    assert.equal((await get('/en')).status, 404);
    assert.equal((await get(download)).status, 404);
    assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /\/en/);
    assert.equal((await get('/')).status, 200);
  });
});
