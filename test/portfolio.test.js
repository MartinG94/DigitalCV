const assert = require('node:assert/strict');
const { test } = require('node:test');
const { setImmediate: nextTurn } = require('node:timers/promises');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { mountStack } = require('../client/src/scene/mountStack.js');
const { revealTheme } = require('../client/src/context/revealTheme.js');
const { architectures } = require('../client/src/scene/architectures.js');
const { posterLayer, posterUrl, textureUrl } = require('../client/src/scene/plateArt.js');
const { revealContent } = require('../client/src/sections/revealContent.js');
const { skillCatalog, skillKey, matchesSkill } = require('../client/src/components/skillLinks.js');
const { HeroSection, ProjectsSection, EducationSection, SkillsSection, AchievementsSection, ContactSection } = require('../client/src/sections/Sections.js');
const { validateChanges } = require('../server/services/contentValidation');
const { existsSync, readdirSync, statSync } = require('node:fs');
const path = require('node:path');

test('el build solo incorpora las vistas públicas, sin copiar el directorio de CV privados', () => {
  const dist = path.join(__dirname, '../client/dist');
  assert.deepEqual(readdirSync(path.join(dist, 'previews')).sort(),
    readdirSync(path.join(__dirname, '../client/static/previews')).sort());
  assert.equal(existsSync(path.join(dist, 'cv')), false);
});

test('el ancho acompaña a cada proyecto al reordenar incluso las fichas anteriores al editor', async () => {
  const { editableProjects } = await import('../shared/projectLayout.mjs');
  const render = projects => renderToStaticMarkup(React.createElement(ProjectsSection, { projects }));
  const previous = [{ name: 'Uno' }, { name: 'Dos' }, { name: 'Tres' }];
  const [one, two, three] = editableProjects(previous);
  assert.equal(Object.hasOwn(previous[0], 'columns'), false);
  assert.deepEqual([one.columns, two.columns, three.columns], [2, 1, 1]);
  assert.equal(render(previous), render([one, two, three]));
  const moved = render([two, one, { ...three, columns: 2 }]);
  assert.deepEqual([...moved.matchAll(/<article class="(work-item[^"]*)"/g)].map(match => match[1]),
    ['work-item', 'work-item work-item-wide', 'work-item work-item-wide']);
  assert.ok(moved.indexOf('Dos') < moved.indexOf('Uno'));
  assert.doesNotMatch(render([two, three]), /work-item-wide/);
});

test('los casos se leen sin JavaScript y conservan los enlaces y el video de la tarjeta', () => {
  const project = { name: 'Agenda', status: 'Demo', video: '/agenda.mp4', githubUrl: 'https://github.com/example' };
  const render = item => renderToStaticMarkup(React.createElement(ProjectsSection, { projects: [item] }));
  assert.doesNotMatch(render(project), /Cómo lo resolví|case-dialog/);
  const caseStudy = {
    problem: 'Problema de ejemplo', analysis: 'Análisis del circuito',
    solution: 'Integración <segura>', flow: ['Entrada', 'Registro', 'Salida'],
    result: 'Resultado de ejemplo', validation: 'Prueba de integración'
  };
  const html = render({ ...project, caseStudy });
  assert.match(html, /<details[^>]*><summary[^>]*aria-label="Cómo lo resolví · Agenda"/);
  assert.match(html, /Problema de ejemplo.*Análisis del circuito.*Integración &lt;segura&gt;.*Entrada.*Registro.*Salida.*Resultado de ejemplo.*Prueba de integración/s);
  assert.match(html, /href="\/agenda.mp4"/);
  assert.match(html, /href="https:\/\/github.com\/example"/);
  assert.doesNotMatch(render({ ...project, caseStudy: { ...caseStudy, result: ' ' } }), /Cómo lo resolví/);
});

