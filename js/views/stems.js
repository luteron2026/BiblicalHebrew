import { D, loadWeak, STEM_LABEL, CONJ_LABEL, STEMS7 } from '../data.js';
import { state, save } from '../store.js';
import { esc, heInline, select } from '../ui.js';
import { speak } from '../speech.js';
import { primer, wirePrimer, STEMS_PRIMER, term } from '../glossary.js';

const ORDER = ['perf', 'impf', 'wayq', 'impv', 'infc', 'infa', 'ptca', 'ptcp'];
const CONJ_TITLE = {
  perf: 'Perfect (qatal)', impf: 'Imperfect (yiqtol)', wayq: 'Wayyiqtol (narrative past)', impv: 'Imperative',
  infc: 'Infinitive construct', infa: 'Infinitive absolute', ptca: 'Participle', ptcp: 'Passive participle',
};
const ROW_ORDER = ['3ms', '3fs', '2ms', '2fs', '1cs', '3cp', '3mp', '3fp', '2mp', '2fp', '1cp', 'ms', 'fs', 'mp', 'fp', '-'];

export function render(root) {
  const v = (state.stemsView ||= { stem: 'qal', cls: 'strong' });
  root.innerHTML = `<header class="page-head"><div><h1>Verb stems</h1><p>Paradigms & diagnostics for the seven binyanim</p></div></header>
    ${primer('stemsPrimer', 'New to Hebrew verbs? Read this first', STEMS_PRIMER())}
    <div class="chips" id="stem-chips" role="tablist">
      <button class="chip" data-s="overview" aria-pressed="${v.stem === 'overview'}">Overview</button>
      ${STEMS7.map(s => { const g = D.grammar.stems.find(x => x.id === s); return `<button class="chip" data-s="${s}" aria-pressed="${v.stem === s}">${g.name} <span class="he">${esc(g.he)}</span></button>`; }).join('')}
    </div>
    <div class="field" style="margin-top:8px"><label for="cls">Verb class</label><div id="clsWrap"></div></div>
    <div id="sv"></div>`;
  wirePrimer(root);
  const sv = root.querySelector('#sv');
  const clsWrap = root.querySelector('#clsWrap');

  root.querySelector('#stem-chips').onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    v.stem = b.dataset.s; save();
    root.querySelectorAll('#stem-chips .chip').forEach(c => c.setAttribute('aria-pressed', c === b));
    draw();
  };

  loadWeak().then(() => {
    const opts = [['strong', 'Strong verb — קטל (model paradigm)'], ...D.weak.map((w, i) => [String(i), `${w.name} — ${w.lemma} “${w.gloss}”`])];
    clsWrap.innerHTML = select('cls', opts, v.cls, 'Verb class');
    clsWrap.querySelector('#cls').onchange = e => { v.cls = e.target.value; save(); draw(); };
    draw();
  });
  sv.innerHTML = '<p class="muted">Loading…</p>';

  function tables() {
    if (v.cls === 'strong') {
      const map = {};
      for (const s of D.grammar.stems) map[s.id] = s.conj;
      return { map, weak: null };
    }
    const w = D.weak[+v.cls];
    const map = { ...w.stems };
    // fold polel-type stems into the Piel family for hollow/geminate verbs
    for (const [alt, to] of [['poel', 'piel'], ['poal', 'pual'], ['htpo', 'hit']]) if (map[alt] && !map[to]) map[to] = map[alt];
    return { map, weak: w };
  }

  function draw() {
    const { map, weak } = tables();
    if (v.stem === 'overview') return drawOverview(map, weak);
    const g = D.grammar.stems.find(x => x.id === v.stem);
    const conj = map[v.stem];
    let html = `<section class="stem-hero"><h2>${g.name}</h2><span class="he" lang="he">${esc(g.he)}</span><p>${esc(g.desc)}</p><span class="voice">${esc(g.voice)}</span> ${term(g.id, 'In plain English')}</section>
      <div class="panel"><h2 class="section-title" style="margin:0 0 10px">Diagnostics</h2><ul class="diag">${g.diag.map(d => `<li><span>${heInline(d)}</span></li>`).join('')}</ul></div>`;
    if (weak) html += `<p class="note">Showing the most frequent attested form of <span class="he">${esc(weak.lemma)}</span> in each slot, from the Hebrew Bible. Counts show how often that slot occurs; — means unattested for this root.</p>`;
    if (!conj) {
      html += `<div class="panel done" style="margin-top:14px"><p class="big">Not attested</p><p class="muted"><span class="he">${esc(weak.lemma)}</span> does not occur in the ${g.name} (without suffixes). Pick another stem or verb class.</p></div>`;
      sv.innerHTML = html; return;
    }
    for (const c of ORDER) {
      if (!conj[c]) continue;
      const rows = Object.entries(conj[c]).filter(([, x]) => x).sort((a, b) => ROW_ORDER.indexOf(a[0]) - ROW_ORDER.indexOf(b[0]));
      if (!rows.length) continue;
      html += `<h3 class="section-title">${CONJ_TITLE[c]}${c === 'ptca' && v.stem === 'qal' ? ' (active)' : ''}</h3>
        <div class="tbl">${rows.map(([p, x]) => `<div class="tbl-row tap" data-say="${esc(x[0])}"><span class="pgn">${p === '-' ? '' : p}</span><span class="he" lang="he">${esc(x[0])}</span><span class="tr">${esc(x[1])}${weak ? `<span class="count">${x[2]}×</span>` : ''}</span></div>`).join('')}</div>`;
    }
    sv.innerHTML = html;
  }

  function drawOverview(map, weak) {
    const cols = [['perf', '3ms', 'Perfect 3ms'], ['impf', '3ms', 'Imperfect 3ms'], ['impv', '2ms', 'Imperative 2ms'], ['infc', '-', 'Inf. cstr.'], ['ptca', 'ms', 'Participle ms']];
    const cell = (s, c, p) => {
      const x = map[s]?.[c]?.[p];
      return x ? `<td data-say="${esc(x[0])}"><span class="he" lang="he">${esc(x[0])}</span></td>` : '<td class="muted">—</td>';
    };
    sv.innerHTML = `<h3 class="section-title">Principal parts${weak ? ` of <span class="he">${esc(weak.lemma)}</span>` : ''}</h3>
      <div class="overview"><table><thead><tr><th></th>${cols.map(c => `<th>${c[2]}</th>`).join('')}</tr></thead>
      <tbody>${STEMS7.map(s => `<tr><td class="stem">${STEM_LABEL[s]}</td>${cols.map(([c, p]) => cell(s, c, p)).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="note">Scroll sideways on a phone. Tap a form to hear it.</p>
      <h3 class="section-title">Meaning of the stems</h3>
      <div class="tbl">${D.grammar.stems.map(g => `<div class="tbl-row" style="grid-template-columns:1fr auto"><span><b style="font-family:var(--serif);font-size:18px">${g.name}</b> <span class="muted small">· ${esc(g.voice)}</span><br><span class="small" style="color:var(--ink-2)">${esc(g.desc)}</span></span><span class="he" style="font-size:24px;color:var(--gold)">${esc(g.he)}</span></div>`).join('')}</div>`;
  }

  sv.addEventListener('click', e => {
    const r = e.target.closest('[data-say]');
    if (r && state.settings.audio) speak(r.dataset.say);
  });
}
