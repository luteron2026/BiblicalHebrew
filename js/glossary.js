// Plain-English glossary + primers. term(id, label) renders a tappable term.
import { esc, heInline, sheet } from './ui.js';
import { state, save } from './store.js';

export const GLOSSARY = {
  root: ['Root', 'The core of a Hebrew word, usually three consonants. מ־ל־ך gives מֶלֶךְ “king”, מָלַךְ “he reigned”, מַלְכוּת “kingdom”. Lexicons list verbs by their root.'],
  stem: ['Stem (binyan)', 'A pattern that a verb root is poured into, changing its meaning: simple, passive, intensive, causative or reflexive. There are seven main stems: Qal, Niphal, Piel, Pual, Hiphil, Hophal, Hithpael.'],
  qal: ['Qal', 'The simple stem — the basic meaning of the verb. שָׁבַר “he broke”. About 70% of verbs in the Bible are Qal.'],
  nif: ['Niphal', 'Usually the passive or reflexive of the Qal. נִשְׁבַּר “it was broken”. Marked by a נ prefix.'],
  piel: ['Piel', 'Often intensive or “make it so”. שִׁבֵּר “he shattered”, קִדֵּשׁ “he made holy”. Marked by a doubled middle letter.'],
  pual: ['Pual', 'The passive of the Piel. קֻדַּשׁ “it was made holy”. A u-vowel plus a doubled middle letter.'],
  hif: ['Hiphil', 'Usually causative: “cause to …”. מָלַךְ “he reigned” → הִמְלִיךְ “he made (someone) king”. Often has ה in front and ִי inside.'],
  hof: ['Hophal', 'The passive of the Hiphil: “be caused to …”. הָמְלַךְ “he was made king”.'],
  hit: ['Hithpael', 'Reflexive or reciprocal: “do to oneself / each other”. הִתְקַדֵּשׁ “he made himself holy”. Starts with הִתְ.'],
  conjugation: ['Conjugation', 'The verb’s form for time and aspect: Perfect, Imperfect, Wayyiqtol, Imperative, Infinitive or Participle.'],
  perf: ['Perfect (qatal)', 'A completed action, usually translated as past: קָטַל “he killed”. Endings are added after the root (suffix conjugation).'],
  impf: ['Imperfect (yiqtol)', 'An incomplete action: future, repeated, or “may / would”. יִקְטֹל “he will kill”. Prefixes go in front of the root.'],
  wayq: ['Wayyiqtol', 'The narrative past: “and he did …”. וַיֹּאמֶר “and he said”. Looks like an imperfect with וַ and a doubled first letter. The most common verb form in biblical stories.'],
  impv: ['Imperative', 'A command: קְטֹל “kill!”. Only 2nd person.'],
  infc: ['Infinitive construct', 'Works like an English “to …” or “-ing” and often follows a preposition: לִקְטֹל “to kill”, בְּשָׁמְעוֹ “when he heard”.'],
  infa: ['Infinitive absolute', 'An emphatic form, often doubling a verb: מוֹת תָּמוּת “you shall surely die”.'],
  ptc: ['Participle', 'A verbal adjective: “killing / one who kills”. קֹטֵל. Agrees with its noun in gender and number.'],
  pgn: ['PGN', 'Person, gender, number — written like 3ms. Person: 1 = I/we, 2 = you, 3 = he/she/they. Gender: m, f, or c (common, both). Number: s (singular) or p (plural). So 3ms = “he”, 1cs = “I”, 2fp = “you (women)”.'],
  suffix: ['Pronominal suffix', 'A pronoun attached to the end of a word: סוּסִי “my horse”, לוֹ “to him”, שְׁמָרַנִי “he kept me”.'],
  prefix: ['Prefix', 'A one-letter word written joined to the next word: וְ “and”, הַ “the”, בְּ “in”, לְ “to”, כְּ “like”. בְּרֵאשִׁית = בְּ + רֵאשִׁית “in + beginning”.'],
  article: ['Article', 'הַ “the”, joined to its noun. The next letter usually gets a dagesh: הַמֶּלֶךְ “the king”.'],
  dagesh: ['Dagesh', 'A dot inside a letter. In ב כ פ (and ג ד ת) at the start of a syllable it marks the hard sound (b, k, p). After a vowel it doubles the letter.'],
  shewa: ['Shewa', 'Two vertical dots under a letter (ְ). Either a very short “uh” (ə) or no vowel at all.'],
  mater: ['Vowel letter', 'The letters י ו ה used to mark a vowel instead of a consonant: מִי mî, טוֹב ṭôb, תּוֹרָה tôrâ.'],
  guttural: ['Gutturals', 'The throat letters א ה ח ע (and often ר). They can’t be doubled and prefer a-vowels, which causes the “weak verb” changes.'],
  weak: ['Weak verb', 'A verb whose root contains a guttural, נ, ו/י, or a repeated letter. These change the standard pattern; e.g. נָפַל “fall” loses its נ: יִפֹּל.'],
  strong: ['Strong verb', 'A verb with three “ordinary” root letters that never change. קטל is the traditional model.'],
  maqaf: ['Maqaf', 'A hyphen at the top of the line (־) joining words that are read together: עַל־הָאָרֶץ.'],
  translit: ['Transliteration', 'Hebrew written in English letters. ʾ = aleph, ʿ = ayin (both silent), ḥ = throaty ch, ṭ = t, ṣ = ts, š = sh, ś = s, q = k. A line or hat over a vowel (ā, î) marks a long vowel; ə is a quick “uh”.'],
  lexeme: ['Lexeme', 'A dictionary word — the form you look up. All the forms of מֶלֶךְ (“king, kings, his king…”) are one lexeme.'],
};

