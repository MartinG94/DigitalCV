export const caseFields = {
  problem: 'Problema',
  analysis: 'Análisis',
  solution: 'Solución',
  result: 'Resultado',
  validation: 'Validación'
};

export const caseTextLimit = 500;
export const stepLimit = 36;

export function caseErrors(study) {
  if (study === undefined) return {};
  if (!study || typeof study !== 'object' || Array.isArray(study)) {
    return { caseStudy: 'El caso de estudio debe ser un objeto.' };
  }

  const errors = {};
  for (const [key, label] of Object.entries(caseFields)) {
    const text = study[key];
    const optional = key === 'analysis' || key === 'validation';
    if (optional && text === undefined) continue;
    if (typeof text !== 'string' || text.length > caseTextLimit) {
      errors[key] = `Usá texto de hasta ${caseTextLimit} caracteres.`;
    } else if (!optional && !text.trim()) {
      errors[key] = `Completá el campo «${label}».`;
    }
  }
  const { flow } = study;
  const validStep = step => typeof step === 'string' && step.trim() && step.length <= stepLimit;
  if (flow !== undefined && (!Array.isArray(flow) || ![0, 3].includes(flow.length) || !flow.every(validStep))) {
    errors.flow = `Indicá tres pasos de hasta ${stepLimit} caracteres cada uno o dejá el recorrido vacío.`;
  }
  if (Object.keys(study).some(key => key !== 'flow' && !Object.hasOwn(caseFields, key))) {
    errors.caseStudy = 'El caso de estudio contiene campos desconocidos.';
  }
  return errors;
}
