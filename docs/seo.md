# SEO del portfolio

El objetivo es que una persona que busca un analista de sistemas con experiencia en software para salud pueda identificar el perfil, ver un caso concreto y contactar al autor.

## Comprobar la publicación

1. Abrí la [portada](https://martinguillen.vercel.app/) sin JavaScript. Comprobá que se lean la experiencia, los proyectos y los logros y que los enlaces funcionen. Los borradores y el detalle de las materias deben permanecer privados.
2. Revisá el título y la descripción en el código fuente. Se editan en **Configuración** mediante el título del sitio y el subtítulo de portada. El [perfil estructurado](https://developers.google.com/search/docs/appearance/structured-data/profile-page?hl=es) debe coincidir con el perfil visible.
3. Conservá la etiqueta de verificación en `client/src/entry-server.jsx` y el archivo de Google de `client/static/`. La propiedad en Search Console usa el prefijo completo con HTTPS. Revisá el [mapa del sitio](https://martinguillen.vercel.app/sitemap.xml) y usá la [inspección de URLs](https://support.google.com/webmasters/answer/9012289?hl=es) para comprobar la indexación y la URL canónica elegida. El mapa incluye la portada y, si hay experimentos visibles, el índice del laboratorio y cada ficha. Aparecen las URL de ambos idiomas cuando está publicado el inglés.

## Idiomas y páginas equivalentes

La [portada](https://martinguillen.vercel.app/) y su [versión en inglés](https://martinguillen.vercel.app/en) tienen URL canónicas distintas. Lo mismo ocurre con `/lab`, `/en/lab` y cada experimento. Cada página declara enlaces `hreflang` recíprocos para `es` y `en`. El valor `x-default` apunta a la versión en español. La configuración sigue la [guía de versiones localizadas de Google](https://developers.google.com/search/docs/specialty/international/localized-versions).

Revisá el título y el subtítulo de la portada en **Contenido → Inglés** y el título y resumen de cada experimento. Al publicar, comprobá las dos URL en Search Console. El sitemap facilita el descubrimiento. La indexación depende de Google.

## Experiencia y proyectos de salud

La portada enlaza al empleo actual y muestra la experiencia antes de los proyectos. Nutri-PANEL y Registro Bebé encabezan la selección. En **Cómo lo resolví**, comprobá que los casos expliquen la necesidad, la decisión y un resultado verificable. El texto se incluye en el HTML de la portada y se puede desplegar sin JavaScript.

## Próximas mejoras de contenido

- **Dar una página propia a Registro Bebé.** Por ejemplo, `/proyectos/registro-bebe` podría mostrar cómo se pasa de un registro sin conexión al informe para la consulta pediátrica. Usar datos ficticios, una captura, una decisión técnica y una prueba reproducible. Cuando exista, enlazarla desde la portada y añadirla al mapa.
- **Facilitar el contacto.** Cerrar cada caso con un enlace a contacto que conserve el contexto del proyecto.

## Propuesta de páginas individuales

Usar una plantilla de React en `/proyectos/:slug` dentro del mismo sitio. El enlace **Ver caso** de cada tarjeta abriría la página completa. **Ver video** seguiría abriendo el reproductor. El orden y el ancho de las tarjetas solo afectarían la portada.

1. **Edición.** Reutilizar el nombre, la descripción, el video, la portada, las tecnologías y los enlaces de la ficha. Agregar una dirección corta y única, el problema, el aporte personal, las decisiones técnicas y el resultado. La dirección debe mantenerse al cambiar el nombre o la posición del proyecto.
2. **Publicación.** Permitir previsualizar el caso con la sesión del panel. Mostrar el enlace en la portada solo al publicar el caso. Las fichas sin detalle seguirían funcionando como ahora.
3. **Acceso directo.** Enviar las rutas de proyecto a Express desde Vercel. Generar el HTML del caso con la última versión pública, un título, una descripción, una imagen para compartir y una URL canónica propios. Devolver 404 si el caso no está publicado.
4. **Descubrimiento.** Generar `/sitemap.xml` desde los casos publicados. Verificar que cada enlace se abra sin JavaScript, que un borrador quede fuera del mapa y que la página permita volver a Proyectos o ir a Contacto.

Empezaría con `/proyectos/nutri-panel` y `/proyectos/registro-bebe`. En el primero, mostrar el paso de la agenda al plan nutricional con datos ficticios. En el segundo, explicar cómo un registro sin conexión alimenta el diario y las estadísticas.

## Medir resultados

Cada 28 días, compará impresiones, clics y porcentaje de clics en el [informe de rendimiento](https://support.google.com/webmasters/answer/7576553?hl=es). Separá las búsquedas por nombre de las relacionadas con análisis de sistemas, salud y .NET. Contrastá la tendencia con los clics de contacto del panel. Un clic no confirma una contratación.

Probá la portada móvil en [PageSpeed Insights](https://pagespeed.web.dev/) y revisá las [métricas web principales](https://developers.google.com/search/docs/appearance/core-web-vitals?hl=es). Si la escena 3D afecta la respuesta en equipos modestos, medí el efecto de reducir la resolución antes de cambiar la experiencia general.