test('el panel y el servidor validan los textos y los tres pasos opcionales del caso', async () => {
  const { caseErrors, caseTextLimit, stepLimit } = await import('../shared/caseStudy.mjs');
  const minimal = { problem: 'Problema', solution: 'Solución', result: 'Resultado' };
  const save = caseStudy => validateChanges({ projects: [{ name: 'App', status: 'Demo', caseStudy }] }, ['projects']);
  for (const study of [undefined, minimal, { ...minimal, flow: [] }]) {
    assert.deepEqual(caseErrors(study), {});
    await save(study);
  }
  for (const study of [null, [], 'texto', {}, { ...minimal, result: ' ' }, { ...minimal, analysis: 4 },
    { ...minimal, solution: 'x'.repeat(caseTextLimit + 1) }, { ...minimal, extra: 'oculto' },
    ...['flujo', ['A', 'B'], ['A', '', 'C'], ['A', 'B', 'x'.repeat(stepLimit + 1)]].map(flow => ({ ...minimal, flow }))
  ]) {
    assert.ok(Object.keys(caseErrors(study)).length);
    await assert.rejects(save(study), error => error.status === 400 && error.errors[0].includes('projects[0].caseStudy'));
  }
});

test('las capturas se pueden ampliar y las fichas sin imágenes no muestran ilustraciones', () => {
  const project = { name: 'App', image: '/previews/uno.png', secondaryImage: '/previews/dos.png' };
  const render = projects => renderToStaticMarkup(React.createElement(ProjectsSection, { projects }));
  const pair = render([project]);
  assert.match(pair, /phone-pair/);
  assert.match(pair, /src="\/previews\/uno.png"/);
  assert.match(pair, /src="\/previews\/dos.png"/);
  assert.equal(pair.match(/aria-haspopup="dialog"/g).length, 2);
  assert.doesNotMatch(render([{ name: 'Privado', image: '' }]), /<img|work-visual|<svg/);
});

test('cada video liviano tiene un original y el enlace público abre ese original', () => {
  const dir = path.join(__dirname, '../client/dist/previews');
  const previews = readdirSync(dir).filter(file => file.endsWith('-preview.mp4'));
  assert.ok(previews.length > 0);
  for (const preview of previews) {
    const original = preview.replace(/-preview\.mp4$/, '.mp4');
    const bytes = statSync(path.join(dir, preview)).size;
    assert.ok(bytes > 0 && bytes < statSync(path.join(dir, original)).size, preview);
    const project = { name: 'Demo', video: '/previews/' + original };
    const html = renderToStaticMarkup(React.createElement(ProjectsSection, { projects: [project] }));
    assert.ok(html.includes('href="' + project.video + '"'));
    assert.ok(!html.includes(preview));
  }
});

test('un video reemplaza las capturas, con portada liviana y enlace sin JavaScript', async () => {
  const render = project => renderToStaticMarkup(React.createElement(ProjectsSection, { projects: [project] }));
  const base = { name: 'Ejemplo', status: 'Demo', image: '/uno.webp', secondaryImage: '/dos.png' };
  for (const video of ['/previews/ejemplo.mp4', 'https://example.org/demo.webm?v=2']) {
    const project = { ...base, video };
    const saved = await validateChanges({ projects: [project] }, ['projects']);
    const html = render(saved.projects[0]);
    assert.ok(html.includes('href="' + video + '"'));
    assert.match(html, /aria-label="Reproducir video de Ejemplo"/);
    assert.match(html, /src="\/uno.webp"[^>]*loading="lazy"/);
    assert.doesNotMatch(html, /<video|dos.png|phone-pair/);
    assert.match(render({ video, name: 'Ejemplo' }), /Ver video/);
  }
  for (const video of ['/demo.jpg', '/ejemplo?video=otro.mp4', 'javascript:a.mp4', '//otro.host/a.mp4', 42]) {
    const project = { ...base, video };
    await assert.rejects(validateChanges({ projects: [project] }, ['projects']), { status: 400 });
    assert.match(render(project), /phone-pair/);
    assert.doesNotMatch(render(project), /Ver video|javascript:/);
  }
});

test('las habilidades conservan su nombre y comparten íconos accesibles con los proyectos', () => {
  const items = ['MySql', 'React', 'Angular', 'Pruebas funcionales'];
  const primary = ['Tecnología nueva'];
  const skills = [{ category: 'Web', items }];
  const html = renderToStaticMarkup(React.createElement(SkillsSection, { skills, primary }));
  const icons = [...html.matchAll(/(<svg[^>]*skill-icon[^>]*>.*?<\/svg>)([^<]+)<\/span>/g)];
  assert.deepEqual(icons.map(match => match[2]), [...items, ...primary]);
  assert.equal(new Set(icons.map(match => match[1])).size, icons.length);
  for (const [, svg] of icons) {
    assert.match(svg, /aria-hidden="true"/);
    assert.match(svg, /focusable="false"/);
  }
  const projects = [{ name: 'Web', technologies: ['MySQL', 'React.js'] }];
  const project = renderToStaticMarkup(React.createElement(ProjectsSection, { projects }));
  assert.ok(project.includes(icons[0][1] + 'MySQL'));
  assert.ok(project.includes(icons[1][1] + 'React.js'));
});

