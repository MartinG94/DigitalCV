const { maxEvents } = require('./analyticsRepository');

const dayMs = 86400000;
// Los cortes de día del portfolio siguen la hora de Córdoba (UTC−3).
function dayKey(time) {
  return new Date(time - 3 * 3600000).toISOString().slice(0, 10);
}

function ranked(items) {
  return [...items].sort((a, b) => b.count - a.count || (b.views || 0) - (a.views || 0) ||
    a.label.localeCompare(b.label, 'es'));
}

function countBy(events, getKey) {
  const counts = new Map();
  for (const event of events) {
    const key = getKey(event);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  }
  return ranked([...counts].map(([label, count]) => ({ label, count })));
}

function interest(events) {
  const projects = new Map();
  const skills = new Map();
  const videos = new Map();
  let projectActions = 0;
  let videoPlays = 0;
  let skillOpens = 0;

  for (const event of events) {
    const { type, target, label } = event;
    if (typeof label !== 'string') continue;
    if (type === 'click' && ['skill-open', 'skill-related'].includes(target) && label.startsWith('skill:')) {
      const name = label.slice(6).trim();
      if (!name) continue;
      const skill = skills.get(name) || { label: name, count: 0, related: 0 };
      skill.count++;
      if (target === 'skill-related') skill.related++;
      skills.set(name, skill);
      skillOpens++;
      continue;
    }
    if (!label.startsWith('project:') || !['project_view', 'video_play', 'click'].includes(type)) continue;
    const name = label.slice(8).trim();
    if (!name) continue;
    const project = projects.get(name) || { label: name, count: 0, views: 0, cases: 0, videos: 0, links: 0, images: 0 };
    projects.set(name, project);
    if (type === 'project_view') {
      project.views++;
      continue;
    }
    project.count++;
    projectActions++;
    if (type === 'video_play') {
      const video = videos.get(name) || { label: name, count: 0, sum: 0, watched90: 0 };
      video.count++;
      video.sum += event.progress;
      if (event.progress >= 90) video.watched90++;
      videos.set(name, video);
      project.videos++;
      videoPlays++;
    } else if (target === 'project-case') project.cases++;
    else if (target === 'project-image') project.images++;
    else project.links++;
  }
  return {
    projectActions, videoPlays, skillOpens,
    projects: ranked(projects.values()), skills: ranked(skills.values()),
    videos: ranked(videos.values()).map(({ sum, ...video }) => ({ ...video, average: Math.round(sum / video.count) }))
  };
}

function isVisit(event) {
  return event.type === 'page_view' && (!event.section || event.section === 'home' ||
    (event.section === 'lab' && /^\/(?:en\/)?lab(?:\/|$)/.test(event.path)));
}

function buildSummary(events, days = 0, now = Date.now(), recent = 10) {
  const today = Date.parse(dayKey(now) + 'T00:00:00-03:00');
  const start = days ? today - (days - 1) * dayMs : -Infinity;
  const previousStart = start - days * dayMs;
  const current = [];
  const prior = [];
  for (const event of events) {
    const time = Date.parse(event.createdAt);
    if (!Number.isFinite(time) || time > now) continue;
    if (time >= start) current.push(event);
    else if (time >= previousStart) prior.push(event);
  }
  const truncated = events.length >= maxEvents;
  const oldest = events[0]?.createdAt;
  const firstDay = truncated ? dayKey(Date.parse(oldest)) : null;
  const visits = current.filter(isVisit);
  const sections = current.filter(event => event.type === 'page_view' && !isVisit(event));
  const clicks = current.filter(event => event.type === 'click');
  const countTarget = target => clicks.filter(event => event.target === target).length;
  const countSection = names => sections.filter(event => names.includes(event.section)).length;
  const stats = interest(current);
  let previous = null;
  if (prior.length && (!truncated || Date.parse(oldest) <= previousStart)) {
    const { projectActions, skillOpens, videoPlays } = interest(prior);
    previous = { totalVisits: prior.filter(isVisit).length, projectActions, skillOpens, videoPlays };
  }
  const daily = new Map();
  const scroll = { measured: 0, 25: 0, 50: 0, 75: 0, 100: 0 };
  for (const visit of visits) {
    const day = dayKey(Date.parse(visit.createdAt));
    daily.set(day, (daily.get(day) || 0) + 1);
    if (Number.isInteger(visit.progress)) {
      scroll.measured++;
      for (const step of [25, 50, 75, 100]) if (visit.progress >= step) scroll[step]++;
    }
  }
  const visitsByDay = days ? Array.from({ length: days }, (_, i) => {
    const label = dayKey(start + i * dayMs);
    return { label, count: daily.get(label) || 0 };
  }).filter(item => !firstDay || item.label >= firstDay) : [...daily].map(([label, count]) => ({ label, count })).slice(-14);
  const first = stats.projects[0];
  return {
    ...stats, scroll, previous, days, truncated, oldest,
    totalVisits: visits.length, totalClicks: clicks.length, visitsByDay,
    topSections: countBy(sections, event => event.section).slice(0, 8),
    topClickedItems: countBy(clicks, event => event.target || event.label).slice(0, 8),
    lastVisit: visits.at(-1)?.createdAt || null,
    profileVisits: countSection(['profile', 'sobre-mi']),
    projectVisits: countSection(['projects', 'proyectos']),
    contactVisits: countSection(['contact', 'contacto']),
    linkedinClicks: countTarget('linkedin'), githubClicks: countTarget('github'),
    githubProfileClicks: clicks.filter(event => event.target === 'github' && !event.label?.startsWith('project:')).length,
    cvClicks: countTarget('cv-download'), emailClicks: countTarget('email'),
    topProject: first?.count ? { label: 'project:' + first.label, count: first.count } : null,
    recentEvents: current.slice(-recent).reverse()
  };
}

module.exports = { buildSummary };
