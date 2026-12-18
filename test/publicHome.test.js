const assert = require('node:assert/strict');
const { test } = require('node:test');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const sharp = require('sharp');

// PDF de prueba de una sola página, sin usar archivos personales.
function samplePdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Resources << >> >>'
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((value, index) => {
    const offset = String(pdf.length).padStart(10, '0');
    pdf += (index + 1) + ' 0 obj\n' + value + '\nendobj\n';
    return offset + ' 00000 n \n';
  });
  const start = pdf.length;
  pdf += 'xref\n0 4\n0000000000 65535 f \n' + offsets.join('');
  return Buffer.from(pdf + 'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
}

test('la portada entrega la misma versión pública al navegador y al buscador', async t => {
  process.env.TURSO_DATABASE_URL = 'file::memory:';
  delete process.env.TURSO_AUTH_TOKEN;
  process.env.NODE_ENV = 'production';
  process.env.ADMIN_USER = 'prueba';
  process.env.JWT_SECRET = randomUUID();
  const { closeDatabase } = require('../server/config/database');
  const { signAdminToken } = require('../server/middleware/authMiddleware');
  const { importDraft, publishDraft, stageDraftCertificate, saveDraft } = require('../server/services/contentRepository');
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await closeDatabase();
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = (path, options) => fetch(base + path, options);
  const auth = { headers: { Authorization: 'Bearer ' + signAdminToken('prueba') } };
  const title = 'Perfil | Sistemas y salud';
  const subtitle = 'Software para salud </script><script>texto</script> & $&';
  await importDraft({
    profile: { name: 'Nombre de prueba', role: 'Analista' },
    settings: { siteTitle: title, heroSubtitle: subtitle, email: 'ejemplo@example.org', github: 'https://github.com/example' },
    projects: [{ name: 'Proyecto de prueba', status: 'Demo' }],
    education: [{ institution: 'Facultad', degree: 'Sistemas', details: 'Detalle reservado',
      studyPlan: { totalSubjects: 40, approvedSubjects: [{ name: 'Materia privada' }] } }],
    experience: [{ company: 'Centro de ejemplo', position: 'Programador', period: 'May 2023 – Actualidad' }],
    skills: [], achievements: []
  });
  const certificateId = await stageDraftCertificate(1, samplePdf());
  const course = { title: 'Curso terminado', certificateId };
  await saveDraft({ achievements: [course] }, 1);
  const preview = '/api/certificates/' + certificateId + '/preview.webp';
  const privatePreview = '/api/admin/draft/certificates/' + certificateId + '/preview.webp?revision=2';

  await t.test('la miniatura privada exige sesión y revisión, incluso cuando ya fue generada', async () => {
    assert.equal((await get(privatePreview)).status, 401);
    const response = await get(privatePreview, auth);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.match(response.headers.get('cache-control'), /no-store/);
    const { width, height } = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    assert.ok(width <= 1600 && width > 1200 && Math.abs(width / height - 1.5) < 0.01);
    assert.equal((await get(preview)).status, 404);
    assert.equal((await get('/')).status, 404);
  });

  await publishDraft(2);
  await saveDraft({ profile: { name: 'Borrador reservado', role: 'Otro' }, achievements: [] }, 3);

  await t.test('el HTML incluye el contenido, los metadatos y el JSON público sin ejecutar JavaScript', async () => {
    const response = await get('/');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(response.headers.get('cache-control'), /no-cache/);
    const html = await response.text();
    assert.equal(html.match(/<title>/g).length, 1);
    assert.ok(html.includes('<title>' + title + '</title>'));
    assert.match(html, /rel="canonical" href="https:\/\/martinguillen\.vercel\.app\/"/);
    assert.match(html, /property="og:description" content="Software para salud/);
    assert.match(html, /property="og:image" content="https:\/\//);
    assert.doesNotMatch(html, /Borrador reservado|Detalle reservado|Materia privada|studyPlan|<script>texto|noindex/);
    const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
    assert.match(main, /<h1>Nombre de prueba/);
    assert.match(main, /aria-label="Elegir arquitectura".*DigitalCV.*Salud.*Android/s);
    assert.match(main, /class="stack-poster"/);
    assert.match(main, /Guardar un borrador/);
    assert.match(main, /<noscript>.*reserva de turno.*SQLite.*<\/noscript>/s);
    assert.match(main, /class="current-job" href="#experiencia".*Centro de ejemplo/s);
    assert.match(main, /id="inicio".*id="experiencia".*id="proyectos"/s);
    assert.match(html, /<nav[^>]*>.*href="#experiencia".*href="#proyectos".*<\/nav>/s);
    assert.match(main, /<h3>Proyecto de prueba<\/h3>/);
    assert.match(main, /<h3>Curso terminado<\/h3>/);
    assert.ok(main.includes('src="' + preview + '"'));
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(ld['@type'], 'ProfilePage');
    assert.equal(ld.mainEntity['@type'], 'Person');
    assert.equal(ld.mainEntity.description, subtitle);
    assert.deepEqual(ld.mainEntity.sameAs, ['https://github.com/example']);
    const data = JSON.parse(html.match(/id="public-cv">([\s\S]*?)<\/script>/)[1]);
    assert.deepEqual(data, await (await get('/api/cv')).json());
  });

  await t.test('solo la portada está en el sitemap y al retirar un logro deja de servirse su imagen', async () => {
    const sitemap = await (await get('/sitemap.xml')).text();
    assert.equal(sitemap.match(/<loc>/g).length, 1);
    assert.match(sitemap, /<loc>https:\/\/martinguillen\.vercel\.app\/<\/loc>/);
    assert.match(await (await get('/robots.txt')).text(), /Sitemap: https:\/\/martinguillen\.vercel\.app\/sitemap.xml/);
    assert.equal((await get(privatePreview, auth)).status, 409);
    const response = await get(preview);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex');
    await publishDraft(4);
    assert.equal((await get(preview)).status, 404);
    const changed = await (await get('/')).text();
    assert.match(changed, /<h1>Borrador reservado/);
    assert.ok(!changed.includes(certificateId));
  });
});
