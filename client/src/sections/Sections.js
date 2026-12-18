import { useLanguage } from '../context/Language.js';
import { ArrowDown, ArrowDownRight, ArrowUpRight, Award, BriefcaseBusiness, Download, Mail, MapPin } from 'lucide-react';
import { h, SkillBadge } from '../components/ui.js';
import { SkillExplorer } from '../components/SkillExplorer.js';
import { cardId } from '../components/skillLinks.js';
import { ExperienceCard, EducationCard, ProjectCard, AchievementCard } from '../components/Cards.js';
import { trackEvent } from '../services/trackingService.js';
import { projectColumns } from '../../../shared/projectLayout.mjs';

function socialLinks(contact) {
  return ['github', 'linkedin'].filter(key => contact[key]).map(key => {
    const label = key === 'github' ? 'GitHub' : 'LinkedIn';
    return h('a', {
      key, href: contact[key], target: '_blank', rel: 'noopener noreferrer', className: 'social-link',
      onClick: () => trackEvent({ type: 'click', target: key, label: `${label} profile` })
    }, label, h(ArrowUpRight, { size: 16 }));
  });
}

export function HeroSection({ profile, settings, currentJob, hasProjects, children }) {
  const { t } = useLanguage();
  const { contact } = profile;
  const canContact = contact.email || contact.linkedin || contact.github || contact.cvPdf;
  return h('section', { id: 'inicio', className: 'intro' },
    h('div', { className: 'wrap intro-layout' },
      h('div', { className: 'intro-copy' },
        settings.availability && h('p', { className: 'availability' }, settings.availability),
        currentJob && h('a', {
          className: 'current-job', href: '#experiencia',
          onClick: () => trackEvent({ type: 'click', target: 'nav', section: 'experiencia', label: 'Empleo actual' })
        },
        h(BriefcaseBusiness, { size: 17, 'aria-hidden': true }),
        h('span', null, currentJob.position, t(' en ', ' at '), h('strong', null, currentJob.company)),
        h(ArrowDownRight, { size: 17, 'aria-hidden': true })),
        h('h1', null, profile.name, h('span', { 'aria-hidden': true }, '.')),
        h('p', { className: 'specialty' }, profile.role),
        profile.headline && h('p', { className: 'intro-text' }, profile.headline),
        h('div', { className: 'intro-actions' },
          hasProjects && h('a', { className: 'portfolio-btn primary', href: '#proyectos',
            onClick: () => trackEvent({ type: 'click', target: 'projects', label: 'Hero proyectos' }) },
            t('Ver proyectos', 'View projects'), h(ArrowDown, { size: 18 })),
          canContact && h('a', { className: 'portfolio-btn', href: '#contacto',
            onClick: () => trackEvent({ type: 'click', target: 'contact', label: 'Hero contactar' }) },
            h(Mail, { size: 18 }), settings.primaryButtonText || t('Contactar', 'Get in touch'))
        ),
        h('div', { className: 'intro-links' },
          profile.location && h('span', null, h(MapPin, { size: 16 }), profile.location),
          ...socialLinks(contact)
        )
      ),
      children
    )
  );
}

function Section({ id, title, children }) {
  return h('section', { id, className: 'cv-section', 'aria-labelledby': `${id}-title` },
    h('div', { className: 'wrap' },
      h('h2', { className: 'cv-heading', id: `${id}-title` }, title),
      children
    )
  );
}

export function ProjectsSection({ projects }) {
  const { t } = useLanguage();
  return h(Section, { id: 'proyectos', title: t('Proyectos', 'Projects') },
    h('div', { className: 'work-grid' },
      ...projects.map((project, index) => h(ProjectCard, {
        key: index, id: cardId('proyecto', index), project, columns: projectColumns(project, index)
      })))
  );
}

export function AboutSection({ profile }) {
  const { t } = useLanguage();
  return h(Section, { id: 'sobre-mi', title: t('Sobre mí', 'About me') },
    h('p', { className: 'bio' }, profile.summary)
  );
}

export function ExperienceSection({ experience, currentJob }) {
  const { t } = useLanguage();
  return h(Section, { id: 'experiencia', title: t('Experiencia', 'Experience') },
    h('div', { className: 'career-list' },
      ...experience.map((item, index) => h(ExperienceCard, {
        key: index, id: cardId('experiencia', index), item, current: item === currentJob
      })))
  );
}

export function EducationSection({ education }) {
  const { t } = useLanguage();
  return h(Section, { id: 'formacion', title: t('Formación académica', 'Education') },
    h('div', { className: 'education-grid' },
      ...education.map((item, index) => h(EducationCard, { key: index, item })))
  );
}

export function SkillsSection(props) {
  const { t } = useLanguage();
  if (props.interactive) {
    return h(Section, { id: 'habilidades', title: t('Habilidades técnicas', 'Technical skills') }, h(SkillExplorer, props));
  }
  const { skills, primary } = props;
  const listed = new Set(skills.flatMap(group => group.items || []).map(name => String(name).toLowerCase()));
  const extra = primary.filter(name => !listed.has(String(name).toLowerCase()));
  const groups = extra.length ? [...skills, { category: skills.length ? t('Otras tecnologías', 'Other technologies') : t('Tecnologías', 'Technologies'), items: extra }] : skills;
  return h(Section, { id: 'habilidades', title: t('Habilidades técnicas', 'Technical skills') },
    h('div', { className: 'toolkit' }, ...groups.map(({ category, items }, i) =>
      h('div', { key: i, className: 'toolkit-row' },
        h('h3', null, category),
        h('div', { className: 'tag-list' }, ...(Array.isArray(items) ? items : []).map((skill, k) =>
          h(SkillBadge, { key: k, skill })))
      )
    ))
  );
}

export function AchievementsSection({ achievements, certificates }) {
  const { t } = useLanguage();
  return h(Section, { id: 'logros', title: t('Logros y certificaciones', 'Achievements and certifications') },
    h('div', { className: 'milestones' }, ...achievements.map((item, i) =>
      h(AchievementCard, { key: i, item, certificates }, h(Award, { size: 26 }))))
  );
}

export function ContactSection({ profile }) {
  const { t } = useLanguage();
  const { contact } = profile;
  return h('section', { className: 'cv-contact', id: 'contacto' },
    h('div', { className: 'wrap' },
      h('h2', null, t('Hablemos', 'Get in touch'), h('span', null, '.')),
      contact.email && h('a', { className: 'email-link', href: `mailto:${contact.email}`,
        onClick: () => trackEvent({ type: 'click', target: 'email', label: 'Email contacto' }) },
        contact.email, h(ArrowUpRight, { size: 26 })),
      h('div', { className: 'contact-links' },
        ...socialLinks(contact),
        contact.cvPdf && h('a', { className: 'portfolio-btn compact', href: contact.cvPdf, download: t('CV.pdf', 'CV-EN.pdf'),
          onClick: () => trackEvent({ type: 'click', target: 'cv-download', label: 'Contact CV PDF' }) },
          h(Download, { size: 16 }), t('Descargar CV', 'Download CV'))
      )
    )
  );
}
