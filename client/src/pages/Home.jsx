import React from 'react';
import { displayProfile } from '../../../shared/cvExport.mjs';
import { h } from '../components/ui.js';
import { StackIllustration } from '../components/StackIllustration.jsx';
import { Header } from '../components/Header.js';
import { Footer } from '../components/Footer.js';
import { LabSection } from '../components/LabSection.jsx';
import { visibleExperiments } from '../../../shared/experiments.mjs';
import { revealContent } from '../sections/revealContent.js';
import {
  HeroSection,
  AboutSection,
  ExperienceSection,
  EducationSection,
  SkillsSection,
  ProjectsSection,
  AchievementsSection,
  ContactSection
} from '../sections/Sections.js';

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function ensureObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function Home({ data, preview = false, certificates }) {
  const main = React.useRef(null);
  const profile = ensureObject(data?.profile);
  const settings = ensureObject(data?.settings);
  React.useEffect(() => {
    const title = document.title;
    if (settings.siteTitle) document.title = preview ? `Vista previa · ${settings.siteTitle}` : settings.siteTitle;
    return () => { document.title = title; };
  }, [settings.siteTitle, preview]);

  const publicProfile = displayProfile(profile, settings);

  const projects = ensureArray(data?.projects);
  const experience = ensureArray(data?.experience);
  const currentJob = experience.find(item => /\b(actualidad|presente|hoy|present)\s*$/i.test(item.period));
  const education = ensureArray(data?.education);
  const achievements = ensureArray(data?.achievements);
  const experiments = visibleExperiments(data?.experiments);
  const skills = ensureArray(data?.skills);
  const interactive = settings.interactiveSkills === true;
  const contact = publicProfile.contact;
  const sections = {
    inicio: h(HeroSection, { profile: publicProfile, settings, currentJob, hasProjects: projects.length > 0 }, h(StackIllustration)),
    experiencia: experience.length > 0 && h(ExperienceSection, { experience, currentJob }),
    proyectos: projects.length > 0 && h(ProjectsSection, { projects }),
    'sobre-mi': publicProfile.summary && h(AboutSection, { profile: publicProfile }),
    formacion: education.length > 0 && h(EducationSection, { education }),
    habilidades: (skills.length > 0 || profile.primaryTechnologies?.length > 0 ||
      (interactive && [...experience, ...projects].some(item => item.technologies?.length))) &&
      h(SkillsSection, { skills, primary: ensureArray(profile.primaryTechnologies), projects, experience, interactive }),
    logros: achievements.length > 0 && h(AchievementsSection, { achievements, certificates }),
    lab: experiments.length > 0 && h(LabSection, { experiments, preview }),
    contacto: [contact.email, contact.github, contact.linkedin, contact.cvPdf].some(Boolean) &&
      h(ContactSection, { profile: publicProfile })
  };
  const visible = Object.keys(sections).filter(id => sections[id]);
  React.useLayoutEffect(() => {
    // Recuperar el ancla también en la demo y la vista previa, que cargan sus datos después.
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
    return revealContent(main.current);
  }, []);

  return h('div', { className: 'portfolio' },
    h(Header, { profile: publicProfile, preview, sections: visible }),
    h('main', { id: 'contenido', ref: main, tabIndex: -1 }, ...visible.map(id => sections[id])),
    h(Footer, { profile: publicProfile })
  );
}
