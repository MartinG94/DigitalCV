// Demo de diseño local y de solo lectura, sin base de datos ni editor.
const express = require('express');
const path = require('node:path');

const names = ['profile', 'settings', 'projects', 'experience', 'education', 'skills', 'achievements', 'experiments'];
const example = Object.fromEntries(names.map(name => [name, require(`../server/data/${name}.json`)]));
example.settings.cvUrl = '';
example.experiments = example.experiments.filter(item => item.visible === true);
example.profile.contact = { ...example.profile.contact, cvPdf: '' };

const app = express();
app.get('/api/cv', (_req, res) => res.json(example));
app.post('/api/interaction', (_req, res) => res.sendStatus(204));
app.get(['/lab', '/lab/:slug'], (_req, res) => res.sendFile(path.join(__dirname, '..', 'client', 'dist', 'index.html')));
app.use(express.static(path.join(__dirname, '..', 'client', 'dist')));

const server = app.listen(0, '127.0.0.1', () => {
  console.log(`Demo local con datos de ejemplo http://127.0.0.1:${server.address().port}/`);
});
