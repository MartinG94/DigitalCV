# DigitalCV

[Sitio en producción](https://martinguillen.vercel.app/) · [Panel privado](https://martinguillen.vercel.app/admin/login) · [Estado de la API y de Turso](https://martinguillen.vercel.app/api/ready)

DigitalCV es el CV y portfolio web de Martín Guillén. El sitio público muestra perfil, experiencia, formación, habilidades, proyectos, logros y contacto. Incluye un panel privado para editar el contenido mediante formularios, revisar métricas y administrar la configuración.

Cada push a `main` en [GitHub](https://github.com/MartinG94/DigitalCV) inicia un [despliegue de producción en Vercel](docs/vercel.md#despliegue-automático-desde-github). Los cambios de contenido se publican desde el panel y se conservan en Turso entre despliegues.

## Retomar el proyecto

Relevamiento del 17 de diciembre de 2026 sobre la versión `fb86a67`.

- [Estado real y pruebas realizadas](docs/relevamiento.md)
- [Alcance acordado y modelo de dominio](docs/alcance-y-dominio.md)
- [Hoja de ruta y decisiones de implementación](docs/hoja-de-ruta.md)
- [Despliegue en Vercel con Turso](docs/vercel.md)

El panel permite [guardar, previsualizar y publicar el CV](#flujo-de-publicación). En [Formación](#estado-de-las-materias-y-avance-por-carrera) podés llevar un registro privado de las materias y el avance de cada carrera.

## Tecnologías

- Node.js y Express en el servidor.
- React, React Router, Vite y Three.js en el cliente.
- CSS adaptable con temas claro y oscuro, fuentes locales y Bootstrap 5 en el panel.
- Turso con `@libsql/client` para los datos, el PDF y las métricas. En desarrollo se puede usar un archivo libSQL local.
- Autenticación del administrador por JWT con credenciales desde variables de entorno.
- Métricas propias de visitas, proyectos, videos y habilidades en `analytics_events`. Los eventos nuevos no guardan el agente de usuario ni la página de origen.

## Estructura

```txt
/api
  handler.mjs
/client
  index.html
  vite.config.js
  /public
  /src
    /components
    /components/admin
    /context
    /pages
    /pages/admin
    /scene
    /sections
    /services
    App.jsx
    main.jsx
    portfolio.css
    styles.css
/server
  /config
  /data
  /middleware
  /routes
  /services
  /utils
  app.js
  index.js
/shared
  pdf.mjs
  studyPlan.mjs
```

La aplicación actual vive en `client/`, `server/` y `shared/`. Vercel usa el punto de entrada `api/handler.mjs`. La carpeta histórica `DigitalCV/` queda fuera del despliegue.

## Instalación

Usar Node.js 24.24.0 LTS, versión de [`.nvmrc`](.nvmrc) comprobada con npm 11.21.3. La raíz administra el servidor y el workspace `client` con un único `package-lock.json`. Ejecutar estos comandos desde la raíz del repositorio.

```bash
npm ci
npm test
```

La aplicación histórica `DigitalCV/` se instala por separado con `npm ci --prefix DigitalCV`. Tiene su propio archivo de versiones y no es necesaria para ejecutar el portfolio actual.

### Probar el diseño con ejemplos

Después de instalar las dependencias, ejecutá `npm run demo` desde la raíz y abrí la dirección `http://127.0.0.1` con el puerto indicado en la terminal. Para cerrar la demo, presioná Ctrl+C. La [demo local](scripts/previewPortfolio.js) usa los nueve JSON de ejemplo, sin panel, descarga de PDF ni registro de métricas. El borrador y la publicación real se consultan desde la aplicación habitual.

La portada y la vista previa comparten el [mismo diseño](client/src/pages/Home.jsx). Cada proyecto puede ocupar una o dos columnas. Los títulos y las fichas se animan cada vez que vuelven a entrar en pantalla, tanto al bajar como al subir. Al navegar con el teclado, el bloque que recibe el foco se muestra de inmediato.

Las etiquetas de habilidades, proyectos y experiencia usan [React Icons](https://react-icons.github.io/react-icons/) y [Lucide](https://lucide.dev/). Al agregar una tecnología nueva, registrá su nombre y sus variantes en [SkillIcon.js](client/src/components/SkillIcon.js). Si no hay una coincidencia, se muestra el nombre junto a un símbolo de código.

La [escena de Three.js](client/src/scene/stackScene.js) flota y sigue el mouse en toda la ventana. Al bajar, se reduce y queda en la esquina inferior derecha o junto a MG en celulares. Al volver a la portada recupera su tamaño.

Elegí **DigitalCV**, **Salud** o **Android** con un clic, un toque o las flechas del teclado. Podés explorar las placas y sus etiquetas o avanzar paso a paso con **Ver recorrido**. Los ejemplos ilustran cómo se guarda un borrador, cómo se reservaría un turno y cómo se registra una toma sin conexión. Son explicaciones locales y no generan operaciones reales.

Al pasar el mouse se ilumina la placa. Solo se eleva al seleccionarla o avanzar en el recorrido. El cambio de tema se expande en círculo desde el botón y conserva el último fotograma de Three.js durante el barrido. Después, la escena se reanuda desde la misma posición, salvo que la hayas pausado. Con movimiento reducido o sin soporte para View Transitions, el tema se aplica directamente.

Los textos, los colores y los símbolos se definen en [architectures.js](client/src/scene/architectures.js). Cada opción usa tres capas. Cambiar de arquitectura conserva el lienzo, la pausa y el seguimiento del puntero.

La escena arranca automáticamente al entrar en pantalla. Si el sistema pide movimiento reducido, la escena se mueve más despacio y las capas se seleccionan sin transición. Si el navegador no admite WebGL2, se puede explorar cada arquitectura sobre una ilustración SVG. Sin JavaScript, la portada pública permite desplegar la explicación de cada recorrido.

### Pruebas y alertas de dependencias

`npm test` compila el cliente y usa bases libSQL aisladas, con puertos y credenciales de prueba. Cubre la [API](test/api.test.js), el [ciclo editorial](test/publication.test.js), el [laboratorio](test/laboratory.test.js), las [materias y su progreso](test/studyPlan.test.js) y la [escena de la portada](test/portfolio.test.js). La [prueba de la función de Vercel](test/vercel.test.js) sustituye la conexión remota por libSQL en memoria y verifica la configuración, el acceso privado, las métricas y un PDF de 5 MiB.

Para revisar dependencias, ejecutar los siguientes comandos desde la raíz.

```bash
npm audit
npm audit --omit=dev
npm audit --prefix DigitalCV
npm outdated --workspaces --include-workspace-root
npm outdated --prefix DigitalCV
```

## Variables de entorno

Para trabajar localmente, copiá [`.env.example`](.env.example) a `.env` si aún no existe. Asigná `ADMIN_USER` y `ADMIN_PASSWORD` propios. Generá un `JWT_SECRET` aleatorio de al menos 32 caracteres, diferente de la contraseña. Este comando imprime un secreto nuevo para guardar en privado.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Con `TURSO_DATABASE_URL=file:digitalcv.db` se guarda un archivo local en la raíz. En ese caso dejá `TURSO_AUTH_TOKEN` vacío. Git ignora los archivos locales de datos y `.env`. Para usar una base remota, seguí la [guía de Vercel y Turso](docs/vercel.md).

## Migración desde JSON

Antes de iniciar el panel por primera vez, ejecutá desde la raíz el [importador](scripts/importJsonToTurso.js). Comprobá a qué base apunta la configuración.

```bash
npm run migrate:json
```

El comando inicializa las tablas y carga los nueve JSON de `server/data` como borrador privado. Los eventos locales de `server/data/analytics/events.json` también se importan si existen. Hasta la primera publicación, el visitante ve «CV en preparación». El importador solo lee estos archivos. Si tenés datos en una base anterior, respaldalos y exportalos antes de cambiar de servicio. Los PDF se adjuntan desde el panel.

Repetir la importación respeta las ediciones y agrega recursos y eventos faltantes. `npm run migrate:json -- --force` reemplaza el contenido del borrador con los JSON y actualiza los eventos coincidentes. Conserva el PDF administrado y la publicación vigente.

## Desarrollo

```bash
npm run dev
```

Express escucha en `http://localhost:3000` y Vite en `http://localhost:5173`.

Node reinicia el backend al cambiar sus módulos mediante `node --watch`. Vite escucha en localhost y reenvía `/api` al puerto 3000. Para probar desde otro dispositivo en una red de confianza, iniciar el backend con `npm run dev:server` y el cliente por separado con `npm run dev --workspace client -- --host 0.0.0.0`.

Verificaciones rapidas:

```txt
http://localhost:3000/api/health
http://localhost:5173/api/health
```

Rutas principales:

```txt
http://localhost:5173
http://localhost:5173/admin/login
http://localhost:5173/admin
http://localhost:5173/admin/content
http://localhost:5173/admin/preview
http://localhost:5173/admin/projects
http://localhost:5173/admin/lab
http://localhost:5173/admin/stats
http://localhost:5173/admin/settings
```

## Producción local

```bash
npm run build
npm start
```

Vite genera los recursos del cliente en `client/dist` y el módulo para renderizar la portada en `server/dist`. Express sirve el HTML de la última publicación en `/`. Las rutas del panel, como `/admin/settings`, cargan el editor sin incluir el CV en el HTML.

### Portada y posicionamiento

La [portada en el servidor](client/src/entry-server.jsx) usa la misma versión pública que `/api/cv`. Al abrir el sitio, React reutiliza esos datos para activar los controles. Con JavaScript deshabilitado, el perfil, los proyectos, los enlaces y los logros siguen disponibles. Para comprobarlo localmente usá `npm run build` y `npm start` con una publicación de prueba. La demo y Vite en desarrollo cargan los datos en el navegador.

En **Configuración**, el título del sitio y el subtítulo de portada alimentan el título y la descripción para buscadores y redes. Revisá también los perfiles de LinkedIn y GitHub incluidos en los datos estructurados. Si cambia el dominio, actualizá la URL canónica en `shared/experiments.mjs` y el enlace del sitemap en `client/static/robots.txt`. Consultá la [guía de seguimiento SEO](docs/seo.md).

Abrir:

```txt
http://localhost:3000
http://localhost:3000/admin/login
```

## Versión en inglés

La [portada en inglés](https://martinguillen.vercel.app/en) y el [laboratorio](https://martinguillen.vercel.app/en/lab) usan el prefijo `/en`. El enlace ES o EN conserva la sección o el experimento. Cada URL entrega HTML en su idioma, con título, descripción, enlaces de idioma y datos estructurados. Consultá la [guía SEO](docs/seo.md) para verificarlos.

En [Contenido → Inglés](https://martinguillen.vercel.app/admin/content?section=english), activá la versión, revisá los textos y guardá el borrador. Seleccioná **Vista previa** desde esa pestaña para abrir la versión en inglés. Los nombres propios y las etiquetas se mantienen si dejás sus traducciones opcionales vacías. Los textos idénticos comparten traducción. Si editás el original, usá **Solo pendientes** para encontrar lo que debés actualizar.

Podés guardar un borrador parcial. Con inglés activo, la publicación necesita todos los textos obligatorios. Si desactivás esa versión y publicás, las rutas en inglés dejan de estar disponibles y el glosario se conserva en el panel. Las bases existentes empiezan con inglés desactivado. La demo local permite probar ambos idiomas.

El PDF automático en inglés usa las mismas secciones y contactos seleccionados para español. Se genera desde la versión solicitada y el servidor reutiliza la última descarga pública en memoria si coincide su contenido. Los adjuntos originales se conservan. El modo de PDF manual solo ofrece la descarga de la portada en español.

## Laboratorio tecnológico

En [Laboratorio](https://martinguillen.vercel.app/admin/lab) podés agregar, editar, reordenar y quitar experimentos. Completá el título, la dirección, el resumen y la explicación. Se sugiere una dirección al salir del título. Conservá esa dirección si ya compartiste el enlace, porque una modificación deja sin efecto la URL anterior.

Elegí una demo integrada de arquitecturas 3D o transición de tema, o enlazá una demo externa. El fragmento de código se muestra como texto y se puede copiar. Para incorporar otra demo integrada hay que registrarla en [experiments.mjs](shared/experiments.mjs) e implementar su componente en [LabPage](client/src/pages/LabPage.jsx).

Guardá el borrador y usá **Ver borrador** para revisar cada página en privado. Si desmarcás **Mostrar este experimento al publicar**, seguirá disponible en el editor. **Publicar cambios** aplica todas las secciones pendientes del portfolio.

La portada muestra las dos primeras fichas visibles. [El índice](https://martinguillen.vercel.app/lab) enlaza todas las visibles en orden. Cada ruta `/lab/:slug` devuelve HTML con metadatos propios y se agrega al sitemap al publicar. Las fichas ocultas, eliminadas o inexistentes responden con 404.

## Endpoints públicos

La portada pide una única versión. Las rutas por sección siguen disponibles y leen esa misma publicación. Las consultas de contenido responden `404` hasta la primera publicación.

- `GET /api/cv`
- `GET /api/cv?lang=en` devuelve la versión en inglés publicada. Las rutas por sección admiten el mismo parámetro. El glosario queda en el panel privado.
- `GET /api/cv/download?lang=en` descarga el CV automático en inglés cuando está habilitado.
- `GET /api/profile`
- `GET /api/experience`
- `GET /api/education`
- `GET /api/skills`
- `GET /api/projects`
- `GET /api/experiments` devuelve los experimentos publicados y visibles en el orden del panel.
- `GET /api/achievements`
- `GET /api/settings`
- `GET /api/cv/download` (devuelve 404 si falta el PDF)
- `GET /api/certificates/:id` abre un PDF solo si está vinculado a un logro publicado.
- `POST /api/interaction`
- `GET /api/health` indica que la API está activa.
- `GET /api/ready` comprueba la conexión a la base y devuelve `503` si falla.

## Endpoints admin

Todas las rutas de administración excepto el inicio de sesión requieren `Authorization: Bearer <token>`.

- `POST /api/admin/login`
- `GET /api/admin/me`
- `POST /api/admin/logout`
- `GET /api/admin/draft` devuelve `content`, `revision`, `changedResources`, `savedAt`, `publishedAt` y `hasPublished`.
- `PUT /api/admin/draft` recibe `{ "revision": 1, "changes": { "education": [] } }` con las secciones que se quieran reemplazar. Para incluir un PDF se usa `multipart/form-data` con ese JSON en `payload` y el archivo en `cv`.
- `POST /api/admin/draft/cv/part` recibe `revision` y `cv` con los primeros 2,5 MiB si el PDF supera ese tamaño. El panel envía el `prefixId` devuelto en `payload` y el resto del archivo en el `PUT` del borrador.
- `GET /api/admin/draft/cv?revision=1` devuelve el PDF privado de esa revisión.
- `POST /api/admin/draft/certificates` recibe `revision` y `certificate` en un formulario multipart. Guardá el `certificateId` devuelto en el logro mediante `PUT /api/admin/draft` con la misma revisión.
- `GET /api/admin/draft/certificates/:id?revision=1` devuelve el PDF de un logro del borrador con sesión de administrador.
- `POST /api/admin/publish` recibe `{ "revision": 1 }` y valida el borrador completo antes de publicarlo.
- `GET /api/admin/content`
- `GET /api/admin/content/:resource`
- `PUT /api/admin/content/:resource`
- `POST /api/admin/settings/cv`
- `GET /api/admin/metrics/summary`
- `GET /api/admin/metrics/recent`

Las rutas antiguas de `content` y `settings/cv` solo leen o modifican el borrador. El panel usa las nuevas rutas con revisión. Los recursos editables son `profile`, `experience`, `education`, `skills`, `projects`, `achievements`, `settings`.

## Admin

El dashboard usa React Router real:

- `/admin` resumen
- `/admin/content` formularios de contenido
- `/admin/preview` vista previa privada del último borrador guardado
- `/admin/projects` proyectos
- `/admin/stats` metricas
- `/admin/settings` configuracion

`AdminLayout` usa `Outlet` y un `ErrorBoundary` por seccion para que un error local no rompa sidebar, navbar ni logout.

### Flujo de publicación

1. Iniciá sesión y elegí **Contenido**. Editá una o varias pestañas. En **Configuración** podés elegir cómo generar el CV, ajustar la presentación y cambiar los enlaces.
2. Elegí **Guardar borrador**. Se guardan juntas todas las pestañas modificadas y los archivos seleccionados. Mientras haya ediciones sin guardar, la vista previa y la publicación permanecen deshabilitadas.
3. Abrí **Vista previa**. Usa la portada real con el borrador y su PDF. Requiere sesión y queda excluida de las métricas. Podés volver al editor o publicar desde allí.
4. Elegí **Publicar cambios**, revisá las secciones y confirmá. Se publica el CV completo con sus archivos adjuntos. Cancelar mantiene el borrador guardado y la portada vigente.

En **Contenido → Logros** podés adjuntar, reemplazar o quitar un diploma en PDF de hasta 2,5 MiB por logro. Revisalo con **Ver diploma (PDF)** en la vista previa. Al publicar, cualquier visitante podrá abrir el documento completo. Los diplomas se guardan en Turso y son independientes de la descarga del CV.

### Habilidades interactivas

El interruptor **Habilidades interactivas** en **Resumen** guarda la elección en el borrador. Usá **Ver habilidades** para revisar la vista previa y **Publicar cambios** para actualizar la portada. Con el interruptor apagado, o si falta `settings.interactiveSkills`, se conserva la lista original por categorías e íconos. Los vínculos se mantienen.

En **Contenido → Proyectos** o **Experiencia**, cargá en **Tecnologías** un nombre por línea. Usá los nombres de **Habilidades**. Al publicar, cada etiqueta vincula la ficha con su habilidad. El [catálogo](client/src/components/skillLinks.js) agrupa variantes como React y React.js. Los textos aportan ejemplos y solo se consultan en fichas ya vinculadas.

La portada destaca hasta ocho habilidades con ejemplos, priorizando las tecnologías principales del perfil. El buscador y el filtro consultan todo el catálogo. Las habilidades sin fichas se muestran sin enlace. Para quitar una asociación, borrá la etiqueta de la ficha y revisá la vista previa antes de publicar.

### Métricas de interés

En **Resumen** elegí 7, 30 o 90 días, o todo el historial disponible. Abrí una fila para ver el desglose. **Ver estadísticas** mantiene el período y agrega visitas diarias, secciones, desplazamiento y actividad reciente. El día sigue la hora de Argentina. Si hay datos del período anterior se muestra la diferencia absoluta. Se conservan los últimos 3000 eventos y se omiten las comparaciones si el recorte afecta la base de cálculo.

- **Proyectos.** Cada reproducción, caso abierto, ampliación de captura o enlace suma una acción. Los enlaces incluyen el salto desde una habilidad. Una ficha visible al 25 % durante 700 ms suma una vista aparte, una vez por carga.
- **Videos.** Cuenta la primera reproducción efectiva por apertura del visor. El progreso se calcula con los intervalos reproducidos. Adelantar, repetir, pausar o pasar el mouse por la tarjeta no infla el total. Se muestra el promedio y cuántas reproducciones alcanzaron el 90 %.
- **Habilidades.** Se cuentan las aperturas directas y desde otra habilidad. Con la lista clásica publicada, el panel indica que la medición está pausada y conserva los datos anteriores. Las búsquedas quedan fuera. Proyectos y habilidades se agrupan por nombre.
- **Visitas.** Cada carga de la portada suma una visita. La profundidad registra el mayor tramo de desplazamiento alcanzado, en cuartos. Los registros antiguos sin esta medición quedan fuera del denominador.

La portada envía datos a `POST /api/interaction`. El avance de cada visita o video actualiza un registro con una clave aleatoria de esa apertura. El panel y la vista previa privada quedan excluidos. Los resúmenes requieren sesión en `GET /api/admin/metrics/summary?days=30`. Sin el parámetro se consulta el historial disponible. Ejecutá `node --test test/analytics.test.js` para probar los cálculos y la persistencia en memoria.

### CV en PDF

En **Configuración → Descarga del CV** elegí una opción y guardá el borrador.

- **Generar desde el portfolio** crea un A4 de una columna con texto seleccionable. Nombre y rol encabezan el documento. Podés elegir las secciones, la ubicación, el correo, GitHub y LinkedIn. La selección solo afecta al PDF. El generador excluye el plan de estudios, las materias, los adjuntos y el teléfono.
- **Subir un PDF** permite adjuntar un archivo propio de hasta 5 MiB. Al pasar del modo automático al manual, adjuntá el nuevo archivo.
- **Sin descarga** quita el enlace y deshabilita las dos rutas públicas al publicar.

El [generador](server/services/resumePdf.js) prioriza una página. Usa el subtítulo de portada, hasta tres responsabilidades por puesto, las tecnologías principales y hasta dos habilidades por categoría, los dos primeros proyectos, los estudios y los títulos de los logros. Si el texto no entra, continúa en otra página. Las opciones se validan en [shared/cvExport.mjs](shared/cvExport.mjs).

Revisá **Vista previa → Ver PDF** antes de publicar. El servidor actualiza el archivo al guardar cambios en los textos seleccionados y lo conserva como parte de la revisión. La publicación comparte exactamente esos bytes con los visitantes. No hace falta generar el archivo en cada descarga.

Si otra sesión guardó o publicó antes, la API devuelve `409` para evitar que se reemplace esa revisión. Conservá aparte cualquier texto que aún no guardaste antes de usar **Recargar datos**. La opción **Descartar cambios sin guardar** recupera el último borrador localmente cargado.

### Orden y tamaño de los proyectos

En **Proyectos → Orden y tamaño**, usá las flechas para mover cada tarjeta y elegí **1 columna** o **2 columnas**. Al hacer clic en un nombre, el editor va a su ficha. En pantallas angostas las tarjetas se apilan en el orden elegido. Para evitar huecos en escritorio, colocá las tarjetas de una columna de a pares antes de una de ancho completo.

Guardá el borrador y revisá la vista previa antes de publicar. El orden se guarda en la lista de proyectos. Cada ficha tiene un campo opcional `columns` de valor numérico 1 o 2. En publicaciones antiguas, el primer proyecto conserva las dos columnas y los demás una. El editor conserva esos anchos al reordenar.

### Experiencia actual y casos de estudio

La portada enlaza al primer empleo cuyo período termina en «Actualidad», «Presente», «Hoy» o «Present». Destaca ese puesto en **Experiencia**, justo antes de los proyectos.

En **Proyectos → Caso de estudio**, activá **Incluir «Cómo lo resolví»**. Completá problema, solución y resultado. El análisis y la validación son opcionales. Cada texto admite 500 caracteres. Para mostrar un diagrama, escribí tres pasos de hasta 36 caracteres cada uno, uno por línea. Usá datos ficticios al describir aplicaciones privadas.

El objeto opcional `caseStudy` acompaña a cada ficha al reordenarla. Revisá las tres pestañas en la vista previa antes de publicar. Sin JavaScript, el caso completo se puede desplegar en la misma tarjeta.

### Videos, capturas de proyectos y enlaces de formación

En **Proyectos**, podés indicar un video MP4 o WebM por tarjeta. Usá un enlace directo como `/previews/mi-proyecto.mp4` y una imagen de portada en formato 16:9. Para una demo breve, elegí un recorrido de 12 a 18 segundos con datos ficticios y textos legibles sin sonido. Subí los archivos a `client/static/previews/` y desplegá el código antes de guardar las rutas en el panel.

Al pasar el mouse se reproduce una vista previa silenciosa, salvo que el dispositivo indique movimiento reducido o ahorro de datos. Un clic o Enter abre el reproductor con controles. Escape lo cierra. Sin JavaScript, el enlace abre el archivo. Sin video, podés mostrar una captura ampliable o dos imágenes verticales de una app.

Para que la tarjeta descargue menos datos, podés acompañar `mi-proyecto.mp4` con `mi-proyecto-preview.mp4` en `client/static/previews/`. Vite detecta el par al iniciar o compilar. En el panel guardá la ruta del original. La versión liviana se repite mientras el puntero está sobre la tarjeta y el reproductor ampliado usa el original.

En **Formación**, podés enlazar el nombre de cada institución a su sitio oficial. El panel admite enlaces web y rutas como `/previews/app.png`. Para servir capturas desde este proyecto, agregá las imágenes a `client/static/previews/` y desplegá la aplicación antes de publicar las rutas en el panel.

Todo archivo de `client/static/` es público desde el despliegue, incluso antes de publicar el borrador. Usá capturas de demostración y mantené los documentos originales fuera de esa carpeta.

En **Logros**, la primera página de cada diploma se genera como WebP en el servidor. El visor de las capturas permite ampliarla y el enlace al PDF conserva el documento original. Si falla la conversión, el PDF sigue disponible. La ruta `/api/certificates/:id/preview.webp` comprueba la publicación en cada solicitud. La vista previa privada usa la sesión y la revisión del borrador.

### Estado de las materias y avance por carrera

El seguimiento queda en el editor privado. En las carreras con plan, el portfolio, la vista previa y las rutas públicas `/api/cv` y `/api/education` omiten `studyPlan` y `details`, incluso después de publicar. Así se mantienen privados los nombres, estados, fechas, totales, porcentajes y las referencias a materias en la descripción. Las fichas sin plan conservan su descripción pública.

1. En **Contenido → Formación**, elegí **Agregar carrera**. Si ya existe una ficha, usá **Agregar plan de estudios** en ella. **Agregar curso** conserva el formato de texto libre.
2. Completá la institución, el título y el total de materias del plan. Si todavía desconocés el total, podés dejarlo vacío. En ese caso se muestran las aprobaciones sin porcentaje.
3. Abrí **Estado de las materias del plan**, desplegá el año y elegí el estado. El gris indica una materia aprobada, el verde una regularizada y el rojo una pendiente de cursar. Solo las aprobadas suman al porcentaje. Al aprobar una regularizada, el panel la agrega a la lista de aprobaciones.
4. Usá **Agregar materia** para registrar otras aprobaciones, por ejemplo electivas. La fecha de aprobación es opcional. Podés completarla después en **Editar materias** sin modificar el avance. **Quitar plan** conserva los datos generales de la ficha y elimina el seguimiento de esa carrera al guardar.
5. Guardá el borrador y revisá el avance en **Contenido → Formación**. En **Vista previa → Formación** podés comprobar qué datos generales de la carrera verá el visitante. Si quitás el plan, revisá la descripción antes de publicar porque volverá a ser visible.

El porcentaje se calcula por carrera. Por ejemplo, 13 de 40 equivale al 32,5 %. Con total conocido y ninguna aprobada se muestra 0 %. El total debe ser un entero positivo y al menos igual a la cantidad de materias aprobadas.

Cada materia cuenta una vez en su carrera. Para detectar duplicados se unifican mayúsculas, tildes y espacios, aunque la fecha difiera. La misma materia puede figurar en otra carrera. Las fechas deben existir y no superar el día actual de Buenos Aires.

En la API de administración, cada ficha de `education` admite un plan opcional. Omití `approvedAt` si desconocés la fecha de aprobación. Cuando seleccionás un programa, `regularizedSubjects` guarda los nombres de las materias regularizadas. Las del programa que no figuran en ninguna de las dos listas quedan pendientes de cursar. Si no hay regularizadas, usá una lista vacía.

```json
{
  "institution": "Instituto de ejemplo",
  "degree": "Analista de Sistemas",
  "studyPlan": {
    "totalSubjects": 40,
    "approvedSubjects": [
      { "name": "Programación I", "approvedAt": "2025-12-10" },
      { "name": "Álgebra" }
    ]
  }
}
```

Los registros anteriores siguen funcionando sin migración. Las [reglas compartidas](shared/studyPlan.mjs) calculan el porcentaje al mostrarlo. El servidor valida los datos al guardar y al publicar.

## Persistencia en Turso

[La conexión](server/config/database.js) crea las tablas si faltan. [El repositorio](server/services/contentRepository.js) guarda un borrador y una publicación vigente de hasta 1 MiB de JSON cada uno en una fila de `cv_publications`. La revisión se comprueba e incrementa en una misma escritura. Los JSON iniciales no reflejan las ediciones del panel.

El [almacenamiento de PDF](server/services/pdfRepository.js) conserva los archivos de hasta 5 MiB en `cv_pdf_parts`. La publicación cambia juntos el contenido y la referencia al archivo. `/api/cv/download` y `/uploads/cv/cv.pdf` solo sirven el PDF publicado. Respaldá ambas tablas de manera consistente. `analytics_events` conserva hasta 3000 eventos y `request_limits` guarda los contadores temporales de Vercel.

## Scripts

```bash
npm run dev
npm run dev:server
npm run dev:client
npm run migrate:json
npm run build
npm start
npm run test
```

## Troubleshooting

### Puerto 3000 ocupado en Windows

Si al iniciar desarrollo aparece:

```txt
EADDRINUSE: address already in use :::3000
```

significa que ya hay otro proceso escuchando en el puerto del backend. Para ubicarlo:

```bat
netstat -ano | findstr :3000
```

Luego cerrar el proceso:

```bat
taskkill /PID <PID> /F
```

Otra opcion es usar:

```bash
npx kill-port 3000
```

Tambien se puede configurar otro puerto para Express con `PORT`, por ejemplo `PORT=3001`, pero en desarrollo local el proxy de Vite esta preparado para `http://localhost:3000`.

### La API responde 503

Revisá las variables del servidor y el acceso a la base. En desarrollo verificá que el archivo se pueda crear en la raíz. En Vercel consultá [las comprobaciones de despliegue](docs/vercel.md). Si `/api/ready` responde `200` y falta inicializar el borrador, ejecutá `npm run migrate:json` en la base correcta.
