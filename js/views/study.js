import { D, filterVocab, search, shuffle, bare, POS_OPTIONS, BAND_OPTIONS } from '../data.js';
import { state, save, today } from '../store.js';
import { buildQueue, answer, preview, fmtDelay, markKnown, unmark, status } from '../srs.js';
import { esc, ICON, sheet, select, seg, onSeg, toast } from '../ui.js';
import { front, back, backBody, wire, fmtN } from './word.js';

let keyHandler = null;
export function cleanup() { if (keyHandler) removeEventListener('keydown', keyHandler); keyHandler = null; }

export function render(root, [mode]) {
  if (mode === 'browse') return renderBrowse(root);
  renderReview(root);
}

function head(mode) {
  return `<header class="page-head" style="align-items:center">
    <div><h1>${mode === 'browse' ? 'Words' : 'Study'}</h1></div>
    <div class="head-actions">${seg('mode', [['review', 'Review'], ['browse', 'Browse']], mode)}</div>
  </header>`;
}
function wireHead(root) { onSeg(root, 'mode', v => { location.hash = v === 'browse' ? '#/study/browse' : '#/study'; }); }

export function streakDays() {
  let n = 0;
  const d = new Date();
  if (!(state.log[today(d)]?.r)) d.setDate(d.getDate() - 1);
  for (;;) {
    if (state.log[today(d)]?.r) { n++; d.setDate(d.getDate() - 1); } else break;
  }
  return n;
}

export function deckIds() {
  const s = state.settings;
  const list = filterVocab({ pos: s.deckPos, lang: s.deckLang, band: 'all', names: s.includeNames });
  if (!s.prefixesLater) return list.map(v => v.i);
  // Beginners: one-letter prefixes (וְ הַ לְ בְּ כְּ הֲ) are hard to grasp as "words" — introduce them after 60 others.
  const pre = list.filter(isPrefix), rest = list.filter(v => !isPrefix(v));
  return [...rest.slice(0, 60), ...pre, ...rest.slice(60)].map(v => v.i);
}
const isPrefix = v => bare(v.h).length === 1;

