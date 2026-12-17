const { createHmac } = require('node:crypto');
const { database } = require('../config/database');

// Sólo se instala en Vercel. Los contadores se comparten entre instancias
// y no guardan la dirección del visitante.
function requestLimit(scope, max, seconds) {
  return async (req, res, next) => {
    const ip = req.get('x-vercel-forwarded-for') || req.socket.remoteAddress;
    const now = Math.floor(Date.now() / 1000);
    const end = now - now % seconds + seconds;
    const id = createHmac('sha256', process.env.JWT_SECRET).update(`${scope}:${end}:${ip}`).digest('hex');
    const db = await database();
    const [, count] = await db.batch([
      { sql: 'DELETE FROM request_limits WHERE expires_at <= ?', args: [now] },
      {
        sql: `INSERT INTO request_limits(id, attempts, expires_at) VALUES (?, 1, ?)
              ON CONFLICT(id) DO UPDATE SET attempts = attempts + 1 RETURNING attempts`,
        args: [id, end]
      }
    ], 'write');
    if (count.rows[0].attempts > max) {
      res.set('Retry-After', String(end - now));
      return res.status(429).json({ message: 'Demasiadas solicitudes. Volvé a intentar más tarde.' });
    }
    next();
  };
}

module.exports = { requestLimit };
