const assert = require('node:assert/strict');
const { test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');

test('el panel separa visitas, fichas y acciones, y conserva los clics anteriores', () => {
  const { buildSummary } = require('../server/services/analyticsSummary');
  const now = Date.parse('2026-12-18T16:00:00Z');
  const events = [
    { type: 'page_view', section: 'home', createdAt: '2026-12-05T11:00:00Z' },
    { type: 'page_view', section: 'home', createdAt: '2026-12-17T02:59:00Z' },
    { type: 'page_view', section: 'home', progress: 75 },
    { type: 'page_view', section: 'proyectos' },
    { type: 'project_view', label: 'project:Zeta' },
    { type: 'project_view', label: 'project:Zeta' },
    { type: 'project_view', label: 'project:Agenda' },
    { type: 'click', target: 'project-case', label: 'project:Agenda' },
    { type: 'click', target: 'github', label: 'project:Agenda' },
    { type: 'click', target: 'project-demo', label: 'project:Agenda' },
    { type: 'click', target: 'project-image', label: 'project:Agenda' },
    { type: 'click', target: 'github', label: 'GitHub profile' },
    { type: 'click', target: 'email' },
    { type: 'click', target: 'skill-open', label: 'skill:React' },
    { type: 'click', target: 'skill-related', label: 'skill:React' },
    { type: 'click', target: 'skill-open', label: 'skill:Angular' },
    { type: 'video_play', label: 'project:Agenda', progress: 90 },
    { type: 'video_play', label: 'project:Agenda', progress: 20 }
  ].map(item => ({ createdAt: '2026-12-18T15:00:00Z', ...item }));
  const summary = buildSummary(events, 7, now);
  assert.equal(summary.totalVisits, 2);
  assert.equal(summary.previous.totalVisits, 1);
  assert.equal(summary.totalClicks, 9);
  assert.equal(summary.emailClicks, 1);
  assert.equal(summary.githubProfileClicks, 1);
  assert.equal(summary.projectVisits, 1);
  assert.equal(summary.visitsByDay.find(day => day.label === '2026-12-16').count, 1);
  assert.equal(summary.visitsByDay.length, 7);
  assert.deepEqual(summary.projects, [
    { label: 'Agenda', count: 6, views: 1, cases: 1, videos: 2, links: 2, images: 1 },
    { label: 'Zeta', count: 0, views: 2, cases: 0, videos: 0, links: 0, images: 0 }
  ]);
  assert.deepEqual(summary.videos, [{ label: 'Agenda', count: 2, average: 55, watched90: 1 }]);
  assert.deepEqual(summary.skills[0], { label: 'React', count: 2, related: 1 });
  assert.equal(summary.skillOpens, 3);
  assert.equal(summary.projectActions, 6);
  assert.equal(summary.videoPlays, 2);
  assert.deepEqual(summary.scroll, { measured: 1, 25: 1, 50: 1, 75: 1, 100: 0 });
  assert.equal(buildSummary(events).totalVisits, 3);
  assert.equal(buildSummary([]).lastVisit, null);
  assert.equal(buildSummary([]).previous, null);
});

test('el recorte del historial no presenta comparativas incompletas ni días desconocidos como ceros', () => {
  const { buildSummary } = require('../server/services/analyticsSummary');
  const { maxEvents } = require('../server/services/analyticsRepository');
  const now = Date.parse('2026-12-18T16:00:00Z');
  const events = Array(maxEvents).fill({ type: 'page_view', section: 'home', createdAt: '2026-12-08T11:00:00Z' });
  const week = buildSummary(events, 7, now);
  assert.equal(week.truncated, true);
  assert.equal(week.previous, null);
  assert.equal(week.totalVisits, 0);
  assert.equal(buildSummary(events, 30, now).visitsByDay[0].label, '2026-12-08');
});

test('el visor mide tramos vistos, excluye saltos y mantiene la misma apertura al reanudar', t => {
  const { playedPercent, observePlayback } = require('../client/src/services/interestTracking.js');
  const browser = global.window = new EventTarget();
  global.document = new EventTarget();
  t.after(() => { delete global.window; delete global.document; });
  const video = new EventTarget();
  const events = [];
  const ranges = [[0, 2], [9, 10]];
  video.played = { length: 2, start: n => ranges[n][0], end: n => ranges[n][1] };
  video.duration = NaN;
  assert.equal(playedPercent(video), 0);
  video.duration = 10;
  const stop = observePlayback(video, 'Agenda', event => events.push(event));
  const emit = type => video.dispatchEvent(new Event(type));
  emit('timeupdate');
  emit('pause');
  assert.equal(events.length, 0);
  emit('playing');
  emit('timeupdate');
  emit('pause');
  emit('playing');
  ranges[0][1] = 6;
  browser.dispatchEvent(new Event('pagehide'));
  ranges[0][1] = 8;
  stop();
  emit('ended');
  assert.deepEqual(events.map(event => event.progress), [0, 30, 70, 90]);
  assert.equal(new Set(events.map(event => event.eventKey)).size, 1);
  assert.ok(events.every(event => event.type === 'video_play' && event.label === 'project:Agenda'));
});

test('una reproducción o visita ocupa un único registro aunque lleguen avances duplicados o fuera de orden', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.ADMIN_USER = 'test';
  process.env.JWT_SECRET = randomUUID();
  const { closeDatabase } = require('../server/config/database');
  const { signAdminToken } = require('../server/middleware/authMiddleware');
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(async () => { server.close(); await closeDatabase(); });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/';
  const headers = { Authorization: 'Bearer ' + signAdminToken('test') };
  const send = event => fetch(base + 'interaction', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event)
  });
  const summary = base + 'admin/metrics/summary';
  assert.equal((await fetch(summary)).status, 401);
  assert.equal((await fetch(summary + '?days=8', { headers })).status, 400);
  const play = { type: 'video_play', eventKey: '7'.repeat(32), label: 'project:Agenda' };
  for (const progress of [-1, 101, 55.5, '80', undefined]) {
    assert.equal((await send({ ...play, progress })).status, 400);
  }
  assert.equal((await send({ ...play, progress: 0, eventKey: 'inválida' })).status, 400);
  assert.equal((await send({ type: 'project_view', label: 'skill:SQL' })).status, 400);
  assert.equal((await send({ type: 'click', target: 'skill-related', label: 'skill:' })).status, 400);
  assert.equal((await send({ type: 'inventado' })).status, 400);
  assert.equal((await send({ type: 'page_view', section: 'home', eventKey: play.eventKey, progress: 44 })).status, 400);
  for (const progress of [0, 75, 25, 75]) {
    assert.equal((await send({ ...play, progress })).status, 201);
  }
  await send({ ...play, label: 'project:Otro', progress: 100 });
  for (const progress of [0, 100, 50]) {
    await send({ type: 'page_view', section: 'home', eventKey: play.eventKey, progress });
  }
  const response = await fetch(summary + '?days=30', { headers });
  assert.match(response.headers.get('cache-control'), /no-store/);
  const result = await response.json();
  assert.equal(result.totalVisits, 1);
  assert.equal(result.scroll[100], 1);
  assert.deepEqual(result.videos, [{ label: 'Agenda', count: 1, average: 75, watched90: 0 }]);
  assert.equal(result.recentEvents.length, 2);
  assert.equal((await (await fetch(base + 'admin/stats/summary', { headers })).json()).videoPlays, 1);
});
