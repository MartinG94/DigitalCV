import { useLanguage } from '../context/Language.js';
import React from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleCheck, X } from 'lucide-react';
import { caseErrors, caseFields } from '../../../shared/caseStudy.mjs';
import { trackEvent } from '../services/trackingService.js';
import { h } from './ui.js';

const englishFields = {
  problem: 'Problem', analysis: 'Analysis', solution: 'Solution', result: 'Outcome', validation: 'Validation'
};

const stages = [
  { title: 'Desafío', en: 'Challenge', fields: ['problem', 'analysis'] },
  { title: 'Solución', en: 'Solution', fields: ['solution'] },
  { title: 'Resultado', en: 'Outcome', fields: ['result', 'validation'] }
];

function Flow({ steps }) {
  const { t } = useLanguage();
  return h('ol', { className: 'case-flow', 'aria-label': t('Recorrido de la solución', 'Solution workflow') },
    ...steps.map((step, index) => h('li', { key: index },
      index > 0 && h(ArrowRight, { size: 18, 'aria-hidden': true }),
      h('span', null, step)
    ))
  );
}

function Stage({ study, stage }) {
  const { t } = useLanguage();
  return h(React.Fragment, null,
    ...stage.fields.map(key => study[key]?.trim() && h('div', { key, className: 'case-part' },
      h('h4', null, key === 'validation' && h(CircleCheck, { size: 18, 'aria-hidden': true }), t(caseFields[key], englishFields[key])),
      h('p', null, study[key]),
      key === 'solution' && study.flow?.length === 3 && h(Flow, { steps: study.flow })
    ))
  );
}

export function CaseStudy({ name, study }) {
  const { t } = useLanguage();
  const id = React.useId();
  const dialog = React.useRef(null);
  const trigger = React.useRef(null);
  const tabs = React.useRef([]);
  const [active, setActive] = React.useState(null);
  if (!study || Object.keys(caseErrors(study)).length) return null;

  function open(event) {
    if (!dialog.current?.showModal) return;
    event.preventDefault();
    dialog.current.showModal();
    setActive(0);
    trackEvent({ type: 'click', target: 'project-case', label: `project:${name}`, section: 'proyectos' });
  }

  function select(index) {
    setActive(index);
    dialog.current.scrollTop = 0;
    tabs.current[index].focus({ preventScroll: true });
  }

  function navigate(event) {
    const destinations = {
      ArrowLeft: (active + stages.length - 1) % stages.length,
      ArrowRight: (active + 1) % stages.length,
      Home: 0,
      End: stages.length - 1
    };
    if (Object.hasOwn(destinations, event.key)) {
      event.preventDefault();
      select(destinations[event.key]);
    }
  }

  const last = active === stages.length - 1;
  return h(React.Fragment, null,
    // Sin JavaScript se puede desplegar el caso completo dentro de la ficha.
    h('details', { className: 'case-inline' },
      h('summary', {
        ref: trigger, onClick: open, 'aria-label': `${t('Cómo lo resolví', 'How I solved it')} · ${name}`, 'aria-haspopup': 'dialog'
      }, h(BookOpen, { size: 18, 'aria-hidden': true }), t('Cómo lo resolví', 'How I solved it')),
      ...stages.map(stage => h(Stage, { key: stage.title, study, stage }))
    ),
    h('dialog', {
      className: 'case-dialog', ref: dialog, 'aria-labelledby': id,
      onClick: event => { if (event.target === event.currentTarget) dialog.current.close(); },
      onClose: () => {
        setActive(null);
        trigger.current?.focus({ preventScroll: true });
      }
    },
    h('header', { className: 'case-heading' },
      h('div', null,
        h('span', null, h(BookOpen, { size: 17, 'aria-hidden': true }), t('Caso de estudio', 'Case study')),
        h('h3', { id }, name)
      ),
      h('button', { type: 'button', className: 'round-link', 'aria-label': t('Cerrar caso de estudio', 'Close case study'),
        onClick: () => dialog.current.close() }, h(X, { size: 22, 'aria-hidden': true }))
    ),
    active !== null && h(React.Fragment, null,
      h('div', { role: 'tablist', className: 'case-tabs', 'aria-label': t('Etapas del caso', 'Case study stages'), onKeyDown: navigate },
        ...stages.map((stage, index) => h('button', {
          type: 'button', role: 'tab', key: stage.title, id: `${id}-tab-${index}`,
          ref: button => { tabs.current[index] = button; },
          'aria-selected': index === active, 'aria-controls': `${id}-panel-${index}`,
          tabIndex: index === active ? 0 : -1, onClick: () => select(index)
        }, h('span', { 'aria-hidden': true }, '0' + (index + 1)), t(stage.title, stage.en)))
      ),
      ...stages.map((stage, index) => h('div', {
        key: stage.title, role: 'tabpanel', className: 'case-panel', tabIndex: 0,
        id: `${id}-panel-${index}`, 'aria-labelledby': `${id}-tab-${index}`, hidden: active !== index
      }, active === index && h(Stage, { study, stage }))),
      h('div', { className: 'case-controls' },
        h('button', { type: 'button', disabled: active === 0, onClick: () => select(active - 1) },
          h(ArrowLeft, { size: 17, 'aria-hidden': true }), t('Anterior', 'Previous')),
        h('button', { type: 'button', className: 'case-next',
          onClick: () => last ? dialog.current.close() : select(active + 1) },
          last ? t('Cerrar caso', 'Close case') : t(`Ver ${stages[active + 1].title.toLowerCase()}`, `View ${stages[active + 1].en.toLowerCase()}`),
          h(last ? Check : ArrowRight, { size: 17, 'aria-hidden': true }))
      )
    ))
  );
}
