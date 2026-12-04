import { D, filterVocab, loadVerbs, pick, rand, shuffle, STEM_LABEL, STEMS7, CONJ_LABEL, BAND_OPTIONS } from '../data.js';
import { state, save } from '../store.js';
import { esc, ICON, select, seg, onSeg, heInline } from '../ui.js';
import { fmtN } from './word.js';
import { speak, canSpeak } from '../speech.js';
import { term } from '../glossary.js';

let keyHandler = null;
export function cleanup() { if (keyHandler) removeEventListener('keydown', keyHandler); keyHandler = null; }

const QUIZZES = [
  { id: 'vocab', title: 'Vocabulary', glyph: 'דָּבָר', desc: 'Pick the English gloss for a Hebrew word, or the reverse.', metric: 'streak' },
  { id: 'stem', title: 'Stem ID', glyph: 'בִּנְיָן', desc: 'A real verb form from the Bible: which of the 7 stems is it?', metric: 'streak' },
  { id: 'paradigm', title: 'Paradigm drill', glyph: 'קָטַל', desc: 'Given stem, conjugation and PGN, choose the correct form of קטל.', metric: 'streak' },
  { id: 'suffix', title: 'Suffixes', glyph: 'ךָ', desc: 'Identify pronominal suffixes by form or by person, gender, number.', metric: 'streak' },
  { id: 'parse', title: 'Verb parsing', glyph: 'וַיֹּאמֶר', desc: 'Parse 10 attested verbs: root, stem, conjugation and PGN.', metric: 'score' },
];

export function render(root, [id]) {
  const q = QUIZZES.find(x => x.id === id);
  if (!q) return renderList(root);
  if (id === 'parse') return runParse(root, q);
  return runMC(root, q);
}

function renderList(root) {
  root.innerHTML = `<header class="page-head"><div><h1>Quizzes</h1><p>All five unlocked. Streaks are saved on this device.</p></div></header>
    <div class="quiz-list">${QUIZZES.map(q => `<a class="quiz-card" href="#/quiz/${q.id}" style="text-decoration:none">
      <span class="quiz-glyph he" lang="he" style="font-size:${q.glyph.length > 4 ? 20 : 28}px">${esc(q.glyph)}</span>
      <span><h3>${esc(q.title)}</h3><p>${heInline(q.desc)}</p></span>
      <span class="quiz-best"><b>${q.metric === 'score' ? (state.quiz[q.id] != null ? state.quiz[q.id] + '%' : '–') : (state.quiz[q.id] || 0)}</b><span>${q.metric === 'score' ? 'best score' : 'best streak'}</span></span></a>`).join('')}</div>`;
}

function topBar(q, extra = '') {
  return `<div class="quiz-top"><a class="btn icon ghost" href="#/quiz" aria-label="Back to quizzes">${ICON.back}</a><h1>${esc(q.title)}</h1>${extra}</div>`;
}

