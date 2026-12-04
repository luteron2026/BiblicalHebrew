// "Learn to read" course content: alphabet, vowels, reading.
// Transliteration follows the app's SBL academic style; `say` is a plain-English pronunciation hint.

export const LETTERS = [
  { ch: 'א', name: 'Aleph', he: 'אָלֶף', tr: 'ʾ', say: 'silent', tip: 'A silent “holder” for a vowel — like the catch in “uh-oh”.' },
  { ch: 'ב', name: 'Bet', he: 'בֵּית', tr: 'b', say: 'b / v', tip: 'With a dot inside (בּ) it is b; without (ב), v.', alike: 'כ' },
  { ch: 'ג', name: 'Gimel', he: 'גִּימֶל', tr: 'g', say: 'g', tip: 'Hard g as in “go”.', alike: 'נ' },
  { ch: 'ד', name: 'Dalet', he: 'דָּלֶת', tr: 'd', say: 'd', tip: 'Square corner at the top right — compare ר, which is rounded.', alike: 'ר' },
  { ch: 'ה', name: 'He', he: 'הֵא', tr: 'h', say: 'h', tip: 'Note the gap at the top left. At the end of a word it is usually silent.', alike: 'ח' },
  { ch: 'ו', name: 'Vav', he: 'וָו', tr: 'w', say: 'v (w)', tip: 'Pronounced v today, w in Biblical times. Also used as a vowel (וֹ, וּ).', alike: 'ז' },
  { ch: 'ז', name: 'Zayin', he: 'זַיִן', tr: 'z', say: 'z', tip: 'Like ו with a little cap.', alike: 'ו' },
  { ch: 'ח', name: 'Het', he: 'חֵית', tr: 'ḥ', say: 'ch (Bach)', tip: 'A throaty h, as in Scottish “loch”. Closed at the top, unlike ה.', alike: 'ה' },
  { ch: 'ט', name: 'Tet', he: 'טֵית', tr: 'ṭ', say: 't', tip: 'Sounds just like t today.', alike: 'מ' },
  { ch: 'י', name: 'Yod', he: 'יוֹד', tr: 'y', say: 'y', tip: 'The smallest letter. Also used as a vowel (ִי, ֵי).', alike: 'ו' },
  { ch: 'כ', name: 'Kaf', he: 'כַּף', tr: 'k', say: 'k / kh', tip: 'With a dot (כּ) it is k; without (כ), a throaty kh. Rounded, unlike ב.', alike: 'ב' },
  { ch: 'ל', name: 'Lamed', he: 'לָמֶד', tr: 'l', say: 'l', tip: 'The only letter that rises above the line.' },
  { ch: 'מ', name: 'Mem', he: 'מֵם', tr: 'm', say: 'm', tip: 'Has a small gap at the bottom left.', alike: 'ט' },
  { ch: 'נ', name: 'Nun', he: 'נוּן', tr: 'n', say: 'n', tip: 'Narrow, with a flat base.', alike: 'ג' },
  { ch: 'ס', name: 'Samekh', he: 'סָמֶךְ', tr: 's', say: 's', tip: 'A closed round letter — compare final ם, which is square.', alike: 'ם' },
  { ch: 'ע', name: 'Ayin', he: 'עַיִן', tr: 'ʿ', say: 'silent', tip: 'Originally a sound deep in the throat; today usually silent like א.', alike: 'צ' },
  { ch: 'פ', name: 'Pe', he: 'פֵּא', tr: 'p', say: 'p / f', tip: 'With a dot (פּ) it is p; without (פ), f.' },
  { ch: 'צ', name: 'Tsade', he: 'צָדִי', tr: 'ṣ', say: 'ts', tip: 'Like the ts in “cats”.', alike: 'ע' },
  { ch: 'ק', name: 'Qof', he: 'קוֹף', tr: 'q', say: 'k', tip: 'Its leg drops below the line.', alike: 'ה' },
  { ch: 'ר', name: 'Resh', he: 'רֵישׁ', tr: 'r', say: 'r', tip: 'Rounded top right — compare the square corner of ד.', alike: 'ד' },
  { ch: 'שׁ', name: 'Shin', he: 'שִׁין', tr: 'š', say: 'sh', tip: 'Dot on the right (shin) = sh.', alike: 'שׂ' },
  { ch: 'שׂ', name: 'Sin', he: 'שִׂין', tr: 'ś', say: 's', tip: 'Dot on the left (sin) = s.', alike: 'שׁ' },
  { ch: 'ת', name: 'Tav', he: 'תָּו', tr: 't', say: 't', tip: 'Sounds like t. Has a little foot on the left.', alike: 'ח' },
];
export const FINALS = [
  { ch: 'ך', base: 'כ', name: 'Final Kaf', say: 'kh', tip: 'Drops below the line.' },
  { ch: 'ם', base: 'מ', name: 'Final Mem', say: 'm', tip: 'A closed square.' },
  { ch: 'ן', base: 'נ', name: 'Final Nun', say: 'n', tip: 'A long straight stroke below the line.' },
  { ch: 'ף', base: 'פ', name: 'Final Pe', say: 'f', tip: 'Drops below the line.' },
  { ch: 'ץ', base: 'צ', name: 'Final Tsade', say: 'ts', tip: 'Drops below the line.' },
];

