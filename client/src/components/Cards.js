import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { poster } from '../scene/plateArt.js';
import { h, SkillBadge } from './ui.js';
import { trackEvent } from '../services/trackingService.js';
import { analyzeStudyPlan } from '../../../shared/studyPlan.mjs';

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
  const recentFirst = [...subjects].sort((a, b) => b.approvedAt.localeCompare(a.approvedAt));
  return h('details', { className: 'study-subjects' },
    h('summary', null, 'Materias y fechas de aprobación'),
    h('ul', null, ...recentFirst.map(({ name, approvedAt }) =>
      h('li', { key: name },
        h('span', null, name),
        h('time', { dateTime: approvedAt }, approvedAt.split('-').reverse().join('/'))
      )
    ))
  );
}

export function EducationCard({ item }) {
  const plan = item.studyPlan && analyzeStudyPlan(item.studyPlan);
  return h(
    'article',
    { className: 'education-card' },
    item.period && h('div', { className: 'card-meta' }, item.period),
    h('h3', null, item.degree),
    h('p', { className: 'muted' }, [item.institution, item.location].filter(Boolean).join(' · ')),
    item.details && h('p', null, item.details),
    plan && (plan.totalSubjects || plan.approvedSubjects.length > 0) && h('div', { className: 'study-overview' },
      h(StudyProgress, { plan, degree: item.degree }),
      plan.approvedSubjects.length > 0 && h(ApprovedSubjects, { subjects: plan.approvedSubjects })
    )
  );
}

function ProjectArtwork({ project, profile, index }) {
  const [imageFailed, setImageFailed] = React.useState(false);
  if (project.image && !imageFailed) {
    return h('img', { src: project.image, alt: `Vista de ${project.name}`, loading: 'lazy',
      width: 900, height: 540, onError: () => setImageFailed(true) });
  }

  if (/^digital\s?cv$/i.test(project.name)) {
    return h('div', { className: 'mini-site', 'aria-hidden': true },
      h('div', { className: 'mini-bar' }, h('i'), h('i'), h('i')),
      h('div', { className: 'mini-body' },
        h('div', null, h('strong', null, profile.name, h('span', null, '.')), h('p', null, profile.role), h('i')),
        h('img', { src: poster, alt: '', loading: 'lazy', width: 640, height: 560 })
      )
    );
  }
  return h('svg', { viewBox: '0 0 500 220', 'aria-hidden': true, className: 'work-lines', fill: 'none', stroke: 'currentColor' },
    ...Array.from({ length: 34 }, (_, i) => h('rect', {
      key: i, x: 74 + i * 5.5, y: 28, width: 164, height: 164, rx: index % 2 ? 30 : 81,
      transform: `rotate(${i * 2.8} ${156 + i * 5.5} 110)`, opacity: 0.3 + i / 55
    }))
  );
}

export function ProjectCard({ project, index, profile }) {
  const links = [
    [project.githubUrl, 'GitHub', 'github'],
    [project.demoUrl, 'Ver demo', 'project-demo']
  ].filter(([url]) => url);

  return h('article', { className: 'work-item' },
    h('div', { className: 'work-visual' }, h(ProjectArtwork, { key: project.image, project, profile, index })),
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
