const express = require('express');
const { router: publicRoutes, downloadCv } = require('./routes/publicRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const { database } = require('./config/database');
const { checkEnvironment } = require('./config/environment');
const { requestLimit } = require('./middleware/requestLimit');

function createApi({ hosted = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  // El proceso puede estar activo aun cuando falte configurar el almacenamiento.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'DigitalCV API' }));
  if (hosted) {
    app.use((_req, res, next) => {
      try {
        checkEnvironment({ hosted });
        next();
      } catch {
        res.status(503).json({ message: 'Configuración del servidor incompleta.' });
      }
    });
    app.post('/api/admin/login', requestLimit('login', 10, 600));
    app.post(['/api/interaction', '/api/track'], requestLimit('events', 120, 60));
  }
  app.get('/api/ready', async (_req, res) => {
    await (await database()).execute('SELECT 1');
    res.set('Cache-Control', 'no-store').json({ status: 'ok' });
  });

  app.use('/api/admin/draft', express.json({ limit: '1mb' }));
  app.use(express.json());
  app.use('/api', publicRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', analyticsRoutes);
  app.get('/uploads/cv/cv.pdf', downloadCv);
  app.use(['/api', '/uploads'], (_req, res) => res.status(404).json({ message: 'Ruta no encontrada.' }));

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.isContentError) {
      return res.status(error.status).json({ message: error.message, errors: error.errors });
    }
    // No registrar URLs de conexión, tokens, archivos ni el cuerpo de la solicitud.
    const status = error.status === 400 || error.status === 413 ? error.status : 503;
    res.status(status).json({ message: status === 503 ? 'Servicio no disponible.' : 'Solicitud inválida.' });
  });

  return app;
}

module.exports = { createApi };
