import { D, filterVocab, shuffle, rand, bare } from '../data.js';
import { state, save } from '../store.js';
import { status } from '../srs.js';
import { esc, ICON, sheet, heInline, toast } from '../ui.js';
import { speak, canSpeak } from '../speech.js';
import { LETTERS, FINALS, VOWELS, LESSONS, SYL_CONS, CONS_TR, TRANSLIT_KEY } from '../course.js';
import { GLOSSARY } from '../glossary.js';
import { fmtN } from './word.js';

let keyHandler = null;
export function cleanup() { if (keyHandler) removeEventListener('keydown', keyHandler); keyHandler = null; }

export const lessonDone = id => (state.course?.[id] ?? 0) >= 80;
export const alphabetDone = () => LESSONS.filter(l => l.unit === 'Alphabet').every(l => lessonDone(l.id));

export function render(root, [sub, arg]) {
  if (sub === 'welcome' || (!sub && !state.onboarded)) return renderWelcome(root);
  if (sub === 'lesson') return renderLesson(root, arg);
  if (sub === 'glossary') return renderGlossary(root);
  renderPath(root);
}

/* ================================================================ welcome */
export function setLevel(level) {
  const s = state.settings;
  state.level = level;
  state.onboarded = true;
  if (level === 'new') { s.showTranslit = true; s.prefixesLater = true; s.newPerDay = Math.min(s.newPerDay, 10); }
  else if (level === 'reader') { s.showTranslit = false; s.prefixesLater = true; }
  else { s.showTranslit = false; s.prefixesLater = false; }
  save(true);
}

function renderWelcome(root) {
  const opts = [
    ['new', 'I’m brand new', 'Start with the alphabet and vowels. Transliteration stays on until you can read.'],
    ['reader', 'I can read the letters', 'Go straight to vocabulary, beginning with the most frequent words.'],
    ['grammar', 'I’ve studied Hebrew', 'Jump into review, quizzes and paradigms.'],
  ];
  root.innerHTML = `<section class="welcome">
      <div class="welcome-leaf" aria-hidden="true"><span>בְּרֵאשִׁית</span></div>
      <h1>Read the Hebrew Bible</h1>
      <p class="lead">Free lessons, flashcards and drills — from the first letter to parsing verbs. How much Hebrew do you know?</p>
      <div class="level-list">${opts.map(([id, t, d]) => `<button class="level" data-level="${id}"><b>${t}</b><span>${d}</span>${ICON.right}</button>`).join('')}</div>
      <p class="note">You can change this any time in Progress → Settings.</p>
    </section>`;
  root.querySelector('.level-list').onclick = e => {
    const b = e.target.closest('[data-level]'); if (!b) return;
    setLevel(b.dataset.level);
    location.hash = b.dataset.level === 'new' ? '#/start' : b.dataset.level === 'reader' ? '#/study' : '#/study';
  };
}

/* ================================================================ path */
function knownLetters() {
  const set = new Set();
  for (const l of LESSONS) if (lessonDone(l.id)) { l.letters?.forEach(x => set.add(x.ch)); l.finals?.forEach(x => set.add(x.ch)); }
  return set;
}

