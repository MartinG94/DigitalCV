import { findCurriculum } from './curricula.mjs';

// Las aprobaciones son fechas de calendario. El editor y la API usan el mismo día
// aunque el servidor se ejecute con otra zona horaria.
const calendar = new Intl.DateTimeFormat('es-AR', {
  timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function todayInArgentina(now = new Date()) {
  const { year, month, day } = Object.fromEntries(calendar.formatToParts(now).map(part => [part.type, part.value]));
  return `${year}-${month}-${day}`;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function subjectKey(name) {
  // Equiparar acentos y mayúsculas sin confundir la eñe con la ene.
  return name.toLowerCase().normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC');
}

export function analyzeStudyPlan(plan, today = todayInArgentina()) {
  const errors = {};
  const curriculum = findCurriculum(plan?.curriculum);
  if (plan?.curriculum != null && plan.curriculum !== '' && !curriculum) {
    errors.curriculum = 'Seleccioná un plan de estudios disponible.';
  }
  const total = plan?.totalSubjects ?? null;
  const known = Number.isSafeInteger(total) && total > 0;
  if (total !== null && !known) {
    errors.totalSubjects = 'Ingresá un número entero mayor que cero o dejá el total en blanco.';
  }

  const subjects = [];
  const names = new Set();
  if (!Array.isArray(plan?.approvedSubjects)) {
    errors.approvedSubjects = 'El plan debe incluir una lista de materias aprobadas.';
  } else {
    plan.approvedSubjects.forEach((subject, index) => {
      const path = `approvedSubjects.${index}`;
      const name = typeof subject?.name === 'string' ? subject.name.trim().replace(/\s+/g, ' ').normalize('NFC') : '';
      const key = subjectKey(name);
      const approvedAt = subject?.approvedAt;
      if (!name) {
        errors[`${path}.name`] = 'Ingresá el nombre de la materia.';
      } else if (names.has(key)) {
        errors[`${path}.name`] = 'Esta materia ya figura en la carrera.';
      }
      // Se omite la fecha cuando se desconoce. Una fecha enviada debe ser válida.
      if (approvedAt !== undefined) {
        if (!validDate(approvedAt)) {
          errors[`${path}.approvedAt`] = 'Ingresá una fecha de aprobación válida.';
        } else if (approvedAt > today) {
          errors[`${path}.approvedAt`] = 'La fecha de aprobación no puede ser futura.';
        }
      }
      if (!errors[`${path}.name`] && !errors[`${path}.approvedAt`]) {
        names.add(key);
        subjects.push(approvedAt ? { name, approvedAt } : { name });
      }
    });
  }

  if (known && subjects.length > total) {
    errors.totalSubjects = 'Hay más materias aprobadas que materias en el plan.';
  }

  return {
    errors,
    curriculum,
    totalSubjects: known ? total : null,
    approvedSubjects: subjects,
    percentage: known && subjects.length <= total ? (subjects.length * 100) / total : null
  };
}
