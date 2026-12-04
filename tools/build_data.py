"""Build the app's JSON data from the ETCBC BHSA (Text-Fabric) and the Berean Standard Bible.

Usage:
    python3 tools/build_data.py <path-to-bhsa/tf/2021> <path-to-BSB.csv>

Sources
  * BHSA 2021, ETCBC — https://github.com/ETCBC/bhsa  (CC BY-NC 4.0)
  * Berean Standard Bible — https://berean.bible (public domain), CSV via scrollmapper/bible_databases

Outputs (in data/):
  vocab.json     lexemes with gloss, part of speech, frequency, transliteration
  examples.json  one example verse per lexeme (Hebrew + English)
  verbs.json     attested verb forms with full parsing, for quizzes
  weak.json      weak-verb paradigm tables built from the most frequent attested forms
"""
import csv
import json
import os
import random
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from tf import load_feature, load_oslots, load_otype  # noqa: E402
from translit import translit, strip_accents  # noqa: E402

TF, BSB = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), "..", "data")
os.makedirs(OUT, exist_ok=True)
random.seed(7)

BOOKS = [  # BHSA name, English (BSB csv), short display
    ("Genesis", "Genesis", "Gen"), ("Exodus", "Exodus", "Exod"), ("Leviticus", "Leviticus", "Lev"),
    ("Numeri", "Numbers", "Num"), ("Deuteronomium", "Deuteronomy", "Deut"), ("Josua", "Joshua", "Josh"),
    ("Judices", "Judges", "Judg"), ("Samuel_I", "I Samuel", "1 Sam"), ("Samuel_II", "II Samuel", "2 Sam"),
    ("Reges_I", "I Kings", "1 Kgs"), ("Reges_II", "II Kings", "2 Kgs"), ("Jesaia", "Isaiah", "Isa"),
    ("Jeremia", "Jeremiah", "Jer"), ("Ezechiel", "Ezekiel", "Ezek"), ("Hosea", "Hosea", "Hos"),
    ("Joel", "Joel", "Joel"), ("Amos", "Amos", "Amos"), ("Obadia", "Obadiah", "Obad"), ("Jona", "Jonah", "Jonah"),
    ("Micha", "Micah", "Mic"), ("Nahum", "Nahum", "Nah"), ("Habakuk", "Habakkuk", "Hab"),
    ("Zephania", "Zephaniah", "Zeph"), ("Haggai", "Haggai", "Hag"), ("Sacharia", "Zechariah", "Zech"),
    ("Maleachi", "Malachi", "Mal"), ("Psalmi", "Psalms", "Ps"), ("Iob", "Job", "Job"),
    ("Proverbia", "Proverbs", "Prov"), ("Ruth", "Ruth", "Ruth"), ("Canticum", "Song of Solomon", "Song"),
    ("Ecclesiastes", "Ecclesiastes", "Eccl"), ("Threni", "Lamentations", "Lam"), ("Esther", "Esther", "Esth"),
    ("Daniel", "Daniel", "Dan"), ("Esra", "Ezra", "Ezra"), ("Nehemia", "Nehemiah", "Neh"),
    ("Chronica_I", "I Chronicles", "1 Chr"), ("Chronica_II", "II Chronicles", "2 Chr"),
]
BOOK_EN = {b[0]: b[1] for b in BOOKS}
BOOK_SHORT = {b[0]: b[2] for b in BOOKS}
BOOK_ORDER = {b[0]: i for i, b in enumerate(BOOKS)}

print("loading BHSA…")
otype = load_otype(TF)
rng = {t: (a, b) for a, b, t in otype}
WORD_MAX = rng["word"][1]
oslots = load_oslots(TF)
feat = {}
for f in ["book", "chapter", "verse", "g_word_utf8", "trailer_utf8", "lex", "voc_lex_utf8",
          "gloss", "sp", "language", "vs", "vt", "ps", "gn", "nu", "prs", "freq_lex", "nametype"]:
    feat[f] = load_feature(TF, f)
F = feat

lex_nodes = range(rng["lex"][0], rng["lex"][1] + 1)
lex_key_to_node = {}
for ln in lex_nodes:
    lex_key_to_node[(F["language"][ln], F["lex"][ln])] = ln