/* ================================================================== multiple choice engine */
function runMC(root, q) {
  const cfg = (state.quiz.cfg ||= {});
  const c = (cfg[q.id] ||= { band: '500', dir: 'he-en', pos: 'all', stems: STEMS7.slice() });
  let streak = 0, right = 0, total = 0, cur = null, answered = false;
  const gen = { vocab: genVocab, stem: genStem, paradigm: genParadigm, suffix: genSuffix }[q.id];

  root.innerHTML = `${topBar(q, `<div class="streak"><span>Streak<b id="s-cur">0</b></span><span>Best<b id="s-best">${state.quiz[q.id] || 0}</b></span></div>`)}
    <div id="setup"></div><div id="qz"></div>`;
  const qz = root.querySelector('#qz');

  // setup row
  const setup = root.querySelector('#setup');
  if (q.id === 'vocab') {
    setup.innerHTML = `<div class="browse-filters" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px">
      ${select('c-band', BAND_OPTIONS.filter(b => b[0] !== 'all'), c.band, 'Words')}
      ${select('c-pos', [['all', 'All'], ['noun', 'Nouns'], ['verb', 'Verbs'], ['adj', 'Adjectives']], c.pos, 'Part of speech')}
      ${select('c-dir', [['he-en', 'He → En'], ['en-he', 'En → He']], c.dir, 'Direction')}</div>`;
    ['band', 'pos', 'dir'].forEach(k => setup.querySelector('#c-' + k).onchange = e => { c[k] = e.target.value; save(); next(); });
  } else if (q.id === 'paradigm') {
    setup.innerHTML = `<div class="chips" style="margin-bottom:8px">${STEMS7.map(s => `<button class="chip" data-s="${s}" aria-pressed="${c.stems.includes(s)}">${STEM_LABEL[s]}</button>`).join('')}</div>`;
    setup.onclick = e => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const on = c.stems.includes(b.dataset.s);
      if (on && c.stems.length === 1) return;
      c.stems = on ? c.stems.filter(x => x !== b.dataset.s) : [...c.stems, b.dataset.s];
      b.setAttribute('aria-pressed', !on); save(); next();
    };
  }

  async function next() {
    answered = false;
    if (q.id === 'stem') { qz.innerHTML = '<p class="muted">Loading verb forms…</p>'; await loadVerbs(); }
    cur = gen(c);
    scrollTo({ top: 0 });
    const pct = total ? Math.round(right / total * 100) : 0;
    qz.innerHTML = `<div class="prompt">${cur.prompt}</div>
      <div class="options ${cur.cols || ''}">${cur.options.map((o, i) => `<button class="opt ${cur.center ? 'center' : ''}" data-i="${i}">${o.html}${cur.cols ? '' : `<span class="k">${i + 1}</span>`}</button>`).join('')}</div>
      <div id="fb"></div>
      <p class="note" style="text-align:center">${total ? `${right} of ${total} correct this session (${pct}%)` : ''}</p>`;
    qz.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(+b.dataset.i));
    qz.querySelector('[data-speak]')?.addEventListener('click', () => speak(cur.speak));
  }

  function choose(i) {
    if (answered) return;
    answered = true; total++;
    const ok = cur.options[i].correct;
    qz.querySelectorAll('.opt').forEach((b, j) => {
      const o = cur.options[j];
      b.classList.add(o.correct ? 'correct' : j === i ? 'wrong' : 'dim');
      b.disabled = true;
    });
    if (ok) { streak++; right++; } else streak = 0;
    if (streak > (state.quiz[q.id] || 0)) { state.quiz[q.id] = streak; save(); }
    root.querySelector('#s-cur').textContent = streak;
    root.querySelector('#s-best').textContent = state.quiz[q.id] || 0;
    qz.querySelector('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}"><h3>${ok ? 'Correct' : 'Not quite'}</h3>${cur.explain}</div>
      <div class="sticky-next"><button class="btn primary" id="nx">Next question ${ICON.right}</button></div>`;
    qz.querySelector('#nx').onclick = next;
    qz.querySelector('#nx').focus({ preventScroll: true });
    requestAnimationFrame(() => qz.querySelector('.sticky-next').scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }

  keyHandler = e => {
    if (e.target.closest('input,select') ) return;
    if (!answered && /^[1-9]$/.test(e.key) && cur && +e.key <= cur.options.length && !cur.cols) choose(+e.key - 1);
    else if (answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
  };
  addEventListener('keydown', keyHandler);
  next();
}

/* ---------- vocabulary ---------- */
function genVocab(c) {
  const pool = filterVocab({ band: c.band, pos: c.pos, names: false }).filter(v => v.gl !== '—');
  const v = rand(pool);
  const near = D.vocab.filter(x => !x.a && x.p === v.p && x !== v && Math.abs(x.r - v.r) < 400 && x.gl !== v.gl && x.gl !== '—');
  const used = new Set([v.gl]);
  const ds = [];
  for (const x of shuffle(near.length >= 3 ? near : pool)) {
    if (used.has(x.gl) || x === v) continue;
    used.add(x.gl); ds.push(x);
    if (ds.length === 3) break;
  }
  const opts = shuffle([v, ...ds]);
  const he = c.dir === 'he-en';
  return {
    speak: v.h,
    prompt: he
      ? `<div class="q-label">What does this mean?</div><div class="q-he" lang="he">${esc(v.h)}</div><div class="row" style="justify-content:center"><span class="q-sub tr">${esc(v.t)}</span>${canSpeak() ? `<button class="speak" data-speak aria-label="Pronounce">${ICON.speak}</button>` : ''}</div>`
      : `<div class="q-label">Which Hebrew word means…</div><div class="q-en">${esc(v.gl)}</div><div class="q-sub">${esc(v.p)}</div>`,
    options: opts.map(o => ({ correct: o === v, html: he ? `<span>${esc(o.gl)}</span>` : `<span class="he" lang="he">${esc(o.h)}</span>` })),
    explain: `<p><span class="he" style="font-size:24px">${esc(v.h)}</span> <span class="tr">${esc(v.t)}</span> — ${esc(v.gl)}</p><p class="small muted">Rank #${fmtN(v.r)} · occurs ${fmtN(v.f)} times</p>`,
  };
}

