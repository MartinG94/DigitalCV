# DigitalCV en Vercel con Turso

El proyecto se despliega desde la raíz. Vercel sirve los [recursos de Vite](https://vercel.com/docs/frameworks/frontend/vite) y envía la portada y la API a [una función de Express](../api/handler.mjs). El CV, los borradores, los PDF y las métricas viven en Turso. Un despliegue de código y la publicación del CV desde el panel son operaciones independientes.

## Producción

El dominio principal de [DigitalCV](https://martinguillen.vercel.app/) es `martinguillen.vercel.app`. El dominio anterior `digital-cv-mg.vercel.app` redirige al nuevo con HTTP 308 y conserva la ruta y los parámetros. El proyecto en Vercel mantiene el nombre `digital-cv-mg`.

La inicialización de Turso dejó siete secciones en la revisión 1 del borrador privado. Para actualizar el CV, entrá al [panel](https://martinguillen.vercel.app/admin/login), guardá el borrador, revisá la vista previa y elegí **Publicar cambios**.

Se comprobaron [la API](https://martinguillen.vercel.app/api/health), [el acceso a Turso](https://martinguillen.vercel.app/api/ready), el inicio y cierre de sesión, las métricas, la lectura del borrador y el rechazo de un formulario inválido sin cambiar su revisión. La vista previa requiere autenticación.

## Despliegue automático desde GitHub

El proyecto `digital-cv-mg` está conectado a [MartinG94/DigitalCV](https://github.com/MartinG94/DigitalCV) mediante la [integración de GitHub de Vercel](https://vercel.com/docs/git/vercel-for-github). La rama de producción es `main`. Cada push a esa rama, incluidos los merges de pull requests, inicia un despliegue. Cuando la compilación termina correctamente, Vercel actualiza el dominio de producción.

1. Ejecutá `npm test` desde la raíz antes de subir el código. El comando de compilación de Vercel es `npm run build:vercel`.
2. Subí los commits con `git push origin main` o integrá un pull request en `main`. La configuración y los secretos de producción permanecen en Vercel. No hace falta ejecutar la CLI ni repetir la importación de Turso.
3. En **Deployments**, comprobá que el despliegue de Production indique el mismo commit que [la rama principal](https://github.com/MartinG94/DigitalCV/commits/main/) y el estado **Ready**. Revisá [la portada](https://martinguillen.vercel.app/) y [la conexión a Turso](https://martinguillen.vercel.app/api/ready).

Las demás ramas pueden generar despliegues de Preview. Para probar la API en ellos, configurá variables y una base independientes. Si la API falla al arrancar en producción, podés reproducir la restricción de carga de módulos ES con `node --no-experimental-require-module --test test/vercel.test.js`.

Los pasos siguientes describen la configuración de una instalación nueva y la preparación de un entorno de prueba separado.

## 1. Configurar cada entorno

Usá bases y secretos diferentes para **Preview** y **Production**. Así podés probar una publicación completa en una rama sin alterar la portada real. La vista previa privada de `/admin/preview` usa el borrador del entorno abierto.

En el proyecto de Vercel, cargá estas [variables de entorno](https://vercel.com/docs/environment-variables) antes de la primera compilación. Si las cambiás, generá otro despliegue. Guardá la contraseña, el token y la clave de firma como secretos. Ninguna de estas variables lleva el prefijo `VITE_`.

| Variable | Valor |
| --- | --- |
| `TURSO_DATABASE_URL` | URL de la base del entorno, con formato `libsql://<host>`. El servidor usa HTTPS con [el cliente de libSQL](https://docs.turso.tech/sdk/ts/reference). |
| `TURSO_AUTH_TOKEN` | [Token de la base](https://docs.turso.tech/cli/db/tokens/create) con permiso de lectura y escritura, incluido crear tablas e índices. |
| `ADMIN_USER` | Nombre de usuario del panel. |
| `ADMIN_PASSWORD` | Contraseña única del administrador. |
| `JWT_SECRET` | Secreto aleatorio de al menos 32 caracteres, diferente de la contraseña. Ver [cómo generarlo](../README.md#variables-de-entorno). |
| `NODEJS_HELPERS` | `0` durante la compilación para que Express y Multer lean el cuerpo de la solicitud directamente. Ver [configuración de Node.js en Vercel](https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration). |

Si un token quedó expuesto, rotalo antes de usar la base. Revisá primero qué otros clientes acceden a ella. El comando [`turso db tokens invalidate`](https://docs.turso.tech/cli/db/tokens/invalidate) afecta a todos los tokens emitidos para esa base. Tras invalidarlos, generá los reemplazos y actualizá los entornos afectados.

## 2. Inicializar Turso

1. En una copia de confianza del repositorio, instalá Node.js 24 y ejecutá `npm ci` y `npm test` desde la raíz. Las pruebas usan bases locales aisladas.
2. Para cada base nueva, definí solo `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN` en el entorno privado del proceso de importación o en el archivo local `.env`. Comprobá el destino antes de ejecutar el comando. Las variables que ya existen en la terminal prevalecen sobre `.env`.
3. Revisá los siete JSON de [`server/data`](../server/data/) y, si existe, `analytics/events.json` dentro de esa carpeta. El [importador](../scripts/importJsonToTurso.js) también carga esos eventos. Para evitar trasladar visitas de prueba, usá una copia limpia.
4. Ejecutá `npm run migrate:json`. El contenido inicial queda como borrador. Repetir el comando preserva las ediciones. Reservá `--force` para reemplazar el borrador deliberadamente. Volvé a `file:digitalcv.db` para trabajar en local.

La [conexión](../server/config/database.js) prepara las tablas si faltan. La compilación no escribe datos y el servidor no carga ejemplos automáticamente. Si ya había datos en otra base, hacé una copia, exportá las secciones al formato de los JSON y revisalas antes de importar. Conservá por separado el borrador y la versión publicada. Para reconstruir ambos estados, cargá primero la versión pública con su PDF, confirmá y después recuperá las ediciones privadas en el panel. El comando de importación no lee la base anterior.

## 3. Compilar desde la raíz

Importá el repositorio en Vercel. Dejá como directorio raíz `.`, elegí Vite y [Node.js 24.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). [`vercel.json`](../vercel.json) define `npm ci`, `npm run build:vercel` y la salida `client/dist`. El proceso de Vercel usa una función de hasta 30 segundos. No requiere `npm start` ni `PORT`.

- `/` usa el módulo de React compilado en `server/dist` para generar el HTML a partir de la publicación vigente. La función incluye también el lector de PDF para generar las vistas previas.
- El paso final renombra `client/dist/index.html` a `panel.html` para que el archivo estático no sustituya la portada. Las rutas de `/admin` usan ese archivo y envían la cabecera `X-Robots-Tag: noindex, nofollow`.
- `/api/*` y `/uploads/cv/cv.pdf` comparten la función. La API trabaja bajo el mismo dominio del cliente.
- Para respetar el [límite predeterminado de 4,5 MB por solicitud](https://vercel.com/docs/functions/limitations), el [panel](../client/src/services/adminService.js) divide los PDF mayores a 2,5 MiB en dos envíos. Se mantiene el máximo de 5 MiB. La primera parte es privada y caduca a los 15 minutos. La referencia del borrador cambia al completar la carga. El servidor envía la descarga en un flujo de datos. Para archivos grandes usá el panel, ya que la ruta antigua `POST /api/admin/settings/cv` recibe un único envío.

## 4. Verificar en Preview y repetir en Production

| Comprobación | Resultado esperado |
| --- | --- |
| Abrir `/api/health` y `/api/ready` | Ambas responden `200`. Si solo la primera funciona, revisá los secretos, la URL, los permisos y la conexión a Turso. |
| Abrir `/` con JavaScript desactivado | Se leen el perfil y las secciones publicadas. El código fuente incluye el título configurado y los [metadatos de la portada](seo.md). |
| Abrir un logro con diploma | La miniatura carga, se amplía con clic o Enter y se cierra con Escape. El enlace al PDF abre el original. |
| Recargar `/admin/settings` sin sesión | Aparece el acceso al panel. `/api/admin/draft` responde `401` y `/api/inexistente` devuelve `404` en JSON. |
| Entrar en `/admin/login` | Se puede abrir el borrador. Si falta inicializarlo, revisá el paso 2. |
| Guardar cambios de perfil, formación y un PDF de 5 MiB | `/admin/preview` muestra los cambios. Una ventana privada sigue viendo la última publicación o «CV en preparación» si es la primera. |
| Confirmar **Publicar cambios** en la base de prueba | La portada y `/api/cv/download` cambian juntos. Comprobá el PDF descargado y las métricas de visitas y clics. |
| Volver a desplegar el mismo código | El contenido publicado, el archivo, las métricas y cualquier borrador posterior permanecen disponibles. |

Publicá en producción solo después de revisar los datos reales y el PDF. Un retroceso de código en Vercel mantiene el estado de Turso. Para recuperar contenido, respaldá y restaurá de manera consistente `cv_publications` y `cv_pdf_parts`. Incluí `analytics_events` si querés conservar las métricas.

## Operación del panel

Los [límites de solicitudes](../server/middleware/requestLimit.js) en Vercel permiten por dirección hasta 10 intentos de acceso en 10 minutos y 120 eventos por minuto. Un exceso devuelve `429` con `Retry-After`. Los contadores se comparten en Turso y usan un identificador calculado a partir de la [dirección provista por Vercel](https://vercel.com/docs/headers/request-headers).

La sesión usa un JWT de ocho horas en el almacenamiento local del navegador. Cerrar sesión elimina la copia de ese navegador. Una copia sustraída seguiría siendo válida hasta su vencimiento. Para invalidar todas las sesiones del entorno, cambiá `JWT_SECRET` y volvé a desplegar.