/* ------------------------------------------------------------------ review */
function renderReview(root) {
  let q, cur = null, flipped = false, dir = 'he-en', undo = null, extraNew = 0;

  const refill = () => {
    q = buildQueue(deckIds());
    if (extraNew) {
      const ids = deckIds().filter(id => !state.cards[id]).slice(0, extraNew);
      q.newOnes = ids;
    }
  };
  const nextId = () => {
    // interleave: learning first, then mix reviews and new (one new per ~3 reviews)
    if (q.learn.length) return q.learn[0];
    if (q.review.length && (!q.newOnes.length || q.review.length % 4 !== 0)) return q.review[0];
    if (q.newOnes.length) return q.newOnes[0];
    if (q.review.length) return q.review[0];
    return null;
  };

  root.innerHTML = `${head('review')}<div id="rv"></div>`;
  wireHead(root);
  const rv = root.querySelector('#rv');

  function draw() {
    refill();
    cur = nextId();
    flipped = false;
    const due = q.learn.length + q.review.length;
    const sd = streakDays();
    const stats = `<div class="strip"><span class="due"><b>${due}</b>due</span><span class="new"><b>${q.newOnes.length}</b>new</span><span><b>${sd}</b>day streak</span></div>`;
    if (cur == null) return drawDone(stats);
    const v = D.vocab[cur];
    const d = state.settings.direction;
    dir = d === 'mixed' ? (cur % 2 ? 'he-en' : 'en-he') : d;
    const isNew = !state.cards[cur];
    rv.innerHTML = `${stats}
      <div class="leaf-wrap"><div class="leaf" role="button" tabindex="0" aria-label="Flip card">
        <div class="face front">${front(v, dir)}</div>
        <div class="face back">${back(v)}</div>
      </div></div>
      <div id="actions"></div>
      <div class="row" style="justify-content:space-between;margin-top:10px">
        <button class="btn ghost small" id="undo" ${undo ? '' : 'disabled'}>${ICON.undo} Undo</button>
        <span class="small muted">${isNew ? 'New word' : state.cards[cur].s === 2 || state.cards[cur].s === 4 ? 'Review' : 'Learning'}</span>
        <button class="btn ghost small" id="deck">${ICON.gear} Deck</button>
      </div>`;
    const leaf = rv.querySelector('.leaf');
    leaf.addEventListener('click', e => { if (!e.target.closest('[data-speak]')) flip(); });
    wire(rv, v);
    rv.querySelector('#undo').onclick = doUndo;
    rv.querySelector('#deck').onclick = deckSheet;
    drawActions();
  }

  function drawActions() {
    const a = rv.querySelector('#actions');
    if (!flipped) {
      a.innerHTML = `<button class="btn primary reveal-btn" id="reveal">Show answer</button>
        <div class="kbd-hint">Space to flip · 1–4 to rate</div>`;
      a.querySelector('#reveal').onclick = flip;
    } else {
      const p = preview(cur);
      const names = [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']];
      a.innerHTML = `<div class="ratings">${names.map(([c, n], i) => `<button class="rate ${c}" data-g="${i + 1}"><b>${n}</b><span>${fmtDelay(p[i])}</span></button>`).join('')}</div>`;
      a.querySelectorAll('.rate').forEach(b => b.onclick = () => rate(+b.dataset.g));
    }
  }

  function flip() {
    if (cur == null) return;
    flipped = !flipped;
    rv.querySelector('.leaf').classList.toggle('flipped', flipped);
    drawActions();
  }

  function rate(g) {
    if (!flipped || cur == null) return;
    undo = { id: cur, prev: state.cards[cur] ? { ...state.cards[cur] } : null, log: { ...(state.log[today()] || { r: 0, n: 0, c: 0 }) } };
    answer(cur, g);
    if (extraNew && !undo.prev) extraNew--;
    draw();
  }

  function doUndo() {
    if (!undo) return;
    if (undo.prev) state.cards[undo.id] = undo.prev; else delete state.cards[undo.id];
    state.log[today()] = undo.log;
    save();
    undo = null;
    draw();
    // show the undone card
    toast('Undone');
  }

  function drawDone(stats) {
    const soon = q.learnSoon ? `Learning cards return in ${fmtDelay(q.learnSoon - Date.now())}.` : '';
    const nextDue = Object.values(state.cards).filter(c => c.due > Date.now()).sort((a, b) => a.due - b.due)[0];
    const remaining = deckIds().filter(id => !state.cards[id]).length;
    rv.innerHTML = `${stats}<div class="panel done">
      <div class="done-mark" aria-hidden="true">שָׁלוֹם</div>
      <p class="big">${Object.keys(state.cards).length ? 'All caught up' : 'Ready to begin'}</p>
      <p class="muted">${Object.keys(state.cards).length
        ? `${soon} ${!soon && nextDue ? `Next review ${fmtDelay(nextDue.due - Date.now())} from now.` : ''} You’ve met ${fmtN(Object.keys(state.cards).length)} words.`
        : `New words are introduced in order of frequency — the first 100 make up about half of the Hebrew Bible.`}</p>
      <div class="row" style="justify-content:center;margin-top:16px">
        ${remaining ? `<button class="btn primary" id="more">Learn ${Math.min(10, remaining)} more words</button>` : ''}
        <a class="btn" href="#/study/browse">Browse words</a>
      </div></div>`;
    rv.querySelector('#more')?.addEventListener('click', () => { extraNew += 10; draw(); });
  }

  function deckSheet() {
    const s = state.settings;
    sheet(`<h2>Deck options</h2><div class="setup">
      <div class="field"><label for="d-new">New words per day</label>${select('d-new', [5, 10, 15, 20, 30, 50].map(n => [String(n), String(n)]), String(s.newPerDay))}</div>
      <div class="field"><label for="d-pos">Introduce new words from</label>${select('d-pos', POS_OPTIONS, s.deckPos)}</div>
      <div class="field"><label for="d-lang">Language</label>${select('d-lang', [['hebrew', 'Hebrew'], ['aramaic', 'Aramaic (Daniel, Ezra)'], ['both', 'Hebrew + Aramaic']], s.deckLang)}</div>
      <div class="field"><label>Card direction</label>${seg('d-dir', [['he-en', 'Hebrew → English'], ['en-he', 'English → Hebrew'], ['mixed', 'Mixed']], s.direction)}</div>
      <label class="row" style="justify-content:space-between"><span>Include proper names</span><span class="switch"><input type="checkbox" id="d-names" ${s.includeNames ? 'checked' : ''}><span></span></span></label>
      <label class="row" style="justify-content:space-between"><span>Show transliteration on the front</span><span class="switch"><input type="checkbox" id="d-tr" ${s.showTranslit ? 'checked' : ''}><span></span></span></label>
      <button class="btn primary" id="d-done">Done</button></div>`, (el, close) => {
      onSeg(el, 'd-dir', v => { s.direction = v; });
      el.querySelector('#d-done').onclick = () => {
        s.newPerDay = +el.querySelector('#d-new').value;
        s.deckPos = el.querySelector('#d-pos').value;
        s.deckLang = el.querySelector('#d-lang').value;
        s.includeNames = el.querySelector('#d-names').checked;
        s.showTranslit = el.querySelector('#d-tr').checked;
        save(); close(); draw();
      };
    });
  }

  keyHandler = e => {
    if (e.target.closest('input,select,textarea') || document.querySelector('.sheet')) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (/^[1-4]$/.test(e.key)) rate(+e.key);
    else if (e.key === 'z') doUndo();
  };
  addEventListener('keydown', keyHandler);
  draw();
}

/* ------------------------------------------------------------------ browse */
function renderBrowse(root) {
  const b = state.browse;
  b.view ||= 'card';
  let list = [], query = '', flipped = false;

  root.innerHTML = `${head('browse')}
    <div class="browse-tools">
      <div class="browse-filters">
        ${select('f-pos', POS_OPTIONS.map(([v, t]) => [v, v === 'all' ? 'All' : t]), b.pos, 'Part of speech')}
        ${select('f-band', BAND_OPTIONS, b.band, 'Frequency')}
        ${select('f-lang', [['hebrew', 'Hebrew'], ['aramaic', 'Aramaic'], ['both', 'Both']], b.lang, 'Language')}
      </div>
      <div class="row">
        <div class="search grow">${ICON.search}<input class="input" id="q" type="search" placeholder="Search words" autocomplete="off" aria-label="Search"></div>
        <button class="btn icon" id="shuf" aria-label="Shuffle" title="Shuffle" aria-pressed="${b.order === 'shuffle'}">${ICON.shuffle}</button>
        <button class="btn icon" id="viewtog" aria-label="Toggle list view">${b.view === 'card' ? ICON.list : ICON.card}</button>
      </div>
      <div class="row small muted" id="count"></div>
    </div>
    <div id="bw"></div>`;
  const bw = root.querySelector('#bw');
  const shufBtn = root.querySelector('#shuf');

  function rebuild(keepIdx) {
    let base = filterVocab({ pos: b.pos, band: b.band, lang: b.lang });
    if (query) base = search(query, base);
    else if (b.order === 'shuffle') base = shuffle(base, b.seed);
    list = base;
    if (!keepIdx) b.idx = 0;
    b.idx = Math.min(b.idx, Math.max(0, list.length - 1));
    const known = list.filter(v => status(v.i) === 'known').length;
    root.querySelector('#count').innerHTML = `<span><b class="num" style="color:var(--ink)">${fmtN(list.length)}</b> words</span><span>·</span><span><span class="status-dot known"></span>${fmtN(known)} known</span>${b.order === 'shuffle' && !query ? '<span>· shuffled</span>' : ''}`;
    shufBtn.style.color = b.order === 'shuffle' ? 'var(--gold)' : '';
    save();
    draw();
  }

  function draw() {
    if (!list.length) { bw.innerHTML = `<div class="panel done"><p class="big">No matches</p><p class="muted">Try another spelling, or search without vowel points.</p></div>`; return; }
    if (b.view === 'list' || query) return drawList();
    flipped = false;
    const v = list[b.idx];
    const st = status(v.i);
    bw.innerHTML = `<div class="leaf-wrap"><div class="leaf compact" role="button" tabindex="0" aria-label="Flip card">
        <div class="face front">${front(v, 'he-en')}</div><div class="face back">${back(v)}</div></div></div>
      <div class="browse-nav">
        <button class="btn icon" id="prev" aria-label="Previous word" ${b.idx ? '' : 'disabled'}>${ICON.left}</button>
        ${st === 'known' ? `<button class="btn" id="known">${ICON.undo} Unmark known</button>` : `<button class="btn known" id="known">✓ Mark as known</button>`}
        <button class="btn icon" id="next" aria-label="Next word" ${b.idx < list.length - 1 ? '' : 'disabled'}>${ICON.right}</button>
      </div>
      <p class="note" style="text-align:center">${fmtN(b.idx + 1)} of ${fmtN(list.length)} · ← → keys to move</p>`;
    const leaf = bw.querySelector('.leaf');
    leaf.onclick = e => { if (!e.target.closest('[data-speak]')) { flipped = !flipped; leaf.classList.toggle('flipped', flipped); } };
    wire(bw, v);
    bw.querySelector('#prev').onclick = () => go(-1);
    bw.querySelector('#next').onclick = () => go(1);
    bw.querySelector('#known').onclick = () => {
      if (st === 'known') { unmark(v.i); toast('Unmarked'); draw(); }
      else { markKnown(v.i); toast(`Marked ${v.gl} as known`); go(1, true); }
    };
  }
  function go(d, force) {
    const n = b.idx + d;
    if (n < 0 || n >= list.length) { if (force) draw(); return; }
    b.idx = n; save(); draw();
  }

  let shown = 0;
  function drawList() {
    shown = 0;
    bw.innerHTML = `<div class="list" id="lst"></div><div class="row" style="justify-content:center;margin-top:12px"><button class="btn small" id="moreList" hidden>Show more</button></div>`;
    more();
    bw.querySelector('#moreList').onclick = more;
    bw.querySelector('#lst').addEventListener('click', e => {
      const it = e.target.closest('[data-i]');
      if (it) detail(D.vocab[+it.dataset.i]);
    });
  }
  function more() {
    const lst = bw.querySelector('#lst');
    const chunk = list.slice(shown, shown + 150);
    lst.insertAdjacentHTML('beforeend', chunk.map(v => `<button class="list-item" data-i="${v.i}">
      <span class="he" lang="he">${esc(v.h)}</span><span class="g"><span class="status-dot ${status(v.i)}"></span>${esc(v.gl)}</span>
      <span class="m"><span class="tr">${esc(v.t)}</span> · ${fmtN(v.f)}×</span></button>`).join(''));
    shown += chunk.length;
    bw.querySelector('#moreList').hidden = shown >= list.length;
  }

  root.querySelector('#f-pos').onchange = e => { b.pos = e.target.value; rebuild(); };
  root.querySelector('#f-band').onchange = e => { b.band = e.target.value; rebuild(); };
  root.querySelector('#f-lang').onchange = e => { b.lang = e.target.value; rebuild(); };
  let qt;
  root.querySelector('#q').oninput = e => { clearTimeout(qt); qt = setTimeout(() => { query = e.target.value; rebuild(); }, 160); };
  shufBtn.onclick = () => {
    if (b.order === 'shuffle') { b.order = 'freq'; toast('Sorted by frequency'); }
    else { b.order = 'shuffle'; b.seed = Math.floor(Math.random() * 2e9) + 1; toast('Shuffled'); }
    rebuild();
  };
  root.querySelector('#viewtog').onclick = e => {
    b.view = b.view === 'card' ? 'list' : 'card';
    e.currentTarget.innerHTML = b.view === 'card' ? ICON.list : ICON.card;
    save(); draw();
  };
  keyHandler = e => {
    if (e.target.closest('input,select,textarea') || document.querySelector('.sheet') || b.view !== 'card' || query) return;
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === ' ') { e.preventDefault(); bw.querySelector('.leaf')?.click(); }
  };
  addEventListener('keydown', keyHandler);
  rebuild(true);
}

export function detail(v) {
  const st = status(v.i);
  sheet(`<div class="face" style="position:relative;min-height:0;transform:none"><div class="face-main" style="padding:16px 22px">${backBody(v)}</div></div>
    <div class="row" style="margin-top:14px">
      ${st === 'known' ? '<button class="btn grow" id="dk">Unmark known</button>' : '<button class="btn known grow" id="dk">✓ Mark as known</button>'}
      <button class="btn grow" id="dc">Close</button></div>`, (el, close) => {
    wire(el, v);
    el.querySelector('#dc').onclick = close;
    el.querySelector('#dk').onclick = () => {
      if (st === 'known') unmark(v.i); else markKnown(v.i);
      close();
      const it = document.querySelector(`.list-item[data-i="${v.i}"] .status-dot`);
      if (it) it.className = `status-dot ${status(v.i)}`;
    };
  });
}
