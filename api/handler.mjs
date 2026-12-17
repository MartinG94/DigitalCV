import backend from '../server/app.js';

// El PDF puede ocupar 5 MiB. Express lo envía sin almacenar la respuesta completa.
export const config = { supportsResponseStreaming: true };
export default backend.createApi({ hosted: true });
