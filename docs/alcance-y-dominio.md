# DigitalCV · Alcance y dominio

[Estado comprobado](relevamiento.md) · [Hoja de ruta](hoja-de-ruta.md) · Relevamiento del 17 de diciembre de 2026

**Objetivo.** Martín quiere presentar su trabajo, habilidades y trayectoria académica, actualizar el contenido en privado y elegir cuándo hacerlo público. Una persona que llega al portfolio debería poder entender qué hace, ver proyectos concretos, consultar su avance académico y encontrar cómo contactarlo.

## Dos recorridos

**Visitante.** Abre la última versión publicada, recorre el perfil y sus evidencias, consulta una carrera con sus materias aprobadas y su avance, y puede seguir los enlaces disponibles. El acceso al CV publicado es público.

**Martín, administrador.** Entra al panel, guarda cambios, vuelve al borrador y lo previsualiza. Al publicar, el visitante pasa a ver el CV completo de esa revisión. La vista previa se refiere al contenido del CV, independientemente de las vistas previas de código que pueda ofrecer un proveedor de alojamiento.

| Alcance | Decisión |
| --- | --- |
| Retomar | Portfolio individual, presentación, habilidades, experiencia, proyectos y formación. Se conserva el panel privado. |
| Implementado | Borrador, previsualización privada y publicación explícita de todas las secciones junto con el PDF. |
| Implementado | Materias aprobadas con nombre, fecha de aprobación y avance por carrera. |
| Implementado | Portada adaptable, proyectos destacados y una animación de Three.js que se puede pausar. |
| Implementado | Despliegue en Vercel con Turso para el contenido, los archivos y las métricas. |
| Conservar como punto de partida | Contacto mediante enlaces, logros, PDF, modo claro y oscuro y métricas. |
| Sin pedido para esta etapa | Registro de otros dueños de CV, inscripción a materias, notas, sincronización con una universidad, bolsa de trabajo o mensajería. No se presuponen como parte del producto. |

## Fuentes

