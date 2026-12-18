import { rename } from 'node:fs/promises';

// En Vercel un index.html estático tomaría prioridad sobre la función que sirve la portada.
await rename(new URL('./dist/index.html', import.meta.url), new URL('./dist/panel.html', import.meta.url));