test('las etiquetas vinculan habilidades sin duplicar fichas ni deducir usos de los textos', () => {
  const catalog = skillCatalog({
    skills: [{ category: 'Web', items: ['React', 'SQL', 'C#', 'Turso / libSQL'] }],
    primary: ['ReactJS', 'CSharp', 'Angular'],
    projects: [
      { name: 'Uno', technologies: ['react.js', 'React', 'Turso'], description: 'Un texto sobre SQL.' },
      { name: 'Dos', technologies: ['React Native', 'MySql', 'PL/SQL', 'AngularJS'] }
    ],
    experience: [{ company: 'Taller', technologies: ['React', 'libSQL'],
      responsibilities: ['Otra tarea.', 'Armé la vista en React.'] }]
  });
  const react = catalog.get('react');
  assert.deepEqual(react.uses.map(use => use.id), ['experiencia-1', 'proyecto-1']);
  assert.equal(react.uses[0].text, 'Armé la vista en React.');
  assert.equal(react.related.get(catalog.get('turso')), 2);
  assert.equal(react.related.size, 1);
  assert.equal(catalog.get('turso').name, 'Turso / libSQL');
  assert.equal(catalog.get('sql').uses.length, 0);
  assert.equal(catalog.get('angular').uses.length, 0);
  assert.equal(catalog.get('mysql').category, 'Otras tecnologías');
  assert.equal(catalog.get('c#').name, 'C#');
  assert.notEqual(skillKey('C++'), skillKey('C#'));
  assert.notEqual(skillKey('GitHub'), skillKey('GitHub Actions'));
});

test('el buscador combina variantes de nombre con una categoría y permite limpiar los filtros', () => {
  const [item, other] = skillCatalog({
    skills: [{ category: 'Datos', items: ['Optimización de consultas', 'PostgreSQL'] }]
  }).values();
  assert.ok(matchesSkill(item, 'optimizacion', 'Datos'));
  assert.ok(matchesSkill(item, '', ''));
  assert.ok(matchesSkill(other, 'postgres', 'Datos'));
  assert.ok(!matchesSkill(item, 'consultas', 'Web'));
  assert.ok(!matchesSkill(other, 'Oracle', ''));
});