function renderPath(root) {
  const known = knownLetters();
  const alpha = LESSONS.filter(l => l.unit === 'Alphabet');
  const vow = LESSONS.filter(l => l.unit !== 'Alphabet');
  const doneA = alpha.filter(l => lessonDone(l.id)).length;
  const doneV = vow.filter(l => lessonDone(l.id)).length;
  const top = n => filterVocab({ band: String(n), names: false });
  const met = list => list.filter(v => status(v.i) !== 'new').length;
  const t100 = top(100), t500 = top(500);
  const seen = state.seen || {};
  const steps = [
    { title: 'Learn the alphabet', desc: '22 letters and 5 final forms, in 7 short lessons.', done: doneA, of: alpha.length, href: `#/start/lesson/${(alpha.find(l => !lessonDone(l.id)) || alpha[0]).id}`, cta: doneA ? 'Continue' : 'Start lesson 1' },
    { title: 'Vowels & reading', desc: 'The vowel points, shewa and dagesh — then read real words.', done: doneV, of: vow.length, href: `#/start/lesson/${(vow.find(l => !lessonDone(l.id)) || vow[0]).id}`, cta: doneV ? 'Continue' : 'Start vowels' },
    { title: 'Your first 100 words', desc: 'These make up about half of the Hebrew Bible.', done: met(t100), of: t100.length, href: '#/study', cta: 'Study words' },
    { title: 'Nouns & suffixes', desc: '“my horse”, “to him” — pronouns attached to words.', done: (seen.suffixPrimer ? 1 : 0) + ((state.quiz.suffix || 0) >= 5 ? 1 : 0), of: 2, href: '#/suffixes', cta: 'Open suffixes', note: 'Read the primer, then reach a streak of 5 in the Suffixes quiz.' },
    { title: 'Verbs & stems', desc: 'Roots, the seven stems and the main verb forms.', done: (seen.stemsPrimer ? 1 : 0) + ((state.quiz.stem || 0) >= 5 ? 1 : 0), of: 2, href: '#/stems', cta: 'Open stems', note: 'Read the primer, then reach a streak of 5 in Stem ID.' },
    { title: 'Keep reading', desc: 'Grow to 500 words and parse verbs straight from the text.', done: met(t500), of: t500.length, href: '#/quiz/parse', cta: 'Parse verbs' },
  ];
  const cur = steps.findIndex(s => s.done < s.of);

  root.innerHTML = `<header class="page-head"><div><h1>Start</h1><p>A path from the first letter to reading the text</p></div>
      <div class="head-actions"><a class="btn small" href="#/start/glossary">Glossary</a></div></header>
    <section class="alefbet" aria-label="The Hebrew alphabet — letters you’ve learned are dark">
      <div class="alefbet-grid">${[...LETTERS.map(l => l.ch), ...FINALS.map(f => f.ch)].map(ch => `<button class="ab${known.has(ch) ? ' on' : ''}" data-ch="${ch}" aria-label="${esc(letterInfo(ch).name)}">${ch}</button>`).join('')}</div>
      <p class="alefbet-cap"><b>${known.size}</b> of ${LETTERS.length + FINALS.length} letter shapes learned · tap a letter to hear its name</p>
    </section>
    <ol class="path">${steps.map((s, i) => {
      const pct = Math.round(s.done / s.of * 100);
      const st = s.done >= s.of ? 'done' : i === cur ? 'current' : '';
      return `<li class="step ${st}">
        <span class="step-mark" aria-hidden="true">${st === 'done' ? '✓' : '<i></i>'}</span>
        <div class="step-body"><h3>${s.title}</h3><p>${heInline(s.desc)}</p>
          <div class="step-bar"><span style="width:${pct}%"></span></div>
          <div class="step-foot"><span class="num">${fmtN(s.done)} / ${fmtN(s.of)}</span>${st === 'current' ? `<a class="btn primary small" href="${s.href}">${s.cta}</a>` : `<a class="btn small ghost" href="${s.href}">${st === 'done' ? 'Review' : 'Open'}</a>`}</div>
          ${st === 'current' && s.note ? `<p class="note">${s.note}</p>` : ''}
        </div></li>`;
    }).join('')}</ol>
    <h2 class="section-title">All lessons</h2>
    <div class="lesson-list">${LESSONS.map(l => `<a class="lesson-row" href="#/start/lesson/${l.id}">
      <span class="lesson-glyph he">${esc(l.letters?.[0]?.ch || l.finals?.[0]?.ch || l.vowels?.[0]?.on || 'שָׁ')}</span>
      <span><b>${esc(l.title)}</b><small>${l.unit}</small></span>
      <span class="lesson-score">${state.course?.[l.id] != null ? (lessonDone(l.id) ? '<span class="ok">✓</span> ' : '') + state.course[l.id] + '%' : ''}</span></a>`).join('')}</div>`;

  root.querySelector('.alefbet-grid').onclick = e => {
    const b = e.target.closest('[data-ch]'); if (!b) return;
    letterSheet(b.dataset.ch);
  };
}

