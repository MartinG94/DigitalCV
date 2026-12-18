# DigitalCV · Cómo retomar la implementación

[Estado real](relevamiento.md) · [Alcance y modelo de dominio](alcance-y-dominio.md) · Actualización del 17 de diciembre de 2026

## Dependencias actualizadas el 17 de diciembre de 2026

Se completó la actualización de dependencias de la aplicación activa y de la histórica. Ambas pasaron la instalación limpia y la [verificación de paquetes](../README.md#pruebas-y-alertas-de-dependencias). Los conteos de producción forman parte del total de la aplicación activa.

| Auditoría de npm | Antes | Después |
| --- | ---: | ---: |
| Aplicación activa con herramientas de desarrollo | 28 | 0 |
| Solo producción de la aplicación activa | 20 | 0 |
| Aplicación histórica, instalación independiente | 10 | 0 |

Se verificaron la compilación, las rutas y la autenticación con [pruebas automatizadas](../test/api.test.js). Las alertas corresponden a las versiones auditadas en esa fecha. El último paso incorpora las pruebas de persistencia y los límites de solicitudes para Vercel.

## Borrador, vista previa y publicación implementados

El [panel de administración](../README.md#flujo-de-publicación) guarda juntas las secciones modificadas y el PDF. La unidad de publicación elegida para esta entrega es el CV completo. El administrador puede revisar el borrador en la misma portada y confirmar desde el editor o desde la vista previa.

- El [repositorio](../server/services/contentRepository.js) conserva la publicación y el borrador en una fila de Turso. La revisión protege contra guardados simultáneos. Una publicación fallida mantiene la portada vigente.
- En una base nueva, [la importación](../scripts/importJsonToTurso.js) deja los ejemplos en privado. Las siete rutas anteriores y la [lectura completa](../client/src/services/api.js) solo devuelven contenido publicado.
- La [vista previa](../client/src/pages/admin/AdminPreview.jsx) requiere sesión. Tanto el contenido como el PDF del borrador se solicitan a [rutas privadas](../server/routes/adminRoutes.js) sin caché. Sus visitas y clics quedan fuera de las métricas.
- Las [pruebas de API](../test/api.test.js) y las [pruebas con libSQL temporal](../test/publication.test.js) cubren permisos, compatibilidad, reimportación, conflictos y fallos de publicación. Se verificó también desde dos sesiones locales que cancelar conserva la portada y confirmar actualiza Perfil y Formación juntos.

## Materias aprobadas y avance por carrera implementados

En [Contenido → Formación](../README.md#materias-aprobadas-y-avance-por-carrera), el administrador puede crear una carrera, asociar un plan a una ficha anterior o mantener un curso sin medidor. Cada materia se registra con su nombre y fecha de aprobación.

| Comprobación | Resultado |
| --- | --- |
| Edición | El [editor del plan](../client/src/components/admin/StudyPlanEditor.jsx) permite agregar, corregir y quitar materias. Cada carrera tiene su propio total. |
| Vista previa | La [ficha de formación](../client/src/components/Cards.js) muestra la cantidad, el porcentaje y la lista desplegable de aprobaciones por fecha. |
| Publicación | En dos sesiones locales, el visitante siguió viendo 12 de 40 (30 %) mientras la vista privada mostró 13 de 40 (32,5 %). Al confirmar, el visitante recibió la nueva versión. |
| Compatibilidad | Las [pruebas de formación](../test/studyPlan.test.js) y [publicación](../test/publication.test.js) verifican cursos anteriores, cero aprobaciones, total desconocido, duplicados, fechas, límites y carreras independientes. |

Las cifras de prueba son ilustrativas. El administrador debe elegir las materias que corresponden al plan vigente. Las equivalencias y optativas requieren criterio académico y se registran manualmente.

## Preparación para una publicación real

| Trabajo | Criterio de salida propuesto |
| --- | --- |
| Mantener dependencias | Usar la versión de Node de `.nvmrc`, instalar desde la raíz y repetir las pruebas y auditorías al actualizar los paquetes y antes de publicar. |
| Proteger el panel | Verificar la configuración de credenciales al arrancar, limitar intentos de ingreso y eventos, revisar almacenamiento y cierre de sesión y probar permisos sobre cada ruta privada. Usar valores propios por entorno. |
| Verificar el PDF en el alojamiento | Comprobar límites de carga y descarga, respaldo, restauración y redespliegue con ambos PDF en Turso. Evaluar almacenamiento externo si cambia el tamaño o se incorpora historial. |
| Revisar el contenido | Unificar la fuente de presentación y contacto. Sustituir los ejemplos por datos validados. En un proyecto destacado, mostrar problema, aporte personal, decisiones, resultado y una evidencia que se pueda compartir. |
| Corregir indicadores | Distinguir aperturas de la portada, vistas de sección y clics al PDF. Si interesa medir entregas del archivo, registrar respuestas exitosas por separado. Decidir si se necesitan agente de usuario y referencia de origen. |

## Diseño y Three.js implementados

La [portada pública y la vista previa](../client/src/pages/Home.jsx) conservan las iniciales MG y los temas claro y oscuro. La composición combina tipografía grande y fondo sobrio con una pieza luminosa en tres dimensiones. Al perfil le siguen los proyectos, con el primero destacado. Las secciones sin contenido se omiten también del menú.

La [escena](../client/src/scene/stackScene.js) representa la interfaz, la API y los datos de DigitalCV. Al desplazar la página, las tres capas se separan. Al seleccionar una con el teclado, el puntero o un toque, se explica su función en HTML. El visitante puede pausar la animación. Los enlaces y el avance académico funcionan de forma independiente.

| Comprobación | Resultado |
| --- | --- |
| Navegación | Se revisaron los dos temas a 390, 1024, 1176 y 1280 px, el menú plegable, Escape, el uso por teclado y la vuelta desde la vista previa al editor. |
| Carga | Vite separa el panel y sus estilos, el núcleo de Three.js, el renderizador y la escena. El [control de animación](../client/src/scene/mountStack.js) inicia la importación cuando la pieza está visible y admite WebGL2. |
| Alternativa estática | La [ilustración](../client/src/scene/plateArt.js) usa las mismas caras que el modelo. Con [movimiento reducido](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) solo se activa la animación si se pulsa **Animar**. La imagen permanece disponible si falla WebGL2. |
| Recursos | Las [pruebas](../test/portfolio.test.js) verifican la pausa fuera de pantalla, la pestaña oculta, la pérdida del contexto y la [liberación de recursos](https://threejs.org/manual/en/cleanup.html) al desmontar. |

Para repetir la prueba de diseño, ejecutá [la demo local](../README.md#probar-el-diseño-con-ejemplos). Antes de publicar conviene medir la carga y la interacción en un teléfono físico, validar los datos del perfil y comprobar la tarjeta al compartir la URL definitiva. El HTML inicial contiene título, descripción y metadatos Open Graph. El contenido del CV se obtiene en el navegador.

## Proyecto desplegado en Vercel con Turso

Martín eligió Vercel para el sitio y Turso para toda la persistencia. El [procedimiento de despliegue](vercel.md) detalla las variables, la importación privada y las comprobaciones previas a publicar.

| Área | Implementación |
| --- | --- |
| Alojamiento | [Vercel](../vercel.json) sirve la compilación de Vite, resuelve las rutas internas del panel y dirige las solicitudes de datos a [una función de Node.js 24](../api/handler.mjs). |
| Persistencia | [El cliente libSQL](../server/config/database.js) usa Turso remoto en Vercel y admite un archivo local durante el desarrollo. Las métricas y los contadores se comparten entre instancias. |
| Publicación | [Los PDF](../server/services/pdfRepository.js) se almacenan por partes. La referencia al archivo y el contenido público cambian en la misma operación. |
| Verificación | Las [pruebas de la función](../test/vercel.test.js) usan libSQL en memoria. La compilación local de Vercel generó una función con descarga en flujo y los recursos estáticos de la portada y del panel. |

[Producción](https://martinguillen.vercel.app/) está operativa con Turso. La [verificación](vercel.md#producción) cubrió la API, el acceso al panel, el rechazo de cambios inválidos y la redirección desde el dominio anterior. Para probar futuras versiones en Preview, usá una base independiente.

## Segunda etapa del portfolio

| Prioridad | Funcionalidad | Estado |
| --- | --- | --- |
| 1 | Destacar experiencia profesional y reorganizar proyectos | Implementada |
| 2 | Casos de estudio interactivos | Implementada |
| 3 | Arquitecturas seleccionables en Three.js | Implementada |
| 4 | [Generación del CV breve en PDF](../README.md#cv-en-pdf) | Implementada |
| 5 | [Habilidades interactivas](../README.md#habilidades-interactivas) | Implementada |
| 6 | [Dashboard avanzado](../README.md#métricas-de-interés) | Implementada |
| 7 | [Laboratorio tecnológico](../README.md#laboratorio-tecnológico) | Implementada |
| 8 | [Internacionalización y SEO](../README.md#versión-en-inglés) | Implementada |