test('el modo clásico conserva la lista original y el interactivo incluye enlaces sin JavaScript', () => {
  const props = {
    skills: [{ category: 'Web', items: ['React', 'Angular'] }], primary: ['JavaScript'],
    projects: [{ name: 'Sitio', technologies: ['React.js', 'Vite'] }],
    experience: [{ company: 'Estudio', technologies: ['React'] }]
  };
  const render = interactive => renderToStaticMarkup(React.createElement(SkillsSection, { ...props, interactive }));
  assert.equal(render(false), render(undefined));
  assert.match(render(false), /class="toolkit".*React.*Angular.*JavaScript/s);
  assert.doesNotMatch(render(false), /skill-explorer|<dialog|<summary|Vite|<input/);
  const html = render(true);
  assert.match(html, /<summary[^>]*aria-label="React · 1 proyecto · 1 experiencia"/);
  assert.match(html, /href="#experiencia-1">Estudio/);
  assert.match(html, /href="#proyecto-1">Sitio/);
  assert.match(html, /Vite · 1 proyecto/);
  assert.doesNotMatch(html, /aria-label="Angular ·/);
});

test('cada diploma usa su ruta pública o el archivo privado de la vista previa', () => {
  const certificateId = 'cert-' + require('node:crypto').randomUUID();
  const achievements = [{ title: 'Curso', certificateId }, { title: 'Proyecto' }, { title: 'Otro', certificateId: '../cv' }];
  const render = certificates => renderToStaticMarkup(React.createElement(AchievementsSection, { achievements, certificates }));
  const published = render();
  assert.equal(published.match(/class="social-link certificate-link"/g).length, 1);
  assert.equal(published.match(/aria-haspopup="dialog"/g).length, 1);
  assert.ok(published.includes(`src="/api/certificates/${certificateId}/preview.webp"`));
  assert.ok(published.includes(`href="/api/certificates/${certificateId}"`));
  assert.match(published, /Ver diploma/);
  assert.doesNotMatch(render(new Map()), /<a /);
  const preview = render(new Map([[certificateId, { pdf: 'blob:privado', image: 'blob:imagen' }]]));
  assert.match(preview, /href="blob:privado"/);
  assert.match(preview, /src="blob:imagen"/);
  assert.doesNotMatch(preview, /\/api\/certificates/);
});

test('la formación permite enlazar cada institución de forma opcional', async () => {
  const course = { institution: 'Escuela', degree: 'Programación' };
  const education = [{ ...course, institutionUrl: 'https://example.com/' }, course];
  const saved = await validateChanges({ education }, ['education']);
  const html = renderToStaticMarkup(React.createElement(EducationSection, saved));
  assert.match(html, /href="https:\/\/example.com\/"/);
  assert.equal(html.match(/<a /g).length, 1);
  assert.doesNotMatch(html, /<img/);
  for (const url of ['javascript:alert(1)', 'mailto:foo', '//otro.host', '/\\otro.host', 'https://usr:pass@example.com', 123]) {
    const invalid = { education: [{ ...course, institutionUrl: url }] };
    await assert.rejects(validateChanges(invalid, ['education']), { status: 400 });
    await assert.rejects(validateChanges({ projects: [{ name: 'Prueba', status: 'Demo', image: url }] }, ['projects']), { status: 400 });
    assert.doesNotMatch(renderToStaticMarkup(React.createElement(EducationSection, invalid)), /href=|<img/);
  }
});

test('la presentación y los enlaces del CV se pueden leer sin cargar Three.js', () => {
  const profile = {
    name: 'Martín', role: 'Programador', headline: 'Desarrollo web',
    contact: { email: 'ejemplo@example.com', cvPdf: '/api/cv/download' }
  };
  const hero = renderToStaticMarkup(React.createElement(HeroSection, { profile, settings: {}, hasProjects: true }));
  assert.match(hero, /Martín/);
  assert.match(hero, /Programador/);
  assert.match(hero, /Desarrollo web/);
  assert.match(hero, /href="#proyectos"/);
  assert.match(hero, /href="#contacto"/);
  const empty = renderToStaticMarkup(React.createElement(HeroSection, { profile, settings: {}, hasProjects: false }));
  assert.doesNotMatch(empty, /href="#proyectos"/);
  const projects = [{ name: 'Web', image: '/ejemplo.png', demoUrl: 'https://example.com' }];
  const work = renderToStaticMarkup(React.createElement(ProjectsSection, { profile, projects }));
  assert.match(work, /src="\/ejemplo.png"/);
  assert.match(work, /href="https:\/\/example.com"/);
  const links = renderToStaticMarkup(React.createElement(ContactSection, { profile }));
  assert.match(links, /mailto:ejemplo@example.com/);
  assert.match(links, /href="\/api\/cv\/download"/);
});

// Simular sólo las señales del navegador. El reloj avanza un fotograma por llamada.
function mockWindow(t, reduce = false) {
  const win = Object.assign(new EventTarget(), { innerWidth: 1440, innerHeight: 900 });
  const reduced = Object.assign(new EventTarget(), { matches: reduce });
  const pointer = Object.assign(new EventTarget(), { matches: true });
  win.matchMedia = query => query.includes('reduced-motion') ? reduced : pointer;
  const observers = [];
  win.IntersectionObserver = class {
    constructor(callback, options) {
      this.emit = callback;
      this.options = options;
      this.observed = new Set();
      observers.push(this);
    }
    observe(node) { this.observed.add(node); }
    disconnect() { this.observed.clear(); }
  };
  const frames = new Map();
  let id = 0;
  const globals = {
    window: win, document: new EventTarget(), IntersectionObserver: win.IntersectionObserver,
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame(callback) { frames.set(++id, callback); return id; },
    cancelAnimationFrame(handle) { frames.delete(handle); }
  };
  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    globalThis[name] = value;
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : delete globalThis[name]);
  }
  return { reduced, pointer, frames, observers };
}

