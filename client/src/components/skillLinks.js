// Compartir un ícono no implica compartir experiencia (React y React Native, por ejemplo).
const aliases = new Map([
  ['reactjs', 'react'], ['expressjs', 'express'], ['csharp', 'c#'],
  ['js', 'javascript'], ['ts', 'typescript'], ['html5', 'html'], ['css3', 'css'],
  ['oraclesql', 'oracle'], ['postgres', 'postgresql'], ['mssql', 'sqlserver'],
  ['microsoftsqlserver', 'sqlserver'], ['tursolibsql', 'turso'], ['libsql', 'turso'],
  ['drf', 'djangorestframework'], ['apirest', 'apisrest'], ['restapi', 'apisrest'],
  ['materialdesign3', 'material3'], ['prompting', 'ingenieriadeprompts'],
  ['restapis', 'apisrest'], ['storedprocedures', 'procedimientosalmacenados'],
  ['queryoptimization', 'optimizaciondeconsultas'], ['requirementsgathering', 'relevamientoderequisitos'],
  ['promptengineering', 'ingenieriadeprompts'], ['aiagentskilldesign', 'disenodehabilidadesparaagentesdeia'],
  ['contextmanagement', 'gestiondecontexto'], ['responseevaluation', 'evaluacionderespuestas'],
  ['domainmodeling', 'modeladodedominio'], ['functionaltesting', 'pruebasfuncionales'],
  ['automatedtesting', 'pruebasautomatizadas'], ['technicaldocumentation', 'documentaciontecnica'],
  ['nativespanish', 'espanolnativo'], ['basicenglish', 'inglesbasico'],
  ['modelcontextprotocol', 'mcp'], ['openaicodex', 'codex']
]);

export function skillKey(name) {
  const key = String(name).normalize('NFD').toLowerCase().replace(/[\p{M}\s._/-]/gu, '');
  return aliases.get(key) || key;
}

export function cardId(kind, index) {
  return kind + '-' + (index + 1);
}

const topics = {
  __proto__: null,
  relevamientoderequisitos: /requisito|requirement/i,
  optimizaciondeconsultas: /optimi.*(consulta|quer)/i,
  sql: /consultas|queries/i,
  plsql: /procedimientos almacenados|stored procedures/i,
  djangorestframework: /django/i,
  pruebasautomatizadas: /prueba|test/i,
  disenodehabilidadesparaagentesdeia: /agent/i
};

function labels(values) {
  return Array.isArray(values) ? values.filter(value => typeof value === 'string' && value.trim()) : [];
}

// Elegir una frase de la ficha después de comprobar la etiqueta, nunca crear vínculos por texto.
function excerpt(item, tag) {
  const study = item.caseStudy;
  const summary = item.description || item.summary || '';
  const sentences = labels([...labels(item.responsibilities), study?.solution, study?.result, study?.validation, summary])
    .flatMap(text => text.split(/(?<=[.!?])\s+/));
  const term = skillKey(tag);
  const match = sentences.find(sentence =>
    sentence.split(/[\s,;:()]+/).some(word => skillKey(word) === term) ||
    (tag.includes(' ') && skillKey(sentence).includes(term)));
  return match || sentences.find(sentence => topics[term]?.test(sentence)) ||
    summary.split(/(?<=[.!?])\s+/)[0] || sentences[0];
}

export function skillCatalog({ skills = [], primary = [], experience = [], projects = [], en = false }) {
  const catalog = new Map();
  function add(name, category) {
    const key = skillKey(name);
    if (!catalog.has(key)) catalog.set(key, { key, name, category, uses: [], related: new Map() });
    return catalog.get(key);
  }

  for (const group of skills) {
    for (const name of labels(group.items)) add(name, group.category);
  }
  const extra = en ? (skills.length ? 'Other technologies' : 'Technologies')
    : (skills.length ? 'Otras tecnologías' : 'Tecnologías');
  for (const name of labels(primary)) add(name, extra);

  function link(kind, items) {
    items.forEach((item, index) => {
      const tags = new Map(labels(item.technologies).map(tag => [add(tag, extra), tag]));
      for (const [skill, tag] of tags) {
        skill.uses.push({
          id: cardId(kind, index), kind, title: item.company || item.name,
          detail: item.position || item.status, text: excerpt(item, tag)
        });
        for (const other of tags.keys()) {
          if (other !== skill) skill.related.set(other, (skill.related.get(other) || 0) + 1);
        }
      }
    });
  }
  link('experiencia', experience);
  link('proyecto', projects);
  return catalog;
}

export function matchesSkill(skill, query, category) {
  const term = skillKey(query);
  return (!category || category === skill.category) &&
    (skill.key.includes(term) || skill.name.toLowerCase().includes(query.toLowerCase()));
}