function letterInfo(ch) {
  return LETTERS.find(l => l.ch === ch) || (f => f && { ...f, he: LETTERS.find(l => l.ch === f.base).he })(FINALS.find(f => f.ch === ch));
}
function letterSheet(ch) {
  const l = letterInfo(ch);
  sheet(`<div class="letter-sheet"><span class="he big">${esc(ch)}</span><div><h2>${esc(l.name)} <span class="he">${esc(l.he)}</span></h2>
    <p><b>Sound:</b> ${esc(l.say)}${l.tr ? ` · transliterated <span class="tr">${esc(l.tr)}</span>` : ''}</p><p class="muted">${esc(l.tip)}</p></div></div>
    <div class="row" style="margin-top:14px">${canSpeak() ? `<button class="btn grow" id="ls-say">${ICON.speak} Hear the name</button>` : ''}<button class="btn primary grow" id="ls-ok">Close</button></div>`, (el, close) => {
    el.querySelector('#ls-ok').onclick = close;
    el.querySelector('#ls-say')?.addEventListener('click', () => speak(l.he));
  });
}

/* ================================================================ lesson */
function renderLesson(root, id) {
  const idx = LESSONS.findIndex(l => l.id === id);
  const L = LESSONS[idx];
  if (!L) { location.hash = '#/start'; return; }
  const next = LESSONS[idx + 1];

  root.innerHTML = `<div class="quiz-top"><a class="btn icon ghost" href="#/start" aria-label="Back to path">${ICON.back}</a><h1>${esc(L.title)}</h1><span class="muted small">${L.unit} · ${idx + 1}/${LESSONS.length}</span></div><div id="ls"></div>`;
  const ls = root.querySelector('#ls');
  learn();

  function learn() {
    let cards = '';
    if (L.letters?.length) cards = L.letters.map(l => `<button class="glyph-card" data-say="${esc(l.he)}">
        <span class="he g">${esc(l.ch)}</span><b>${esc(l.name)} <span class="he">${esc(l.he)}</span></b>
        <span class="snd">${esc(l.say)} · <span class="tr">${esc(l.tr)}</span></span><span class="tip">${esc(l.tip)}</span></button>`).join('');
    if (L.finals) cards = L.finals.map(f => `<button class="glyph-card" data-say="${esc(LETTERS.find(l => l.ch === f.base).he)}">
        <span class="he g">${esc(f.ch)}</span><b>${esc(f.name)}</b><span class="snd">regular form <span class="he">${esc(f.base)}</span> · ${esc(f.say)}</span><span class="tip">${esc(f.tip)}</span></button>`).join('')
      + `<div class="glyph-card wide"><b>Look-alikes to watch</b><span class="alike">${[['ב', 'כ'], ['ד', 'ר'], ['ה', 'ח', 'ת'], ['ו', 'ז', 'ן'], ['ס', 'ם'], ['ג', 'נ'], ['ע', 'צ'], ['ט', 'מ']].map(g => `<span class="he">${g.join(' ')}</span>`).join('')}</span></div>`;
    if (L.vowels) cards = L.vowels.map(v => `<button class="glyph-card" data-say="${esc(v.on)}">
        <span class="he g">${esc(v.on)}</span><b>${esc(v.name)}</b><span class="snd">${esc(v.say)} · <span class="tr">${esc((v.on.startsWith('א') ? 'ʾ' : 'm') + v.tr)}</span></span>${v.tip ? `<span class="tip">${esc(v.tip)}</span>` : ''}</button>`).join('');
    if (L.reading) {
      const ws = readingWords().slice(0, 8);
      cards = `<div class="glyph-card wide"><b>Dagesh in action</b><span class="alike"><span class="he">בּ b · ב v</span><span class="he">כּ k · כ kh</span><span class="he">פּ p · פ f</span></span><span class="tip">Doubling: <span class="he">הַשָּׁמַיִם</span> = haš-šāmayim “the heavens”.</span></div>`
        + ws.map(v => `<button class="glyph-card" data-say="${esc(v.h)}"><span class="he g" style="font-size:40px">${esc(v.h)}</span><b class="tr">${esc(v.t)}</b><span class="tip">${esc(v.gl)}</span></button>`).join('');
    }
    ls.innerHTML = `<div class="panel lesson-intro"><p>${heInline(L.intro)}</p></div>
      ${L.vowels || L.reading ? `<details class="tkey"><summary>How to read the transliteration</summary><dl>${TRANSLIT_KEY.map(([a, b]) => `<dt class="tr">${a}</dt><dd>${b}</dd>`).join('')}</dl></details>` : ''}
      <div class="glyph-grid">${cards}</div>
      <p class="note">${canSpeak() ? 'Tap a card to hear it.' : ''}</p>
      <div class="sticky-next"><button class="btn primary" id="go">Practice · 10 questions ${ICON.right}</button></div>`;
    ls.querySelector('.glyph-grid').onclick = e => { const c = e.target.closest('[data-say]'); if (c && canSpeak()) speak(c.dataset.say); };
    ls.querySelector('#go').onclick = drill;
    scrollTo({ top: 0 });
  }

  function drill() {
    const qs = makeQuestions(L, idx);
    let i = 0, right = 0, answered = false;
    show();
    function show() {
      answered = false;
      const q = qs[i];
      ls.innerHTML = `<div class="quiz-progress"><span style="width:${i / qs.length * 100}%"></span></div>
        <div class="prompt">${q.prompt}</div>
        <div class="options two">${q.options.map((o, j) => `<button class="opt center" data-i="${j}">${o.html}</button>`).join('')}</div>
        <div id="fb"></div>`;
      ls.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(+b.dataset.i));
      ls.querySelector('[data-speak]')?.addEventListener('click', () => speak(q.say));
      scrollTo({ top: 0 });
    }
    function choose(j) {
      if (answered) return; answered = true;
      const q = qs[i];
      const ok = q.options[j].correct;
      if (ok) right++;
      ls.querySelectorAll('.opt').forEach((b, k) => { b.disabled = true; b.classList.add(q.options[k].correct ? 'correct' : k === j ? 'wrong' : 'dim'); });
      ls.querySelector('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}"><h3>${ok ? 'Correct' : 'Not quite'}</h3><p>${q.explain}</p></div>
        <div class="sticky-next"><button class="btn primary" id="nx">${i + 1 < qs.length ? 'Next' : 'Finish'} ${ICON.right}</button></div>`;
      ls.querySelector('#nx').onclick = () => { i++; i < qs.length ? show() : finish(); };
      if (q.say && canSpeak() && ok) speak(q.say, { quiet: true });
      requestAnimationFrame(() => ls.querySelector('.sticky-next').scrollIntoView({ block: 'end', behavior: 'smooth' }));
    }
    function finish() {
      const pct = Math.round(right / qs.length * 100);
      state.course ||= {};
      const prev = state.course[L.id];
      state.course[L.id] = Math.max(prev ?? 0, pct);
      save();
      const pass = pct >= 80;
      ls.innerHTML = `<div class="panel done"><div class="done-mark" aria-hidden="true">${pass ? 'טוֹב' : 'עוֹד'}</div>
        <p class="big">${right} of ${qs.length} correct</p>
        <p class="muted">${pass ? (next ? 'Lesson complete.' : 'You finished the course — you can read Hebrew script!') : 'Score 8 or more to complete the lesson. Review the cards and try again.'}</p>
        <div class="row" style="justify-content:center;margin-top:16px">
          ${pass && next ? `<a class="btn primary" href="#/start/lesson/${next.id}">Next: ${esc(next.title)}</a>` : ''}
          ${pass && !next ? `<a class="btn primary" href="#/study">Start learning words</a>` : ''}
          ${!pass ? '<button class="btn primary" id="again">Review & retry</button>' : ''}
          <a class="btn" href="#/start">Back to path</a></div></div>`;
      ls.querySelector('#again')?.addEventListener('click', learn);
      if (pass && !prev && L.id === 'a7') toast('Alphabet complete!');
    }
    keyHandler && removeEventListener('keydown', keyHandler);
    keyHandler = e => {
      if (!answered && /^[1-4]$/.test(e.key)) choose(+e.key - 1);
      else if (answered && e.key === 'Enter') ls.querySelector('#nx')?.click();
    };
    addEventListener('keydown', keyHandler);
  }
}

function readingWords() {
  return D.vocab.filter(v => !v.a && v.r <= 600 && !/[־ ]/.test(v.h) && (n => n >= 2 && n <= 5)(bare(v.h).length) && v.gl !== '—');
}

/* ---------------- question generators ---------------- */
function mc(correct, distractors, render, n = 4) {
  const opts = shuffle([correct, ...shuffle(distractors).slice(0, n - 1)]);
  return opts.map(o => ({ correct: o === correct, html: render(o) }));
}
const sayBtn = () => canSpeak() ? `<button class="speak" data-speak aria-label="Hear it">${ICON.speak}</button>` : '';

function makeQuestions(L, idx) {
  const qs = [];
  const prevLetters = LESSONS.slice(0, idx + 1).flatMap(l => l.letters || []);
  if (L.letters?.length) {
    const pool = prevLetters.length >= 4 ? prevLetters : LETTERS.slice(0, 8);
    for (let k = 0; k < 10; k++) {
      const l = L.letters[k % L.letters.length];
      const others = pool.filter(x => x !== l);
      const alike = LETTERS.find(x => x.ch === l.alike);
      const ds = alike && !others.includes(alike) ? [alike, ...others] : others;
      const type = k % 3;
      if (type === 0) qs.push({ say: l.he, prompt: `<div class="q-label">What is this letter called?</div><div class="q-he">${l.ch}</div>`,
        options: mc(l, ds, x => esc(x.name)), explain: `<span class="he" style="font-size:26px">${l.ch}</span> is ${esc(l.name)} — ${esc(l.say)}.` });
      else if (type === 1) qs.push({ say: l.he, prompt: `<div class="q-label">Which letter is</div><div class="q-en">${esc(l.name)}</div><div class="q-sub">${esc(l.say)}</div>`,
        options: mc(l, ds, x => `<span class="he" style="font-size:40px">${x.ch}</span>`), explain: `${esc(l.name)} is <span class="he" style="font-size:26px">${l.ch}</span>. ${esc(l.tip)}` });
      else {
        const dsu = ds.filter(x => x.say !== l.say);
        qs.push({ say: l.he, prompt: `<div class="q-label">What sound does it make?</div><div class="q-he">${l.ch}</div>`,
          options: mc(l, dsu, x => esc(x.say)), explain: `${esc(l.name)} sounds ${esc(l.say)}. ${esc(l.tip)}` });
      }
    }
  } else if (L.finals) {
    for (let k = 0; k < 10; k++) {
      if (k < 5) {
        const f = FINALS[k];
        qs.push({ prompt: `<div class="q-label">This final form belongs to which letter?</div><div class="q-he">${f.ch}</div>`,
          options: mc(f.base, FINALS.map(x => x.base).filter(b => b !== f.base), b => `<span class="he" style="font-size:40px">${b}</span>`),
          explain: `<span class="he" style="font-size:26px">${f.ch}</span> is ${esc(f.name)}, the end-of-word form of <span class="he" style="font-size:26px">${f.base}</span>.` });
      } else {
        const l = rand(LETTERS.filter(x => x.alike));
        const al = LETTERS.find(x => x.ch === l.alike);
        qs.push({ say: l.he, prompt: `<div class="q-label">Look closely — which letter is this?</div><div class="q-he">${l.ch}</div>`,
          options: mc(l, [al, ...shuffle(LETTERS.filter(x => x !== l && x !== al)).slice(0, 2)], x => esc(x.name)),
          explain: `${esc(l.name)}, not ${esc(al.name)} (<span class="he" style="font-size:24px">${al.ch}</span>). ${esc(l.tip)}` });
      }
    }
  } else if (L.vowels) {
    const known = LESSONS.slice(0, idx + 1).flatMap(l => l.vowels || []);
    for (let k = 0; k < 10; k++) {
      const v = L.vowels[k % L.vowels.length];
      const hatef = v.id.startsWith('hatef');
      const cons = hatef ? 'א' : rand(SYL_CONS);
      const syl = x => (x.id.startsWith('hatef') ? 'א' : cons) + x.mark;
      const tr = x => (x.id.startsWith('hatef') ? 'ʾ' : CONS_TR[cons]) + x.tr;
      let pool = known.filter(x => x !== v && tr(x) !== tr(v));
      if (pool.length < 3) pool = [...pool, ...shuffle(VOWELS.filter(x => !pool.includes(x) && x !== v && tr(x) !== tr(v) && !x.id.startsWith('hatef'))).slice(0, 3 - pool.length)];
      if (k % 2 === 0) qs.push({ say: syl(v), prompt: `<div class="q-label">How is this read?</div><div class="q-he">${esc(syl(v))}</div>`,
        options: mc(v, pool, x => `<span class="tr" style="font-size:22px">${esc(tr(x))}</span>`), explain: `<span class="he" style="font-size:26px">${esc(syl(v))}</span> = <span class="tr">${esc(tr(v))}</span> — ${esc(v.name)}, ${esc(v.say)}.` });
      else qs.push({ say: syl(v), prompt: `<div class="q-label">Which one reads</div><div class="q-en tr">${esc(tr(v))}</div><div class="q-sub">${esc(v.say)}</div>`,
        options: mc(v, pool, x => `<span class="he" style="font-size:38px">${esc(syl(x))}</span>`), explain: `${esc(v.name)}: <span class="he" style="font-size:26px">${esc(syl(v))}</span> = <span class="tr">${esc(tr(v))}</span>.` });
    }
  } else if (L.reading) {
    const words = readingWords();
    for (const w of shuffle(words).slice(0, 10)) {
      const len = bare(w.h).length;
      const ds = words.filter(x => x !== w && x.t !== w.t && Math.abs(bare(x.h).length - len) <= 1 && x.t[0] === w.t[0]);
      const ds2 = ds.length >= 3 ? ds : words.filter(x => x !== w && x.t !== w.t);
      if (qs.length % 3 === 2) qs.push({ say: w.h, prompt: `<div class="q-label">Which word reads</div><div class="q-en tr">${esc(w.t)}</div>`,
        options: mc(w, ds2, x => `<span class="he" style="font-size:32px">${esc(x.h)}</span>`), explain: `<span class="he" style="font-size:26px">${esc(w.h)}</span> <span class="tr">${esc(w.t)}</span> — “${esc(w.gl)}”.` });
      else qs.push({ say: w.h, prompt: `<div class="q-label">Read this word</div><div class="q-he" style="font-size:60px">${esc(w.h)}</div><div class="row" style="justify-content:center">${sayBtn()}</div>`,
        options: mc(w, ds2, x => `<span class="tr" style="font-size:20px">${esc(x.t)}</span>`), explain: `<span class="tr">${esc(w.t)}</span> — it means “${esc(w.gl)}”.` });
    }
  }
  return shuffle(qs);
}

/* ================================================================ glossary */
function renderGlossary(root) {
  const items = Object.entries(GLOSSARY).sort((a, b) => a[1][0].localeCompare(b[1][0]));
  root.innerHTML = `<div class="quiz-top"><a class="btn icon ghost" href="#/start" aria-label="Back">${ICON.back}</a><h1>Glossary</h1></div>
    <p class="muted" style="margin-top:-6px">The grammar words used in this app, in plain English.</p>
    <dl class="glossary">${items.map(([id, [t, d]]) => `<div id="g-${id}"><dt>${esc(t)}</dt><dd>${heInline(d)}</dd></div>`).join('')}</dl>`;
}