export function term(id, label) {
  return `<button type="button" class="term" data-term="${id}">${esc(label || GLOSSARY[id]?.[0] || id)}</button>`;
}

export function showTerm(id) {
  const g = GLOSSARY[id];
  if (!g) return;
  sheet(`<h2>${esc(g[0])}</h2><p class="lead">${heInline(g[1])}</p>
    <div class="row" style="margin-top:16px"><a class="btn grow" href="#/start/glossary" data-close>All terms</a><button class="btn primary grow" data-close>Got it</button></div>`,
  (el, close) => el.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close)));
}

document.addEventListener('click', e => {
  const t = e.target.closest('.term');
  if (t) { e.preventDefault(); e.stopPropagation(); showTerm(t.dataset.term); }
});

/* ---------------- primers ---------------- */
export function primer(key, title, html) {
  const seen = (state.seen ||= {});
  const open = !seen[key] && state.level === 'new';
  return `<details class="primer" data-primer="${key}"${open ? ' open' : ''}><summary><span class="q" aria-hidden="true">?</span>${title}</summary><div class="primer-body">${html}</div></details>`;
}
export function wirePrimer(root) {
  const d = root.querySelector('details.primer'); if (!d) return;
  const mark = () => { if (d.open) { (state.seen ||= {})[d.dataset.primer] = 1; save(); } };
  d.addEventListener('toggle', mark); mark();
}

export const STEMS_PRIMER = () => `
  <p>Most Hebrew words grow from a ${term('root', 'root')} of three consonants. A verb root is set into one of seven
  ${term('stem', 'stems')}, each a pattern that shifts the meaning:</p>
  <div class="mini-table">
    <div><span class="he">שָׁבַר</span><span>${term('qal', 'Qal')}</span><span>he broke</span></div>
    <div><span class="he">נִשְׁבַּר</span><span>${term('nif', 'Niphal')}</span><span>it was broken</span></div>
    <div><span class="he">שִׁבֵּר</span><span>${term('piel', 'Piel')}</span><span>he shattered</span></div>
    <div><span class="he">הִמְלִיךְ</span><span>${term('hif', 'Hiphil')}</span><span>he made (someone) king</span></div>
    <div><span class="he">הִתְקַדֵּשׁ</span><span>${term('hit', 'Hithpael')}</span><span>he made himself holy</span></div>
  </div>
  <p>Within each stem the verb has several ${term('conjugation', 'conjugations')}: the ${term('perf', 'Perfect')} (“he killed”),
  ${term('impf', 'Imperfect')} (“he will kill”), ${term('wayq', 'Wayyiqtol')} (“and he killed” — the storytelling form),
  ${term('impv', 'Imperative')}, two infinitives and the ${term('ptc', 'Participle')}.</p>
  <p>Table rows are labelled by ${term('pgn', 'person, gender and number')}: <b>3ms</b> = he, <b>3fs</b> = she, <b>2ms</b> = you (m.),
  <b>1cs</b> = I, <b>3cp</b> = they, and so on.</p>
  <p>קטל is the model “${term('strong', 'strong verb')}”: learn its patterns first, then see how ${term('weak', 'weak verbs')} bend them.</p>`;

export const SUFFIX_PRIMER = () => `
  <p>Hebrew attaches pronouns to the end of words. One word can say “my horse” or “to him”:</p>
  <div class="mini-table">
    <div><span class="he">סוּס</span><span>horse</span><span></span></div>
    <div><span class="he">סוּסִי</span><span>my horse</span><span>1cs</span></div>
    <div><span class="he">סוּסוֹ</span><span>his horse</span><span>3ms</span></div>
    <div><span class="he">לָהֶם</span><span>to them</span><span>3mp</span></div>
  </div>
  <p>Each row is labelled by ${term('pgn', 'person, gender and number')}:</p>
  <div class="pgn-key">
    ${[['1cs', 'my, me'], ['2ms', 'your, you (m.)'], ['2fs', 'your, you (f.)'], ['3ms', 'his, him'], ['3fs', 'her'],
      ['1cp', 'our, us'], ['2mp', 'your, you (m. pl.)'], ['2fp', 'your, you (f. pl.)'], ['3mp', 'their, them (m.)'], ['3fp', 'their, them (f.)']]
      .map(([a, b]) => `<span><b>${a}</b> ${b}</span>`).join('')}
  </div>
  <p>Plural nouns (and עַל, אֶל, תַּחַת) use a set with an extra yod: <span class="he">סוּסָיו</span> “his horses”.</p>`;