// vowel signs shown on מ
export const VOWELS = [
  { id: 'patah', mark: 'ַ', name: 'Patah', tr: 'a', say: 'a as in “father”', on: 'מַ' },
  { id: 'qamets', mark: 'ָ', name: 'Qamets', tr: 'ā', say: 'a as in “father” (longer)', on: 'מָ', tip: 'Occasionally pronounced o (qamets hatuf).' },
  { id: 'segol', mark: 'ֶ', name: 'Segol', tr: 'e', say: 'e as in “bed”', on: 'מֶ' },
  { id: 'tsere', mark: 'ֵ', name: 'Tsere', tr: 'ē', say: 'ey as in “they”', on: 'מֵ' },
  { id: 'tsereyod', mark: 'ֵי', name: 'Tsere-yod', tr: 'ê', say: 'ey as in “they”', on: 'מֵי' },
  { id: 'hireq', mark: 'ִ', name: 'Hireq', tr: 'i', say: 'i as in “machine”', on: 'מִ' },
  { id: 'hireqyod', mark: 'ִי', name: 'Hireq-yod', tr: 'î', say: 'ee as in “see”', on: 'מִי' },
  { id: 'holem', mark: 'ֹ', name: 'Holem', tr: 'ō', say: 'o as in “go”', on: 'מֹ' },
  { id: 'holemvav', mark: 'וֹ', name: 'Holem-vav', tr: 'ô', say: 'o as in “go”', on: 'מוֹ' },
  { id: 'qibbuts', mark: 'ֻ', name: 'Qibbuts', tr: 'u', say: 'u as in “flute”', on: 'מֻ' },
  { id: 'shureq', mark: 'וּ', name: 'Shureq', tr: 'û', say: 'oo as in “food”', on: 'מוּ' },
  { id: 'shewa', mark: 'ְ', name: 'Shewa', tr: 'ə', say: 'a quick “uh” — or silent', on: 'מְ', tip: 'At the start of a syllable it is a quick “uh” (ə); closing a syllable it is silent.' },
  { id: 'hatefpatah', mark: 'ֲ', name: 'Hatef patah', tr: 'ă', say: 'a very short a', on: 'אֲ' },
  { id: 'hatefsegol', mark: 'ֱ', name: 'Hatef segol', tr: 'ĕ', say: 'a very short e', on: 'אֱ' },
  { id: 'hatefqamets', mark: 'ֳ', name: 'Hatef qamets', tr: 'ŏ', say: 'a very short o', on: 'אֳ' },
];

const L = chars => LETTERS.filter(l => chars.includes(l.ch));
const V = ids => VOWELS.filter(v => ids.includes(v.id));

