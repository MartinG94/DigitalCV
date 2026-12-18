const express = require('express');
const path = require('node:path');
const fs = require('node:fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { createApi } = require('./app');
const { database } = require('./config/database');
const { checkEnvironment } = require('./config/environment');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
const isProduction = process.env.NODE_ENV === 'production';

if (!isProduction) app.use(require('morgan')('dev'));
app.use(createApi());

if (isProduction && fs.existsSync(path.join(clientDistPath, 'index.html'))) {
  app.get('/index.html', (_req, res) => res.redirect(308, '/'));
  app.get('/admin{/*path}', (_req, res) => {
    res.set('X-Robots-Tag', 'noindex, nofollow').sendFile('index.html', { root: clientDistPath });
  });
  app.use(express.static(clientDistPath));
} else {
  app.get('/', (_req, res) => res.json({
    message: 'Backend DigitalCV activo',
    frontend: 'En desarrollo usar http://localhost:5173',
    api: '/api/profile'
  }));
}

async function boot() {
  checkEnvironment();
  await database();
  const server = app.listen(PORT, () => console.log(`DigitalCV en http://localhost:${PORT}`));
  server.on('error', error => {
    console.error('No se pudo iniciar el servidor.', error.code);
    process.exitCode = 1;
  });
}

if (require.main === module) {
  boot().catch(error => {
    console.error('No se pudo iniciar DigitalCV.', error.message);
    process.exitCode = 1;
  });
}

module.exports = app;