function browser(t, { reduce = false, context = {} } = {}) {
  const { reduced, pointer, frames, observers } = mockWindow(t, reduce);
  const intersect = isIntersecting => observers[0].emit([{ isIntersecting }]);
  const home = { top: 0, left: 680, width: 640, height: 560 };
  const figure = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => home,
    toggleAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; }
  });
  const dock = { getBoundingClientRect: () => ({ top: 772, left: 1308, width: 128, height: 112 }) };
  const canvas = Object.assign(new EventTarget(), {
    parentElement: dock,
    style: { removeProperty(key) { delete this[key]; } }
  });
  canvas.getContext = t.mock.fn(() => context);
  const renderer = {
    dispose: t.mock.fn(), resize: t.mock.fn(), render: t.mock.fn(),
    changeArchitecture: t.mock.fn(async () => true), pick: t.mock.fn(() => 1)
  };
  const createStack = t.mock.fn(() => renderer);
  const load = t.mock.fn(async () => ({ createStack }));
  const statuses = [];
  const stack = mountStack(figure, canvas, state => statuses.push(state), load);
  const observed = observers[0].observed;
  const tick = now => {
    assert.equal(frames.size, 1);
    const [[key, callback]] = frames;
    frames.delete(key);
    callback(now);
  };
  return { stack, canvas, renderer, load, createStack, frames, intersect, tick, statuses, reduced, pointer, home, figure, dock, observed };
}

test('los bloques repiten la entrada en ambos sentidos solo después de salir y respetan el foco', t => {
  const { observers } = mockWindow(t, true);
  const root = new EventTarget();
  root.previousElementSibling = { getBoundingClientRect: () => ({ bottom: 78 }) };
  const blocks = [-100, 100, 840, 950, 1050, 1150, 1300].map(top => ({
    getBoundingClientRect: () => ({ top, bottom: top + 50 }),
    dataset: {},
    style: {
      setProperty(key, value) { this[key] = value; },
      removeProperty(key) { delete this[key]; }
    }
  }));
  root.querySelectorAll = () => blocks;
  const cleanup = revealContent(root);
  const [exits, entrances] = observers;
  assert.equal(exits.options.rootMargin, '-78px 0px 0px');
  assert.equal(entrances.options.rootMargin, '-126px 0px -100px');
  for (const observer of observers) assert.deepEqual([...observer.observed], blocks);
  assert.equal(blocks[0].dataset.from, 'top');
  assert.equal(blocks[1].dataset.reveal, undefined);
  const row = blocks.slice(2, 6);
  const delays = () => row.map(node => node.style['--reveal-delay']);
  const enter = () => entrances.emit(row.map((target, i) => ({
    target, isIntersecting: true, boundingClientRect: { top: 200 + 100 * i }
  })));
  const leave = bottom => exits.emit(row.map(target => ({
    target, isIntersecting: false, boundingClientRect: { bottom }
  })));
  enter();
  assert.ok(row.every(node => node.dataset.reveal === 'visible' && node.dataset.from === 'bottom'));
  assert.deepEqual(delays(), ['0ms', '100ms', '200ms', '300ms']);
  entrances.emit([{ target: row[0], isIntersecting: false }]);
  assert.equal(row[0].dataset.reveal, 'visible');
  leave(75);
  assert.ok(row.every(node => node.dataset.reveal === 'waiting' && node.dataset.from === 'top'));
  enter();
  assert.deepEqual(delays(), ['300ms', '200ms', '100ms', '0ms']);
  leave(1000);
  enter();
  assert.ok(row.every(node => node.dataset.reveal === 'visible' && node.dataset.from === 'bottom'));
  root.closest = () => blocks[6];
  root.dispatchEvent(new Event('focusin'));
  assert.equal(blocks[6].dataset.reveal, undefined);
  cleanup();
  assert.ok(observers.every(observer => observer.observed.size === 0));
  assert.ok(blocks.every(node => !node.dataset.reveal && !node.dataset.from && !node.style['--reveal-delay']));
  delete window.IntersectionObserver;
  assert.equal(revealContent(root), undefined);
});

