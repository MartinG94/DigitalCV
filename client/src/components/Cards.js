import { ArrowUpRight, BookOpen, CheckCircle2, CircleDashed, Clock3 } from 'lucide-react';
import { ImagePreview } from './ImagePreview.js';
import { isMediaUrl } from '../../../shared/media.mjs';
import { h, SkillBadge } from './ui.js';
import { trackEvent } from '../services/trackingService.js';
import { analyzeStudyPlan, curriculumProgress, subjectLabels } from '../../../shared/studyPlan.mjs';

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function Tags({ items }) {
  const list = ensureArray(items);
  return list.length > 0 && h('div', { className: 'tag-list' }, ...list.map((skill, i) => h(SkillBadge, { key: i, skill })));
}

export function ExperienceCard({ item }) {
  return h('article', { className: 'job' },
    h('div', { className: 'job-period' }, item.period),
    h('div', null,
      h('h3', null, item.position),
      h('p', { className: 'muted' }, [item.company, item.location].filter(Boolean).join(' · ')),
      item.summary && h('p', null, item.summary),
      ensureArray(item.responsibilities).length > 0 && h('ul', null,
        ...item.responsibilities.map((task, i) => h('li', { key: i }, task))),
      h(Tags, { items: item.technologies })
    )
  );
}

const percentageFormat = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

export function StudyProgress({ plan, degree }) {
  const { approvedSubjects, totalSubjects, percentage } = plan;
  const count = approvedSubjects.length;
  const amount = percentage === null ? count : `${count} de ${totalSubjects}`;
  const singular = percentage === null ? count === 1 : totalSubjects === 1;
  const label = `${amount} ${singular ? 'materia aprobada' : 'materias aprobadas'}`;
  const percent = percentage === null ? '' : `${percentageFormat.format(percentage)} %`;
  return h('div', { className: 'study-progress' },
    h('div', { className: 'study-metrics' },
      h('strong', null, label),
      percent && h('span', null, percent)
    ),
    percent && h('progress', {
      max: totalSubjects, value: count,
      'aria-label': degree ? `Avance de ${degree}` : 'Avance de la carrera',
      'aria-valuetext': `${label}, ${percent}`
    })
  );
}

function ApprovedSubjects({ subjects }) {
  const recentFirst = [...subjects].sort((a, b) => (b.approvedAt ?? '').localeCompare(a.approvedAt ?? ''));
  return h('details', { className: 'study-subjects' },
    h('summary', null, recentFirst[0]?.approvedAt ? 'Materias y fechas de aprobación' : 'Materias aprobadas'),
    h('ul', null, ...recentFirst.map(({ name, approvedAt }) =>
      h('li', { key: name },
        h('span', null, name),
        approvedAt && h('time', { dateTime: approvedAt }, approvedAt.split('-').reverse().join('/'))
      )
    ))
  );
}

const statusIcons = { approved: CheckCircle2, regularized: Clock3, pending: CircleDashed };
const pluralLabels = { approved: 'Aprobadas', regularized: 'Regularizadas', pending: 'Pendientes' };

function SubjectLegend({ counts }) {
  return h('ul', { className: 'subject-legend', 'aria-label': 'Estado de las materias' },
    ...Object.entries(counts).map(([status, count]) =>
      h('li', { key: status, 'data-study-status': status },
        h(statusIcons[status], { size: 16 }),
        h('strong', null, count),
        h('span', null, count === 1 ? subjectLabels[status] : pluralLabels[status])
      )
    )
  );
}

function CurriculumSubject({ name, status, approvedAt }) {
  return h('li', { 'data-study-status': status },
    h('span', null, name),
    status && h(approvedAt ? 'time' : 'small', { dateTime: approvedAt },
      h(statusIcons[status], { size: 15 }), subjectLabels[status],
      approvedAt && ` · ${approvedAt.split('-').reverse().join('/')}`)
  );
}

