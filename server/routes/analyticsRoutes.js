const express = require('express');
const { randomUUID } = require('node:crypto');
const { requireAuth } = require('../middleware/authMiddleware');
const { createEvent, readReportData, readRecentEvents } = require('../services/analyticsRepository');
const { buildSummary } = require('../services/analyticsSummary');

const router = express.Router();

function cleanEvent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const type = input?.type || 'page_view';
  if (!['page_view', 'click', 'video_play', 'project_view'].includes(type)) return null;
  const event = {
    id: randomUUID(),
    type, createdAt: new Date().toISOString(), path: String(input.path || '/').split(/[?#]/)[0].slice(0, 180)
  };
  for (const field of ['section', 'target', 'label']) {
    const text = input?.[field];
    if (typeof text === 'string' && text.trim()) event[field] = text.trim().slice(0, field === 'label' ? 140 : 80);
  }
  if (['video_play', 'project_view'].includes(type) && !/^project:\s*\S/.test(event.label || '')) return null;
  if (['skill-open', 'skill-related'].includes(event.target) && !/^skill:\s*\S/.test(event.label || '')) return null;

  // Una clave aleatoria sólo identifica esta carga de página o apertura del video.
  if (type === 'video_play' || input?.progress !== undefined || input?.eventKey !== undefined) {
    if (type !== 'video_play' && (type !== 'page_view' || event.section !== 'home')) return null;
    if (typeof input.eventKey !== 'string' || !/^[a-f0-9]{32}$/.test(input.eventKey)) return null;
    if (!Number.isInteger(input.progress) || input.progress < 0 || input.progress > 100) return null;
    if (type === 'page_view' && input.progress % 25 !== 0) return null;
    event.id = type + '-' + input.eventKey;
    event.progress = input.progress;
  }
  return event;
}

async function handleInteraction(req, res, next) {
  try {
    const event = cleanEvent(req.body);
    if (!event) return res.status(400).json({ message: 'Interacción inválida.' });
    await createEvent(event);
    res.status(201).json({ ok: true });
  } catch (error) {
    next(error);
  }
}

async function handleSummary(req, res, next) {
  try {
    const days = req.query.days ?? '0';
    if (!['0', '7', '30', '90'].includes(days)) return res.status(400).json({ message: 'Período inválido.' });
    const recent = req.query.recent === '50' ? 50 : 10;
    const { events, interactiveSkills } = await readReportData();
    res.set('Cache-Control', 'private, no-store').json({
      ...buildSummary(events, Number(days), Date.now(), recent), interactiveSkills
    });
  } catch (error) {
    next(error);
  }
}

async function handleRecent(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    res.set('Cache-Control', 'private, no-store').json(await readRecentEvents(limit));
  } catch (error) {
    next(error);
  }
}

router.post('/interaction', handleInteraction);
router.post('/track', handleInteraction);

router.get('/admin/metrics/summary', requireAuth, handleSummary);
router.get('/admin/metrics/recent', requireAuth, handleRecent);
router.get('/admin/stats/summary', requireAuth, handleSummary);
router.get('/admin/stats/events', requireAuth, handleRecent);

module.exports = router;
