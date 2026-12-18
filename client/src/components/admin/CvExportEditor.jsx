import React from 'react';
import { FileText, Upload, EyeOff } from 'lucide-react';
import { cvContacts, cvSections, displayProfile, exportOptions } from '../../../../shared/cvExport.mjs';

const modes = [
  ['auto', 'Generar desde el portfolio', FileText],
  ['manual', 'Subir un PDF', Upload],
  ['off', 'Sin descarga', EyeOff]
];

function Choices({ legend, labels, values, selected, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {Object.entries(labels).map(([key, name]) => (
        <label key={key}>
          <input type="checkbox" checked={selected.includes(key)}
            onChange={() => onChange(Object.keys(labels).filter(id =>
              id === key ? !selected.includes(id) : selected.includes(id)))} />
          <span>{name}{values && <small>{values[key] || 'Sin datos'}</small>}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function CvExportEditor({ data, onChange, error, children }) {
  const options = exportOptions(data.settings);
  const profile = displayProfile(data.profile, data.settings);
  const change = patch => onChange({ ...options, ...patch });
  return (
    <fieldset className="admin-fieldset admin-cv-section cv-export">
      <legend>Descarga del CV</legend>
      <div className="cv-modes">
        {modes.map(([value, label, Icon]) => (
          <label key={value}>
            <input type="radio" name="cv-mode" value={value} checked={options.mode === value}
              onChange={() => change({ mode: value })} />
            <Icon size={17} aria-hidden="true" />{label}
          </label>
        ))}
      </div>
      {options.mode === 'auto' && <>
        <p>CV breve en A4 con tu nombre y rol. Se actualiza al guardar el borrador. En <strong>Vista previa</strong> podés abrir el PDF antes de publicar.</p>
        <div className="cv-choices">
          <Choices legend="Secciones" labels={cvSections} selected={options.sections}
            onChange={sections => change({ sections })} />
          <Choices legend="Datos de contacto" labels={cvContacts} selected={options.contacts}
            values={{ ...profile.contact, location: profile.location }} onChange={contacts => change({ contacts })} />
        </div>
        <p className="field-help">El resumen prioriza una hoja. Usa la presentación breve, hasta tres responsabilidades por puesto, las tecnologías principales y hasta dos habilidades por categoría, los dos primeros proyectos y los títulos de los logros. Si hace falta, continúa en otra hoja.</p>
        <small className="field-help">Estas opciones solo afectan al PDF. Las materias, el avance académico, el teléfono y los adjuntos quedan fuera.</small>
      </>}
      {options.mode === 'manual' && children}
      {options.mode === 'off' && <p>Al publicar, se quitarán el enlace y la descarga del CV. Los diplomas seguirán disponibles.</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </fieldset>
  );
}
