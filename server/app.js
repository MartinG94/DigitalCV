const express = require('express');
const { router: publicRoutes, downloadCv } = require('./routes/publicRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const { database } = require('./config/database');
const { checkEnvironment } = require('./config/environment');
const { requestLimit } = require('./middleware/requestLimit');
const { readPublished } = require('./services/contentRepository');

function createApi({ hosted = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  // El proceso puede estar activo aun cuando falte configurar el almacenamiento.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'DigitalCV API' }));
  app.use('/api', (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex');
    next();
  });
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

  app.get('/sitemap.xml', async (_req, res) => {
    const { siteUrl, labPath } = await import('../shared/experiments.mjs');
    const { languagePath } = await import('../shared/english.mjs');
    const { experiments, hasEnglish } = await readPublished();
    const paths = ['/'];
    if (experiments.length) paths.push(labPath(), ...experiments.map(item => labPath(item.slug)));
    if (hasEnglish) paths.push(...paths.map(path => languagePath(path, true)));
    res.set('Cache-Control', 'no-cache').type('application/xml').send(
      '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      paths.map(path => '  <url><loc>' + siteUrl + path + '</loc></url>').join('\n') + '\n</urlset>'
    );
  });

  if (hosted || process.env.NODE_ENV === 'production') {
    app.get(['/', '/lab', '/lab/:slug', '/lab/*rest', '/en', '/en/lab', '/en/lab/:slug', '/en/*rest'], async (req, res, next) => {
      const en = /^\/en(?:\/|$)/i.test(req.path);
      const lab = /^\/(en\/)?lab(?:\/|$)/i.test(req.path);
      res.set({ 'Cache-Control': 'no-cache', 'Content-Language': en ? 'en' : 'es-AR' });
      const slug = req.params.slug;
      try {
        const data = await readPublished(en);
        if (req.params.rest || (lab && (!data.experiments.length ||
            (slug && !data.experiments.some(item => item.slug === slug))))) {
          return res.status(404).set('X-Robots-Tag', 'noindex').type('html').send(en
            ? '<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><h1>Page not found</h1><a href="/en">Back to portfolio</a></html>'
            : '<!doctype html><html lang="es"><meta charset="utf-8"><title>Experimento no disponible</title><h1>Experimento no disponible</h1><a href="/">Volver al portfolio</a></html>');
        }
        const { renderPortfolio } = await import('./dist/portfolio.mjs');
        res.type('html').send(renderPortfolio(data, { lab, slug, en }));
      } catch (error) {
        if (error.isContentError && error.status === 404) {
          return res.status(404).set('X-Robots-Tag', 'noindex').type('html')
            .send(en
              ? '<!doctype html><html lang="en"><meta charset="utf-8"><title>English version unavailable</title><h1>English version unavailable</h1><a href="/">Español</a></html>'
              : '<!doctype html><html lang="es"><meta charset="utf-8"><title>CV en preparación</title><h1>CV en preparación</h1></html>');
        }
        next(error);
      }
    });
  }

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
