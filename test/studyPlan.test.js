const assert = require('node:assert/strict');
const { test } = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { EducationCard } = require('../client/src/components/Cards.js');
const { analyzeStudyPlan, curriculumProgress, setSubjectStatus, todayInArgentina } = require('../shared/studyPlan.mjs');
const { validateChanges } = require('../server/services/contentValidation');

const degree = { institution: 'Instituto de prueba', degree: 'Sistemas' };
const subject = { name: 'Álgebra I', approvedAt: '2024-02-29' };

function card(studyPlan) {
  return renderToStaticMarkup(React.createElement(EducationCard, { item: { ...degree, studyPlan } }));
}

test('cada materia tiene un estado identificable incluso sin color y solo las aprobadas suman', async () => {
  const studyPlan = {
    curriculum: 'utn-frc-isi-2023', totalSubjects: 37,
    approvedSubjects: [{ name: 'Física I', approvedAt: '2025-08-14' }, { name: 'Taller A' }],
    regularizedSubjects: ['  FISICA   II  ']
  };
  const { education } = await validateChanges({ education: [{ ...degree, studyPlan }] }, ['education']);
  assert.deepEqual(education[0].studyPlan.regularizedSubjects, ['Física II']);
  const progress = analyzeStudyPlan(studyPlan);
  const { counts, years, additional } = curriculumProgress(progress);
  assert.deepEqual(counts, { approved: 2, regularized: 1, pending: 34 });
  assert.equal(years[1].subjects.find(row => row.name === 'Física II').status, 'regularized');
  assert.equal(additional[0].status, 'approved');
  const html = card(studyPlan);
  assert.match(html, /2 de 37 materias aprobadas/);
  assert.match(html, /5,4 %/);
  assert.match(html, /data-study-status="regularized"><span>Física II<\/span>.*?Regularizada/);
  assert.match(html, /Pendiente de cursar/);
  assert.match(html, /Aprobada · 14\/08\/2025/);
  assert.equal(html.match(/data-study-status="pending"/g).length, 35);
  assert.doesNotMatch(card({ totalSubjects: 3, approvedSubjects: [subject] }), /subject-legend/);
});

test('cambiar de estado no duplica materias ni deja fechas fuera de una aprobación', () => {
  const name = 'Inglés I';
  const plan = { curriculum: 'utn-frc-isi-2023', totalSubjects: 36, approvedSubjects: [] };
  const regular = { ...plan, ...setSubjectStatus(plan, name, 'regularized') };
  assert.equal(analyzeStudyPlan(regular).percentage, 0);
  assert.deepEqual(regular.regularizedSubjects, [name]);
  const approved = { ...regular, ...setSubjectStatus(regular, name, 'approved') };
  assert.deepEqual(approved.regularizedSubjects, []);
  assert.deepEqual(approved.approvedSubjects, [{ name }]);
  approved.approvedSubjects[0].approvedAt = '2025-07-12';
  assert.deepEqual(setSubjectStatus(approved, name, 'approved').approvedSubjects, approved.approvedSubjects);
  assert.deepEqual(setSubjectStatus(approved, name, 'pending'), { approvedSubjects: [], regularizedSubjects: [] });
  assert.deepEqual(setSubjectStatus(approved, name, 'regularized'), { approvedSubjects: [], regularizedSubjects: [name] });
  assert.deepEqual(plan.approvedSubjects, []);
});

test('la API rechaza estados superpuestos, repetidos o fuera del programa', async () => {
  const validate = studyPlan => validateChanges({ education: [{ ...degree, studyPlan }] }, ['education']);
  const plan = { curriculum: 'utn-frc-isi-2023', totalSubjects: 36, approvedSubjects: [{ name: 'Inglés I' }] };
  for (const regularizedSubjects of [null, 'Física I', [12], ['Otra materia'], ['Ingles I'], ['Inglés II', 'INGLES II']]) {
    await assert.rejects(validate({ ...plan, regularizedSubjects }), { status: 400 });
  }
  await assert.rejects(validate({ ...plan, regularizedSubjects: ['Física I'], totalSubjects: 1 }), { status: 400 });
  await assert.rejects(validate({ ...plan, regularizedSubjects: ['Física I'], curriculum: '' }), { status: 400 });
});

