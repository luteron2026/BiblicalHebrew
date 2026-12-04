import { loadCore, loadExamples } from './data.js';
import { state } from './store.js';
import * as study from './views/study.js';
import * as quiz from './views/quiz.js';
import * as stems from './views/stems.js';
import * as suffixes from './views/suffixes.js';
import * as progress from './views/progress.js';
import * as start from './views/start.js';
import './glossary.js';

const VIEWS = { start, study, quiz, stems, suffixes, progress };
const view = document.getElementById('view');
let current = null;

function route() {
  if (!location.hash || location.hash === '#/' || location.hash === '#') {
    history.replaceState(null, '', !state.onboarded ? '#/start/welcome' : state.level === 'new' ? '#/start' : '#/study');
  }
  const [, tab = 'study', ...rest] = location.hash.split('/');
  const v = VIEWS[tab] ? tab : 'study';
  document.body.classList.toggle('no-tabs', tab === 'start' && rest[0] === 'welcome');
  document.querySelectorAll('.tabbar a').forEach(a => a.dataset.tab === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  current?.cleanup?.();
  current = VIEWS[v];
  view.innerHTML = '';
  current.render(view, rest.map(decodeURIComponent));
  if (!route.first) window.scrollTo(0, 0);
  route.first = false;
}

export function applyTheme() {
  const t = state.settings.theme;
  if (t === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
  const meta = document.querySelectorAll('meta[name=theme-color]');
  const bg = getComputedStyle(document.body).backgroundColor;
  if (t !== 'system') meta.forEach(m => m.setAttribute('content', bg));
}

(async function boot() {
  const bar = document.getElementById('boot-progress');
  try {
    await loadCore(n => { if (bar) bar.style.width = Math.min(95, 5 + (n / 860000) * 90) + '%'; });
  } catch (e) {
    view.innerHTML = `<div class="boot"><p class="boot-text">Could not load the word list.<br><small>${String(e.message).replace(/</g, '&lt;')}</small></p><button class="btn" onclick="location.reload()">Try again</button></div>`;
    return;
  }
  // people who were already studying before the welcome screen existed
  if (!state.onboarded && Object.keys(state.cards).length) { state.onboarded = true; state.level = 'grammar'; }
  applyTheme();
  route.first = true;
  addEventListener('hashchange', route);
  route();
  // warm the rest in the background
  setTimeout(() => loadExamples().catch(() => {}), 400);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
