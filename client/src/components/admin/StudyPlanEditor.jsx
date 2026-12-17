import React from 'react';
import {
  analyzeStudyPlan, curriculumProgress, setSubjectStatus, subjectKey, subjectLabels, todayInArgentina
} from '../../../../shared/studyPlan.mjs';
import { curricula } from '../../../../shared/curricula.mjs';
import { StudyProgress } from '../Cards.js';

export function emptyStudyPlan() {
  return { totalSubjects: null, approvedSubjects: [] };
}

function PlanField({ id, label, error, hint, ...input }) {
  const description = error || hint;
  return (
    <div className={`form-label${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input {...input} id={id} className="form-control" aria-invalid={Boolean(error)}
        aria-describedby={description ? `${id}-info` : undefined} />
      {description && <small id={`${id}-info`} className={error ? 'field-error' : 'field-help'}>{description}</small>}
    </div>
  );
}

function StatusEditor({ plan, progress, update }) {
  const { years } = curriculumProgress(progress);

  function changeStatus(subject, next) {
    if (subject.approvedAt && next !== 'approved' &&
      !window.confirm(`¿Cambiar el estado de ${subject.name}? Se quitará su fecha de aprobación.`)) return;
    update(setSubjectStatus(plan, subject.name, next));
  }

  return (
    <details className="status-editor">
      <summary>Estado de las materias del plan</summary>
      <p className="muted">Solo las aprobadas suman al avance. Podés completar sus fechas en Editar materias.</p>
      {years.map(({ subjects }, index) => (
        <details key={index}>
          <summary>{index + 1}.º año</summary>
          {subjects.map(subject => (
            <label className="status-field" key={subject.name} data-study-status={subject.status}>
              <span>{subject.name}</span>
              <select className="form-select" value={subject.status}
                onChange={event => changeStatus(subject, event.target.value)}>
                {Object.entries(subjectLabels).map(([status, label]) => (
                  <option key={status} value={status}>{label}</option>
                ))}
              </select>
            </label>
          ))}
        </details>
      ))}
    </details>
  );
}

export function StudyPlanEditor({ item, index, errors, onChange }) {
  const id = React.useId();
  const addButton = React.useRef(null);
  const list = React.useRef(null);
  React.useLayoutEffect(() => {
    if (list.current && Object.keys(errors).some(key => key.startsWith(`${index}.studyPlan.approvedSubjects.`))) {
      list.current.open = true;
    }
  }, [errors, index]);
  const plan = item.studyPlan;
  const update = changes => onChange({ ...item, studyPlan: { ...plan, ...changes } });

  if (!plan) {
    return (
      <button type="button" className="btn btn-outline btn-small add-plan"
        onClick={() => {
          update(emptyStudyPlan());
          requestAnimationFrame(() => document.getElementById(`${id}-total`)?.focus());
        }}>Agregar plan de estudios</button>
    );
  }

  const today = todayInArgentina();
  const progress = analyzeStudyPlan(plan, today);
  const subjects = Array.isArray(plan.approvedSubjects) ? plan.approvedSubjects : [];
  const errorFor = (path, entered) => entered ? progress.errors[path] : errors[`${index}.studyPlan.${path}`];

  function changeProgram(curriculum) {
    if (plan.regularizedSubjects?.length &&
      !window.confirm('¿Cambiar de programa? Se quitarán las regularizaciones y se conservarán las aprobaciones.')) return;
    update({ curriculum, regularizedSubjects: curriculum ? [] : undefined });
  }

  function removePlan() {
    if ((subjects.length || plan.totalSubjects != null || plan.curriculum) &&
      !window.confirm('¿Quitar el plan y todas sus materias? Se conservarán los datos generales de esta formación.')) return;
    const { studyPlan, ...education } = item;
    onChange(education);
  }

  function changeSubject(position, changes) {
    update({ approvedSubjects: subjects.map((row, i) => i === position ? { ...row, ...changes } : row) });
  }

  function addSubject() {
    update({ approvedSubjects: [...subjects, { name: '' }] });
    requestAnimationFrame(() => {
      if (list.current) list.current.open = true;
      document.getElementById(`${id}-name-${subjects.length}`)?.focus();
    });
  }

  function removeSubject(position) {
    const { name, approvedAt } = subjects[position];
    if ((name || approvedAt) && !window.confirm(`¿Quitar ${name.trim() || 'esta materia'} de la carrera?`)) return;
    update({ approvedSubjects: subjects.filter((_, i) => i !== position) });
    addButton.current?.focus();
  }

  return (
    <section className="study-editor" aria-labelledby={`${id}-title`}>
      <div className="study-heading">
        <h3 id={`${id}-title`}>Plan de estudios</h3>
        <button type="button" className="btn btn-outline btn-small" onClick={removePlan}>Quitar plan</button>
      </div>
      <label className="form-label">
        Programa para mostrar en el portfolio
        <select className="form-control" value={plan.curriculum || ''}
          onChange={event => changeProgram(event.target.value)}>
          <option value="">Solo avance y materias aprobadas</option>
          {curricula.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
        <small className="field-help">El programa sugiere nombres al cargar materias. El total depende de tu plan y tus electivas.</small>
      </label>
      {progress.curriculum && (
        <datalist id={`${id}-courses`}>
          {progress.curriculum.years.flatMap(year => year.subjects).map(name => <option key={name} value={name} />)}
        </datalist>
      )}
      <div className="study-plan-summary">
        <PlanField id={`${id}-total`} label="Total de materias del plan" type="number"
          min="1" step="1" inputMode="numeric" placeholder="Sin definir" value={plan.totalSubjects ?? ''}
          onChange={event => update({ totalSubjects: event.target.value === '' ? null : Number(event.target.value) })}
          error={progress.errors.totalSubjects}
          hint={plan.totalSubjects == null ? 'Completá el total para mostrar el porcentaje.' : ''} />
        <div role="status">
          <StudyProgress plan={progress} degree={item.degree} />
        </div>
      </div>
      {progress.curriculum && <StatusEditor plan={plan} progress={progress} update={update} />}
      <div className="study-heading">
        <h4>Materias aprobadas</h4>
        <button type="button" ref={addButton} className="btn btn-secondary btn-small" onClick={addSubject}>
          Agregar materia
        </button>
      </div>
      {subjects.length === 0 ? <p className="muted">Todavía no cargaste materias en esta carrera.</p> : (
        <details ref={list}>
          <summary>Editar materias ({subjects.length})</summary>
          {subjects.map((subject, position) => {
            const path = `approvedSubjects.${position}`;
            return (
              <fieldset key={position} className="study-row">
                <legend className="visually-hidden">Materia {position + 1}</legend>
                <PlanField id={`${id}-name-${position}`} label="Nombre de la materia" type="text"
                  list={progress.curriculum ? `${id}-courses` : undefined}
                  required value={subject.name} placeholder="Ej. Análisis Matemático I"
                  onChange={event => changeSubject(position, { name: event.target.value })}
                  error={plan.regularizedSubjects?.some(name => subjectKey(name) === subjectKey(subject.name))
                    ? 'Ya está regularizada. Cambiá su estado en el programa para aprobarla.'
                    : errorFor(`${path}.name`, subject.name)} />
                <PlanField id={`${id}-date-${position}`} label="Fecha de aprobación (opcional)" type="date"
                  max={today} value={subject.approvedAt ?? ''}
                  onChange={({ target }) => changeSubject(position, {
                    approvedAt: target.validity.badInput ? '' : target.value || undefined
                  })}
                  error={errorFor(`${path}.approvedAt`, subject.approvedAt)} />
                <button type="button" className="btn btn-small btn-danger-ghost"
                  aria-label={`Quitar ${subject.name || 'materia ' + (position + 1)}`}
                  onClick={() => removeSubject(position)}>Quitar</button>
              </fieldset>
            );
          }).reverse()}
        </details>
      )}
    </section>
  );
}
