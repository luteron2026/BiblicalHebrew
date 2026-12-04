// Shared rendering of a vocabulary card's faces.
import { D, POS_LABEL, STEM_LABEL, loadExamples } from '../data.js';
import { esc, ICON } from '../ui.js';
import { canSpeak, speak } from '../speech.js';
import { state } from '../store.js';

export function fmtN(n) { return n.toLocaleString('en-US'); }

export function front(v, dir) {
  const long = [...v.h.replace(/[֑-ׇ]/g, '')].length > 6;
  const top = `<div class="face-top"><span class="pos">${esc(POS_LABEL[v.p] || '')}${v.a ? ' · Aramaic' : ''}</span><span class="num">#${fmtN(v.r)}</span></div>`;
  if (dir === 'en-he') {
    return `${top}<div class="face-main"><div class="face-gloss-front">${esc(v.gl)}</div>${v.s ? `<div class="tr">${esc(v.s.slice(0, 3).map(s => STEM_LABEL[s] || s).join(' · '))}</div>` : ''}</div>
      <div class="face-hint">Recall the Hebrew · tap to reveal</div>`;
  }
  return `${top}<div class="face-main"><div class="face-word${long ? ' long' : ''}" lang="he">${esc(v.h)}</div>${state.settings.showTranslit ? `<div class="tr">${esc(v.t)}</div>` : ''}</div>
    <div class="face-hint">Tap to reveal</div>`;
}

export function exampleHTML(v) {
  const ex = D.examples?.[v.i];
  if (!D.examples) return '<div class="example" data-ex-pending><div class="ref">Loading example…</div></div>';
  if (!ex) return '';
  const [ref, he, en] = ex;
  const heHtml = esc(he).replace('{', '<mark>').replace('}', '</mark>');
  return `<div class="example"><span class="he" lang="he">${heHtml}</span><p class="en">${esc(en)}</p><div class="ref">${esc(ref)} · BSB</div></div>`;
}

export function backBody(v) {
  const stems = v.s ? v.s.filter(s => STEM_LABEL[s]).slice(0, 6).map(s => `<span class="tag stem">${esc(STEM_LABEL[s])}</span>`).join('') : '';
  return `<div class="back-word"><div><span class="he" lang="he">${esc(v.h)}</span><span class="tr">${esc(v.t)}</span></div>${canSpeak() ? `<button class="speak" type="button" data-speak aria-label="Pronounce">${ICON.speak}</button>` : '<span></span>'}</div>
    <p class="back-gloss">${esc(v.gl)}</p>
    <div class="back-meta"><span class="tag">${esc(POS_LABEL[v.p] || v.p)}</span><span class="tag num">${fmtN(v.f)}× in the Bible</span>${v.a ? '<span class="tag">Aramaic</span>' : ''}${v.hm ? `<span class="tag">homonym ${['', 'II', 'III', 'IV'][v.hm] || v.hm + 1}</span>` : ''}${stems}</div>
    ${exampleHTML(v)}`;
}

export function back(v) {
  return `<div class="face-top"><span class="pos">${esc(POS_LABEL[v.p] || '')}</span><span class="num">#${fmtN(v.r)}</span></div>
    <div class="face-main">${backBody(v)}</div>`;
}

/** wire speak buttons and lazy examples inside root */
export function wire(root, v) {
  root.querySelectorAll('[data-speak]').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    if (!speak(v.h)) toastNoVoice();
  }));
  const pend = root.querySelector('[data-ex-pending]');
  if (pend) loadExamples().then(() => { if (pend.isConnected) pend.outerHTML = exampleHTML(v); }).catch(() => pend.remove());
}

let warned = false;
function toastNoVoice() {
  if (warned) return; warned = true;
  import('../ui.js').then(({ toast }) => toast('No Hebrew voice installed — add one in your device’s speech settings.', 3500));
}