def word_lexnode(w):
    return lex_key_to_node[(F["language"][w], F["lex"][w])]


# ---------------------------------------------------------------- verses
print("indexing verses…")
verse_nodes = range(rng["verse"][0], rng["verse"][1] + 1)
word_verse = {}
verses = []  # (node, book, ch, vs, first, last)
for vn in verse_nodes:
    a, b = oslots[vn]
    verses.append((vn, F["book"][vn], int(F["chapter"][vn]), int(F["verse"][vn]), a, b))
    for w in range(a, b + 1):
        word_verse[w] = len(verses) - 1

heb_chapter_counts = Counter((v[1], v[2]) for v in verses)

bsb = {}
bsb_chapter_counts = Counter()
with open(BSB, encoding="utf8") as f:
    for row in csv.DictReader(f):
        bsb[(row["Book"], int(row["Chapter"]), int(row["Verse"]))] = row["Text"].strip()
        bsb_chapter_counts[(row["Book"], int(row["Chapter"]))] += 1


def aligned(book, ch):
    return heb_chapter_counts[(book, ch)] == bsb_chapter_counts.get((BOOK_EN[book], ch), -1)


HOLEM_FIX = re.compile("\u05b9\u05d5(?![\u05b0-\u05bc\u05c1\u05c2\u05c7])")


def clean(s, keep_meteg=False):
    """strip cantillation; move holem-male onto its vav (BHSA writes it on the preceding letter)."""
    s = strip_accents(s, keep_meteg=keep_meteg)
    return HOLEM_FIX.sub("\u05d5\u05b9", s)


def graphical_unit(w):
    """first..last word of the orthographic word containing w (prefixes joined)."""
    a = w
    while a > 1 and F["trailer_utf8"].get(a - 1, "") == "":
        a -= 1
    b = w
    while b < WORD_MAX and F["trailer_utf8"].get(b, "") == "":
        b += 1
    return a, b


def unit_text(a, b):
    return "".join(F["g_word_utf8"][x] for x in range(a, b + 1))


def verse_hebrew(vi, mark=None):
    vn, book, ch, vs, a, b = verses[vi]
    out = []
    ma, mb = mark if mark else (-1, -1)
    for w in range(a, b + 1):
        t = F["g_word_utf8"][w]
        if w == ma:
            out.append("⁣{")  # invisible separator + marker
        out.append(t)
        if w == mb:
            out.append("}")
        out.append(F["trailer_utf8"].get(w, ""))
    s = clean("".join(out)).replace("⁣", "").strip()
    s = re.sub(r"\s+", " ", s)
    # drop paragraph markers ס / פ standing alone
    s = re.sub(r"\s[ספ]\s*$", "", s)
    s = re.sub(r"\s[ספ](?=\s)", "", s)
    return s


def ref(vi):
    vn, book, ch, vs, a, b = verses[vi]
    return f"{BOOK_SHORT[book]} {ch}:{vs}"


# ---------------------------------------------------------------- lexeme occurrences
print("collecting occurrences…")
occ = defaultdict(list)
for w in range(1, WORD_MAX + 1):
    occ[word_lexnode(w)].append(w)

# ---------------------------------------------------------------- verb citation forms
STEM_ORDER = ["qal", "nif", "piel", "pual", "hif", "hof", "hit"]
STEM_NAMES = {"qal": "Qal", "nif": "Niphal", "piel": "Piel", "pual": "Pual", "hif": "Hiphil",
              "hof": "Hophal", "hit": "Hithpael", "hsht": "Hishtaphel", "poel": "Polel",
              "poal": "Polal", "htpo": "Hithpolel", "pasq": "Passive Qal", "nit": "Nithpael",
              "tif": "Tiphil", "hotp": "Hothpaal",
              "peal": "Peal", "pael": "Pael", "haf": "Haphel", "htpe": "Hithpeel",
              "peil": "Peil", "htpa": "Hithpaal", "shaf": "Shaphel", "etpa": "Ithpaal",
              "afel": "Aphel", "etpe": "Ithpeel", "hsaf": "Hishtaphal"}


