const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { createClient } = require('@libsql/client');
const web = require('@libsql/client/web');
const { closeDatabase } = require('../server/config/database');
const { importJson } = require('../scripts/importJsonToTurso');
const { execFileSync } = require('node:child_process');

test('la función arranca aunque Vercel deshabilite require de módulos ES', () => {
  execFileSync(process.execPath, [
    '--no-experimental-require-module', '--input-type=module', '-e',
    `import app from './api/handler.mjs';
     import pdf from './server/services/resumePdf.js';
     if (typeof app !== 'function') process.exit(1);
     await pdf.renderResume({ name: 'Prueba', role: 'Analista', contacts: [], sections: [] });`
  ], { cwd: require('node:path').resolve(__dirname, '..') });
});

test('la función de Vercel protege las credenciales y comparte el cliente entre solicitudes', async t => {
  const { default: app } = await import('../api/handler.mjs');
  const token = randomUUID();
  const password = randomUUID();
  Object.assign(process.env, {
    ADMIN_USER: 'prueba', ADMIN_PASSWORD: password, JWT_SECRET: randomUUID(),
    TURSO_DATABASE_URL: 'libsql://digitalcv.invalid', TURSO_AUTH_TOKEN: ''
  });

  // Reemplazar sólo la conexión remota. Ejecutar el SQL real con libSQL en memoria.
  const remote = t.mock.method(web, 'createClient', () => createClient({ url: 'file::memory:' }));
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await closeDatabase();
  });
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;
  const get = (path, options) => fetch(url + path, options);
  function post(path, body, headers = {}) {
    return get(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  }

  assert.equal((await get('/api/health')).status, 200);
  assert.equal((await get('/api/ready')).status, 503);
  process.env.TURSO_AUTH_TOKEN = token;
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  assert.equal((await get('/api/ready')).status, 503);
  process.env.TURSO_DATABASE_URL = 'libsql://digitalcv.invalid';
  process.env.ADMIN_PASSWORD = 'change-this-password';
  const blocked = await get('/api/admin/draft');
  assert.equal(blocked.status, 503);
  assert.doesNotMatch(await blocked.text(), new RegExp(token));
  assert.equal(remote.mock.callCount(), 0);

  process.env.ADMIN_PASSWORD = password;
  const [ready, empty] = await Promise.all([get('/api/ready'), get('/api/cv')]);
  assert.equal(ready.status, 200);
  assert.equal(empty.status, 404);
  assert.equal(remote.mock.callCount(), 1);
  assert.deepEqual(remote.mock.calls[0].arguments[0], { url: 'https://digitalcv.invalid', authToken: token });
  assert.equal((await get('/api/admin/draft')).status, 401);
  assert.equal((await get('/api/unknown')).status, 404);
  await importJson();
  assert.equal((await get('/api/cv')).status, 404);
  const login = await post('/api/admin/login', { username: 'prueba', password });
  assert.equal(login.status, 200);
  const headers = { Authorization: `Bearer ${(await login.json()).token}` };
  const draft = await get('/api/admin/draft', { headers });
  assert.match(draft.headers.get('cache-control'), /no-store/);
  const { revision, content } = await draft.json();
  assert.equal((await post('/api/admin/publish', { revision }, headers)).status, 200);
  const cv = await get('/api/cv');
  const { english, ...spanish } = content;
  assert.equal(english.enabled, false);
  assert.deepEqual(await cv.json(), spanish);
  assert.equal((await get('/api/english')).status, 404);
  const landing = await get('/');
  assert.equal(landing.status, 200);
  assert.match(landing.headers.get('content-type'), /text\/html/);
  const html = await landing.text();
  assert.ok(html.includes('id="public-cv"') && html.includes(content.profile.name));
  assert.ok(!html.includes(token) && !html.includes(password));
  assert.equal((await post('/api/interaction', { type: 'click', target: 'github' })).status, 201);
  const stats = await get('/api/admin/metrics/summary', { headers });
  assert.equal((await stats.json()).githubClicks, 1);
  const recent = await get('/api/admin/metrics/recent?limit=1', { headers });
  assert.equal((await recent.json())[0].target, 'github');
  assert.equal(remote.mock.callCount(), 1);

  await t.test('el panel transfiere 5 MiB en dos solicitudes y sólo se publica el archivo completo', async t => {
    const { saveDraft } = await import('../client/src/services/adminService.js');
    const { maxPdfBytes, pdfPartBytes } = await import('../shared/pdf.mjs');
    const before = await (await get('/api/admin/draft', { headers })).json();
    const bytes = Buffer.alloc(maxPdfBytes, 65);
    bytes.write('%PDF-1.7');
    bytes.write('%%EOF', maxPdfBytes - 5);
    const file = new File([bytes], 'prueba.pdf', { type: 'application/pdf' });
    const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true,
      value: { getItem: () => headers.Authorization.slice(7) } });
    t.after(() => {
      if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
      else delete globalThis.localStorage;
    });
    const send = globalThis.fetch;
    const sizes = [];
    t.mock.method(globalThis, 'fetch', async (resource, opts) => {
      if (!resource.startsWith('/api/')) return send(resource, opts);
      sizes.push(opts.body.get('cv').size);
      const result = await send(url + resource, opts);
      if (sizes.length === 1) {
        assert.equal(result.status, 201);
        const current = await (await get('/api/admin/draft', { headers })).json();
        assert.equal(current.revision, before.revision);
        assert.equal((await get('/api/cv/download')).status, 404);
      }
      return result;
    });
    const draft = await saveDraft({ profile: { ...content.profile, name: 'Revisión completa' } }, before.revision, file);
    assert.deepEqual(sizes, [pdfPartBytes, pdfPartBytes]);
    assert.equal(draft.revision, before.revision + 1);
    assert.equal((await get('/api/cv/download')).status, 404);
    const privatePdf = await get(`/api/admin/draft/cv?revision=${draft.revision}`, { headers });
    assert.deepEqual(Buffer.from(await privatePdf.arrayBuffer()), bytes);
    assert.equal((await post('/api/admin/publish', { revision: draft.revision }, headers)).status, 200);
    const pdf = await get('/api/cv/download');
    assert.equal(pdf.headers.get('transfer-encoding'), 'chunked');
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.deepEqual(Buffer.from(await pdf.arrayBuffer()), bytes);
    assert.equal((await (await get('/api/cv')).json()).profile.name, 'Revisión completa');
  });

  const ip = { 'x-vercel-forwarded-for': '192.0.2.1' };
  const now = Date.now();
  const clock = t.mock.method(Date, 'now', () => now);
  for (let i = 0; i < 10; i++) {
    assert.equal((await post('/api/admin/login', {}, ip)).status, 401);
  }
  const limited = await post('/api/admin/login', {}, ip);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await post('/api/interaction', { type: 'page_view' }, ip)).status, 201);
  clock.mock.mockImplementation(() => now + 600_000);
  assert.equal((await post('/api/admin/login', {}, ip)).status, 401);
});
