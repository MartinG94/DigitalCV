import { useLanguage } from '../context/Language.js';
import { ArrowUpRight } from 'lucide-react';
import { ImagePreview } from './ImagePreview.js';
import { CaseStudy } from './CaseStudy.js';
import { isMediaUrl } from '../../../shared/media.mjs';
import { h, SkillBadge } from './ui.js';
import { trackEvent } from '../services/trackingService.js';
import { publicEducation } from '../../../shared/publicEducation.mjs';
import { isCertificateId } from '../../../shared/pdf.mjs';

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function Tags({ items }) {
  const list = ensureArray(items);
  return list.length > 0 && h('div', { className: 'tag-list' }, ...list.map((skill, i) => h(SkillBadge, { key: i, skill })));
}

export function ExperienceCard({ item, current, id }) {
  return h('article', { className: current ? 'job job-current' : 'job', id, tabIndex: -1 },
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

export function EducationCard({ item: entry }) {
  const item = publicEducation(entry);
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
    item.details && h('p', null, item.details)
  );
}

export function ProjectCard({ project, columns, id }) {
  const { t } = useLanguage();
  const links = [
    [project.githubUrl, 'GitHub', 'github'],
    [project.demoUrl, t('Ver demo', 'View demo'), 'project-demo']
  ].filter(([url]) => url);

  return h('article', { className: columns === 2 ? 'work-item work-item-wide' : 'work-item', id, tabIndex: -1 },
    h(ImagePreview, { key: `${project.video}|${project.image}|${project.secondaryImage}`, title: project.name,
      video: project.video, sources: [project.image, project.secondaryImage] }),
    h('div', { className: 'work-copy' },
      project.status && h('span', { className: 'work-status' }, project.status),
      h('h3', null, project.name),
      project.description && h('p', null, project.description),
      h(Tags, { items: project.technologies }),
      (project.caseStudy || links.length > 0) && h('div', { className: 'work-links' },
        project.caseStudy && h(CaseStudy, { name: project.name, study: project.caseStudy }),
        ...links.map(([href, label, target]) =>
          h('a', {
            key: target, href, className: 'social-link', target: '_blank', rel: 'noopener noreferrer',
            'aria-label': `${label} · ${project.name}`,
            onClick: () => trackEvent({ type: 'click', target, label: `project:${project.name}` })
          }, label, h(ArrowUpRight, { size: 17 }))
        )
      )
    )
  );
}

export function AchievementCard({ item, certificates, children }) {
  const { t } = useLanguage();
  const { certificateId } = item;
  const path = isCertificateId(certificateId) && `/api/certificates/${certificateId}`;
  const file = path && (certificates ? certificates.get(certificateId) : {
    pdf: path, image: `${path}/preview.webp`
  });
  return h('article', { className: 'milestone' },
    children,
    h('div', null,
      h('h3', null, item.title),
      h('p', { className: 'muted' }, [item.issuer, item.date].filter(Boolean).join(' · ')),
      file ? h('div', { className: 'diploma-content' },
        h('div', null,
          item.description && h('p', null, item.description),
          h('a', {
            className: 'social-link certificate-link', href: file.pdf, target: '_blank', rel: 'noopener noreferrer',
            'aria-label': t(`Ver diploma (PDF) de ${item.title} en otra pestaña`, `Open ${item.title} diploma in a new tab (PDF in Spanish)`)
          }, t('Ver diploma (PDF)', 'View diploma (PDF in Spanish)'), h(ArrowUpRight, { size: 17, 'aria-hidden': true }))
        ),
        h(ImagePreview, { key: file.image, title: item.title, sources: [file.image], diploma: true })
      ) : item.description && h('p', null, item.description)
    )
  );
}
