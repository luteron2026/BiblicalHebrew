// Spaced repetition: an Anki-style SM-2 variant with learning steps.
import { state, save, dayLog, today } from './store.js';

const MIN = 60e3, DAY = 864e5;
const LEARN_STEPS = [1, 10];        // minutes
const RELEARN_STEPS = [10];
const GRAD_IVL = 1, EASY_IVL = 4;   // days
export const NEW = 0, LEARNING = 1, REVIEW = 2, RELEARN = 3, KNOWN = 4;

export function card(id) { return state.cards[id]; }

function endOfToday() {
  const d = new Date(Date.now() - 4 * 3600e3);
  d.setHours(23, 59, 59, 999);
  return d.getTime() + 4 * 3600e3;
}

function fuzz(ivl) {
  if (ivl < 3) return ivl;
  const f = Math.max(1, Math.round(ivl * 0.05));
  return ivl + Math.round((Math.random() * 2 - 1) * f);
}

/** Preview the next interval for each grade without mutating. Returns ms delay per grade 1..4. */
export function preview(id) {
  const c = state.cards[id] || { s: NEW, ease: 2.5, ivl: 0, step: 0 };
  return [1, 2, 3, 4].map(g => schedule({ ...c }, g, true).due - Date.now());
}

function schedule(c, grade, dry = false) {
  const now = Date.now();
  c.ease ??= 2.5; c.ivl ??= 0; c.step ??= 0; c.reps ??= 0; c.lapses ??= 0;
  const learning = c.s === NEW || c.s === LEARNING || c.s === RELEARN;
  if (learning) {
    const steps = c.s === RELEARN ? RELEARN_STEPS : LEARN_STEPS;
    if (c.s === NEW) c.step = 0;
    if (grade === 1) { c.step = 0; c.s = c.s === RELEARN ? RELEARN : LEARNING; c.due = now + steps[0] * MIN; }
    else if (grade === 2) { c.s = c.s === RELEARN ? RELEARN : LEARNING; const m = c.step === 0 && steps.length > 1 ? (steps[0] + steps[1]) / 2 : steps[c.step]; c.due = now + m * MIN; }
    else if (grade === 3) {
      if (c.step + 1 < steps.length) { c.step++; c.s = c.s === RELEARN ? RELEARN : LEARNING; c.due = now + steps[c.step] * MIN; }
      else { const ivl = c.s === RELEARN ? Math.max(1, c.ivl) : GRAD_IVL; c.s = REVIEW; c.ivl = ivl; c.due = now + ivl * DAY; }
    } else { const ivl = c.s === RELEARN ? Math.max(c.ivl + 1, 2) : EASY_IVL; c.s = REVIEW; c.ivl = ivl; c.due = now + ivl * DAY; }
  } else {
    // REVIEW or KNOWN
    const overdue = Math.max(0, (now - (c.due || now)) / DAY);
    if (grade === 1) {
      c.lapses++; c.ease = Math.max(1.3, c.ease - 0.2); c.s = RELEARN; c.step = 0;
      c.ivl = Math.max(1, Math.round(c.ivl * 0.5)); c.due = now + RELEARN_STEPS[0] * MIN;
    } else {
      let ivl;
      if (grade === 2) { ivl = Math.max(c.ivl + 1, c.ivl * 1.2); c.ease = Math.max(1.3, c.ease - 0.15); }
      else if (grade === 3) ivl = Math.max(c.ivl + 1, (c.ivl + overdue / 2) * c.ease);
      else { ivl = Math.max(c.ivl + 2, (c.ivl + overdue) * c.ease * 1.3); c.ease += 0.15; }
      ivl = Math.min(36500, Math.round(dry ? ivl : fuzz(ivl)));
      c.ivl = ivl; c.s = REVIEW; c.due = now + ivl * DAY;
    }
  }
  return c;
}

export function answer(id, grade) {
  const prev = state.cards[id];
  const wasNew = !prev || prev.s === NEW;
  const c = schedule(prev ? { ...prev } : { s: NEW }, grade);
  c.reps = (c.reps || 0) + 1;
  c.last = Date.now();
  state.cards[id] = c;
  const L = dayLog();
  L.r++;
  if (grade > 1) L.c++;
  if (wasNew) L.n++;
  save();
  return c;
}

export function markKnown(id) {
  const c = state.cards[id] || {};
  const wasNew = !c.s;
  state.cards[id] = { ...c, s: KNOWN, ivl: Math.max(c.ivl || 0, 30), ease: c.ease || 2.6, due: Date.now() + 30 * DAY, last: Date.now(), reps: (c.reps || 0) };
  if (wasNew) dayLog().n++;
  save();
}
export function unmark(id) { delete state.cards[id]; save(); }

/** status for display: 'new' | 'learning' | 'known' */
export function status(id) {
  const c = state.cards[id];
  if (!c || c.s === NEW) return 'new';
  if (c.s === KNOWN || (c.s === REVIEW && c.ivl >= 21)) return 'known';
  return 'learning';
}

export function fmtDelay(ms) {
  const m = ms / MIN;
  if (m < 60) return `${Math.max(1, Math.round(m))}m`;
  const h = m / 60;
  if (h < 24) return `${Math.round(h)}h`;
  const d = h / 24;
  if (d < 30) return `${Math.round(d)}d`;
  if (d < 365) return `${Math.round(d / 30.4)}mo`;
  return `${(d / 365).toFixed(1)}y`;
}

/** Build today's queue: learning due now, reviews due today, then new cards. */
export function buildQueue(deckIds) {
  const now = Date.now(), eod = endOfToday();
  const learn = [], review = [], newOnes = [];
  let learnSoon = null;
  for (const [id, c] of Object.entries(state.cards)) {
    if (c.s === LEARNING || c.s === RELEARN) {
      if (c.due <= now + 60e3) learn.push(+id);
      else if (c.due <= eod) learnSoon = Math.min(learnSoon ?? Infinity, c.due);
    } else if ((c.s === REVIEW || c.s === KNOWN) && c.due <= eod) review.push(+id);
  }
  learn.sort((a, b) => state.cards[a].due - state.cards[b].due);
  review.sort((a, b) => state.cards[a].due - state.cards[b].due);
  const L = state.log[today()] || { n: 0 };
  const newLeft = Math.max(0, state.settings.newPerDay - L.n);
  if (newLeft) {
    for (const id of deckIds) {
      if (!state.cards[id]) { newOnes.push(id); if (newOnes.length >= newLeft) break; }
    }
  }
  return { learn, review, newOnes, learnSoon, newLeft };
}
