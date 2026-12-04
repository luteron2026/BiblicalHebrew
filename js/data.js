// Data loading + shared vocabulary helpers.
export const D = { vocab: [], examples: null, verbs: null, grammar: null, weak: null, meta: null };

async function fetchJSON(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!onProgress || !res.body) return res.json();
  const reader = res.body.getReader();
  const chunks = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onProgress(got);
  }
  const buf = new Uint8Array(got); let o = 0;
  for (const c of chunks) { buf.set(c, o); o += c.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}

export async function loadCore(onProgress) {
  const [vocab, grammar, meta] = await Promise.all([
    fetchJSON('data/vocab.json', onProgress),
    fetchJSON('data/grammar.json'),
    fetchJSON('data/meta.json'),
  ]);
  D.vocab = vocab; D.grammar = grammar; D.meta = meta;
  for (const v of vocab) v.gl = cleanGloss(v.g);
}

let exP = null, vbP = null, wkP = null;
export const loadExamples = () => (exP ||= fetchJSON('data/examples.json').then(x => (D.examples = x)));
export const loadVerbs = () => (vbP ||= fetchJSON('data/verbs.json').then(x => (D.verbs = x)));
export const loadWeak = () => (wkP ||= fetchJSON('data/weak.json').then(x => (D.weak = x)));

export function cleanGloss(g) {
  if (!g) return '—';
  return g.replace(/<object marker>/, 'direct object marker').replace(/<relative>/, 'who, which, that (relative)')
    .replace(/<interrogative>/, 'interrogative particle').replace(/<(.+?)>/g, '$1')
    .replace(/^i$/, 'I');
}

export const POS_LABEL = {
  noun: 'Noun', verb: 'Verb', adj: 'Adjective', adv: 'Adverb', prep: 'Preposition', conj: 'Conjunction',
  pron: 'Pronoun', interj: 'Interjection', part: 'Particle', name: 'Proper name', place: 'Place name',
};
export const POS_OPTIONS = [
  ['all', 'All parts of speech'], ['noun', 'Nouns'], ['verb', 'Verbs'], ['adj', 'Adjectives'], ['adv', 'Adverbs'],
  ['prep', 'Prepositions'], ['conj', 'Conjunctions'], ['pron', 'Pronouns'], ['part', 'Particles'], ['interj', 'Interjections'],
  ['name', 'Names (people)'], ['place', 'Names (places)'],
];
export const BAND_OPTIONS = [
  ['100', 'Top 100'], ['250', 'Top 250'], ['500', 'Top 500'], ['1000', 'Top 1000'], ['2000', 'Top 2000'],
  ['50x', '50+ times'], ['10x', '10+ times'], ['all', 'All words'],
];
export const STEM_LABEL = {
  qal: 'Qal', nif: 'Niphal', piel: 'Piel', pual: 'Pual', hif: 'Hiphil', hof: 'Hophal', hit: 'Hithpael',
  hsht: 'Hishtaphel', poel: 'Polel', poal: 'Polal', htpo: 'Hithpolel', pasq: 'Qal passive', nit: 'Nithpael', tif: 'Tiphil', hotp: 'Hothpaal',
  peal: 'Peal', pael: 'Pael', haf: 'Haphel', htpe: 'Hithpeel', peil: 'Peil', htpa: 'Hithpaal', shaf: 'Shaphel', etpa: 'Ithpaal', afel: 'Aphel', etpe: 'Ithpeel', hsaf: 'Hishtaphal',
};
export const STEMS7 = ['qal', 'nif', 'piel', 'pual', 'hif', 'hof', 'hit'];
export const CONJ_LABEL = {
  perf: 'Perfect', impf: 'Imperfect', wayq: 'Wayyiqtol', impv: 'Imperative', infc: 'Infinitive construct',
  infa: 'Infinitive absolute', ptca: 'Participle', ptcp: 'Passive participle',
};

/** Filter vocab by pos/band/lang. Returns array of vocab objects in frequency order. */
export function filterVocab({ pos = 'all', band = 'all', lang = 'hebrew', names = true } = {}) {
  let lim = Infinity, minF = 0;
  if (/^\d+$/.test(band)) lim = +band;
  else if (band === '50x') minF = 50;
  else if (band === '10x') minF = 10;
  return D.vocab.filter(v => {
    if (lang === 'hebrew' && v.a) return false;
    if (lang === 'aramaic' && !v.a) return false;
    if (v.r > lim || v.f < minF) return false;
    if (pos === 'all') return names || (v.p !== 'name' && v.p !== 'place');
    return v.p === pos;
  });
}

/** strip niqqud for searching */
export const bare = s => s.replace(/[֑-ׇ]/g, '').replace(/[ךםןףץ]/g, c => ({ 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' })[c]);
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ʾʿə]/g, '').toLowerCase();

export function search(q, pool = D.vocab) {
  q = q.trim();
  if (!q) return pool;
  if (/[א-ת]/.test(q)) {
    const b = bare(q);
    return pool.filter(v => bare(v.h).includes(b)).sort((a, b2) => (bare(a.h) === b ? -1 : 0) - (bare(b2.h) === b ? -1 : 0) || a.r - b2.r);
  }
  const f = fold(q);
  const word = new RegExp(`\\b${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  return pool.filter(v => word.test(v.gl.toLowerCase()) || fold(v.t).includes(f))
    .sort((a, b) => (a.gl.toLowerCase() === f ? -1 : 0) - (b.gl.toLowerCase() === f ? -1 : 0) || a.r - b.r);
}

export function shuffle(arr, seed) {
  const a = arr.slice();
  let s = seed || Math.floor(Math.random() * 2147483646) + 1;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const pick = (arr, n) => shuffle(arr).slice(0, n);
export const rand = arr => arr[Math.floor(Math.random() * arr.length)];