export const LESSONS = [
  { id: 'a1', unit: 'Alphabet', title: 'Aleph to Dalet', letters: L(['א', 'ב', 'ג', 'ד']),
    intro: 'Hebrew is read from right to left and the alphabet has 22 letters, all consonants. Vowels are small marks added above and below — you’ll learn them after the letters.' },
  { id: 'a2', unit: 'Alphabet', title: 'He to Het', letters: L(['ה', 'ו', 'ז', 'ח']),
    intro: 'Watch the look-alikes: ה is open at the top left, ח is closed. ו is a plain stroke, ז has a cap.' },
  { id: 'a3', unit: 'Alphabet', title: 'Tet to Lamed', letters: L(['ט', 'י', 'כ', 'ל']),
    intro: 'Letters hang from an invisible top line — only ל rises above it.' },
  { id: 'a4', unit: 'Alphabet', title: 'Mem to Ayin', letters: L(['מ', 'נ', 'ס', 'ע']),
    intro: 'Two silent letters so far: א and ע. Both simply carry a vowel.' },
  { id: 'a5', unit: 'Alphabet', title: 'Pe to Resh', letters: L(['פ', 'צ', 'ק', 'ר']),
    intro: 'ק drops below the line. ר is rounded where ד is square.' },
  { id: 'a6', unit: 'Alphabet', title: 'Shin, Sin and Tav', letters: L(['שׁ', 'שׂ', 'ת']),
    intro: 'ש is one letter with two sounds: a dot on the right gives sh, on the left gives s.' },
  { id: 'a7', unit: 'Alphabet', title: 'Final forms & look-alikes', finals: FINALS, letters: [],
    intro: 'Five letters change shape at the end of a word. Most drop below the line. You now know the whole alphabet!' },
  { id: 'v1', unit: 'Vowels', title: 'The a-vowels', vowels: V(['patah', 'qamets']),
    intro: 'Vowel points sit under (or over) the consonant they follow. Read the consonant first, then its vowel: מַ = ma.' },
  { id: 'v2', unit: 'Vowels', title: 'e and i', vowels: V(['segol', 'tsere', 'tsereyod', 'hireq', 'hireqyod']),
    intro: 'A yod after a vowel is often a “vowel letter”: it is not pronounced as y, it just marks a long vowel (מִי = mî).' },
  { id: 'v3', unit: 'Vowels', title: 'o and u', vowels: V(['holem', 'holemvav', 'qibbuts', 'shureq']),
    intro: 'Vav can be a vowel too: a dot above it (וֹ) is o, a dot inside it (וּ) is u.' },
  { id: 'v4', unit: 'Vowels', title: 'Shewa & the short vowels', vowels: V(['shewa', 'hatefpatah', 'hatefsegol', 'hatefqamets']),
    intro: 'Shewa is two dots under a letter: a quick “uh” (ə) or no vowel at all. Throat letters (א ה ח ע) take a “hurried” shewa with a vowel beside it.' },
  { id: 'v5', unit: 'Reading', title: 'Dagesh & reading words', reading: true,
    intro: 'A dot inside a letter is a dagesh. In ב כ פ it makes the hard sound (b, k, p). After a vowel it doubles the letter: הַמֶּלֶךְ = ham-melek. Now read real words from the Bible.' },
];

// syllable consonants usable once all letters are known
export const SYL_CONS = ['בּ', 'ד', 'ל', 'מ', 'נ', 'ס', 'ק', 'ר', 'שׁ', 'תּ', 'ג', 'ז'];
export const CONS_TR = { 'בּ': 'b', 'ד': 'd', 'ל': 'l', 'מ': 'm', 'נ': 'n', 'ס': 's', 'ק': 'q', 'ר': 'r', 'שׁ': 'š', 'תּ': 't', 'ג': 'g', 'ז': 'z', 'א': 'ʾ' };

export const TRANSLIT_KEY = [
  ['ʾ', 'aleph — silent'], ['ʿ', 'ayin — silent'], ['ḥ', 'het — throaty ch'], ['ṭ', 'tet — t'], ['ṣ', 'tsade — ts'],
  ['š', 'shin — sh'], ['ś', 'sin — s'], ['q', 'qof — k'], ['ā ē ō', 'long vowels'], ['î ê ô û â', 'long vowels written with a vowel letter'],
  ['ə', 'quick “uh” (vocal shewa)'], ['ă ĕ ŏ', 'very short vowels'], ['doubled letter', 'dagesh doubling: ham-melek'],
];
