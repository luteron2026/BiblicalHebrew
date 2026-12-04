// Persistent state in localStorage. One JSON blob, saved on change (debounced).
const KEY = 'bh.v1';

const DEFAULTS = {
  settings: {
    newPerDay: 15,
    direction: 'he-en',      // he-en | en-he | mixed
    showTranslit: false,     // transliteration on the card front
    theme: 'system',
    audio: true,
    voice: '',               // preferred Hebrew voice name ('' = best available)
    deckPos: 'all',          // which words SRS introduces as new cards
    deckLang: 'hebrew',
    includeNames: false,
    reminderTime: '19:00',
  },
  cards: {},   // id -> { s: 0 new|1 learning|2 review|3 relearning|4 known(marked), due, ivl, ease, step, reps, lapses }
  log: {},     // 'YYYY-MM-DD' -> { r: reviews, n: new introduced, c: correct (good/easy/hard) }
  quiz: {},    // quizId -> best
  browse: { pos: 'all', band: '1000', lang: 'hebrew', idx: 0, order: 'freq', seed: 1 },
  created: Date.now(),
};

function merge(a, b) {
  const out = { ...a };
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && k !== 'cards' && k !== 'log' && k !== 'quiz') out[k] = merge(a[k], b[k]);
    else out[k] = b[k];
  }
  return out;
}

export const state = (() => {
  try { return merge(DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch (e) { return structuredClone(DEFAULTS); }
})();

let t = null;
export function save(now = false) {
  clearTimeout(t);
  const write = () => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn('save failed', e); }
  };
  if (now) write(); else t = setTimeout(write, 250);
}
addEventListener('pagehide', () => save(true));
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(true); });

export function today(d = new Date()) {
  // local calendar day; a study "day" rolls over at 4am like Anki
  const x = new Date(d.getTime() - 4 * 3600e3);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function dayLog(day = today()) {
  return (state.log[day] ||= { r: 0, n: 0, c: 0 });
}

export function exportData() {
  return JSON.stringify({ app: 'biblical-hebrew', version: 1, exported: new Date().toISOString(), data: state });
}
export function importData(text) {
  const obj = JSON.parse(text);
  const data = obj.data || obj;
  if (!data.cards || !data.settings) throw new Error('This file does not look like a progress backup.');
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, merge(DEFAULTS, data));
  save(true);
}
export function resetAll() {
  localStorage.removeItem(KEY);
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, structuredClone(DEFAULTS));
  save(true);
}
