const { contentError } = require('./contentValidation');

const clean = value => typeof value === 'string'
  ? value.normalize('NFC').replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim() : '';
const list = items => Array.isArray(items) ? items.map(clean).filter(Boolean) : [];
const label = (...parts) => parts.map(clean).filter(Boolean).join('  ·  ');

function contacts(profile, choices) {
  const result = [];
  for (const key of choices) {
    const value = clean(key === 'location' ? profile.location : profile.contact[key]);
    if (!value) continue;
    if (key === 'location') result.push({ text: value });
    else if (key === 'email') result.push({ text: value, link: 'mailto:' + value });
    else if (URL.canParse(value)) {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue;
      const text = (url.host + url.pathname).replace(/^www\./, '').replace(/\/$/, '');
      result.push({ text, link: url.origin + url.pathname });
    }
  }
  return result;
}

// Copiar sólo los textos del CV breve. Nunca incluir el JSON, el plan ni los adjuntos.
async function resumeContent(data, en = false) {
  const { cvSections, displayProfile } = await import('../../shared/cvExport.mjs');
  const titles = en ? {
    profile: 'Professional profile', experience: 'Work experience', skills: 'Technical skills',
    projects: 'Selected projects', education: 'Education', achievements: 'Achievements and certifications'
  } : cvSections;
  const { publicEducation } = await import('../../shared/publicEducation.mjs');
  const profile = displayProfile(data.profile, data.settings);
  const options = data.settings.cvExport;
  const sections = [];
  function add(key, entries) {
    if (!options.sections.includes(key)) return;
    const items = entries.filter(item => item.title || item.body.length);
    if (items.length) sections.push({ title: titles[key], items });
  }

  add('profile', [{ body: list([profile.headline || profile.summary]) }]);
  add('experience', data.experience.map(job => ({
    title: label(job.position, job.company), note: clean(job.period),
    body: [clean(job.summary), ...list(job.responsibilities).slice(0, 3).map(text => '- ' + text)].filter(Boolean)
  })));
  const skills = new Set(list(profile.primaryTechnologies));
  const languages = [];
  for (const group of data.skills) {
    const items = list(group.items).slice(0, 2);
    if (/^(idiomas?|languages?)$/i.test(clean(group.category))) languages.push(...items);
    else items.forEach(item => skills.add(item));
  }
  add('skills', [{ body: list([[...skills].join(', '), languages.length && label(en ? 'Languages' : 'Idiomas', ...languages)]) }]);
  add('projects', data.projects.slice(0, 2).map(project => ({
    title: clean(project.name), note: list(project.technologies).join(', '),
    body: list([project.description])
  })));
  add('education', data.education.map(publicEducation).map(item => ({
    title: clean(item.degree), note: clean(item.period), body: list([item.institution])
  })));
  add('achievements', data.achievements.map(item => ({
    title: label(item.title, item.issuer), note: clean(item.date), body: []
  })));
  if (!sections.length) throw contentError(400, 'Elegí al menos una sección con contenido para el PDF.');
  return { lang: en ? 'en' : 'es-AR', name: clean(profile.name), role: clean(profile.role), contacts: contacts(profile, options.contacts), sections };
}

const ink = '#12273b';
const accent = '#006b61';
const secondary = '#42586a';
const normal = 'Helvetica';
const bold = 'Helvetica-Bold';

function layout(doc, cv, size) {
  const left = 40;
  const right = doc.page.width - left;
  const width = right - left;
  const bottom = doc.page.height - 34;
  const font = (pt, color = ink, face = normal) => doc.font(face).fontSize(pt).fillColor(color);
  const body = { width, lineGap: size * 0.2 };
  const bullet = { ...body, width: width - 8, indent: -8 };
  const rule = (x, y, end, color, weight) => doc.moveTo(x, y).lineTo(end, y).lineWidth(weight).strokeColor(color).stroke();
  rule(left, 32, left + 61, accent, 3);
  font(26, ink, bold).text(cv.name, left, 43, { width });
  font(14, accent, bold).text(cv.role, left, doc.y + 2, { width });

  let x = left;
  let y = doc.y + 7;
  for (const { text, link } of cv.contacts) {
    font(9.6, link ? accent : secondary);
    const length = doc.widthOfString(text);
    if (x > left && x + length > right) {
      x = left;
      y = doc.y + 3;
    }
    doc.text(text, x, y, { width: right - x, link });
    x += length + 16;
  }
  doc.y += 3;

  for (const section of cv.sections) {
    for (const [index, item] of section.items.entries()) {
      const titleSize = size + 0.7;
      const titleHeight = item.title ? font(titleSize, ink, bold).heightOfString(item.title, body) : 0;
      const titleWidth = item.title ? doc.widthOfString(item.title) : 0;
      const noteWidth = item.note ? font(size - 0.5).widthOfString(item.note) : 0;
      const inline = titleWidth + noteWidth + 12 < width;
      const noteHeight = !inline && item.note ? doc.heightOfString(item.note, body) : 0;
      font(size);
      const bodyHeight = item.body.reduce((total, text) =>
        total + doc.heightOfString(text, text.startsWith('- ') ? bullet : body), 0);
      const gap = item.body.length ? 6 : 2;
      // Mantener juntos el título de sección y la primera ficha. Los textos extensos fluyen a otra hoja.
      if (doc.y + (index ? gap : 32) + titleHeight + noteHeight + bodyHeight > bottom) doc.addPage();
      if (!index) {
        const top = doc.y + 11;
        font(12, accent, bold).text(section.title, left, top, { width });
        rule(left + doc.widthOfString(section.title) + 12, top + 6, right, '#bad6d2', 0.75);
        doc.y += 5;
      } else doc.y += gap;
      if (item.title) {
        const top = doc.y;
        font(titleSize, ink, bold).text(item.title, left, top, body);
        if (item.note) {
          font(size - 0.5, secondary);
          if (inline) {
            const after = doc.y;
            doc.text(item.note, right - noteWidth, top + 1, { lineBreak: false });
            doc.y = after;
          } else doc.text(item.note, left, doc.y, body);
        }
      }
      for (const text of item.body) {
        const isBullet = text.startsWith('- ');
        font(size).text(text, left + (isBullet ? 8 : 0), doc.y, isBullet ? bullet : body);
      }
    }
  }
}

async function renderResume(cv) {
  if (JSON.stringify(cv).length > 32000) {
    throw contentError(400, 'El CV es demasiado extenso. Acortá los textos o elegí menos secciones.');
  }
  // En Vercel fontkit requiere un import de ES Modules, también desde CommonJS.
  const { default: PDFDocument } = await import('pdfkit');
  // Priorizar una hoja sin recortar texto ni bajar de 10 puntos.
  for (const size of [10.8, 10.4, 10]) {
    const doc = new PDFDocument({
      size: 'A4', margin: 34, lang: cv.lang, bufferPages: true,
      info: { Title: 'CV - ' + cv.name, Author: cv.name }
    });
    layout(doc, cv, size);
    const count = doc.bufferedPageRange().count;
    doc.end();
    if (count > 1 && size > 10) continue;
    const chunks = [];
    for await (const chunk of doc) chunks.push(chunk);
    return Buffer.concat(chunks);
  }
}

module.exports = { resumeContent, renderResume };
