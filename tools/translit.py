"""SBL academic-style transliteration of pointed Biblical Hebrew.

Heuristic but good enough for lemma/verb-form display:
  - matres lectionis -> î ê ô û â
  - dagesh forte -> doubled consonant
  - vocal shewa -> ə, silent shewa -> nothing
  - qamets before a silent shewa (no meteg) -> o (qamets hatuf)
  - furtive patah
"""
import re
import unicodedata

CONS = {
    "א": "ʾ", "ב": "b", "ג": "g", "ד": "d", "ה": "h", "ו": "w", "ז": "z",
    "ח": "ḥ", "ט": "ṭ", "י": "y", "כ": "k", "ך": "k", "ל": "l", "מ": "m",
    "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "ʿ", "פ": "p", "ף": "p",
    "צ": "ṣ", "ץ": "ṣ", "ק": "q", "ר": "r", "ש": "š", "ת": "t",
}
SHEWA, HSEGOL, HPATAH, HQAMETS = "ְ", "ֱ", "ֲ", "ֳ"
HIRIQ, TSERE, SEGOL, PATAH, QAMETS = "ִ", "ֵ", "ֶ", "ַ", "ָ"
HOLAM, HOLAM_HASER, QUBUTS, DAGESH = "ֹ", "ֺ", "ֻ", "ּ"
METEG, SHIN_DOT, SIN_DOT, QAMATS_QATAN = "ֽ", "ׁ", "ׂ", "ׇ"
VOWELS = {
    HIRIQ: "i", TSERE: "ē", SEGOL: "e", PATAH: "a", QAMETS: "ā",
    HOLAM: "ō", HOLAM_HASER: "ō", QUBUTS: "u", QAMATS_QATAN: "o",
    HSEGOL: "ĕ", HPATAH: "ă", HQAMETS: "ŏ", SHEWA: "",
}
LONG = {"ā", "ē", "ō", "î", "ê", "ô", "û", "â"}
ACCENTS = re.compile("[֑-֯׀׃ׅׄ׆]")


def strip_accents(s, keep_meteg=False):
    s = unicodedata.normalize("NFC", s) if False else s
    s = ACCENTS.sub("", s)
    if not keep_meteg:
        s = s.replace(METEG, "")
    return s


def _units(word):
    """Split into [letter, set(marks)]."""
    out = []
    for ch in word:
        if ch in CONS:
            out.append([ch, set()])
        elif out and "ְ" <= ch <= "ׇ":
            out[-1][1].add(ch)
    return out


def _vowel_of(marks):
    for v in (HIRIQ, TSERE, SEGOL, PATAH, QAMETS, HOLAM, HOLAM_HASER, QUBUTS,
              QAMATS_QATAN, HSEGOL, HPATAH, HQAMETS, SHEWA):
        if v in marks:
            return v
    return None