/* ---------- stem identification ---------- */
const PGN_NAME = p => {
  if (!p) return '';
  const m = p.match(/^([123])?([mfc])([sp])$/);
  if (!m) return p;
  return `${m[1] ? m[1] + ['', 'st', 'nd', 'rd'][m[1]] + ' ' : ''}${{ m: 'masc.', f: 'fem.', c: 'common' }[m[2]]} ${{ s: 'sing.', p: 'plural' }[m[3]]}`;
};
function parseLine(f) {
  const v = D.vocab[f.l];
  const conj = f.v === 'ptcp' && f.s !== 'qal' ? 'Participle' : CONJ_LABEL[f.v];
  return `${STEM_LABEL[f.s]} ${conj}${f.pgn ? ' ' + f.pgn : ''}${f.x ? ` + ${f.x} suffix` : ''} of <span class="he">${esc(v.h)}</span> “${esc(v.gl)}”`;
}
function genStem() {
  const f = rand(D.verbs);
  const st = D.grammar.stems.find(s => s.id === f.s);
  return {
    speak: f.w,
    prompt: `<div class="q-label">Which stem?</div><div class="q-he" lang="he">${esc(f.w)}</div><div class="q-sub"><span class="tr">${esc(f.t)}</span> · ${esc(f.ref)}</div>`,
    cols: 'two',
    options: STEMS7.map(s => ({ correct: s === f.s, html: `<span>${STEM_LABEL[s]}</span><span class="he muted" style="font-size:20px">${esc(D.grammar.stems.find(x => x.id === s).he)}</span>` })),
    explain: `<p>${parseLine(f)}</p><p class="small muted">Tip: ${heInline(st.diag[0])}</p>`,
  };
}

/* ---------- paradigm drill ---------- */
function genParadigm(c) {
  const stems = D.grammar.stems.filter(s => c.stems.includes(s.id));
  const st = rand(stems);
  const conjs = Object.keys(st.conj);
  const cj = rand(conjs);
  const cells = Object.entries(st.conj[cj]).filter(([, x]) => x);
  const [pgn, [form, tr]] = rand(cells);
  const pool = [];
  for (const [p2, x] of cells) if (x[0] !== form) pool.push(x[0]);
  for (const s2 of D.grammar.stems) { const x = s2.conj[cj]?.[pgn]; if (x && x[0] !== form) pool.push(x[0]); }
  const ds = [...new Set(shuffle(pool))].slice(0, 3);
  const opts = shuffle([form, ...ds]);
  const pgnLabel = pgn === '-' ? '' : pgn;
  return {
    prompt: `<div class="q-label">Choose the form of קטל</div><div class="q-tags" style="margin-top:10px"><span class="tag stem">${st.name}</span><span class="tag">${CONJ_LABEL[cj]}</span>${pgnLabel ? `<span class="tag">${pgnLabel}</span>` : ''}</div><div class="q-sub" style="margin-top:8px">${esc(PGN_NAME(pgnLabel))}</div>`,
    cols: 'two', center: true,
    options: opts.map(o => ({ correct: o === form, html: `<span class="he" lang="he">${esc(o)}</span>` })),
    explain: `<p><span class="he" style="font-size:26px">${esc(form)}</span> <span class="tr">${esc(tr)}</span></p><p class="small muted">${heInline(st.diag[0])}</p>`,
  };
}

