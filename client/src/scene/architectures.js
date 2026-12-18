// Las etiquetas, la textura de Three.js y la ilustración de respaldo comparten la misma arquitectura.
export const architectures = [
  {
    id: 'digitalcv',
    name: 'DigitalCV',
    action: 'Guardar un borrador',
    symbol: 'M-45 -48L-88 0L-45 48 M17 -76L-18 76 M45 -48L88 0L45 48',
    layers: [
      {
        label: 'Interfaz', tech: 'React',
        detail: 'React reúne los cambios del editor y los envía al guardar.',
        light: '#57ffe1', shade: '#026f7a', base: '#05232f', ink: '#046b60'
      },
      {
        label: 'API', tech: 'Express',
        detail: 'Express valida el contenido y la versión del borrador.',
        light: '#64b4ff', shade: '#164cd0', base: '#071739', ink: '#2259ab'
      },
      {
        label: 'Datos', tech: 'Turso',
        detail: 'Turso guarda la edición sin cambiar la versión pública.',
        light: '#c597ff', shade: '#6e39ed', base: '#1d0f38', ink: '#703bae'
      }
    ]
  },
  {
    id: 'salud',
    name: 'Salud',
    action: 'Ejemplo de reserva de turno',
    symbol: 'M0 95C-24 72 -90 14 -90 -35C-90 -92 -34 -107 0 -61C34 -107 90 -92 90 -35C90 14 24 72 0 95Z M-78 0H-35L-17 -35L10 36L29 0H78',
    layers: [
      {
        label: 'Interfaz', tech: 'ASP.NET',
        detail: 'El formulario de ASP.NET permite elegir un turno disponible.',
        light: '#ff94ac', shade: '#b32757', base: '#3b1025', ink: '#ad1744'
      },
      {
        label: 'Lógica', tech: '.NET',
        detail: 'La aplicación en .NET comprueba el horario y solicita la reserva.',
        light: '#ffbd75', shade: '#bb5222', base: '#371d0c', ink: '#974112'
      },
      {
        label: 'Datos', tech: 'Oracle',
        detail: 'Oracle registra el turno si sigue libre y evita una doble reserva.',
        light: '#c99aff', shade: '#8342d9', base: '#270f43', ink: '#7036b4'
      }
    ]
  },
  {
    id: 'android',
    name: 'Android',
    action: 'Registro Bebé · Anotar una toma',
    symbol: 'M-37 -95H37Q57 -95 57 -74V74Q57 95 37 95H-37Q-57 95 -57 74V-74Q-57 -95 -37 -95Z M-13 69H13 M-12 -70H12',
    layers: [
      {
        label: 'Interfaz', tech: 'Compose',
        detail: 'En Jetpack Compose se ingresan la hora y la cantidad de la toma.',
        light: '#b7ff78', shade: '#338529', base: '#102d18', ink: '#356b14'
      },
      {
        label: 'Lógica', tech: 'Kotlin',
        detail: 'Kotlin procesa la cantidad y la hora para crear el registro.',
        light: '#56ffe1', shade: '#018b86', base: '#052f34', ink: '#06665d'
      },
      {
        label: 'Datos', tech: 'SQLite',
        detail: 'SQLite guarda la toma en el celular, incluso sin conexión.',
        light: '#76c7ff', shade: '#215cd6', base: '#0a2146', ink: '#2059a6'
      }
    ]
  }
];

const descriptions = {
  digitalcv: {
    name: 'DigitalCV', action: 'Save a draft',
    steps: [
      'React collects the edits and sends them when you save.',
      'Express checks the content and the draft revision.',
      'Turso saves the draft and keeps the published version intact.'
    ]
  },
  salud: {
    name: 'Healthcare', action: 'Book an appointment',
    steps: [
      'An ASP.NET form shows the available time slots.',
      'The .NET application checks the time and requests a booking.',
      'Oracle books the slot if it is still open, preventing double bookings.'
    ]
  },
  android: {
    name: 'Android', action: 'Registro Bebé · Log a feeding',
    steps: [
      'The caregiver enters the time and amount in Jetpack Compose.',
      'Kotlin processes the amount and time to create the entry.',
      'SQLite saves the feeding on the phone, even offline.'
    ]
  }
};

export const englishArchitectures = architectures.map(design => {
  const { name, action, steps } = descriptions[design.id];
  const labels = { Interfaz: 'Interface', API: 'API', Datos: 'Data', Lógica: 'Logic' };
  return { ...design, name, action, layers: design.layers.map((layer, i) => ({
    ...layer, label: labels[layer.label], detail: steps[i]
  })) };
});
