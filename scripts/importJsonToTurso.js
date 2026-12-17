const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { closeDatabase, databaseConfig } = require('../server/config/database');
const { resources, importDraft } = require('../server/services/contentRepository');
const { importEvents } = require('../server/services/analyticsRepository');
const { readJsonFile } = require('../server/utils/jsonStorage');

async function importJson(overwrite = false) {
  databaseConfig();
  const seed = {};
  for (const [name, file] of Object.entries(resources)) seed[name] = await readJsonFile(file);
  const result = await importDraft(seed, overwrite);

  const events = await readJsonFile(path.join('analytics', 'events.json')).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  });
  const valid = Array.isArray(events) ? events.filter(e => e?.id && e.createdAt) : [];
  const imported = valid.length ? await importEvents(valid, overwrite) : 0;
  return { result, imported };
}

if (require.main === module) {
  importJson(process.argv.includes('--force')).then(({ result, imported }) => {
    console.log(`Borrador: ${result}. Revisalo en el panel antes de publicar.`);
    console.log('Eventos importados', imported);
  }).catch(error => {
    console.error('No se pudo importar el contenido a Turso.', error.isContentError ? error.message : 'Revisá la configuración y el acceso.');
    process.exitCode = 1;
  }).finally(closeDatabase);
}

module.exports = { importJson };