/* ---------- suffixes ---------- */
const SPGN = ['1cs', '2ms', '2fs', '3ms', '3fs', '1cp', '2mp', '2fp', '3mp', '3fp'];
function genSuffix() {
  const charts = D.grammar.suffixes;
  const ch = rand(charts);
  const rows = Object.entries(ch.rows).filter(([, x]) => x);
  const [pgn, [form, tr]] = rand(rows);
  const base = `<span class="he">${esc(ch.base)}</span> (${esc(ch.gloss)})`;
  if (Math.random() < 0.5) {
    const correctSet = new Set(rows.filter(([, x]) => x[0] === form).map(([p]) => p));
    return {
      prompt: `<div class="q-label">Which person, gender, number?</div><div class="q-he" lang="he">${esc(form)}</div><div class="q-sub">${base}</div>`,
      cols: 'pgn', center: true,
      options: SPGN.map(p => ({ correct: correctSet.has(p), html: `<span class="num">${p}</span>` })),
      explain: `<p><span class="he" style="font-size:24px">${esc(form)}</span> <span class="tr">${esc(tr)}</span> = ${[...correctSet].join(' or ')} on ${base}</p><p class="small muted">${heInline(ch.note)}</p>`,
    };
  }
  const ds = shuffle(rows.filter(([p, x]) => x[0] !== form).map(([, x]) => x[0])).slice(0, 3);
  const opts = shuffle([form, ...new Set(ds)]);
  return {
    prompt: `<div class="q-label">Add the suffix</div><div class="q-he" lang="he" style="font-size:44px">${esc(ch.base)}</div><div class="q-tags"><span class="tag">${pgn}</span></div><div class="q-sub" style="margin-top:6px">${esc(PGN_NAME(pgn))} · ${esc(ch.name === ch.base ? ch.gloss : ch.name)}</div>`,
    cols: 'two', center: true,
    options: opts.map(o => ({ correct: o === form, html: `<span class="he" lang="he">${esc(o)}</span>` })),
    explain: `<p><span class="he" style="font-size:24px">${esc(form)}</span> <span class="tr">${esc(tr)}</span></p><p class="small muted">${heInline(ch.note)}</p>`,
  };
}

/* ================================================================== verb parsing (scored) */
const CONJ_OPTS = ['perf', 'impf', 'wayq', 'impv', 'infc', 'infa', 'ptc', 'ptcp'];
const CONJ_SHORT = { perf: 'Perfect', impf: 'Imperfect', wayq: 'Wayyiqtol', impv: 'Imperative', infc: 'Inf. cstr.', infa: 'Inf. abs.', ptc: 'Participle', ptcp: 'Qal passive ptc.' };
const conjKey = f => (f.v === 'ptca' || (f.v === 'ptcp' && f.s !== 'qal')) ? 'ptc' : f.v;
function splitPGN(p) {
  if (!p) return { p: '-', g: '-', n: '-' };
  if (p.length === 2) return { p: '-', g: p[0], n: p[1] };
  return { p: p[0], g: p[1], n: p[2] };
}

