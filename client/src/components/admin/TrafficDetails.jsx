import React from 'react';

const names = {
  home: 'Portada', inicio: 'Inicio', lab: 'Laboratorio', experiencia: 'Experiencia', 'sobre-mi': 'Sobre mí', proyectos: 'Proyectos',
  habilidades: 'Habilidades', formacion: 'Formación', logros: 'Logros', contacto: 'Contacto',
  'project-case': 'Caso de estudio', 'project-demo': 'Demo', 'project-image': 'Captura',
  'project-skill': 'Enlace a proyecto', 'skill-related': 'Habilidad relacionada', 'skill-open': 'Habilidad',
  'cv-download': 'Descarga del CV', github: 'GitHub', linkedin: 'LinkedIn', nav: 'Navegación', email: 'Correo',
  contact: 'Contacto', projects: 'Proyectos', profile: 'Perfil'
};
const display = key => Object.hasOwn(names, key) ? names[key] : key;
const dateFormat = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Argentina/Cordoba'
});

function eventText(event) {
  if (event.section === 'lab' && event.type === 'page_view' && /^\/(?:en\/)?lab(?:\/|$)/.test(event.path)) return ['Laboratorio', event.label];
  if (event.type === 'video_play') return ['Video', event.label.slice(8) + ' · ' + event.progress + ' % visto'];
  if (event.type === 'project_view') return ['Vista de ficha', event.label.slice(8)];
  if (event.type === 'page_view') return [event.section && event.section !== 'home' ? 'Sección' : 'Visita', display(event.section) || 'Portada'];
  return [display(event.target) || 'Clic', event.label?.replace(/^(project|skill):/, '') || display(event.section) || '—'];
}

function Counts({ title, items }) {
  return (
    <article className="admin-panel">
      <h2>{title}</h2>
      {items.length ? <dl className="interest-breakdown">
        {items.map(({ label, count }) => <div key={label}><dt>{display(label)}</dt><dd>{count}</dd></div>)}
      </dl> : <p>Sin registros en este período.</p>}
    </article>
  );
}

export function TrafficDetails({ summary }) {
  const { visitsByDay, topSections, topClickedItems, scroll, recentEvents } = summary;
  const depth = scroll.measured ? [25, 50, 75, 100].map(step => ({
    label: step === 100 ? 'Llegaron al final' : 'Al menos el ' + step + ' %', count: scroll[step] + ' de ' + scroll.measured
  })) : [];
  return (
    <>
      <div className="interest-heading">
        <div><h2>Recorrido del portfolio</h2>
          <p>El desplazamiento incluye solo las visitas con medición de avance.</p></div>
      </div>
      <div className="interest-rankings">
        <Counts title="Secciones vistas" items={topSections} />
        <Counts title="Desplazamiento" items={depth} />
        <Counts title="Clics por destino" items={topClickedItems} />
      </div>
      <div className="admin-panel interest-traffic">
        <details>
          <summary>{summary.days ? 'Visitas por día' : 'Últimos 14 días con visitas'}</summary>
          {summary.totalVisits ? <ol>
            {visitsByDay.map(({ label, count }) => <li key={label}>
              <time dateTime={label}>{label.split('-').reverse().join('/')}</time><strong>{count}</strong>
            </li>)}
          </ol> : <p>Sin visitas en este período.</p>}
        </details>
        <h2>Actividad reciente</h2>
        {recentEvents.length ? <ul>
          {recentEvents.map(event => {
            const [action, detail] = eventText(event);
            return <li key={event.id}><strong>{action}</strong><span>{detail}</span>
              <time dateTime={event.createdAt}>{dateFormat.format(new Date(event.createdAt))}</time></li>;
          })}
        </ul> : <p>Todavía no hay actividad en este período.</p>}
      </div>
    </>
  );
}
