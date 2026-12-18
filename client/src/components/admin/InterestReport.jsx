import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChartNoAxesCombined, ChevronDown, CodeXml, FolderOpen, Play, RefreshCw, Users } from 'lucide-react';
import { getStatsSummary } from '../../services/adminService.js';
import { LoadingState, StatusMessage } from '../ui.js';
import { TrafficDetails } from './TrafficDetails.jsx';
import './interest.css';

const groups = [
  { key: 'projects', metric: 'projectActions', title: 'Proyectos', label: 'Acciones en proyectos',
    icon: FolderOpen, hint: 'Ordenados por acciones. Las vistas se cuentan aparte.',
    empty: 'Acá vas a ver qué fichas recibieron vistas o acciones.' },
  { key: 'videos', metric: 'videoPlays', title: 'Videos', label: 'Reproducciones',
    icon: Play, hint: 'Inicios en el visor y porcentaje medio visto.',
    empty: 'Aparecerán cuando alguien reproduzca un video en el visor.' },
  { key: 'skills', metric: 'skillOpens', title: 'Habilidades', label: 'Consultas de habilidades',
    icon: CodeXml, hint: 'Aperturas directas y desde habilidades relacionadas.',
    empty: 'Aparecerán cuando alguien abra el detalle de una habilidad.' }
];
const cards = [{ key: 'visits', icon: Users, label: 'Visitas', metric: 'totalVisits' }, ...groups];
const periods = [7, 30, 90, 0];
const number = value => value.toLocaleString('es-AR');

function Totals({ summary }) {
  return (
    <div className="interest-totals">
      {cards.map(({ key, icon: Icon, label, metric }) => {
        const previous = summary.previous?.[metric];
        const delta = summary[metric] - previous;
        return (
          <article key={key} className={'admin-panel interest-' + key}>
            <h2><Icon size={18} aria-hidden="true" />{label}</h2>
            <strong>{number(summary[metric])}</strong>
            {previous !== undefined && <small>{delta > 0 && '+'}{number(delta)} vs. los {summary.days} días previos</small>}
          </article>
        );
      })}
    </div>
  );
}

function Breakdown({ group, item }) {
  const rows = group === 'projects' ? [
    ['Vistas de ficha', item.views], ['Reproducciones', item.videos], ['Casos abiertos', item.cases],
    ['Enlaces', item.links], ['Capturas ampliadas', item.images]
  ] : group === 'videos' ? [
    ['Promedio visto', item.average + ' %'], ['Vieron al menos el 90 %', item.watched90 + ' de ' + item.count]
  ] : [
    ['Desde el listado', item.count - item.related], ['Desde otra habilidad', item.related]
  ];
  return (
    <dl className="interest-breakdown">
      {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>
  );
}

function Ranking({ group, items, full, paused }) {
  const [expanded, setExpanded] = React.useState(false);
  const maximum = items[0]?.count || 1;
  const visible = full || expanded ? items : items.slice(0, 4);
  const { key, title, icon: Icon } = group;
  return (
    <article className={'admin-panel interest-ranking interest-' + key}>
      <h2><Icon size={20} aria-hidden="true" />{title}</h2>
      <p>{paused ? 'Medición pausada. La portada usa la lista clásica.' : group.hint}</p>
      {visible.length ? (
        <ol>
          {visible.map(item => (
            <li key={item.label}>
              <details>
                <summary>
                  <span>{item.label}</span>
                  <strong>{number(item.count)}</strong>
                  <ChevronDown size={16} aria-hidden="true" />
                  <span className="interest-bar" aria-hidden="true">
                    <span style={{ width: (100 * item.count / maximum) + '%' }} />
                  </span>
                  {key === 'videos' && <small>{item.average} % visto en promedio</small>}
                  {key === 'projects' && <small>{item.views === 1 ? '1 vista de ficha' : number(item.views) + ' vistas de ficha'}</small>}
                  {key === 'skills' && <small>{item.related ? number(item.related) + ' desde otras habilidades' : 'Solo desde el listado'}</small>}
                </summary>
                <Breakdown group={key} item={item} />
              </details>
            </li>
          ))}
        </ol>
      ) : <div className="interest-empty">{paused
        ? 'Para medir nuevas consultas, activá «Habilidades interactivas» en Resumen y publicá el cambio.'
        : group.empty}</div>}
      {!full && items.length > 4 && (
        <button type="button" className="interest-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Ver menos' : 'Ver más (' + (items.length - 4) + ')'}
        </button>
      )}
    </article>
  );
}

function Contacts({ summary }) {
  const values = [
    ['Clics totales', summary.totalClicks], ['Correo', summary.emailClicks], ['LinkedIn', summary.linkedinClicks],
    ['GitHub del perfil', summary.githubProfileClicks], ['Descargas del CV', summary.cvClicks]
  ];
  return (
    <dl className="admin-panel interest-contacts">
      {values.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{number(value)}</dd></div>)}
    </dl>
  );
}

