const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { after, before, test } = require('node:test');

// El proceso de pruebas nunca debe abrir la base configurada por el propietario.
process.env.TURSO_DATABASE_URL = 'file::memory:';
delete process.env.TURSO_AUTH_TOKEN;
process.env.NODE_ENV = 'production';
process.env.ADMIN_USER = 'admin-test';
process.env.ADMIN_PASSWORD = randomUUID();
process.env.JWT_SECRET = randomUUID();
const app = require('../server');

let server;
let origin;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

function requestLogin(password) {
  return fetch(`${origin}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: process.env.ADMIN_USER, password })
  });
}

async function login() {
  const response = await requestLogin(process.env.ADMIN_PASSWORD);
  assert.equal(response.status, 200);
  const { token } = await response.json();
  assert.ok(token);
  return { Authorization: `Bearer ${token}` };
}

test('el panel usa la aplicación de Vite sin indexar y la portada espera la primera publicación', async () => {
  const html = readFileSync(path.join(__dirname, '../client/dist/index.html'), 'utf8');

  const home = await fetch(origin + '/');
  assert.equal(home.status, 404);
  assert.match(home.headers.get('x-robots-tag'), /noindex/);
  assert.match(await home.text(), /CV en preparación/);
  for (const route of ['/admin', '/admin/login', '/admin/settings', '/admin/preview']) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    assert.equal(await response.text(), html, route);
  }
});

test('la ruta general de React no intercepta la API', async () => {
  const health = await fetch(`${origin}/api/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
  const missing = await fetch(`${origin}/api/inexistente`);
  assert.equal(missing.status, 404);
});

test('las lecturas, escrituras, métricas y carga de PDF privadas exigen sesión', async () => {
  for (const [method, resource] of [
    ['POST', 'draft/cv/part'], ['GET', 'draft'], ['GET', 'draft/cv'], ['PUT', 'draft'], ['POST', 'publish'],
    ['GET', 'me'], ['GET', 'content'], ['GET', 'content/profile'],
    ['PUT', 'content/education'], ['POST', 'settings/cv'], ['POST', 'logout'],
    ['GET', 'metrics/summary'], ['GET', 'metrics/recent'],
    ['GET', 'stats/summary'], ['GET', 'stats/events']
  ]) {
    const response = await fetch(`${origin}/api/admin/${resource}`, { method });
    assert.equal(response.status, 401, `${method} ${resource}`);
  }
});

test('una contraseña incorrecta no entrega un token de administración', async () => {
  const response = await requestLogin('incorrecta');
  assert.equal(response.status, 401);
  assert.equal((await response.json()).token, undefined);
});

test('una sesión válida permite consultar el usuario y cerrar sesión', async () => {
  const headers = await login();
  const me = await fetch(`${origin}/api/admin/me`, { headers });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.username, process.env.ADMIN_USER);
  const logout = await fetch(`${origin}/api/admin/logout`, { method: 'POST', headers });
  assert.equal(logout.status, 200);
  assert.deepEqual(await logout.json(), { ok: true });
});

test('el panel rechaza datos de formación incompletos antes de guardarlos', async () => {
  const headers = await login();
  const response = await fetch(`${origin}/api/admin/content/education`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify([{ degree: 'Curso' }])
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).errors[0], /institution/);
});

test('ambas rutas de edición rechazan materias repetidas, fechas inválidas y totales imposibles', async () => {
  const headers = { ...await login(), 'Content-Type': 'application/json' };
  const subject = { name: 'Álgebra I', approvedAt: '2024-03-01' };
  for (const [approvedSubjects, field] of [
    [[subject, { ...subject, name: 'álgebra  i' }], /approvedSubjects.1.name/],
    [[{ ...subject, approvedAt: '2025-02-29' }], /approvedAt/],
    [[subject, { ...subject, name: 'Álgebra II' }], /totalSubjects/]
  ]) {
    const education = [{ institution: 'Instituto', degree: 'Sistemas', studyPlan: { totalSubjects: 1, approvedSubjects } }];
    for (const [route, payload] of [['draft', { revision: 1, changes: { education } }], ['content/education', education]]) {
      const response = await fetch(`${origin}/api/admin/${route}`, { method: 'PUT', headers, body: JSON.stringify(payload) });
      assert.equal(response.status, 400);
      assert.match((await response.json()).errors[0], field);
    }
  }
});

test('el panel rechaza una solicitud de carga sin PDF', async () => {
  const response = await fetch(`${origin}/api/admin/settings/cv`, {
    method: 'POST',
    headers: await login(),
    body: new FormData()
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /PDF/);
});

test('el panel exige revisión y valida el grupo completo de cambios antes de escribir', async () => {
  const headers = { ...await login(), 'Content-Type': 'application/json' };
  for (const payload of [
    { changes: { education: [] } },
    { revision: 1, changes: {} },
    { revision: 1, changes: { education: [], projects: [{ name: 'Demo', status: 'OK', demoUrl: 'javascript:void(0)' }] } }
  ]) {
    const response = await fetch(origin + '/api/admin/draft', { method: 'PUT', headers, body: JSON.stringify(payload) });
    assert.equal(response.status, 400);
    assert.match(response.headers.get('cache-control'), /no-store/);
  }
});

test('la vista previa y la publicación rechazan una sesión vencida', async () => {
  const token = require('jsonwebtoken').sign({ username: 'admin-test' }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const [path, method] of [['draft', 'GET'], ['draft/cv', 'GET'], ['publish', 'POST']]) {
    const response = await fetch(origin + '/api/admin/' + path, {
      method, headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(response.status, 401);
  }
});
