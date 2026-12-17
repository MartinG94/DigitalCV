// El programa oficial es una referencia. Las equivalencias y el total personal
// de materias se toman del estado académico, nunca de las horas electivas.
export const curricula = [
  {
    id: 'utn-frc-isi-2023',
    title: 'UTN Córdoba · Ingeniería en Sistemas de Información · 2023',
    label: 'Plan de estudios 2023',
    url: 'https://www.frc.utn.edu.ar/carreras/ingenieria-en-sistemas-de-informacion/#programa',
    years: [
      {
        subjects: [
          'Análisis Matemático I', 'Álgebra y Geometría Analítica', 'Física I', 'Inglés I',
          'Lógica y Estructuras Discretas', 'Algoritmos y Estructuras de Datos',
          'Arquitectura de Computadoras', 'Sistemas y Procesos de Negocio'
        ]
      },
      {
        subjects: [
          'Análisis Matemático II', 'Física II', 'Ingeniería y Sociedad', 'Inglés II',
          'Sintaxis y Semántica de los Lenguajes', 'Paradigmas de Programación',
          'Sistemas Operativos', 'Análisis de Sistemas de Información'
        ]
      },
      {
        subjects: [
          'Probabilidad y Estadística', 'Economía', 'Bases de Datos', 'Desarrollo de Software',
          'Comunicación de Datos', 'Análisis Numérico', 'Diseño de Sistemas de Información'
        ],
        electiveHours: 96
      },
      {
        subjects: [
          'Legislación', 'Ingeniería y Calidad de Software', 'Redes de Datos',
          'Investigación Operativa', 'Simulación', 'Tecnologías para la Automatización',
          'Administración de Sistemas de Información'
        ],
        electiveHours: 144
      },
      {
        subjects: [
          'Inteligencia Artificial', 'Ciencia de Datos', 'Sistemas de Gestión', 'Gestión Gerencial',
          'Seguridad en los Sistemas de Información', 'Proyecto Final'
        ],
        electiveHours: 240
      }
    ],
    requirement: 'Práctica Profesional Supervisada · 200 h'
  }
];

export function findCurriculum(id) {
  return curricula.find(curriculum => curriculum.id === id);
}
