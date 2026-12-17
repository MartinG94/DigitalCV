const { databaseConfig } = require('./database');

function checkEnvironment({ hosted = false } = {}) {
  databaseConfig({ hosted });
  const { ADMIN_USER, ADMIN_PASSWORD, JWT_SECRET } = process.env;
  if (!ADMIN_USER?.trim() || !ADMIN_PASSWORD?.trim() || !JWT_SECRET?.trim()) {
    throw new Error('Configurá ADMIN_USER, ADMIN_PASSWORD y JWT_SECRET.');
  }
  if (ADMIN_PASSWORD === 'change-this-password' || JWT_SECRET === 'change-this-secret'
      || ADMIN_PASSWORD === JWT_SECRET || JWT_SECRET.trim().length < 32) {
    throw new Error('Usá una contraseña propia y un secreto JWT diferente de al menos 32 caracteres.');
  }
}

module.exports = { checkEnvironment };