- **SRC-01.** Pedido inicial del propietario. Primer párrafo sobre presentación, trabajo y avances académicos. Último párrafo sobre modernización, Three.js y alojamiento.
- **SRC-02.** Primera ronda de decisiones. Respuesta 1, conservar el panel para editar y publicar. Respuesta 2, incluir materias aprobadas y progreso de la carrera.
- **SRC-03.** Segunda ronda de decisiones. Respuesta 1, guardar borrador, previsualizar y publicar cuando esté listo. Respuesta 2, medir aprobadas sobre total del plan.
- **SRC-04.** Código `fb86a67`. [Secciones y composición](../client/src/pages/Home.jsx), [fichas](../client/src/components/Cards.js), [datos de inicio](../server/data/), [editor](../client/src/pages/admin/AdminContent.js) y [validaciones de guardado](../server/routes/adminRoutes.js).
- **SRC-05.** [Prueba local](relevamiento.md#qué-se-comprobó), en particular edición de formación, archivo del CV y métricas.
- **SRC-06.** [Flujo de publicación](../README.md#flujo-de-publicación) y [pruebas con una base aislada](../test/publication.test.js) posteriores al relevamiento.
- **SRC-07.** El propietario pidió registrar las materias aprobadas desde el panel y mostrar el progreso de cada carrera. Eligió nombre y fecha de aprobación. Ver [funcionamiento](../README.md#materias-aprobadas-y-avance-por-carrera) y [pruebas](../test/studyPlan.test.js).
- **SRC-08.** El propietario eligió combinar una presentación tecnológica sobria con una animación más expresiva durante el recorrido. Ver [diseño y pruebas](hoja-de-ruta.md#diseño-y-threejs-implementados).
- **SRC-09.** El propietario eligió Vercel y pidió usar Turso en todo el proyecto. Ver [configuración y verificación](vercel.md).

## Requisitos funcionales

«Confirmado» identifica una decisión ratificada en las rondas de preguntas. «Solicitado» identifica el pedido inicial, con el detalle de aceptación pendiente de validación. «Observado» indica comportamiento existente sin compromiso de conservarlo sin cambios.

| ID | Nivel o padre | Comportamiento | Origen y evidencia | Estado y brecha |
| --- | --- | --- | --- | --- |
| RF-01 | Global | Presentar el CV y portfolio personal. | Explícito, SRC-01 primer párrafo y SRC-04 `Home` | Solicitado. Ya existe la página. |
| RF-02 | RF-01 | Mostrar habilidades, experiencia y proyectos. | Explícito, SRC-01 primer párrafo y SRC-04 `Cards` | Solicitado. Faltan evidencias y textos finales. |
| RF-03 | RF-01 | Consultar las materias aprobadas y el progreso de cada carrera. | Explícito, SRC-02 respuesta 2 y SRC-03 respuesta 2 | Implementado en la ficha pública y la vista previa, SRC-07. |
| RF-04 | Global | Editar y publicar desde el panel privado. | Explícito, SRC-02 respuesta 1 y SRC-03 respuesta 1 | Confirmado. Implementado en el editor, SRC-06. |
| RF-05 | RF-04 | Guardar y recuperar un borrador sin afectar la versión visible. | Explícito, SRC-03 respuesta 1 | Confirmado. Se recupera el borrador de Turso, SRC-06 y SRC-09. |
| RF-06 | RF-04 | Previsualizar el borrador antes de decidir su publicación. | Explícito, SRC-03 respuesta 1 | Confirmado. Implementado en la portada privada, SRC-06. |
| RF-07 | RF-04 | Publicar mediante una acción explícita del administrador. | Explícito, SRC-03 respuesta 1 | Confirmado. La publicación requiere confirmación y revisión vigente, SRC-06. |
| RF-08 | RF-01 | Consultar logros, contactar al titular y descargar el PDF disponible. | Explícito, SRC-04 `Home` y SRC-05 descarga | Observado. El botón aparece cuando hay un PDF asociado, SRC-06. |
| RF-09 | Global | Consultar la actividad del sitio desde el panel. | Explícito, SRC-05 estadísticas | Observado. Falta acordar qué indicadores conservar. |
| RF-10 | RF-04 | Cargar el total del plan y registrar, corregir o quitar materias por nombre y fecha de aprobación. | Explícito, SRC-07 | Implementado en Formación y sujeto a RN-02. |

## Calidad, reglas y dependencias

| ID | Tipo | Criterio | Origen, evidencia y estado |
| --- | --- | --- | --- |
| RNF-01 | Producto, usabilidad | Mantener el perfil y el acceso a los proyectos visibles en ambos temas, con navegación adaptable y por teclado. | SRC-01 y SRC-08. Implementado. |
| RNF-02 | Organizacional, desarrollo | Animar la arquitectura de DigitalCV con Three.js, con pausa y una alternativa estática. | SRC-01 y SRC-08. Implementado. |
| RNF-03 | Organizacional, entorno | Desplegar la aplicación en Vercel con Turso. | Explícito, SRC-09. [Verificado en producción](vercel.md#producción). |
| RN-01 | Regla académica | Medir el avance por carrera como cantidad de materias aprobadas sobre el total de materias del plan. | Explícito, SRC-03 respuesta 2. Implementado en SRC-07. |
| RN-02 | Regla de publicación | Guardar y previsualizar mantienen la publicación vigente. Solo publicar la reemplaza. | Explícito, SRC-03 respuesta 1. Confirmado. |
| RES-01 | Restricción anterior | La edición y la lectura pública compartían valores y archivo PDF. | Resuelto con dos estados separados en SRC-06. |
| DEP-01 | Dependencia actual | La portada, el borrador, los PDF y las métricas dependen de Turso. | SRC-06 y SRC-09. La lectura completa obtiene las siete secciones en una petición. |

## Modelo conceptual

El diagrama Mermaid representa el vocabulario del producto. Reúne conceptos existentes y conceptos del alcance confirmado. Las asociaciones marcadas como propuestas en el catálogo son hipótesis de análisis. El único patrón aplicado es colección–miembro para la agrupación de habilidades que ya se muestra por categoría.

```mermaid
classDiagram
    direction TB
    class VersionCV {
        estadoEditorial
    }
    class Perfil {
        nombre
        rol
        presentacion
        contacto
    }
    class Proyecto {
        nombre
        descripcion
        tecnologias
        estado
        repositorio
        demo
    }
    class Experiencia {
        organizacion
        puesto
        periodo
        responsabilidades
    }
    class Formacion {
        institucion
        titulo
        periodo
    }
    class Carrera {
        avance
    }
    class PlanEstudio {
        totalMaterias
    }
    class MateriaAprobada {
        nombre
        fechaAprobacion
    }
    class Logro {
        titulo
        emisor
        fecha
    }
    class GrupoHabilidades {
        categoria
    }
    class Habilidad {
        nombre
    }
    class DocumentoCV {
        nombreArchivo
    }
    VersionCV --> "1" Perfil : presenta
    VersionCV --> "0..*" Proyecto : muestra
    VersionCV --> "0..*" Experiencia : relata
    VersionCV --> "0..*" Formacion : incluye
    VersionCV --> "0..*" Logro : destaca
    VersionCV --> "0..*" GrupoHabilidades : organiza
    GrupoHabilidades --> "0..*" Habilidad : agrupa
    VersionCV --> "0..1" DocumentoCV : ofrece
    Formacion <|-- Carrera
    Carrera --> PlanEstudio : sigue
    PlanEstudio --> "0..*" MateriaAprobada : acredita
```

| Conceptos y relación | Responsabilidad y cantidades | Evidencia y estado |
| --- | --- | --- |
| Versión del CV y perfil | Reunir lo que se presenta junto. El sitio actual muestra un perfil. «Borrador» y «publicada» describen su situación editorial. | La distinción entre edición y publicación viene de SRC-03 respuesta 1. La implementación de SRC-06 agrupa todo el CV. |
| Proyecto y experiencia | El proyecto muestra una obra y sus enlaces. La experiencia describe un rol y sus tareas. Cada lista admite cero o más entradas. El estado de un proyecto, por ejemplo «En desarrollo», es independiente de la publicación del CV. | Explícito, SRC-04 `projects.json`, `experience.json` y `Cards`. |
| Formación y logro | Una formación representa un estudio o curso. Un logro destaca un hito o credencial. Son listas independientes que pueden estar vacías. | Explícito, SRC-04 `education.json`, `achievements.json` y `Home`. |
| Grupo y habilidad | Una categoría reúne cero o más nombres de habilidades. Las tecnologías escritas en un proyecto no establecen hoy una relación automática con el catálogo. | Explícito, SRC-04 `skills.json` y `projects.json`. |
| Carrera, plan y materia aprobada | Una carrera calcula su avance con el total del plan y sus aprobaciones. Puede empezar con cero aprobadas. Especializar la formación permite conservar cursos sin exigirles progreso. | Carrera y cálculo explícitos en SRC-02 y SRC-03, respuesta 2. Nombre y fecha confirmados en SRC-07. La implementación utiliza un plan opcional por ficha. |
| Documento del CV | Ofrecer como máximo un PDF en la presentación actual. Cada versión conserva su archivo hasta la siguiente publicación. | Límite actual observado en SRC-04 `adminRoutes` y SRC-05. Vínculo implementado en SRC-06. |

Las cantidades junto al destino describen lo que contiene una ficha o versión. Quedan abiertas la reutilización entre versiones y la coexistencia de planes para una misma carrera. La autenticación y los eventos de uso son funciones de apoyo. No forman parte de los datos profesionales que se publican.

## Ejemplos para validar el alcance

- **Edición privada.** El visitante ve el CV A. Martín prepara el B y vuelve a entrar al panel. Puede recuperar y previsualizar B mientras una ventana sin sesión sigue viendo A. Tras publicar B, una nueva visita ve B. Si falla la publicación, se conserva A.
- **Avance académico.** Con 12 aprobadas de un plan de 40, se muestra 12 de 40 y 30 %. Una aprobación más da 13 de 40 y 32,5 %. Son cifras ilustrativas. Cada carrera se calcula por separado.
- **Datos incompletos.** Si falta el total, se omite el porcentaje. El total explícito debe ser un entero positivo. Con total conocido y ninguna aprobada corresponde 0 %. El panel y la API rechazan duplicados, cantidades superiores al total, nombres vacíos y fechas inválidas o futuras.

## Decisiones de implementación y preguntas abiertas

| ID | Afecta a | Pregunta y efecto |
| --- | --- | --- |
| P-01 | RF-05 a RF-08, RN-02 | Para esta entrega se eligió publicar el CV y el PDF juntos. Se conserva un borrador y una publicación vigente. Es una decisión de implementación revisable. |
| P-02 | RF-03, RF-10, RN-01 | El plan se registra por carrera. Cada nombre de materia identifica una aprobación con fecha dentro de ese plan. Queda a criterio del administrador qué equivalencias y optativas corresponden al plan real. |
| P-03 | RNF-01 y RNF-02 | Se destaca el primer proyecto de la lista. La pieza de la portada representa las tres capas de DigitalCV. En los ejemplos, DigitalCV aparece primero. |
| P-04 | RNF-03, DEP-01 | Verificar en los entornos reales el acceso, las cuotas y las copias de respaldo. Antes de importar datos anteriores hay que identificar el material que se quiere conservar. |

La funcionalidad académica se verificó con datos de prueba. Quedan por cargar el plan real, las aprobaciones y el PDF vigente. Las [propuestas de implementación](hoja-de-ruta.md) admiten validación por separado.
