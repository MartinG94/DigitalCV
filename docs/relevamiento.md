# DigitalCV · Estado del proyecto

**17 de diciembre de 2026** · [Código revisado en GitHub](https://github.com/MartinG94/DigitalCV/tree/fb86a671301a3feddc3fed2ef559082bb517aaaa) · [Alcance y dominio](alcance-y-dominio.md) · [Plan de implementación y alojamiento](hoja-de-ruta.md)

> Este informe describe el punto de partida en `fb86a67`. La [hoja de ruta](hoja-de-ruta.md) registra las actualizaciones posteriores de dependencias, publicación, seguimiento académico, diseño y alojamiento en Vercel con Turso. El [README](../README.md) explica cómo usar la versión actual.

**Conviene retomar la aplicación de junio de 2026.** Compila, permite recorrer el CV y ya tiene un editor privado funcional. Los dos cambios que más afectan al diseño son separar la edición de la publicación y representar el progreso de cada carrera. Para publicar también hay que revisar el contenido real, los archivos adjuntos y las dependencias.

## Qué hay en el repositorio

| Etapa | Evidencia y uso actual |
| --- | --- |
| Diciembre de 2023 | [Aplicación histórica](../DigitalCV/) de Express, EJS y Bootstrap. Conserva la foto y el fondo originales. Los scripts de la raíz no la ejecutan. |
| 6 al 9 de junio de 2026 | Se retomó el proyecto, se agregó el panel, se migró la interfaz a Vite y React y luego la persistencia a MongoDB. El último cambio, `fb86a67`, rediseñó la interfaz. |
| Al relevar | 32 commits en `main`. La punta local coincidía con GitHub. El repositorio es público. La consulta no devolvió [issues abiertos](https://github.com/MartinG94/DigitalCV/issues) ni [solicitudes de cambios abiertas](https://github.com/MartinG94/DigitalCV/pulls). No se encontró configuración versionada de despliegue o integración continua. No se inspeccionaron cuentas de alojamiento. |

### Recorrido de una visita

1. [Express](../server/index.js) espera a MongoDB antes de escuchar. En producción sirve `client/dist` y resuelve las rutas de React Router. En desarrollo [Vite](../client/vite.config.js) reenvía `/api` al puerto 3000.
2. [App](../client/src/App.jsx) solicita [siete recursos en paralelo](../client/src/services/api.js). Si falla uno, la portada completa muestra un error. Con la base vacía, `/api/health` devolvió 200 y `/api/profile` devolvió 404. Comprobar solamente la salud del proceso da una falsa señal de disponibilidad del CV.
3. [Home](../client/src/pages/Home.jsx) combina perfil y configuración y arma [las secciones públicas](../client/src/sections/Sections.js). Hay enlaces directos a correo, LinkedIn y GitHub, un selector de tema y un enlace condicional al PDF. El contacto abre el canal elegido. El sitio no recibe mensajes.
4. [El cliente](../client/src/services/trackingService.js) envía eventos de navegación y clics a `/api/interaction`. La respuesta de métricas no condiciona la lectura.

### Recorrido de una edición

- El acceso usa un usuario configurado por entorno y un [JWT de 8 horas](../server/middleware/authMiddleware.js). El cliente guarda el token en [almacenamiento local](../client/src/services/authService.js). Al salir, [AuthContext](../client/src/context/AuthContext.jsx) lo borra antes de llamar a `logoutAdmin`. En ese flujo el cliente omite el POST y el servidor no revoca el token.
- `/admin` muestra un resumen. `/admin/content` usa [formularios generados](../client/src/pages/admin/AdminContent.js) con alta, edición, eliminación, validación y cancelación. `/admin/projects` y `/admin/settings` abren ese mismo editor en otra pestaña. `/admin/stats` muestra estadísticas.
- [La API de administración](../server/routes/adminRoutes.js) reemplaza el recurso completo al guardar. [La API pública](../server/routes/publicRoutes.js) consulta ese mismo valor. Un cambio guardado se ve en la siguiente lectura. No hay borrador persistente, vista previa privada ni publicación independiente.
- El PDF se sube en una operación separada, con límite configurado de 5 MiB, y reemplaza `server/uploads/cv/cv.pdf`. MongoDB solo guarda la referencia y los metadatos. La ruta de descarga que escribe el panel es `/api/cv/download`.

## Contenido que se puede recuperar con esta copia

[Los JSON de inicio](../server/data/) se importan con [el script de migración](https://github.com/MartinG94/DigitalCV/blob/fb86a671301a3feddc3fed2ef559082bb517aaaa/scripts/importJsonToMongo.js). MongoDB guarda un documento por recurso con un valor de tipo libre en [`content_resources`](https://github.com/MartinG94/DigitalCV/blob/fb86a671301a3feddc3fed2ef559082bb517aaaa/server/models/ContentResource.js). No se dispuso de una base previa del propietario. Estas cifras describen las semillas, no su trayectoria real.

| Recurso | Qué contiene | Revisión necesaria |
| --- | --- | --- |
| `profile` | Un perfil, 12 tecnologías principales y contacto | Corregir «Analísta», revisar el resumen de ejemplo y validar los canales que se quieren publicar. |
| `experience` | Dos experiencias | Faltan organizaciones y períodos reales. Revisar responsabilidades y resultados. |
| `education` | Dos fichas de estudios y capacitación | Faltan instituciones y fechas. Hay texto descriptivo, sin materias ni plan. |
| `skills` | Cuatro categorías con listas de habilidades | Conciliar nombres con la portada, las experiencias y los proyectos. Hoy son listas independientes. |
| `projects` | Tres tarjetas | Ninguna tiene captura ni demo. El único enlace de repositorio apunta a `completar/digitalcv`. Para DigitalCV existe [este repositorio](https://github.com/MartinG94/DigitalCV). Validar qué otros trabajos son publicables. |
| `achievements` | Dos entradas | Fechas y emisores pendientes. Confirmar los hitos antes de mostrarlos. |
| `settings` | Textos, disponibilidad, canales y referencia a un PDF | Sobrescribe varios valores de `profile`. La referencia existe sin el archivo. |

**Pista de la versión de 2023.** La [presentación original](../DigitalCV/controllers/indexController.js) menciona «Full Stack Developer» e «Ingeniería en Sistemas de Información». Las plantillas de 2026 usan «Analista Programador de Sistemas» como rol y como formación. Pueden referirse a etapas distintas. Antes de completar el perfil hay que distinguir el rol profesional, la carrera en curso y los títulos efectivamente obtenidos. El código por sí solo no acredita una graduación.

**Antes de importar en una instalación existente**, recuperar y respaldar la base y el PDF por separado. Sin `--force`, el importador conserva los valores presentes. Con esa opción los puede sustituir por los ejemplos. El repositorio es público, por lo que los datos privados, archivos de trabajo y futuros borradores deben quedar fuera de Git.

## Qué se comprobó

Se probó el código de producción en Windows con Node.js 24.19.0, npm 11.17.0 y una instancia temporal de MongoDB Community 8.0.40 limitada al equipo local. Se usaron una copia de la aplicación, credenciales descartables y los JSON versionados. La instancia y sus archivos de prueba se retiraron al terminar.

| Comprobación | Resultado observado |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` y `npm ls --depth=0` | Instalación desde el lockfile raíz. React 19.2.7, React Router DOM 7.17.0, Vite 8.0.16, Bootstrap 5.3.8, Express 4.18.2 y Mongoose 9.7.0. |
| `npm test` y `npm run build` | Pasaron. [El script de pruebas](../package.json) solo verifica sintaxis en 12 archivos de Node. Vite generó 84,79 kB de JS y 36,14 kB de CSS comprimidos con gzip. |
| `npm start` sin configuración | Terminó con código 1 por falta de `MONGODB_URI`. La copia inicial no incluía `.env` ni una base activa. |
| Importación dos veces y lectura pública | Siete recursos insertados, siete omitidos al repetir. Los siete GET coincidieron con los JSON de origen. |
| Sesión y edición por HTTP | Contenido sin sesión devolvió 401. Inicio, consulta de sesión, lectura privada y cierre explícito devolvieron 200. Formación sin institución devolvió 400. Un cambio válido se leyó en la ruta pública y se restauró. |
| Descarga y carga | El CV inicial devolvió 404. Tras subir un archivo de prueba, la descarga devolvió 200 y los mismos bytes. Subir sin archivo devolvió 400. |
| Estadísticas | Dos vistas de sección y un clic de CV devolvieron 201. El resumen contó dos visitas y una descarga, aunque el PDF aún faltaba. Resumen y eventos recientes devolvieron 200. |
| Navegador | Se recorrió la portada, se alternó el tema y se probó el menú móvil a 390 px. El salto a Proyectos cerró el menú. Abrir `/admin/settings` sin sesión redirigió al acceso. A 1024 y 1176 px «Contacto» se superpuso al selector de tema. A 1280 px quedaron separados. |
| `npm audit --omit=dev` | 20 alertas en el árbol de producción, con 3 críticas, 7 altas, 5 moderadas y 5 bajas. Entre las dependencias directas señaladas están Mongoose, Express y Multer. Es una fotografía del [informe de npm](https://docs.npmjs.com/cli/commands/npm-audit/), sin probar explotabilidad ni aplicar actualizaciones. |

**Límites de la verificación.** Se comprobó la edición autenticada por API. No se recorrieron todos los formularios con sesión en el navegador. No se midieron tiempos en dispositivos físicos, no se hizo una auditoría completa de accesibilidad y no se desplegó en la nube. Las comprobaciones HTTP fueron puntuales, todavía no forman parte de `npm test`.

## Hallazgos que afectan a la siguiente versión

| Hallazgo | Consecuencia concreta |
| --- | --- |
| Doble fuente de textos y enlaces | Si tienen contenido, `settings.heroSubtitle` y `settings.aboutText` prevalecen sobre `profile.headline` y `profile.summary`. Pasa lo mismo con el contacto. El título HTML y parte de «Sobre mí» y «Proyectos» están fijos en [HTML](../client/index.html) y [código](../client/src/sections/Sections.js). Es posible editar un campo y que el visitante siga viendo otro texto. |
| PDF anunciado sin archivo | [La cabecera](../client/src/components/Header.js) y Contacto confían en `settings.cvUrl`. El [archivo se excluye de Git](../.gitignore). Publicar una nueva versión necesita conservar por separado el PDF vigente y cualquier reemplazo en preparación. |
| Métricas ambiguas | [El resumen](../server/routes/analyticsRoutes.js) suma la portada y las secciones vistas bajo el mismo concepto. «Descargas» son clics. [El repositorio de eventos](../server/services/analyticsRepository.js) intenta conservar los últimos 3000 y almacena también referencia de origen y agente de usuario. Revisar qué hace falta guardar y cómo se rotulan los contadores. |
| Interfaz | [La barra](../client/src/styles.css) pierde espacio antes de colapsar. La portada repite tecnologías y el texto de presentación describe el sitio. Los proyectos aparecen después de cuatro secciones. No se encontró una escena Three.js en la app activa. |
| Mantenimiento | [Los manifiestos raíz](../package.json) y [del cliente](../client/package.json) repiten versiones y hay un solo lockfile raíz. El editor convierte listas internas a líneas de texto. Guardar objetos de materias con ese control perdería su estructura. |

La [hoja de ruta](hoja-de-ruta.md) convierte estos hallazgos en entregas que se pueden verificar por separado.