def bare_verb(w):
    """the verb word itself, accents stripped, without prefix words."""
    return clean(F["g_word_utf8"][w]).replace("־", "")


def citation_for_verb(ln):
    ws = occ[ln]
    stems = Counter(F["vs"][w] for w in ws)
    lexc = F["lex"][ln].rstrip("[").split("=")[0]
    hollow = len(lexc) == 3 and lexc[1] in "WJ" and lexc[2] != "H"
    cands = Counter()
    if hollow:
        for w in ws:
            if F["vs"][w] in ("qal", "peal") and F["vt"][w] == "infc" and F["prs"][w] in ("absent", "n/a"):
                cands[bare_verb(w)] += 1
    if not cands:
        for st, _ in stems.most_common():
            for w in ws:
                if (F["vs"][w] == st and F["vt"][w] == "perf" and F["ps"][w] == "p3"
                        and F["gn"][w] == "m" and F["nu"][w] == "sg"
                        and F["prs"][w] in ("absent", "n/a")):
                    cands[bare_verb(w)] += 1
            if cands and (st in ("qal", "peal") or not stems.get("qal")):
                break
            if cands:
                break
    if cands:
        form = cands.most_common(1)[0][0]
        # prefer non-pausal: choose shortest vowel pattern? keep most common
        return form
    return None


# ---------------------------------------------------------------- vocab
POS = {"subs": "noun", "verb": "verb", "adjv": "adj", "advb": "adv", "prep": "prep",
       "conj": "conj", "prps": "pron", "prde": "pron", "prin": "pron", "intj": "interj",
       "nega": "part", "inrg": "part", "art": "part", "nmpr": "name"}

print("building vocab…")
vocab = []
for ln in lex_nodes:
    lang = F["language"][ln]
    pos = POS.get(F["sp"][ln], "part")
    if pos == "name":
        nt = F["nametype"].get(ln, "")
        pos = "place" if "topo" in (nt or "") and "pers" not in (nt or "") else "name"
    h = F["voc_lex_utf8"][ln]
    stems = []
    if F["sp"][ln] == "verb":
        c = citation_for_verb(ln)
        if c:
            h = c
        sc = Counter(F["vs"][w] for w in occ[ln])
        stems = [s for s, _ in sorted(sc.items(), key=lambda kv: -kv[1]) if s != "NA"]
    h = clean(h)
    freq = len(occ[ln])
    vocab.append({
        "n": ln, "h": h, "lex": F["lex"][ln], "lang": lang, "g": F["gloss"].get(ln, ""),
        "p": pos, "f": freq, "stems": stems,
    })

# rank within language by frequency
for lang in ("Hebrew", "Aramaic"):
    items = sorted([v for v in vocab if v["lang"] == lang], key=lambda v: (-v["f"], v["n"]))
    for i, v in enumerate(items):
        v["r"] = i + 1

vocab.sort(key=lambda v: (v["lang"] != "Hebrew", v["r"]))

# examples
print("choosing examples…")
for v in vocab:
    ln = v["n"]
    best = None
    best_score = None
    for w in occ[ln][:4000]:
        vi = word_verse[w]
        _, book, ch, vs, a, b = verses[vi]
        if not aligned(book, ch):
            continue
        L = b - a + 1
        score = abs(L - 11) + BOOK_ORDER[book] * 0.05
        if best_score is None or score < best_score:
            best, best_score = w, score
            if L == 11 and BOOK_ORDER[book] < 5:
                break
    if best is None:
        continue
    vi = word_verse[best]
    _, book, ch, vs, a, b = verses[vi]
    ga, gb = graphical_unit(best)
    heb = verse_hebrew(vi, (ga, gb))
    en = bsb.get((BOOK_EN[book], ch, vs))
    if not en:
        continue
    v["_ex"] = [ref(vi), heb, en]
examples = {}

out_vocab = []
for i, v in enumerate(vocab):
    vid = i
    rec = {
        "i": vid, "h": v["h"], "t": translit(v["h"]), "g": v["g"], "p": v["p"], "f": v["f"],
        "r": v["r"],
    }
    if v["lang"] == "Aramaic":
        rec["a"] = 1
    if v["stems"]:
        rec["s"] = v["stems"]
    if "=" in v["lex"]:
        rec["hm"] = v["lex"].count("=")  # homonym marker
    out_vocab.append(rec)
    if "_ex" in v:
        examples[vid] = v["_ex"]
    v["id"] = vid