test('una aprobación sin fecha suma una vez y no genera fechas ni notas ficticias', async () => {
  const studyPlan = { totalSubjects: 3, approvedSubjects: [{ name: '  Redes  ', grade: 9 }] };
  const { education } = await validateChanges({ education: [{ ...degree, studyPlan }] }, ['education']);
  assert.deepEqual(education[0].studyPlan.approvedSubjects, [{ name: 'Redes' }]);
  const html = card(education[0].studyPlan);
  assert.match(html, /1 de 3 materias aprobadas/);
  assert.match(html, /33,3 %/);
  assert.match(html, /Redes/);
  assert.doesNotMatch(html, /<time|fecha|undefined|null/);
  studyPlan.approvedSubjects.push({ name: 'REDES', approvedAt: '2025-08-01' });
  await assert.rejects(validateChanges({ education: [{ ...degree, studyPlan }] }, ['education']), { status: 400 });
});

test('con un programa se marcan troncales y adicionales aunque la fecha esté pendiente', () => {
  const plan = { curriculum: 'utn-frc-isi-2023', totalSubjects: 5,
    approvedSubjects: [{ name: 'Fisica I' }, { name: 'Taller de prueba' }] };
  const html = card(plan);
  assert.match(html, /1 de 8 aprobadas/);
  assert.match(html, /Otras materias/);
  assert.match(html, /1 aprobada/);
  assert.equal(html.match(/data-study-status="approved"/g).length, 2);
  assert.doesNotMatch(html, /subject-legend|Pendiente de cursar/);
  assert.equal(html.match(/Taller de prueba/g).length, 1);
  assert.doesNotMatch(html, /<time|undefined|null/);
  plan.approvedSubjects[0].approvedAt = '2025-02-12';
  const updated = card(plan);
  assert.match(updated, /Aprobada · 12\/02\/2025/);
  assert.match(updated, /40 %/);
  assert.equal(updated.match(/data-study-status="approved"/g).length, 2);
});

test('el historial ordena las fechas conocidas primero y conserva las demás materias', () => {
  const html = card({ totalSubjects: 4, approvedSubjects: [
    { name: 'Sin día' }, subject, { name: 'Última', approvedAt: '2025-04-03' }
  ] });
  assert.ok(html.indexOf('Última') < html.indexOf('Álgebra I'));
  assert.ok(html.indexOf('Álgebra I') < html.indexOf('Sin día'));
  assert.equal(html.match(/<time/g).length, 2);
  assert.match(html, /75 %/);
});