test('cada arquitectura comparte las tres capas, el emblema y la paleta con su ilustración sin WebGL', () => {
  assert.deepEqual(architectures.map(design => design.layers.map(layer => layer.tech)), [
    ['React', 'Express', 'Turso'], ['ASP.NET', '.NET', 'Oracle'], ['Compose', 'Kotlin', 'SQLite']
  ]);
  assert.equal(new Set(architectures.map(design => design.symbol)).size, 3);
  for (const design of architectures) {
    const svg = decodeURIComponent(posterUrl(design));
    assert.ok(svg.includes(design.symbol));
    assert.ok(decodeURIComponent(textureUrl(design, 0)).includes(design.symbol));
    for (const [i, layer] of design.layers.entries()) {
      assert.ok(layer.detail);
      assert.ok(svg.includes(layer.light));
      assert.ok(decodeURIComponent(textureUrl(design, i)).includes(layer.light));
    }
  }
  assert.deepEqual([.27, .525, .75].map(y => posterLayer(.5, y)), [0, 1, 2]);
  assert.equal(posterLayer(0, .5), -1);
  assert.equal(posterLayer(.5, 0), -1);
});

test('el puntero ilumina las placas gradualmente sin mover la geometría que detecta el mouse', async t => {
  const { stack, renderer, intersect, tick } = browser(t);
  intersect(true);
  await nextTurn();
  tick(0);
  const pose = renderer.render.mock.calls[0].arguments[0];
  stack.select(-1, 0);
  tick(40);
  const first = pose.highlight[0];
  assert.ok(first > 0 && first < 1);
  tick(80);
  assert.ok(pose.highlight[0] > first);
  stack.select(-1, 1);
  tick(120);
  assert.ok(pose.highlight[0] > 0 && pose.highlight[1] > 0);
  assert.deepEqual(pose.active, [0, 0, 0]);

  stack.select(2);
  tick(160);
  const height = pose.active[2];
  assert.ok(height > 0);
  stack.select(2, 1);
  tick(200);
  assert.ok(pose.active[2] > height);
  assert.equal(pose.active[1], 0);
  assert.equal(pose.level, 2);
  stack.dispose();
});

test('el cambio de tema alcanza la esquina más alejada y resiste dos cambios seguidos', async t => {
  const { reduced } = mockWindow(t);
  const button = { getBoundingClientRect: () => ({ left: 1180, top: 20, width: 40, height: 40 }) };
  const vars = new Map();
  const style = { setProperty: (key, value) => vars.set(key, value), removeProperty: key => vars.delete(key) };
  const root = document.documentElement = { style, dataset: {} };
  const update = t.mock.fn();
  const pending = [];
  document.startViewTransition = callback => {
    const { promise, resolve } = Promise.withResolvers();
    pending.push(resolve);
    callback();
    return { ready: Promise.resolve(), finished: promise };
  };
  revealTheme(button, update);
  assert.equal(vars.get('--theme-x'), '1200px');
  assert.equal(vars.get('--theme-y'), '40px');
  assert.equal(vars.get('--theme-radius'), Math.ceil(Math.hypot(1200, 860)) + 'px');
  revealTheme(button, update, { x: 0, y: 311 });
  assert.equal(vars.get('--theme-x'), '0px');
  assert.equal(vars.get('--theme-y'), '311px');
  assert.equal(vars.get('--theme-radius'), Math.ceil(Math.hypot(1440, 589)) + 'px');
  pending[0]();
  await nextTurn();
  assert.ok('themeSwitch' in root.dataset);
  pending[1]();
  await nextTurn();
  assert.equal(vars.size, 0);
  assert.ok(!('themeSwitch' in root.dataset));

  reduced.matches = true;
  revealTheme(button, update);
  reduced.matches = false;
  delete document.startViewTransition;
  revealTheme(button, update);
  assert.equal(update.mock.callCount(), 4);
  assert.equal(pending.length, 2);
});