function Curriculum({ plan }) {
  const { years, additional, counts } = curriculumProgress(plan);
  const { curriculum } = plan;
  const tracking = plan.tracksRegularity;
  return h('div', { className: 'curriculum' },
    tracking && h(SubjectLegend, { counts }),
    h('div', { className: 'curriculum-heading' },
      h('strong', null, h(BookOpen, { size: 18 }), curriculum.label),
      h('a', { href: curriculum.url, className: 'social-link', target: '_blank', rel: 'noopener noreferrer' },
        'Sitio oficial', h(ArrowUpRight, { size: 16 }))
    ),
    ...years.map(({ subjects, electiveHours }, index) => {
      const count = subjects.filter(subject => subject.status === 'approved').length;
      const label = tracking || counts.approved
        ? `${count} de ${subjects.length} aprobadas`
        : `${subjects.length} materias${electiveHours ? ' + electivas' : ''}`;
      return h('details', { className: 'study-subjects', key: index },
        h('summary', null, `${index + 1}.º año`,
          h('span', { className: count === subjects.length ? 'completed' : undefined }, label)),
        h('ul', null,
          ...subjects.map(subject => h(CurriculumSubject, {
            key: subject.name, ...subject, status: tracking || subject.status === 'approved' ? subject.status : undefined
          })),
          electiveHours && h('li', null, `Electivas · ${electiveHours} h`)
        )
      );
    }),
    additional.length > 0 && h('details', { className: 'study-subjects' },
      h('summary', null, 'Otras materias',
        h('span', null, additional.length === 1 ? '1 aprobada' : `${additional.length} aprobadas`)),
      h('ul', null, ...additional.map(subject =>
        h(CurriculumSubject, { key: subject.name, ...subject })))
    ),
    h('p', { className: 'muted' }, curriculum.requirement)
  );
}

export function EducationCard({ item }) {
  const plan = item.studyPlan && analyzeStudyPlan(item.studyPlan);
  return h(
    'article',
    { className: 'education-card' },
    item.period && h('div', { className: 'card-meta' }, item.period),
    h('h3', null, item.degree),
    h('p', { className: 'muted' },
      isMediaUrl(item.institutionUrl)
        ? h('a', { className: 'institution-link', href: item.institutionUrl, target: '_blank', rel: 'noopener noreferrer' },
          item.institution, h(ArrowUpRight, { size: 16 }))
        : item.institution,
      item.location && ` · ${item.location}`
    ),
    item.details && h('p', null, item.details),
    plan && (plan.curriculum || plan.totalSubjects || plan.approvedSubjects.length > 0) && h('div', { className: 'study-overview' },
      (plan.totalSubjects || plan.approvedSubjects.length > 0) && h(StudyProgress, { plan, degree: item.degree }),
      plan.approvedSubjects.length > 0 && (!plan.curriculum || plan.approvedSubjects.some(subject => subject.approvedAt)) &&
        h(ApprovedSubjects, { subjects: plan.approvedSubjects }),
      plan.curriculum && h(Curriculum, { plan })
    )
  );
}

export function ProjectCard({ project }) {
  const links = [
    [project.githubUrl, 'GitHub', 'github'],
    [project.demoUrl, 'Ver demo', 'project-demo']
  ].filter(([url]) => url);

  return h('article', { className: 'work-item' },
    h(ImagePreview, { key: `${project.image}|${project.secondaryImage}`, title: `vista de ${project.name}`,
      sources: [project.image, project.secondaryImage] }),
    h('div', { className: 'work-copy' },
      project.status && h('span', { className: 'work-status' }, project.status),
      h('h3', null, project.name),
      project.description && h('p', null, project.description),
      h(Tags, { items: project.technologies }),
      links.length > 0 && h('div', { className: 'work-links' }, ...links.map(([href, label, target]) =>
        h('a', {
          key: target, href, className: 'social-link', target: '_blank', rel: 'noopener noreferrer',
          'aria-label': `${label} · ${project.name}`,
          onClick: () => trackEvent({ type: 'click', target, label: `project:${project.name}` })
        }, label, h(ArrowUpRight, { size: 17 }))
      ))
    )
  );
}

export function AchievementCard({ item, children }) {
  return h('article', { className: 'milestone' },
    children,
    h('div', null,
      h('h3', null, item.title),
      h('p', { className: 'muted' }, [item.issuer, item.date].filter(Boolean).join(' · ')),
      item.description && h('p', null, item.description)
    )
  );
}
