# SEO del portfolio

El objetivo es que una persona que busca un analista de sistemas con experiencia en software para salud pueda identificar el perfil, ver un caso concreto y contactar al autor.

## Comprobar la publicación

1. Abrí la [portada](https://martinguillen.vercel.app/) sin JavaScript. Comprobá que se lean la experiencia, los proyectos y los logros y que los enlaces funcionen. Los borradores y el detalle de las materias deben permanecer privados.
2. Revisá el título y la descripción en el código fuente. Se editan en **Configuración** mediante el título del sitio y el subtítulo de portada. El [perfil estructurado](https://developers.google.com/search/docs/appearance/structured-data/profile-page?hl=es) debe coincidir con el perfil visible.
3. Conservá la etiqueta de verificación en `client/src/entry-server.jsx` y el archivo de Google de `client/static/`. La propiedad en Search Console usa el prefijo completo con HTTPS. Revisá el [mapa del sitio](https://martinguillen.vercel.app/sitemap.xml) y usá la [inspección de URLs](https://support.google.com/webmasters/answer/9012289?hl=es) para comprobar la indexación y la URL canónica elegida. El mapa incluye una sola página porque las secciones son enlaces internos.

## Próximas mejoras de contenido

- **Destacar salud en Proyectos.** Mostrar primero Registro Bebé y Nutri-PANEL. En cada ficha, explicar qué tarea necesitaba resolver la persona usuaria y qué decisión de diseño tomó el desarrollador.
- **Dar una página propia a Registro Bebé.** Por ejemplo, `/proyectos/registro-bebe` podría mostrar cómo se pasa de un registro sin conexión al informe para la consulta pediátrica. Usar datos ficticios, una captura, una decisión técnica y una prueba reproducible. Cuando exista, enlazarla desde la portada y añadirla al mapa.
- **Mostrar el análisis funcional.** Explicar un flujo de Nutri-PANEL desde el turno hasta el seguimiento nutricional. Describir una regla del negocio y su criterio de aceptación, sin exponer clientes, enlaces privados ni datos clínicos.
- **Facilitar el contacto.** Cerrar cada caso con un enlace a contacto que conserve el contexto del proyecto.

## Medir resultados

Cada 28 días, compará impresiones, clics y porcentaje de clics en el [informe de rendimiento](https://support.google.com/webmasters/answer/7576553?hl=es). Separá las búsquedas por nombre de las relacionadas con análisis de sistemas, salud y .NET. Contrastá la tendencia con los clics de contacto del panel. Un clic no confirma una contratación.

Probá la portada móvil en [PageSpeed Insights](https://pagespeed.web.dev/) y revisá las [métricas web principales](https://developers.google.com/search/docs/appearance/core-web-vitals?hl=es). Si la escena 3D afecta la respuesta en equipos modestos, medí el efecto de reducir la resolución antes de cambiar la experiencia general.
