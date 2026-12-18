import React from 'react';
import { ArrowRight, ArrowUpRight, CodeXml, Moon, Sun } from 'lucide-react';
import { SkillBadge } from './ui.js';
import { useLanguage } from '../context/Language.js';
import { languagePath } from '../../../shared/english.mjs';
import { labPath } from '../../../shared/experiments.mjs';
import '../lab.css';

function LabArt({ demo }) {
  if (demo === 'architecture') return (
    <svg className="lab-art" viewBox="0 0 240 150" aria-hidden="true">
      {[2, 1, 0].map((index) => (
        <g key={index} transform={'translate(0 ' + index * 25 + ')'} stroke={['#57ffe1', '#68b7ff', '#c597ff'][index]}>
          <path d="M40 49 120 10 200 49 200 56 120 96 40 56Z" fill="#102744" />
          <path d="M40 49 120 89 200 49 120 10Z" fill={['#0c544f', '#173e70', '#46347d'][index]} />
          <path d="m64 48 56-27 56 27-56 29Z" fill="none" opacity=".55" strokeDasharray="3 4" />
          <path d="M120 89V96" />
        </g>
      ))}
      <CodeXml x="104" y="33" width="32" height="32" color="#a7fff2" />
    </svg>
  );
  if (demo === 'theme') return (
    <svg className="lab-art" viewBox="0 0 240 150" aria-hidden="true">
      {[78, 96, 114, 132, 150, 168].map((x, i) => (
        <circle key={x} cx={x} cy="75" r="49" fill="none" stroke="#a597ff" opacity={0.18 + i * .13} />
      ))}
      <circle cx="165" cy="75" r="44" fill="#1c1c41" stroke="#c597ff" />
      <Moon x="147" y="57" width="36" height="36" color="#d1b4ff" />
      <circle cx="75" cy="75" r="44" fill="#e5fffa" stroke="#57ffe1" />
      <Sun x="56" y="56" width="38" height="38" color="#096f62" />
    </svg>
  );
  return <CodeXml className="lab-art" size={60} strokeWidth={1} aria-hidden="true" />;
}

export function LabTags({ items = [] }) {
  return items.length > 0 && <div className="tag-list">{items.map((skill, i) =>
    <SkillBadge key={i} skill={skill} />)}</div>;
}

export function LabCards({ experiments, preview, Heading = 'h2' }) {
  const { en } = useLanguage();
  return (
    <div className="lab-grid">
      {experiments.map(item => (
        <a className="lab-card" key={item.slug} href={languagePath(labPath(item.slug), en, preview)}>
          <div className={'lab-cover lab-' + (item.demo || 'code')}><LabArt demo={item.demo} /></div>
          <div className="lab-card-copy">
            <Heading>{item.title}<ArrowUpRight size={23} aria-hidden="true" /></Heading>
            <p>{item.summary}</p>
            <LabTags items={item.technologies?.slice(0, 4)} />
          </div>
        </a>
      ))}
    </div>
  );
}

export function LabSection({ experiments, preview }) {
  const { t, en } = useLanguage();
  return (
    <section id="lab" className="cv-section" aria-labelledby="lab-title">
      <div className="wrap">
        <h2 className="cv-heading" id="lab-title">{t('Laboratorio tecnológico', 'Technology lab')}</h2>
        <LabCards experiments={experiments.slice(0, 2)} preview={preview} Heading="h3" />
        <a className="social-link lab-all" href={languagePath(labPath(), en, preview)}>
          {t('Ver el laboratorio', 'Explore the lab')} <ArrowRight size={18} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