def translit_word(word):
    word = strip_accents(word, keep_meteg=True)
    if re.sub("[^א-ת]", "", word) in ("יהוה",):
        return "yhwh"
    u = _units(word)
    n = len(u)
    out = []          # list of strings per unit
    prev_vowel = None  # transliterated vowel of previous syllable nucleus
    prev_had_shewa = False
    i = 0
    while i < n:
        ch, marks = u[i]
        v = _vowel_of(marks)
        nxt = u[i + 1] if i + 1 < n else None
        # --- matres / vowel letters -------------------------------------
        if ch == "ו" and i > 0:
            pv = _vowel_of(u[i - 1][1])
            if HOLAM in marks and pv is None and len(marks - {HOLAM, METEG}) == 0:
                out.append("ô"); prev_vowel = "ô"; prev_had_shewa = False; i += 1; continue
            if DAGESH in marks and v is None and pv is None:
                out.append("û"); prev_vowel = "û"; prev_had_shewa = False; i += 1; continue
        if ch == "ו" and i == 0 and DAGESH in marks and v is None:
            out.append("û"); prev_vowel = "û"; i += 1; continue
        if ch == "י" and i > 0 and v is None and DAGESH not in marks:
            pv = _vowel_of(u[i - 1][1])
            if pv in (HIRIQ, TSERE, SEGOL):
                out[-1] = out[-1][:-1] + {"i": "î", "ē": "ê", "e": "ê"}[out[-1][-1]]
                prev_vowel = out[-1][-1]; i += 1; continue
        if ch == "ה" and i == n - 1 and v is None and DAGESH not in marks and i > 0:
            pv = _vowel_of(u[i - 1][1])
            m = {QAMETS: "â", SEGOL: "ê", TSERE: "ê", HOLAM: "ô"}
            if pv in m:
                out[-1] = out[-1][:-1] + m[pv]; i += 1; continue
        if ch == "א" and v is None and i > 0 and i == n - 1:
            out.append("ʾ"); i += 1; continue
        # --- consonant ---------------------------------------------------
        c = CONS[ch]
        if ch == "ש":
            c = "ś" if SIN_DOT in marks else "š"
        forte = (DAGESH in marks and i > 0 and not prev_had_shewa
                 and prev_vowel is not None and ch != "ה")
        if ch == "ה" and DAGESH in marks:
            forte = False  # mappiq
        cons = c + c if forte else c
        # --- vowel -------------------------------------------------------
        if v == SHEWA and n == 1:
            out.append(cons + "ə"); i += 1; continue
        if v == SHEWA:
            last = i == n - 1 or (i == n - 2 and _vowel_of(u[n - 1][1]) == SHEWA)
            vocal = (not last) and (
                i == 0 or forte or prev_had_shewa
                or (prev_vowel in LONG)
                or (nxt is not None and nxt[0] == ch)
            )
            vs = "ə" if vocal else ""
        elif v is None:
            vs = ""
        else:
            vs = VOWELS[v]
            if v == QAMETS and METEG not in marks and nxt is not None:
                # qamets hatuf: closed unaccented syllable before silent shewa
                nv = _vowel_of(nxt[1])
                if nv == SHEWA and not (i + 2 < n and DAGESH in nxt[1]) and i + 1 < n - 1:
                    vs = "o"
            # furtive patah
            if v == PATAH and i == n - 1 and ch in "חעה" and i > 0 and prev_vowel:
                out.append("a" + cons); i += 1; continue
        out.append(cons + vs)
        prev_had_shewa = (v == SHEWA and vs == "")
        if v == SHEWA and vs == "ə":
            prev_vowel = "ə"
        elif vs:
            prev_vowel = vs
        else:
            prev_vowel = None if v is None else prev_vowel
        i += 1
    s = "".join(out)
    # silent shewa recorded as no vowel; vocal handled. Clean double ʾʾ.
    return s


def translit(text):
    text = strip_accents(text, keep_meteg=True)
    parts = re.split(r"(־|\s+)", text)
    res = []
    for p in parts:
        if p == "־":
            res.append("-")
        elif p.strip() == "":
            res.append(p)
        else:
            res.append(translit_word(p))
    s = "".join(res)
    s = re.sub(r"\bkāl-", "kol-", s)
    return s


if __name__ == "__main__":
    for w in ["קָטַל", "קָֽטְלָה", "קָטַלְתָּ", "קָטַלְתְּ", "קָטַלְתִּי", "יִקְטֹל", "תִּקְטְלִי",
              "אֱלֹהִים", "הַשָּׁמַיִם", "רוּחַ", "סוּסְךָ", "סוּסָהּ", "תּוֹרָה", "חָכְמָה",
              "בְּרֵאשִׁית", "שָׁמַיִם", "קְטֹל", "יְהוָה", "מִשְׁפָּט", "דָּבָר", "וַיֹּאמֶר",
              "עָוֹן", "סוּסֵינוּ", "הִתְקַטֵּל", "נִקְטַל", "בַּיִת", "מֶלֶךְ", "יִשְׂרָאֵל",
              "שֹׁפְטִים", "קֹטְלִים", "תִּקְטֹלְנָה"]:
        print(w, translit(w))