test('el programa oficial se puede mostrar sin calcular avances ficticios ni perder aprobaciones', async () => {
  const studyPlan = { curriculum: 'utn-frc-isi-2023', totalSubjects: null, approvedSubjects: [] };
  const save = plan => validateChanges({ education: [{ ...degree, studyPlan: plan }] }, ['education']);
  const result = await save(studyPlan);
  assert.deepEqual(result.education[0].studyPlan, studyPlan);
  const html = card(studyPlan);
  assert.match(html, /Plan de estudios 2023/);
  assert.match(html, /#programa/);
  assert.equal(html.match(/<details/g).length, 5);
  assert.match(html, /Proyecto Final/);
  assert.match(html, /Electivas · 240 h/);
  assert.doesNotMatch(html, /<time|<progress|aprobada|%/);
  const subjects = [{ name: 'Fisica I', approvedAt: '2023-02-12' }, { name: 'Electiva A', approvedAt: '2025-12-01' }];
  const updated = card({ ...studyPlan, approvedSubjects: subjects, totalSubjects: 40 });
  assert.match(updated, /2 de 40 materias aprobadas/);
  assert.match(updated, /Aprobada · 12\/02\/2023/);
  assert.match(updated, /Electiva A/);
  await assert.rejects(save({ ...studyPlan, curriculum: 'desconocido' }), { status: 400 });
});

test('la ficha calcula el porcentaje en español y ordena las aprobaciones por fecha sin cambiar el día', () => {
  const approvedSubjects = Array.from({ length: 13 }, (_, i) => ({
    name: `Materia ${i + 1}`, approvedAt: `2024-03-${String(i + 1).padStart(2, '0')}`
  }));
  const html = card({ totalSubjects: 40, approvedSubjects });
  assert.match(html, /13 de 40 materias aprobadas/);
  assert.match(html, /32,5 %/);
  assert.match(html, /<progress[^>]*max="40"[^>]*value="13"/);
  assert.match(html, /<time dateTime="2024-03-13">13\/03\/2024<\/time>/i);
  assert.ok(html.indexOf('Materia 13') < html.indexOf('Materia 12'));
  assert.equal(approvedSubjects[0].name, 'Materia 1');
});

test('un curso queda sin medidor y las carreras contemplan 0 %, 100 % y total desconocido', () => {
  assert.doesNotMatch(card(), /<progress|aprobada|%/);
  assert.match(card({ totalSubjects: 40, approvedSubjects: [] }), /0 de 40 materias aprobadas.*0 %/);
  assert.match(card({ totalSubjects: 1, approvedSubjects: [subject] }), /1 de 1 materia aprobada.*100 %/);
  for (const totalSubjects of [null, undefined, 0]) {
    const html = card({ totalSubjects, approvedSubjects: [subject] });
    assert.match(html, /1 materia aprobada/);
    assert.match(html, /Álgebra I/);
    assert.doesNotMatch(html, /<progress|%|NaN/);
  }
});

test('una fila a medio cargar o repetida no aumenta el avance', () => {
  const plan = analyzeStudyPlan({
    totalSubjects: 4, approvedSubjects: [
      subject, { ...subject, name: '  ALGEBRA   i ', approvedAt: '2024-04-01' },
      { ...subject, name: '   ' }, { name: 'Pendiente', approvedAt: '' }
    ]
  });
  assert.equal(plan.percentage, 25);
  assert.deepEqual(plan.approvedSubjects, [subject]);
  assert.deepEqual(Object.keys(plan.errors), [
    'approvedSubjects.1.name', 'approvedSubjects.2.name', 'approvedSubjects.3.approvedAt'
  ]);
});

test('la fecha debe ser real y no superar el día de carga', () => {
  assert.equal(todayInArgentina(new Date('2026-01-01T02:59:59Z')), '2025-12-31');
  assert.equal(todayInArgentina(new Date('2026-01-01T03:00:00Z')), '2026-01-01');
  for (const approvedAt of ['2023-02-29', '2024-04-31', '2024-03-01', '2024-2-1', '29/02/2024', null, 2024]) {
    const plan = analyzeStudyPlan({ totalSubjects: 5, approvedSubjects: [{ ...subject, approvedAt }] }, '2024-02-29');
    assert.ok(plan.errors['approvedSubjects.0.approvedAt']);
    assert.equal(plan.percentage, 0);
  }
  assert.equal(analyzeStudyPlan({ totalSubjects: 5, approvedSubjects: [subject] }, '2024-02-29').percentage, 20);
});

test('el servidor valida el plan, elimina espacios sobrantes y descarta porcentajes recibidos', async () => {
  const approvedSubjects = [{ ...subject, name: '  Álgebra    I ' }];
  const validate = studyPlan => validateChanges({ education: [{ ...degree, studyPlan }] }, ['education']);
  for (const totalSubjects of [0, -1, 1.5, '40', true, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(validate({ totalSubjects, approvedSubjects }), { status: 400 });
  }
  for (const invalid of [null, [], 'plan', { approvedSubjects: 'texto' }, { approvedSubjects: [null] }]) {
    await assert.rejects(validate(invalid), { status: 400 });
  }
  const saved = await validate({ totalSubjects: null, approvedSubjects, percentage: 99 });
  assert.deepEqual(saved.education[0].studyPlan, { totalSubjects: null, approvedSubjects: [subject] });
});