with open(os.path.join(OUT, "vocab.json"), "w", encoding="utf8") as f:
    json.dump(out_vocab, f, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "examples.json"), "w", encoding="utf8") as f:
    json.dump(examples, f, ensure_ascii=False, separators=(",", ":"))
print("vocab", len(out_vocab), "examples", len(examples))

# ---------------------------------------------------------------- verb forms for quizzes
print("verb forms…")
lexnode_to_id = {v["n"]: v["id"] for v in vocab}
HEB_LETTERS = {">": "א", "B": "ב", "G": "ג", "D": "ד", "H": "ה", "W": "ו", "Z": "ז", "X": "ח",
               "V": "ט", "J": "י", "K": "כ", "L": "ל", "M": "מ", "N": "נ", "S": "ס", "<": "ע",
               "P": "פ", "Y": "צ", "Q": "ק", "R": "ר", "F": "שׂ", "C": "שׁ", "T": "ת"}


def root_of(lex):
    base = lex.rstrip("[").split("=")[0]
    return " ".join(HEB_LETTERS.get(c, c) for c in base)


PRS = {"W": "3ms", "K": "2ms", "J": "1cs", "M": "3mp", "H": "3fs", "HM": "3mp", "KM": "2mp",
       "NW": "1cp", "HW": "3ms", "NJ": "1cs", "K=": "2fs", "HN": "3fp", "H=": "3fs", "MW": "3mp",
       "HJ": "1cs", "HWN": "3mp", "N": "3fp", "KN": "2fp", "KWN": "2mp", "N>": "1cp"}

forms = {}
for w in range(1, WORD_MAX + 1):
    if F["sp"].get(w) != "verb" or F["language"][w] != "Hebrew":
        continue
    st = F["vs"][w]
    if st not in STEM_ORDER:
        continue
    vt = F["vt"][w]
    ps, gn, nu = F["ps"][w], F["gn"][w], F["nu"][w]
    a, b = graphical_unit(w)
    if b != w:
        continue  # skip forms with maqaf-less trailing words (rare)
    prefix_words = list(range(a, w))
    # keep wayyiqtol's waw; drop other prefixed words (conj/prep/article) for clarity
    if vt == "wayq":
        text = unit_text(a, w)
    else:
        if prefix_words:
            continue  # avoid forms altered by prefixes (dagesh after article etc.)
        text = F["g_word_utf8"][w]
    raw = clean(text, keep_meteg=True).replace("\u05be", "").strip()
    text = raw.replace("\u05bd", "")
    if not re.search("[\u05b0-\u05bb]", text):
        continue  # unpointed ketiv
    pgn = ""
    if ps in ("p1", "p2", "p3"):
        pgn = ps[1]
    if gn in ("m", "f"):
        pgn += gn
    elif ps in ("p1", "p2", "p3"):
        pgn += "c" if gn in ("unknown", "NA") else ""
    if nu in ("sg", "pl", "du"):
        pgn += {"sg": "s", "pl": "p", "du": "p"}[nu]
    if vt in ("infc", "infa"):
        pgn = ""
    sfx = PRS.get(F["prs"][w], "") if F["prs"][w] not in ("absent", "n/a") else ""
    key = (text, st, vt, pgn)
    if key in forms:
        forms[key]["c"] += 1
        continue
    ln = word_lexnode(w)
    forms[key] = {
        "w": text, "s": st, "c": 1, "v": vt, "pgn": pgn, "x": sfx,
        "l": lexnode_to_id[ln], "root": root_of(F["lex"][ln]),
        "ref": ref(word_verse[w]), "_raw": raw,
    }

QUOTA = {"qal": 1400, "nif": 550, "piel": 650, "pual": 260, "hif": 800, "hof": 200, "hit": 450}
by_stem = defaultdict(list)
for k, rec in forms.items():
    by_stem[rec["s"]].append(rec)