export function InterestReport({ full = false }) {
  const [params, setParams] = useSearchParams();
  const selected = Number(params.get('dias') ?? 30);
  const days = periods.includes(selected) ? selected : 30;
  const [version, refresh] = React.useReducer(n => n + 1, 0);
  const [state, setState] = React.useState({ loading: true });
  React.useEffect(() => {
    let active = true;
    setState({ loading: true });
    getStatsSummary(days, full)
      .then(summary => { if (active) setState({ summary }); })
      .catch(error => { if (active) setState({ error: error.message }); });
    return () => { active = false; };
  }, [days, version, full]);

  const { summary, error, loading } = state;
  return (
    <section className="interest-report" aria-label="Interés en el portfolio">
      <div className="admin-page-title">
        <div>
          <h1>{full ? 'Estadísticas' : 'Resumen general'}</h1>
          <p>{summary?.lastVisit
            ? 'Última visita del período · ' + new Date(summary.lastVisit).toLocaleString('es-AR', {
              dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Argentina/Cordoba'
            })
            : 'Actividad del portfolio público'}</p>
        </div>
        <div className="interest-period">
          <label>Período
            <select value={days} onChange={event => setParams({ dias: event.target.value }, { replace: true })}>
              {periods.map(n => <option key={n} value={n}>{n ? 'Últimos ' + n + ' días' : 'Todo el historial'}</option>)}
            </select>
          </label>
          <button type="button" className="btn btn-outline" onClick={refresh} disabled={loading}
            aria-label="Actualizar estadísticas" title="Actualizar estadísticas"><RefreshCw size={18} aria-hidden="true" /></button>
        </div>
      </div>
      {loading && <LoadingState title="Cargando estadísticas" message="Consultando la actividad del portfolio." />}
      <StatusMessage tone="danger">{error}</StatusMessage>
      {summary && (
        <>
          <Totals summary={summary} />
          {summary.truncated && <p className="interest-note">El historial conserva los 3000 eventos más recientes, desde el {new Date(summary.oldest).toLocaleDateString('es-AR')}. Los períodos anteriores pueden estar incompletos.</p>}
          <div className="interest-heading">
            <div>
              <h2>Interés por contenido</h2>
              <p>Elegí un elemento para ver el detalle.</p>
            </div>
            {!full && <Link className="btn btn-outline" to={'/admin/stats?dias=' + days}>
              <ChartNoAxesCombined size={17} aria-hidden="true" />Ver estadísticas
            </Link>}
          </div>
          <div className="interest-rankings">
            {groups.map(group => <Ranking key={group.key} group={group} items={summary[group.key]} full={full}
              paused={group.key === 'skills' && summary.interactiveSkills === false} />)}
          </div>
          <Contacts summary={summary} />
          {full && <TrafficDetails summary={summary} />}
          <details className="interest-help">
            <summary>Cómo se calculan las métricas</summary>
            <p>Cada carga del portfolio cuenta como una visita. Cada ficha suma una vista por carga si se ve al menos un cuarto durante 0,7 segundos. Los clics en enlaces, aperturas de casos o capturas y reproducciones suman acciones.</p>
            <p>Una reproducción comienza al iniciar el video en el visor. Las vistas previas automáticas quedan fuera. El promedio usa los tramos reproducidos, sin contar dos veces las repeticiones ni sumar los saltos.</p>
            <p>Las habilidades cuentan cada apertura de su detalle. Los datos se agrupan por nombre. El panel y la vista previa privada quedan excluidos.</p>
            <p>Los días siguen la hora de Argentina e incluyen hoy. La comparación usa los días inmediatamente anteriores cuando hay registros disponibles. Las métricas nuevas solo incluyen actividad desde su implementación.</p>
          </details>
        </>
      )}
    </section>
  );
}
