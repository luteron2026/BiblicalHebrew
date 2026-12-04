import { D, filterVocab } from '../data.js';
import { state, save, today, exportData, importData, resetAll } from '../store.js';
import { status } from '../srs.js';
import { esc, toast, seg, onSeg, select, sheet } from '../ui.js';
import { fmtN } from './word.js';
import { streakDays } from './study.js';
import { applyTheme } from '../main.js';
import { speak, voiceStatus, voiceLabel, setVoice, showVoiceHelp, onVoicesChanged } from '../speech.js';
import { setLevel } from './start.js';

export function render(root) {
  const heb = D.vocab.filter(v => !v.a);
  let knownW = 0, learnW = 0, known = 0, learning = 0;
  for (const v of heb) {
    const s = status(v.i);
    if (s === 'known') { knownW += v.f; known++; }
    else if (s === 'learning') { learnW += v.f; learning++; }
  }
  const total = D.meta.hebrewWords;
  const kp = knownW / total * 100, lp = learnW / total * 100;
  const pct = n => n === 0 ? '0' : n >= 10 ? n.toFixed(0) : n.toFixed(1);

  // milestone: how many of the next most frequent unseen words reach the next 5% step
  const target = [10, 25, 40, 50, 60, 70, 75, 80, 85, 90, 95, 98].find(t => t > kp + lp) || 100;
  let need = 0, acc = knownW + learnW;
  for (const v of heb) { if (acc / total * 100 >= target) break; if (status(v.i) === 'new') { acc += v.f; need++; } }

  const totalReviews = Object.values(state.log).reduce((a, l) => a + (l.r || 0), 0);
  const L = state.log[today()] || { r: 0, n: 0, c: 0 };

  root.innerHTML = `<header class="page-head"><div><h1>Progress</h1><p>${streakDays() ? `${streakDays()}-day streak` : 'Start a streak today'} · ${L.r} reviews today</p></div></header>
    <section class="coverage" aria-label="Reading coverage">
      <div class="figure"><b>${pct(kp + lp)}%</b><span>of the words in the Hebrew Bible are words you’ve learned</span></div>
      <div class="ribbon" role="img" aria-label="${pct(kp)} percent known, ${pct(lp)} percent learning">
        <span class="learning" style="width:${Math.min(100, kp + lp)}%" title="Learning: ${pct(lp)}% (${fmtN(learning)} words)"></span>
        <span class="known" style="width:${Math.min(100, kp)}%" title="Known: ${pct(kp)}% (${fmtN(known)} words)"></span>
      </div>
      <div class="ribbon-scale"><span>0</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>
      <div class="legend"><span><i style="background:var(--gold)"></i>Known ${pct(kp)}%</span><span><i style="background:color-mix(in srgb,var(--gold) 38%,transparent)"></i>Learning ${pct(lp)}%</span></div>
      ${need && target <= 100 ? `<p class="milestone">${need === 1 ? 'Learn the next most frequent new word' : `Learn the next <b>${need}</b> most frequent new words`} to pass <b>${target}%</b>.</p>` : ''}
      <div class="counts">
        <div class="stat"><b>${fmtN(known)}</b><span>Known</span></div>
        <div class="stat"><b>${fmtN(learning)}</b><span>Learning</span></div>
        <div class="stat"><b>${fmtN(heb.length - known - learning)}</b><span>Unseen</span></div>
        <div class="stat"><b>${fmtN(totalReviews)}</b><span>Reviews</span></div>
      </div>
    </section>

    <h2 class="section-title">Activity <small>last 18 weeks</small></h2>
    <div class="panel">${heatmap()}</div>

    <h2 class="section-title">Reviews per day <small>last 30 days</small></h2>
    <div class="panel">${bars()}</div>

    <h2 class="section-title">Quiz bests</h2>
    <div class="stats" style="grid-template-columns:repeat(5,minmax(0,1fr))">
      ${[['vocab', 'Vocab'], ['stem', 'Stems'], ['paradigm', 'Paradigm'], ['suffix', 'Suffixes'], ['parse', 'Parsing']].map(([k, n]) => `<div class="stat"><b>${k === 'parse' ? (state.quiz.parse != null ? state.quiz.parse + '%' : '–') : state.quiz[k] || 0}</b><span>${n}</span></div>`).join('')}
    </div>

    <h2 class="section-title">Settings</h2>
    <div class="settings">
      <div class="set-row stack"><h3>Your level</h3><p>Sets transliteration and when one-letter prefixes appear. Your progress is kept.</p>${seg('s-level', [['new', 'New'], ['reader', 'Can read'], ['grammar', 'Studied']], state.level || 'grammar')}</div>
      <div class="set-row"><h3>Transliteration</h3><span class="switch"><input type="checkbox" id="s-tr" ${state.settings.showTranslit ? 'checked' : ''} aria-label="Show transliteration on cards"><span></span></span><p>Show English letters under the Hebrew on cards</p></div>
      <div class="set-row"><h3>Appearance</h3>${seg('s-theme', [['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], state.settings.theme)}<p>Night ink or paper</p></div>
      <div class="set-row"><h3>New words per day</h3>${select('s-new', [5, 10, 15, 20, 30, 50].map(n => [String(n), String(n)]), String(state.settings.newPerDay), 'New words per day')}<p>Introduced in frequency order</p></div>
      <div class="set-row"><h3>Pronunciation audio</h3><span class="switch"><input type="checkbox" id="s-audio" ${state.settings.audio ? 'checked' : ''} aria-label="Pronunciation audio"><span></span></span><p><span id="s-voice-text"></span> <a href="#" id="s-test">Test</a></p></div>
      <div class="set-row" id="s-voice-row" hidden></div>
      <div class="set-row stack"><h3>Daily reminder</h3><p>Adds a repeating event to your calendar app</p><div class="row"><input class="input" type="time" id="s-time" value="${esc(state.settings.reminderTime)}" aria-label="Reminder time" style="width:118px"><button class="btn small" id="s-cal">Add to calendar</button></div></div>
      <div class="set-row stack"><h3>Back up progress</h3><p>Move your progress to another device, or keep a backup</p><div class="row"><button class="btn small" id="s-exp">Export</button><button class="btn small" id="s-imp">Import</button></div></div>
      <div class="set-row"><h3>Reset</h3><button class="btn small danger" id="s-reset">Reset all</button><p>Erase cards, history and quiz bests</p></div>
    </div>
    <input type="file" id="s-file" accept="application/json,.json" hidden>
    <div class="about">
      <p><b>Install it:</b> in Safari tap Share → Add to Home Screen; in Chrome use Install app. It works offline after the first visit.</p>
      <p>Vocabulary, glosses, frequencies and verb parsing come from the <a href="https://github.com/ETCBC/bhsa" target="_blank" rel="noopener">BHSA</a> (Biblia Hebraica Stuttgartensia Amstelodamensis, ETCBC, CC BY-NC 4.0). English verses: <a href="https://berean.bible" target="_blank" rel="noopener">Berean Standard Bible</a> (public domain). Transliteration is generated automatically and may contain small errors.</p>
    </div>`;

  onSeg(root, 's-level', v => { setLevel(v); toast(v === 'new' ? 'Beginner mode — see the Start tab' : 'Saved'); render(root); });
  root.querySelector('#s-tr').onchange = e => { state.settings.showTranslit = e.target.checked; save(); };
  onSeg(root, 's-theme', v => { state.settings.theme = v; save(); applyTheme(); });
  root.querySelector('#s-new').onchange = e => { state.settings.newPerDay = +e.target.value; save(); toast('Saved'); };
  root.querySelector('#s-audio').onchange = e => { state.settings.audio = e.target.checked; save(); };
  root.querySelector('#s-test').onclick = e => { e.preventDefault(); speak('שָׁלוֹם'); };
  const showVoice = () => {
    const vt = root.querySelector('#s-voice-text'), row = root.querySelector('#s-voice-row');
    if (!vt) return off();
    const st = voiceStatus();
    vt.innerHTML = st.voices.length ? 'Modern Israeli pronunciation.' : `${esc(st.text)} <a href="#" id="s-vhelp">How to add one</a> ·`;
    root.querySelector('#s-vhelp')?.addEventListener('click', e => { e.preventDefault(); showVoiceHelp(); });
    row.hidden = !st.voices.length;
    if (!st.voices.length) return;
    row.innerHTML = `<h3>Voice</h3>${st.voices.length > 1 ? select('s-voice', st.voices.map(v => [v.name, voiceLabel(v)]), st.current?.name, 'Hebrew voice') : `<span class="muted" style="grid-row:span 2">${esc(voiceLabel(st.current))}</span>`}<p>Hebrew voices on this device</p>`;
    const sel = row.querySelector('#s-voice');
    if (sel) sel.onchange = () => { setVoice(sel.value); speak('שָׁלוֹם'); };
  };
  const off = onVoicesChanged(showVoice);
  showVoice();
  root.querySelector('#s-time').onchange = e => { state.settings.reminderTime = e.target.value; save(); };
  root.querySelector('#s-cal').onclick = () => downloadICS(state.settings.reminderTime);
  root.querySelector('#s-exp').onclick = () => {
    download(`hebrew-progress-${today()}.json`, exportData(), 'application/json');
    toast('Backup saved');
  };
  const file = root.querySelector('#s-file');
  root.querySelector('#s-imp').onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try { importData(await f.text()); applyTheme(); toast('Progress imported'); render(root); }
    catch (e) { toast(e.message || 'Could not read that file', 3500); }
  };
  root.querySelector('#s-reset').onclick = () => sheet(`<h2>Reset everything?</h2><p class="muted">This erases ${fmtN(Object.keys(state.cards).length)} cards of progress, your history and quiz bests on this device. Export a backup first if you might want it back.</p>
    <div class="row" style="margin-top:16px"><button class="btn danger grow" id="r-yes">Erase progress</button><button class="btn grow" id="r-no">Cancel</button></div>`, (el, close) => {
    el.querySelector('#r-no').onclick = close;
    el.querySelector('#r-yes').onclick = () => { resetAll(); close(); applyTheme(); toast('Progress reset'); render(root); };
  });
}

