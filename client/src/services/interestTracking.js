import { trackEvent } from './trackingService.js';
import { cardId } from '../components/skillLinks.js';

function eventKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
}

// Sólo informa el avance máximo de una apertura. No guarda identificadores del visitante.
function progressReporter(event, send) {
  const key = eventKey();
  let previous = -1;
  return progress => {
    if (progress <= previous) return;
    previous = progress;
    send({ ...event, eventKey: key, progress });
  };
}

export function playedPercent(video) {
  if (!Number.isFinite(video.duration) || video.duration <= 0) return 0;
  // played contiene intervalos disjuntos. Adelantar y volver a ver no suma tiempo extra.
  const ranges = video.played;
  let seconds = 0;
  for (let i = 0; i < ranges.length; i++) seconds += ranges.end(i) - ranges.start(i);
  return Math.min(100, Math.round(100 * seconds / video.duration));
}

export function observePlayback(video, title, send = trackEvent) {
  const report = progressReporter({ type: 'video_play', section: 'proyectos', label: 'project:' + title }, send);
  let started = false;
  let next = 25;
  function playing() {
    started = true;
    report(0);
  }
  function checkpoint() {
    if (!started) return;
    const percent = playedPercent(video);
    if (percent < next) return;
    report(percent);
    next = [50, 75, 90, 100].find(step => step > percent) ?? 101;
  }
  function flush() {
    if (started) report(playedPercent(video));
  }
  function visibility() {
    if (document.hidden) flush();
  }
  video.addEventListener('playing', playing);
  video.addEventListener('timeupdate', checkpoint);
  video.addEventListener('pause', flush);
  video.addEventListener('ended', flush);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', visibility);
  return () => {
    flush();
    video.removeEventListener('playing', playing);
    video.removeEventListener('timeupdate', checkpoint);
    video.removeEventListener('pause', flush);
    video.removeEventListener('ended', flush);
    window.removeEventListener('pagehide', flush);
    document.removeEventListener('visibilitychange', visibility);
  };
}

export function observePortfolio(projects = []) {
  const report = progressReporter({ type: 'page_view', section: 'home', label: 'Landing principal' }, trackEvent);
  function depth() {
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const position = Math.max(0, window.scrollY);
    const end = position >= distance - 1;
    report(distance <= 0 ? 0 : end ? 100 : Math.floor(4 * position / distance) * 25);
  }

  depth();
  window.addEventListener('scroll', depth, { passive: true });
  const cleanup = () => window.removeEventListener('scroll', depth);
  if (!window.IntersectionObserver) return cleanup;

  const cards = new Map();
  const timers = new Map();
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const node = entry.target;
      const project = cards.get(node);
      if (!project) {
        if (entry.isIntersecting) {
          observer.unobserve(node);
          trackEvent({ type: 'page_view', section: node.id, label: 'Section ' + node.id });
        }
        continue;
      }
      if (entry.intersectionRatio >= 0.25) {
        visible.add(node);
        schedule(node);
      } else {
        visible.delete(node);
        cancel(node);
      }
    }
  }, { threshold: [0, 0.25] });

  function cancel(node) {
    clearTimeout(timers.get(node));
    timers.delete(node);
  }
  function schedule(node) {
    if (document.hidden || timers.has(node)) return;
    timers.set(node, setTimeout(() => {
      observer.unobserve(node);
      visible.delete(node);
      timers.delete(node);
      trackEvent({ type: 'project_view', section: 'proyectos', label: 'project:' + cards.get(node) });
    }, 700));
  }
  function visibility() {
    visible.forEach(document.hidden ? cancel : schedule);
  }

  document.querySelectorAll('.portfolio main > section[id]:not(#inicio)').forEach(node => observer.observe(node));
  projects.forEach((project, index) => {
    const node = document.getElementById(cardId('proyecto', index));
    if (node && project.name) {
      cards.set(node, project.name);
      observer.observe(node);
    }
  });
  document.addEventListener('visibilitychange', visibility);
  return () => {
    cleanup();
    document.removeEventListener('visibilitychange', visibility);
    observer.disconnect();
    timers.forEach(clearTimeout);
  };
}
