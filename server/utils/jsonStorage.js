const fs = require('node:fs/promises');
const path = require('node:path');

// Solo el importador lee los archivos de inicio. El panel guarda todo en Turso.
async function readJsonFile(fileName) {
  const raw = await fs.readFile(path.join(__dirname, '..', 'data', fileName), 'utf8');
  return JSON.parse(raw.replace(/^\uFEFF/, ''));
}

module.exports = { readJsonFile };
