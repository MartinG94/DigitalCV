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
  return name.trim().replace(/\s+/g, ' ').toLowerCase().normalize('NFD').replace(/[\u0301\u0308]/g, '').normalize('NFC');
}

export const subjectLabels = {
  approved: 'Aprobada',
  regularized: 'Regularizada',
  pending: 'Pendiente de cursar'
};

// Mantener las dos listas excluyentes. El estado pendiente se deduce del programa.
export function setSubjectStatus(plan, name, status) {
  const key = subjectKey(name);
  const matches = subject => subjectKey(subject.name) === key;
  const approvals = plan.approvedSubjects;
  const regularized = (plan.regularizedSubjects ?? []).filter(value => subjectKey(value) !== key);
  return {
    approvedSubjects: status === 'approved'
      ? (approvals.some(matches) ? approvals : [...approvals, { name }])
      : approvals.filter(subject => !matches(subject)),
    regularizedSubjects: status === 'regularized' ? [...regularized, name] : regularized
  };
}

export function curriculumProgress({ curriculum, approvedSubjects, regularizedSubjects }) {
  const approvals = new Map(approvedSubjects.map(subject => [subjectKey(subject.name), subject]));
  const regularized = new Set(regularizedSubjects);
  const counts = { approved: approvals.size, regularized: regularized.size, pending: 0 };
  const years = curriculum.years.map(({ subjects, electiveHours }) => ({
    electiveHours,
    subjects: subjects.map(name => {
      const key = subjectKey(name);
      const approval = approvals.get(key);
      if (approval) {
        approvals.delete(key);
        return { name, status: 'approved', approvedAt: approval.approvedAt };
      }
      if (regularized.has(name)) return { name, status: 'regularized' };
      counts.pending++;
      return { name, status: 'pending' };
    })
  }));
  const additional = Array.from(approvals.values(), subject => ({ ...subject, status: 'approved' }));
  return { years, additional, counts };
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

  const regularizedSubjects = [];
  if (plan?.regularizedSubjects !== undefined) {
    if (!Array.isArray(plan.regularizedSubjects)) {
      errors.regularizedSubjects = 'Las materias regularizadas deben ser una lista.';
    } else {
      const catalog = new Map(curriculum?.years.flatMap(year => year.subjects.map(name => [subjectKey(name), name])));
      plan.regularizedSubjects.forEach((name, index) => {
        const key = typeof name === 'string' ? subjectKey(name) : '';
        if (!catalog.has(key)) {
          errors[`regularizedSubjects.${index}`] = 'Elegí una materia del programa seleccionado.';
        } else if (names.has(key)) {
          errors[`regularizedSubjects.${index}`] = 'Una materia solo puede tener un estado.';
        } else {
          names.add(key);
          regularizedSubjects.push(catalog.get(key));
        }
      });
    }
  }

  if (known && subjects.length > total) {
    errors.totalSubjects = 'Hay más materias aprobadas que materias en el plan.';
  } else if (known && names.size > total) {
    errors.totalSubjects = 'Las materias aprobadas y regularizadas superan el total del plan.';
  }

  return {
    errors,
    curriculum,
    totalSubjects: known ? total : null,
    approvedSubjects: subjects,
    // En fichas anteriores solo se conocían las aprobadas. Ausencia de datos
    // sobre regularidad y una lista confirmada sin regularizadas son casos distintos.
    tracksRegularity: Array.isArray(plan?.regularizedSubjects),
    regularizedSubjects,
    percentage: known && subjects.length <= total ? (subjects.length * 100) / total : null
  };
}