test('la escena conserva la pose durante el barrido, incluso con cambios rápidos y pausa manual', async t => {
  const { stack, tick, intersect, renderer, frames, statuses } = browser(t);
  const button = { getBoundingClientRect: () => ({ left: 10, top: 10, width: 32, height: 32 }) };
  document.documentElement = { dataset: {}, style: { setProperty() {}, removeProperty() {} } };
  const pending = [];
  document.startViewTransition = callback => {
    const deferred = Promise.withResolvers();
    pending.push(deferred);
    callback();
    return { ready: Promise.resolve(), finished: deferred.promise };
  };
  intersect(true);
  await nextTurn();
  tick(0);
  tick(32);
  const pose = renderer.render.mock.calls.at(-1).arguments[0];
  const before = pose.time;
  revealTheme(button, () => {});
  revealTheme(button, () => {});
  pending[0].resolve();
  await nextTurn();
  intersect(true);
  assert.equal(frames.size, 0);
  pending[1].resolve();
  await nextTurn();
  tick(830);
  assert.equal(pose.time, before);
  tick(850);
  assert.ok(pose.time > before);
  assert.deepEqual(statuses, ['playing']);

  stack.pause(true);
  revealTheme(button, () => {});
  pending[2].reject(new Error('Captura interrumpida'));
  await nextTurn();
  assert.equal(frames.size, 0);
  assert.equal(statuses.at(-1), 'paused');
  stack.pause(false);
  tick(1400);
  stack.dispose();
});

test('la selección anterior a la carga se conserva y las capas responden incluso en pausa', async t => {
  const { stack, renderer, load, createStack, frames, intersect, tick, statuses } = browser(t);
  await stack.changeArchitecture(architectures[1]);
  assert.equal(stack.pick(.5, .5), -1);
  intersect(true);
  await nextTurn();
  tick(0);
  assert.equal(createStack.mock.calls[0].arguments[3], architectures[1]);
  assert.equal(stack.pick(.5, .5), 1);
  stack.pause(true);
  assert.equal(frames.size, 0);
  await stack.changeArchitecture(architectures[2]);
  stack.select(2);
  tick(100);
  const [pose] = renderer.render.mock.calls.at(-1).arguments;
  assert.equal(pose.time, 0);
  assert.deepEqual(pose.active, [0, 0, 1]);
  assert.equal(pose.level, 2);
  assert.equal(frames.size, 0);
  assert.equal(statuses.at(-1), 'paused');
  assert.equal(renderer.changeArchitecture.mock.calls[0].arguments[0], architectures[2]);
  assert.equal(load.mock.callCount(), 1);
  stack.dispose();
});

test('la señal recorre las placas y el cambio de arquitectura respeta movimiento reducido', async t => {
  const { stack, renderer, intersect, tick, reduced, home } = browser(t);
  // Dejar la figura debajo del encabezado para aislar el pulso del efecto de scroll.
  home.top = 160;
  window.dispatchEvent(new Event('scroll'));
  intersect(true);
  await nextTurn();
  tick(0);
  stack.select(0);
  tick(50);
  stack.select(1);
  tick(100);
  const pose = () => renderer.render.mock.calls.at(-1).arguments[0];
  assert.ok(pose().level > 0 && pose().level < 1);
  await stack.changeArchitecture(architectures[1]);
  tick(150);
  assert.ok(pose().spread > 0);
  reduced.matches = true;
  stack.select(2);
  tick(200);
  assert.equal(pose().level, 2);
  assert.equal(pose().spread, 0);
  stack.dispose();
});

test('la misma escena sigue al mouse en toda la ventana, incluso al quedar en la esquina', async t => {
  const { stack, home, figure, dock, renderer, load, canvas, observed, intersect, tick, pointer } = browser(t);
  const move = (clientX, clientY, pointerType = 'mouse') =>
    window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX, clientY, pointerType }));
  assert.deepEqual([...observed], [canvas]);
  home.top = 120;
  window.dispatchEvent(new Event('scroll'));
  intersect(true);
  await nextTurn();
  tick(0);
  assert.equal(renderer.resize.mock.calls.at(-1).arguments[0], figure);
  assert.match(canvas.style.transform, /scale\(5\)/);
  move(40, 40);
  figure.dispatchEvent(new Event('pointerleave'));
  tick(50);
  const [pose] = renderer.render.mock.calls.at(-1).arguments;
  assert.ok(pose.x < 0 && pose.y < 0);
  const first = { ...pose };
  tick(100);
  assert.ok(pose.time > first.time && pose.x < first.x);

  home.top = -800;
  window.dispatchEvent(new Event('scroll'));
  move(1440, 900);
  move(0, 0, 'touch');
  tick(150);
  tick(200);
  assert.ok(pose.x > 0 && pose.y > 0);
  assert.equal(figure['data-detached'], true);
  assert.equal(canvas.style.transform, 'none');
  assert.equal(renderer.resize.mock.calls.at(-1).arguments[0], dock);
  assert.equal(load.mock.callCount(), 1);
  const x = pose.x;
  pointer.matches = false;
  pointer.dispatchEvent(new Event('change'));
  move(1440, 900);
  tick(250);
  assert.ok(pose.x < x);

  home.top = 120;
  window.dispatchEvent(new Event('scroll'));
  tick(300);
  assert.equal(figure['data-detached'], false);
  assert.equal(renderer.resize.mock.calls.at(-1).arguments[0], figure);
  assert.equal(load.mock.callCount(), 1);
  stack.dispose();
  window.dispatchEvent(new Event('scroll'));
  assert.equal(canvas.style.transform, undefined);
});

