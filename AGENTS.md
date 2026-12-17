# Repository Guidelines

## Estructura del proyecto

- `client/src/` contiene el portfolio en React, el panel y la escena de Three.js en `scene/`. Vite publica todo `client/static/`, incluidas las capturas de `previews/`.
- `server/routes/` define las rutas de Express. `server/services/` valida el contenido y gestiona la persistencia en Turso. Vercel usa `api/handler.mjs`.
- `shared/` reúne reglas del cliente y del servidor. Usá `shared/publicEducation.mjs` para mantener privado el avance académico.
- `scripts/` incluye el importador y la demo. `DigitalCV/` es la aplicación histórica, excluida del despliegue.

## Desarrollo local y compilación

Ejecutá los comandos desde la raíz con Node.js 24.24.0 (`.nvmrc`).

Antes de migrar, creá `.env` desde `.env.example` si hace falta. Configurá credenciales locales y un `JWT_SECRET` aleatorio de al menos 32 caracteres. Usá `TURSO_DATABASE_URL=file:digitalcv.db` y dejá `TURSO_AUTH_TOKEN` vacío. Nunca subas secretos ni datos personales a Git.

- `npm ci` instala las dependencias del cliente y del servidor.
- `npm run demo` levanta el portfolio con ejemplos, sin panel.
- `npm run migrate:json` inicializa la base e importa `server/data/` como borrador privado.
- `npm run dev` inicia Vite (5173) y Express (3000). Vite reenvía `/api` a Express.
- `npm run build` genera `client/dist/`. Ejecutá `npm start` para servir la compilación con Express.

## Estilo y nombres

En JavaScript, usá dos espacios de sangría, comillas simples y punto y coma. Usá módulos ES en `client/` y `shared/`, y CommonJS en `server/`. Nombrá componentes en PascalCase y funciones en camelCase. Respetá el formato existente. No hay linter ni formateador configurados.

## Pruebas

`npm test` compila el cliente, verifica la sintaxis del importador y ejecuta `test/*.test.js` con `node:test`. Usá `node:assert/strict`, nombres descriptivos en español y bases libSQL aisladas. Probá el flujo editorial con `node --test test/publication.test.js`. Verificá que los datos privados queden fuera de la API pública. No hay un porcentaje mínimo de cobertura.

## Commits y solicitudes de cambio

Escribí mensajes de commit breves en español. Empezá con un verbo, como en `Corrige la vista previa del CV`. En cada PR, explicá el cambio, vinculá incidencias relacionadas, detallá las pruebas y adjuntá capturas si cambia la interfaz.

Cada push a `main` despliega en Vercel. Publicá el contenido por separado desde el panel.

<!-- codebase-memory-mcp:start -->
## Exploración del código

Priorizá `search_graph`, `trace_path`, `get_code_snippet`, `query_graph` y `get_architecture` de `codebase-memory-mcp`, en ese orden. Reservá la búsqueda textual para literales, configuración, archivos sin código o resultados incompletos del grafo.
<!-- codebase-memory-mcp:end -->
