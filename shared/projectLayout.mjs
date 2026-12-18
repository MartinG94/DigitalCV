export const columnOptions = [1, 2];

// Las publicaciones anteriores destacaban la primera tarjeta por posición.
export function projectColumns(project, index) {
  if (columnOptions.includes(project.columns)) return project.columns;
  return index === 0 ? 2 : 1;
}

// Fijar el ancho antes de mover o eliminar elementos, sin modificar la publicación.
export function editableProjects(projects) {
  return projects.map((project, index) => ({ ...project, columns: projectColumns(project, index) }));
}