async function runParse(root, q) {
  root.innerHTML = `${topBar(q, '<div class="streak"><span>Score<b id="sc">0</b></span></div>')}<div id="pz"><p class="muted">Loading verb forms…</p></div>`;
  await loadVerbs();
  const pz = root.querySelector('#pz');
  const N = 10;
  let items = [], idx = 0, score = 0, sel, checked;

  function start() {
    const pool = D.verbs.filter(f => D.vocab[f.l].f >= 20);
    items = pick(pool, N);
    idx = 0; score = 0;
    root.querySelector('#sc').textContent = '0';
    item();
  }

  function rootOptions(f) {
    const roots = [...new Set(D.verbs.map(x => x.root))];
    const letters = f.root.split(' ');
    const similar = shuffle(roots.filter(r => r !== f.root && r.split(' ').filter((l, i) => l === letters[i]).length === 2));
    const others = shuffle(roots.filter(r => r !== f.root));
    return shuffle([f.root, ...new Set([...similar.slice(0, 2), ...others])].slice(0, 4));
  }

  function item() {
    const f = items[idx];
    sel = { root: null, stem: null, conj: null, p: null, g: null, n: null };
    checked = false;
    f._roots ||= rootOptions(f);
    scrollTo({ top: 0 });
    const grp = (key, label, opts, render = x => x) => `<div><div class="label"><span>${label}</span><span class="res" data-res="${key}"></span></div>
      <div class="opts" data-k="${key}">${opts.map(o => `<button class="opt" data-v="${esc(o)}">${render(o)}</button>`).join('')}</div></div>`;
    pz.innerHTML = `<div class="quiz-progress"><span style="width:${idx / N * 100}%"></span></div>
      <div class="prompt"><div class="q-label">Verb ${idx + 1} of ${N}</div><div class="q-he" lang="he">${esc(f.w)}</div><div class="q-sub">${esc(f.ref)}</div></div>
      <div class="parse-grid">
        ${grp('root', `Root ${term('root', '?')}`, f._roots, r => `<span class="he">${esc(r)}</span>`)}
        ${grp('stem', `Stem ${term('stem', '?')}`, STEMS7, s => STEM_LABEL[s])}
        ${grp('conj', `Conjugation ${term('conjugation', '?')}`, CONJ_OPTS, c => CONJ_SHORT[c])}
        <div><div class="label"><span>Person · gender · number ${term('pgn', '?')}</span><span class="res" data-res="pgn"></span></div>
          <div class="opts" data-k="p">${['1', '2', '3', '-'].map(o => `<button class="opt" data-v="${o}">${o === '-' ? 'none' : o}</button>`).join('')}</div>
          <div class="opts" data-k="g" style="margin-top:6px">${['m', 'f', 'c', '-'].map(o => `<button class="opt" data-v="${o}">${{ m: 'masc', f: 'fem', c: 'common', '-': 'none' }[o]}</button>`).join('')}</div>
          <div class="opts" data-k="n" style="margin-top:6px">${['s', 'p', '-'].map(o => `<button class="opt" data-v="${o}">${{ s: 'sing', p: 'plural', '-': 'none' }[o]}</button>`).join('')}</div>
          <p class="note">Infinitives take none; participles take gender and number only.</p></div>
      </div>
      <div id="pfb"></div>
      <div class="sticky-next"><button class="btn primary" id="chk" disabled>Check</button></div>`;
    pz.querySelector('.parse-grid').addEventListener('click', e => {
      const b = e.target.closest('.opt'); if (!b || checked) return;
      const k = b.parentElement.dataset.k;
      sel[k] = b.dataset.v;
      b.parentElement.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === b));
      pz.querySelector('#chk').disabled = Object.values(sel).some(v => v == null);
    });
    pz.querySelector('#chk').onclick = check;
  }

  function check() {
    if (checked) { idx++; return idx < N ? item() : finish(); }
    checked = true;
    const f = items[idx];
    const ans = { root: f.root, stem: f.s, conj: conjKey(f), ...splitPGN(f.pgn) };
    let pts = 0;
    for (const k of ['root', 'stem', 'conj']) {
      const ok = sel[k] === ans[k];
      if (ok) pts++;
      mark(k, ans[k], ok);
    }
    const pgnOk = ['p', 'g', 'n'].every(k => sel[k] === ans[k]);
    if (pgnOk) pts++;
    ['p', 'g', 'n'].forEach(k => mark(k, ans[k], sel[k] === ans[k], true));
    const r = pz.querySelector('[data-res=pgn]');
    r.textContent = pgnOk ? '✓' : `✗ ${f.pgn || 'none'}`; r.style.color = pgnOk ? 'var(--good)' : 'var(--rubric)';
    score += pts;
    root.querySelector('#sc').textContent = score;
    pz.querySelector('#pfb').innerHTML = `<div class="feedback ${pts === 4 ? 'ok' : 'bad'}"><h3>${pts} / 4</h3><p>${parseLine(f)}</p><p class="small muted"><span class="tr">${esc(f.t)}</span></p></div>`;
    const b = pz.querySelector('#chk');
    b.innerHTML = idx + 1 < N ? `Next verb ${ICON.right}` : 'See result';
    pz.querySelector('.quiz-progress span').style.width = `${(idx + 1) / N * 100}%`;
    requestAnimationFrame(() => pz.querySelector('.sticky-next').scrollIntoView({ block: 'end', behavior: 'smooth' }));
  }
  function mark(k, correct, ok, sub) {
    pz.querySelectorAll(`[data-k="${k}"] .opt`).forEach(x => {
      if (x.dataset.v === correct) x.classList.add('correct');
      else if (x.classList.contains('sel')) x.classList.add('wrong');
      x.classList.remove('sel');
    });
    if (!sub) {
      const r = pz.querySelector(`[data-res="${k}"]`);
      r.textContent = ok ? '✓' : '✗'; r.style.color = ok ? 'var(--good)' : 'var(--rubric)';
    }
  }
  function finish() {
    const pct = Math.round(score / (N * 4) * 100);
    const best = state.quiz.parse;
    const isBest = best == null || pct > best;
    if (isBest) { state.quiz.parse = pct; save(); }
    pz.innerHTML = `<div class="panel done"><div class="done-mark" aria-hidden="true">${pct >= 80 ? 'יָפֶה' : 'עוֹד'}</div>
      <p class="big">${score} of ${N * 4} · ${pct}%</p><p class="muted">${isBest ? 'New best score.' : `Best: ${best}%`}</p>
      <div class="row" style="justify-content:center;margin-top:16px"><button class="btn primary" id="again">Parse 10 more</button><a class="btn" href="#/quiz">All quizzes</a></div></div>`;
    pz.querySelector('#again').onclick = start;
  }
  keyHandler = e => { if (e.key === 'Enter' && !pz.querySelector('#chk')?.disabled) pz.querySelector('#chk')?.click(); };
  addEventListener('keydown', keyHandler);
  start();
}
