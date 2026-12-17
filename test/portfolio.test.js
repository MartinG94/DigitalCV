const assert = require('node:assert/strict');
const { test } = require('node:test');
const { setImmediate: nextTurn } = require('node:timers/promises');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { mountStack } = require('../client/src/scene/mountStack.js');
const { HeroSection, ProjectsSection, EducationSection, ContactSection } = require('../client/src/sections/Sections.js');
const { validateChanges } = require('../server/services/contentValidation');
const { existsSync, readdirSync } = require('node:fs');
const path = require('node:path');

test('el build solo incorpora las vistas públicas, sin copiar el directorio de CV privados', () => {
  const dist = path.join(__dirname, '../client/dist');
  assert.deepEqual(readdirSync(path.join(dist, 'previews')).sort(),
    readdirSync(path.join(__dirname, '../client/static/previews')).sort());
  assert.equal(existsSync(path.join(dist, 'cv')), false);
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
function browser(t, { reduce = false, context = {} } = {}) {
  const win = new EventTarget();
  const reduced = Object.assign(new EventTarget(), { matches: reduce });
  const pointer = Object.assign(new EventTarget(), { matches: true });
  win.matchMedia = query => query.includes('reduced-motion') ? reduced : pointer;
  let intersect;
  win.IntersectionObserver = class {
    constructor(callback) { intersect = isIntersecting => callback([{ isIntersecting }]); }
    observe() {}
    disconnect() {}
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
  const figure = new EventTarget();
  figure.getBoundingClientRect = () => ({ top: 0, left: 0, width: 640, height: 560 });
  const canvas = new EventTarget();
  canvas.getContext = t.mock.fn(() => context);
  const renderer = { dispose: t.mock.fn(), resize: t.mock.fn(), render: t.mock.fn() };
  const load = t.mock.fn(async () => ({ createStack: () => renderer }));
  const statuses = [];
  const stack = mountStack(figure, canvas, state => statuses.push(state), load);
  const tick = now => {
    assert.equal(frames.size, 1);
    const [[key, callback]] = frames;
    frames.delete(key);
    callback(now);
  };
  return { stack, canvas, renderer, load, frames, intersect, tick, statuses, reduced };
}

test('con movimiento reducido la escena sólo se carga por elección expresa', async t => {
  const { stack, canvas, load, frames, intersect, tick, statuses } = browser(t, { reduce: true });
  intersect(true);
  assert.equal(canvas.getContext.mock.callCount(), 0);
  assert.equal(load.mock.callCount(), 0);
  assert.equal(statuses.at(-1), 'static');
  stack.pause(false);
  await nextTurn();
  tick(0);
  assert.equal(statuses.at(-1), 'playing');
  assert.equal(load.mock.callCount(), 1);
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
  assert.equal(statuses.at(-1), 'static');
  assert.equal(frames.size, 0);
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
