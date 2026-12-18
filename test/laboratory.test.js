const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const [architecture, theme] = require('../server/data/experiments.json');

test('el laboratorio acepta direcciones únicas y solo demos del catálogo o enlaces web', async () => {
  const { suggestSlug, labPath, experimentErrors } = await import('../shared/experiments.mjs');
  assert.equal(suggestSlug(' ¿Transición de TEMA?  3D '), 'transicion-de-tema-3d');
  assert.equal(labPath('mi-prueba', true), '/admin/preview/lab/mi-prueba');
  assert.deepEqual(experimentErrors([architecture, theme]), {});
  const errors = experimentErrors([architecture, { ...theme, slug: architecture.slug, visible: false }]);
  assert.ok(errors['0.slug'] && errors['1.slug']);
  for (const [key, value] of Object.entries({
    slug: '../admin', title: '', body: null, summary: 'x'.repeat(281), demo: 'constructor',
    demoUrl: 'javascript:alert(1)', repoUrl: 'https://cuenta:clave@example.org', visible: 1, technologies: [null]
  })) {
    assert.ok(experimentErrors([{ ...theme, [key]: value }])['0.' + key], key);
  }
  assert.ok(experimentErrors([{ ...theme, html: '<script>' }])['0.fields']);
});

test('las métricas distinguen entrar al laboratorio de pasar por su sección en la portada', () => {
  const { buildSummary } = require('../server/services/analyticsSummary');
  const event = { type: 'page_view', createdAt: new Date().toISOString(), section: 'lab' };
  const summary = buildSummary([
    { ...event, path: '/' }, { ...event, path: '/lab' }, { ...event, path: '/lab/' + theme.slug }
  ]);
  assert.equal(summary.totalVisits, 2);
  assert.deepEqual(summary.topSections, [{ label: 'lab', count: 1 }]);
});

test('el laboratorio comparte la publicación del portfolio con páginas y sitemap públicos', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.NODE_ENV = 'production';
  process.env.ADMIN_USER = 'prueba';
  process.env.JWT_SECRET = randomUUID();
  const { database, closeDatabase } = require('../server/config/database');
  const { signAdminToken } = require('../server/middleware/authMiddleware');
  const { importDraft, publishDraft } = require('../server/services/contentRepository');
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await closeDatabase();
  });
  await once(server, 'listening');
  const get = (path, options) => fetch('http://127.0.0.1:' + server.address().port + path, options);
  const headers = { Authorization: 'Bearer ' + signAdminToken('prueba'), 'Content-Type': 'application/json' };
  const save = (revision, experiments) => get('/api/admin/draft', {
    method: 'PUT', headers, body: JSON.stringify({ revision, changes: { experiments } })
  });
  const publish = revision => get('/api/admin/publish', {
    method: 'POST', headers, body: JSON.stringify({ revision })
  });
  const hidden = { title: 'Privado', slug: 'reservado', summary: 'Nunca visible', body: 'Dato interno', visible: false };
  const article = { ...theme, code: '</script><script>alert(1)</script>' };
  const items = [architecture, hidden, article];
  const path = '/lab/' + theme.slug;
  const url = 'https://martinguillen.vercel.app' + path;

  await importDraft({
    profile: { name: 'Nombre', role: 'Analista' },
    settings: { siteTitle: 'Perfil', email: 'prueba@example.org' },
    experience: [], education: [], projects: [], achievements: [], skills: []
  });
  await publishDraft(1);
  await (await database()).execute("UPDATE cv_publications SET draft=json_remove(draft,'$.experiments'), published=json_remove(published,'$.experiments')");

  await t.test('una publicación anterior sigue limpia y el borrador requiere sesión y revisión', async () => {
    assert.equal((await get('/api/admin/draft')).status, 401);
    const draft = await (await get('/api/admin/draft', { headers })).json();
    assert.deepEqual(draft.changedResources, []);
    assert.deepEqual(draft.content.experiments, []);
    assert.equal((await save(2, [article, article])).status, 400);
    const saved = await (await save(2, items)).json();
    assert.deepEqual(saved.changedResources, ['experiments']);
    assert.deepEqual(saved.content.experiments, items);
    assert.equal((await publish(2)).status, 409);
    assert.equal((await get('/lab')).status, 404);
    assert.equal((await get(path)).status, 404);
    assert.deepEqual(await (await get('/api/experiments')).json(), []);
    assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /\/lab/);
  });

  await t.test('solo las fichas visibles aparecen en HTML, datos públicos y mapa del sitio', async () => {
    assert.equal((await publish(3)).status, 200);
    const sitemap = await get('/sitemap.xml');
    assert.match(sitemap.headers.get('content-type'), /application\/xml/);
    const xml = await sitemap.text();
    assert.equal(xml.match(/<loc>/g).length, 4);
    assert.ok(xml.includes('<loc>' + url + '</loc>'));
    assert.deepEqual(await (await get('/api/experiments')).json(), [architecture, article]);
    for (const route of ['/', '/lab', path, '/api/cv', '/sitemap.xml']) {
      const text = await (await get(route)).text();
      assert.doesNotMatch(text, /reservado|Dato interno|Nunca visible/);
      if (route === '/' || route === '/lab') {
        assert.ok(text.includes('href="' + path + '"'));
        assert.ok(!text.includes('alert(1)'));
      }
    }
    const html = await (await get(path)).text();
    assert.ok(html.includes('rel="canonical" href="' + url + '"'));
    assert.ok(html.includes('<h1>' + theme.title + '</h1>'));
    assert.match(html, /"@type":"TechArticle"/);
    assert.match(html, /&lt;script&gt;alert\(1\)/);
    assert.doesNotMatch(html, /<script>alert|ejemplo@example.org|prueba@example.org/);
    for (const route of ['/lab/reservado', '/lab/inexistente', path + '/extra']) {
      const response = await get(route);
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('x-robots-tag'), 'noindex');
    }
  });

  await t.test('al editar se conserva la URL y al ocultar o quitar se retira solo después de publicar', async () => {
    const renamed = { ...article, title: 'Nuevo nombre' };
    assert.equal((await save(4, [renamed, hidden, architecture])).status, 200);
    assert.doesNotMatch(await (await get(path)).text(), /Nuevo nombre/);
    assert.equal((await publish(5)).status, 200);
    assert.match(await (await get(path)).text(), /<h1>Nuevo nombre<\/h1>/);
    assert.deepEqual(await (await get('/api/experiments')).json(), [renamed, architecture]);
    assert.equal((await save(6, [hidden, { ...renamed, visible: false }])).status, 200);
    assert.equal((await get(path)).status, 200);
    assert.equal((await publish(7)).status, 200);
    assert.equal((await get(path)).status, 404);
    assert.equal((await get('/lab/' + architecture.slug)).status, 404);
    assert.equal((await get('/lab')).status, 404);
    assert.doesNotMatch(await (await get('/')).text(), /id="lab"|href="#lab"/);
    assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /\/lab/);
  });
});
