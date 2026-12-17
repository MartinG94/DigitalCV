// El cliente HTTP se comparte entre solicitudes de la misma instancia de Vercel.
// Los archivos libSQL sólo se usan fuera del alojamiento, en desarrollo y pruebas.
let connecting;

const schema = [
  `CREATE TABLE IF NOT EXISTS cv_publications (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    revision INTEGER NOT NULL,
    draft TEXT NOT NULL,
    published TEXT,
    saved_at TEXT NOT NULL,
    published_at TEXT,
    draft_pdf TEXT,
    published_pdf TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS cv_pdf_parts (
    id TEXT PRIMARY KEY,
    revision INTEGER NOT NULL,
    bytes BLOB NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS analytics_events (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    data TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS analytics_by_date ON analytics_events(created_at DESC)',
  `CREATE TABLE IF NOT EXISTS request_limits (
    id TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )`
];

function databaseConfig({ hosted = false } = {}) {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (!url) throw new Error('Falta TURSO_DATABASE_URL.');
  if (url.startsWith('file:') && !hosted) return { url, concurrency: 1 };
  if (!/^(libsql|https):\/\/[a-z0-9.-]+(:\d+)?\/?$/i.test(url)) {
    throw new Error('Se necesita una URL remota de Turso.');
  }
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!authToken) throw new Error('Falta TURSO_AUTH_TOKEN.');
  // HTTP evita mantener un WebSocket abierto entre invocaciones.
  return { url: url.replace(/^libsql:/i, 'https:'), authToken };
}

async function connect() {
  const config = databaseConfig();
  const { createClient } = config.url.startsWith('file:') ? require('@libsql/client') : require('@libsql/client/web');
  const client = createClient(config);
  try {
    await client.batch(schema, 'write');
    return client;
  } catch (error) {
    client.close();
    throw error;
  }
}

async function database() {
  if (!connecting) {
    connecting = connect().catch(() => {
      connecting = null;
      throw Object.assign(new Error('Base de datos no disponible.'), { status: 503 });
    });
  }
  return connecting;
}

async function closeDatabase() {
  const client = await connecting;
  connecting = null;
  client?.close();
}

module.exports = { database, databaseConfig, closeDatabase };