verb_out = []
for st in STEM_ORDER:
    lst = by_stem[st]
    # prefer frequent forms and frequent lexemes
    lst.sort(key=lambda r: (-(r["c"] * 3 + min(out_vocab[r["l"]]["f"], 500) / 50), r["w"]))
    verb_out.extend(lst[: QUOTA[st]])
for r in verb_out:
    r["t"] = translit(r.pop("_raw"))
    del r["c"]
random.shuffle(verb_out)
with open(os.path.join(OUT, "verbs.json"), "w", encoding="utf8") as f:
    json.dump(verb_out, f, ensure_ascii=False, separators=(",", ":"))
print("verb forms", len(verb_out), Counter(r["s"] for r in verb_out))

# ---------------------------------------------------------------- weak paradigms
WEAK = [
    ("I-Guttural", ">MD", "עמד", "<MD["),
    ("I-Aleph", ">MR", "אמר", ">MR["),
    ("II-Guttural", "BRK", "ברך", "BRK["),
    ("III-Guttural", "CLX", "שׁלח", "CLX["),
    ("III-Aleph", "MY>", "מצא", "MY>["),
    ("III-He", "GLH", "גלה", "GLH["),
    ("I-Nun", "NPL", "נפל", "NPL["),
    ("I-Yod/Waw", "JCB", "ישׁב", "JCB["),
    ("Hollow (II-W/Y)", "QWM", "קום", "QWM["),
    ("Geminate", "SBB", "סבב", "SBB["),
]
PGN_ORDER = ["3ms", "3fs", "2ms", "2fs", "1cs", "3mp", "3fp", "2mp", "2fp", "1cp"]
weak_out = []
for name, _, root_he, lex in WEAK:
    ln = lex_key_to_node[("Hebrew", lex)]
    table = defaultdict(Counter)  # (stem, vt, pgn) -> Counter(form)
    for w in occ[ln]:
        if F["prs"][w] not in ("absent", "n/a"):
            continue
        st, vt = F["vs"][w], F["vt"][w]
        a, b = graphical_unit(w)
        if vt == "wayq":
            text = unit_text(a, w)
        else:
            if a != w:
                continue
            text = F["g_word_utf8"][w]
        raw = clean(text, keep_meteg=True).replace("\u05be", "")
        text = raw.replace("\u05bd", "")
        if not re.search("[\u05b0-\u05bb]", text):
            continue
        ps, gn, nu = F["ps"][w], F["gn"][w], F["nu"][w]
        if vt in ("infc", "infa"):
            pgn = ""
        elif vt in ("ptca", "ptcp"):
            pgn = (gn if gn in "mf" else "m") + ("s" if nu == "sg" else "p")
        else:
            pgn = ps[1] + (gn if gn in ("m", "f") else "c") + ("s" if nu == "sg" else "p")
        table[(st, vt, pgn)][(text, raw)] += 1
    stems = {}
    for (st, vt, pgn), cnt in table.items():
        if st not in STEM_ORDER and st not in ("poel", "poal", "htpo"):
            continue
        merged = Counter()
        raws = {}
        for (t, r), c in cnt.items():
            merged[t] += c
            raws.setdefault(t, r)
        form, c = merged.most_common(1)[0]
        stems.setdefault(st, {}).setdefault(vt, {})[pgn or "-"] = [form, translit(raws[form]), sum(merged.values())]
    vid = lexnode_to_id[ln]
    weak_out.append({"name": name, "root": root_he, "lemma": out_vocab[vid]["h"],
                     "gloss": out_vocab[vid]["g"], "stems": stems})
with open(os.path.join(OUT, "weak.json"), "w", encoding="utf8") as f:
    json.dump(weak_out, f, ensure_ascii=False, separators=(",", ":"))

# ---------------------------------------------------------------- stats
total_words = sum(v["f"] for v in out_vocab if not v.get("a"))
meta = {"hebrewWords": total_words, "lexemes": len(out_vocab),
        "hebrew": sum(1 for v in out_vocab if not v.get("a")),
        "aramaic": sum(1 for v in out_vocab if v.get("a"))}
with open(os.path.join(OUT, "meta.json"), "w") as f:
    json.dump(meta, f)
print(meta)
for fn in os.listdir(OUT):
    print(fn, os.path.getsize(os.path.join(OUT, fn)))