test('con movimiento reducido la escena arranca sola y sigue el mouse con menor intensidad', async t => {
  const { stack, canvas, renderer, load, frames, intersect, tick, statuses, reduced } = browser(t, { reduce: true });
  intersect(true);
  await nextTurn();
  tick(0);
  assert.equal(canvas.getContext.mock.callCount(), 1);
  assert.equal(statuses.at(-1), 'playing');
  window.dispatchEvent(Object.assign(new Event('pointermove'), {
    clientX: window.innerWidth, clientY: window.innerHeight, pointerType: 'mouse'
  }));
  tick(50);
  const [pose] = renderer.render.mock.calls.at(-1).arguments;
  const first = { ...pose };
  assert.ok(first.time > 0 && first.time < 0.05 && first.x > 0 && first.y > 0);
  reduced.matches = false;
  reduced.dispatchEvent(new Event('change'));
  tick(100);
  assert.ok(pose.time - first.time > first.time);
  assert.ok(pose.x - first.x > first.x);
  assert.equal(load.mock.callCount(), 1);
  stack.pause(true);
  reduced.matches = true;
  reduced.dispatchEvent(new Event('change'));
  assert.equal(statuses.at(-1), 'paused');
  assert.equal(frames.size, 0);
  stack.pause(false);
  tick(150);
  assert.equal(statuses.at(-1), 'playing');
  stack.dispose();
  assert.equal(frames.size, 0);
});

test('se suspende fuera de pantalla, en segundo plano y al pausar. Libera la escena al desmontar', async t => {
  const { stack, renderer, load, frames, intersect, tick, reduced, statuses } = browser(t);
  assert.equal(load.mock.callCount(), 0);
  intersect(true);
  await nextTurn();
  tick(0);
  stack.select(1);
  tick(32);
  const [pose] = renderer.render.mock.calls.at(-1).arguments;
  assert.ok(pose.active[1] > 0 && pose.spread > 0);
  intersect(false);
  assert.equal(frames.size, 0);
  intersect(true);
  tick(70);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  tick(100);
  stack.pause(true);
  assert.equal(statuses.at(-1), 'paused');
  assert.equal(frames.size, 0);
  stack.pause(false);
  tick(115);
  reduced.matches = true;
  reduced.dispatchEvent(new Event('change'));
  assert.equal(statuses.at(-1), 'playing');
  tick(125);
  reduced.matches = false;
  reduced.dispatchEvent(new Event('change'));
  tick(140);
  assert.equal(load.mock.callCount(), 1);
  stack.dispose();
  window.dispatchEvent(new Event('pageshow'));
  assert.equal(frames.size, 0);
  assert.equal(renderer.dispose.mock.callCount(), 1);
});

test('sin WebGL2 se mantiene la ilustración sin importar la escena', t => {
  const { stack, load, statuses, frames, intersect } = browser(t, { context: null });
  intersect(true);
  assert.equal(statuses.at(-1), 'unavailable');
  assert.equal(frames.size, 0);
  assert.equal(load.mock.callCount(), 0);
  stack.dispose();
});

test('la pérdida de contexto detiene el renderizado y restaura la ilustración', async t => {
  const { stack, canvas, renderer, statuses, frames, intersect, tick } = browser(t);
  intersect(true);
  await nextTurn();
  tick(0);
  canvas.dispatchEvent(new Event('webglcontextlost'));
  assert.equal(statuses.at(-1), 'unavailable');
  assert.equal(frames.size, 0);
  stack.dispose();
  assert.equal(renderer.dispose.mock.callCount(), 1);
});
