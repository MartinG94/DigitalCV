const { database } = require('../config/database');

const maxEvents = 3000;
const trim = `DELETE FROM analytics_events WHERE id IN (
  SELECT id FROM analytics_events ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET ${maxEvents}
)`;

function insertEvent(event, overwrite) {
  // Las actualizaciones pueden llegar en otro orden al cerrar el visor o abandonar la página.
  let conflict = overwrite ? 'UPDATE SET created_at = excluded.created_at, data = excluded.data' : 'NOTHING';
  if (!overwrite && Number.isInteger(event.progress)) {
    conflict = `UPDATE SET data = json_set(data, '$.progress', json_extract(excluded.data, '$.progress'))
      WHERE json_extract(data, '$.type') = json_extract(excluded.data, '$.type')
        AND json_extract(data, '$.label') IS json_extract(excluded.data, '$.label')
        AND json_extract(data, '$.progress') < json_extract(excluded.data, '$.progress')`;
  }
  return {
    sql: `INSERT INTO analytics_events(id, created_at, data) VALUES (?, ?, ?)
          ON CONFLICT(id) DO ${conflict}`,
    args: [event.id, event.createdAt, JSON.stringify(event)]
  };
}

async function importEvents(events, overwrite = false) {
  const db = await database();
  let changes = 0;
  for (let offset = 0; offset < events.length; offset += 100) {
    const batch = events.slice(offset, offset + 100).map(event => insertEvent(event, overwrite));
    const results = await db.batch([...batch, trim], 'write');
    changes += results.slice(0, -1).reduce((sum, r) => sum + r.rowsAffected, 0);
  }
  return changes;
}

async function createEvent(event) {
  await importEvents([event]);
  return event;
}

function recentQuery(limit) {
  return {
    sql: 'SELECT data FROM analytics_events ORDER BY created_at DESC, rowid DESC LIMIT ?',
    args: [Math.max(1, Math.min(maxEvents, Math.trunc(limit)))]
  };
}

async function readRecentEvents(limit) {
  const db = await database();
  const { rows } = await db.execute(recentQuery(limit));
  return rows.map(row => JSON.parse(row.data));
}

async function readReportData() {
  const db = await database();
  const [events, portfolio] = await db.batch([
    recentQuery(maxEvents),
    "SELECT json_type(published, '$.settings.interactiveSkills') AS mode FROM cv_publications WHERE id = 1"
  ], 'read');
  return {
    events: events.rows.map(row => JSON.parse(row.data)).reverse(),
    interactiveSkills: portfolio.rows[0]?.mode === 'true'
  };
}

module.exports = { createEvent, importEvents, maxEvents, readReportData, readRecentEvents };
