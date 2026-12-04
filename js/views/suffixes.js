import { D } from '../data.js';
import { state, save } from '../store.js';
import { esc, heInline } from '../ui.js';
import { speak } from '../speech.js';
import { primer, wirePrimer, SUFFIX_PRIMER } from '../glossary.js';

// generic suffix shapes, shown on a dotted circle
const KEY_SG = { '1cs': '◌ִי', '2ms': '◌ְךָ', '2fs': '◌ֵךְ', '3ms': '◌וֹ', '3fs': '◌ָהּ', '1cp': '◌ֵנוּ', '2mp': '◌ְכֶם', '2fp': '◌ְכֶן', '3mp': '◌ָם', '3fp': '◌ָן' };
const KEY_PL = { '1cs': '◌ַי', '2ms': '◌ֶיךָ', '2fs': '◌ַיִךְ', '3ms': '◌ָיו', '3fs': '◌ֶיהָ', '1cp': '◌ֵינוּ', '2mp': '◌ֵיכֶם', '2fp': '◌ֵיכֶן', '3mp': '◌ֵיהֶם', '3fp': '◌ֵיהֶן' };
const TYPE1 = new Set(['sg', 'fsg', 'do', 'le', 'be', 'ke', 'min', 'im', 'et']);
const PGN_LONG = { '1cs': 'my / me', '2ms': 'your (m.)', '2fs': 'your (f.)', '3ms': 'his / him', '3fs': 'her', '1cp': 'our / us', '2mp': 'your (m. pl.)', '2fp': 'your (f. pl.)', '3mp': 'their / them (m.)', '3fp': 'their / them (f.)' };

export function render(root) {
  let cur = state.suffixView || 'sg';
  const charts = D.grammar.suffixes;
  root.innerHTML = `<header class="page-head"><div><h1>Suffix charts</h1><p>Pronominal suffixes on nouns & prepositions</p></div></header>
    ${primer('suffixPrimer', 'What are suffixes? Read this first', SUFFIX_PRIMER())}
    <div class="chips" id="sx-chips">
      ${charts.map(c => `<button class="chip" data-c="${c.id}" aria-pressed="${cur === c.id}">${/[֐-׿]/.test(c.name) && !/\(/.test(c.name) ? `<span class="he">${esc(c.name)}</span> <span class="muted">${esc(c.gloss)}</span>` : heInline(c.name)}</button>`).join('')}
      <button class="chip" data-c="pron" aria-pressed="${cur === 'pron'}">Pronouns</button>
    </div>
    <div id="sx"></div>`;
  wirePrimer(root);
  const sx = root.querySelector('#sx');
  root.querySelector('#sx-chips').onclick = e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    cur = state.suffixView = b.dataset.c; save();
    root.querySelectorAll('#sx-chips .chip').forEach(c => c.setAttribute('aria-pressed', c === b));
    draw();
  };
  sx.onclick = e => { const r = e.target.closest('[data-say]'); if (r && state.settings.audio) speak(r.dataset.say); };

  function draw() {
    if (cur === 'pron') {
      const p = D.grammar.pronouns;
      sx.innerHTML = `<section class="stem-hero"><h2>Independent pronouns</h2><span class="he" lang="he">אֲנִי</span><p>Subject pronouns: “I, you, he…”. Also used as the subject of verbless clauses.</p></section>
        <div class="tbl">${Object.entries(p.rows).map(([k, x]) => `<div class="tbl-row tap" data-say="${esc(x[0])}"><span class="pgn">${k}</span><span class="he" lang="he">${esc(x[0])}${p.alt[k] ? `<span class="muted" style="font-size:20px"> · ${esc(p.alt[k][0])}</span>` : ''}</span><span class="tr">${esc(x[1])}</span></div>`).join('')}</div>`;
      return;
    }
    const c = charts.find(x => x.id === cur) || charts[0];
    const key = TYPE1.has(c.id) ? KEY_SG : KEY_PL;
    sx.innerHTML = `<section class="stem-hero"><h2>${heInline(c.name)}</h2><span class="he" lang="he">${esc(c.base)}</span><p>${heInline(c.note)}</p></section>
      <div class="tbl sfx">${Object.entries(c.rows).map(([k, x]) => x
        ? `<div class="tbl-row tap" data-say="${esc(x[0])}" title="${esc(PGN_LONG[k])}"><span class="pgn">${k}</span><span class="he key">${key[k]}</span><span class="he" lang="he">${esc(x[0])}</span><span class="tr">${esc(x[1])}</span></div>`
        : `<div class="tbl-row"><span class="pgn">${k}</span><span class="he key">${key[k]}</span><span class="na">—</span><span class="tr muted">not attested</span></div>`).join('')}</div>
      <p class="note">The second column shows the ${TYPE1.has(c.id) ? 'singular-type' : 'plural-type (with connecting yod)'} suffix. Tap a row to hear it.</p>`;
  }
  draw();
}