function heatmap() {
  const days = 18 * 7;
  const end = new Date();
  // align so the last column ends on today; rows = weekday Sun..Sat
  const start = new Date(end); start.setDate(end.getDate() - days + 1);
  start.setDate(start.getDate() - start.getDay()); // back to Sunday so rows are weekdays
  const cells = [];
  const t = today();
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = today(new Date(d.getTime() + 4 * 3600e3));
    const r = state.log[k]?.r || 0;
    const l = r === 0 ? 0 : r < 10 ? 1 : r < 30 ? 2 : r < 80 ? 3 : 4;
    cells.push(`<i data-l="${l}" class="${k === t ? 'today' : ''}" title="${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${r} review${r === 1 ? '' : 's'}"></i>`);
  }
  return `<div class="heat" role="img" aria-label="Daily review activity">${cells.join('')}</div>
    <div class="legend" style="justify-content:flex-end"><span class="small muted">Less</span>${[0, 1, 2, 3, 4].map(l => `<span class="heat" style="display:inline-grid;grid-template-rows:1fr"><i data-l="${l}" style="width:12px;min-width:12px"></i></span>`).join('')}<span class="small muted">More</span></div>`;
}

function bars() {
  const vals = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = today(new Date(d.getTime() + 4 * 3600e3));
    vals.push([d, state.log[k]?.r || 0]);
  }
  const max = Math.max(...vals.map(v => v[1]));
  if (!max) return '<p class="muted small" style="margin:0">No reviews yet. Your daily reviews will appear here.</p>';
  const nice = max <= 10 ? 10 : max <= 25 ? 25 : max <= 50 ? 50 : Math.ceil(max / 50) * 50;
  return `<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted)"><span>${nice} reviews</span></div>
    <div class="bars" role="img" aria-label="Reviews per day, last 30 days">${vals.map(([d, r]) => `<i class="${r ? '' : 'zero'}" style="height:${r / nice * 100}%" title="${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${r}"></i>`).join('')}</div>
    <div class="bars-scale"><span>${vals[0][0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span>Today</span></div>`;
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function downloadICS(time) {
  const [h, m] = (time || '19:00').split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  if (d < new Date()) d.setDate(d.getDate() + 1);
  const p = n => String(n).padStart(2, '0');
  const local = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
  const endD = new Date(d.getTime() + 15 * 60e3);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const url = location.href.split('#')[0];
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Biblical Hebrew//EN', 'BEGIN:VEVENT',
    `UID:hebrew-review-${Date.now()}@biblical-hebrew`, `DTSTAMP:${stamp}`, `DTSTART:${local(d)}`, `DTEND:${local(endD)}`,
    'RRULE:FREQ=DAILY', 'SUMMARY:Hebrew review', `DESCRIPTION:Time for today's Hebrew cards: ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Hebrew review', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  download('hebrew-daily-review.ics', ics, 'text/calendar');
  toast('Open the downloaded file to add the reminder');
}
