// El detalle libre de las carreras con plan también puede mencionar materias.
// La API y la vista previa deben mostrar la misma ficha sin modificar el borrador.
export function publicEducation(item) {
  if (!item?.studyPlan) return item;
  const { studyPlan, details, ...summary } = item;
  return summary;
}
