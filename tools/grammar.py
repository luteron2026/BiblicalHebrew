"""Hand-authored grammar reference: strong-verb paradigm (קטל), stem descriptions,
pronominal suffix charts. Writes data/grammar.json with transliterations.

Run:  python3 tools/grammar.py [path-to-bhsa/tf/2021]
With a BHSA path it also reports which forms are attested in the Hebrew Bible.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
from translit import translit  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "grammar.json")
DAG = "ּ"
MET = "ֽ"
QQ = "ׇ"  # qamets qatan (used only for transliteration)
PGN = ["3ms", "3fs", "2ms", "2fs", "1cs", "3cp", "2mp", "2fp", "1cp"]
PGN_IMPF = ["3ms", "3fs", "2ms", "2fs", "1cs", "3mp", "3fp", "2mp", "2fp", "1cp"]
PGN_IMPV = ["2ms", "2fs", "2mp", "2fp"]
PGN_PTC = ["ms", "fs", "mp", "fp"]


def T(*forms):
    return list(forms)


def wayq(impf, hiphil=False):
    """derive wayyiqtol from imperfect forms."""
    out = []
    for pgn, f in zip(PGN_IMPF, impf):
        first, rest = f[0], f[1:]
        marks = ""
        while rest and "֑" <= rest[0] <= "ׇ":
            marks += rest[0]
            rest = rest[1:]
        marks = marks.replace(DAG, "")
        if first == "א":
            w = "וָ" + first + marks + rest
        elif marks.startswith("ְ") and first == "י":
            w = "וַ" + first + marks + rest  # וַיְ — dagesh dropped
        else:
            w = "וַ" + first + DAG + marks + rest
        if hiphil and pgn in ("3ms", "3fs", "2ms", "1cp"):
            w = re.sub("ִי(ל)$", "ֵ\\1", w)  # יַקְטִיל → וַיַּקְטֵל
        out.append(w)
    return out


STEMS = [
    {
        "id": "qal", "name": "Qal", "he": "קַל", "voice": "Simple active",
        "desc": "The basic form of the verb: simple action or state.",
        "diag": [
            "No preformative in the Perfect: קָטַל",
            "Qamets–patah pattern in Perfect 3ms: קָטַל (statives: כָּבֵד, קָטֹן)",
            "Hireq under the imperfect preformative, holem theme vowel: יִקְטֹל",
            "Active participle has holem after R1: קֹטֵל",
            "Passive participle has shureq between R2 and R3: קָטוּל",
        ],
        "perf": T("קָטַל", "קָֽטְלָה", "קָטַלְתָּ", "קָטַלְתְּ", "קָטַלְתִּי", "קָֽטְלוּ", "קְטַלְתֶּם", "קְטַלְתֶּן", "קָטַלְנוּ"),
        "impf": T("יִקְטֹל", "תִּקְטֹל", "תִּקְטֹל", "תִּקְטְלִי", "אֶקְטֹל", "יִקְטְלוּ", "תִּקְטֹלְנָה", "תִּקְטְלוּ", "תִּקְטֹלְנָה", "נִקְטֹל"),
        "impv": T("קְטֹל", "קִטְלִי", "קִטְלוּ", "קְטֹלְנָה"),
        "infc": "קְטֹל", "infa": "קָטוֹל",
        "ptca": T("קֹטֵל", "קֹטֶלֶת", "קֹֽטְלִים", "קֹֽטְלוֹת"),
        "ptcp": T("קָטוּל", "קְטוּלָה", "קְטוּלִים", "קְטוּלוֹת"),
    },
    {
        "id": "nif", "name": "Niphal", "he": "נִפְעַל", "voice": "Simple passive / reflexive",
        "desc": "Passive or reflexive of the Qal; sometimes middle (“be found”, “fight”).",
        "diag": [
            "נ preformative in the Perfect and Participle: נִקְטַל, נִקְטָל",
            "Imperfect: the nun assimilates — dagesh forte in R1 with qamets: יִקָּטֵל",
            "Imperative and Infinitive construct begin with הִ + doubled R1: הִקָּטֵל",
            "Participle has qamets theme vowel (נִקְטָל) vs. Perfect patah (נִקְטַל)",
        ],
        "perf": T("נִקְטַל", "נִקְטְלָה", "נִקְטַלְתָּ", "נִקְטַלְתְּ", "נִקְטַלְתִּי", "נִקְטְלוּ", "נִקְטַלְתֶּם", "נִקְטַלְתֶּן", "נִקְטַלְנוּ"),
        "impf": T("יִקָּטֵל", "תִּקָּטֵל", "תִּקָּטֵל", "תִּקָּֽטְלִי", "אֶקָּטֵל", "יִקָּֽטְלוּ", "תִּקָּטַלְנָה", "תִּקָּֽטְלוּ", "תִּקָּטַלְנָה", "נִקָּטֵל"),
        "impv": T("הִקָּטֵל", "הִקָּֽטְלִי", "הִקָּֽטְלוּ", "הִקָּטַלְנָה"),
        "infc": "הִקָּטֵל", "infa": "נִקְטֹל",
        "ptca": T("נִקְטָל", "נִקְטֶלֶת", "נִקְטָלִים", "נִקְטָלוֹת"),
    },
    {
        "id": "piel", "name": "Piel", "he": "פִּעֵל", "voice": "Intensive / factitive active",
        "desc": "Often factitive (“make holy”) or intensive/iterative; active voice.",
        "diag": [
            "Dagesh forte in R2 throughout: קִטֵּל, יְקַטֵּל",
            "Perfect: hireq under R1: קִטֵּל",
            "Elsewhere patah under R1: קַטֵּל, יְקַטֵּל",
            "Vocal shewa under the imperfect preformative and participle מ: יְקַטֵּל, מְקַטֵּל",
        ],
        "perf": T("קִטֵּל", "קִטְּלָה", "קִטַּלְתָּ", "קִטַּלְתְּ", "קִטַּלְתִּי", "קִטְּלוּ", "קִטַּלְתֶּם", "קִטַּלְתֶּן", "קִטַּלְנוּ"),
        "impf": T("יְקַטֵּל", "תְּקַטֵּל", "תְּקַטֵּל", "תְּקַטְּלִי", "אֲקַטֵּל", "יְקַטְּלוּ", "תְּקַטֵּלְנָה", "תְּקַטְּלוּ", "תְּקַטֵּלְנָה", "נְקַטֵּל"),
        "impv": T("קַטֵּל", "קַטְּלִי", "קַטְּלוּ", "קַטֵּלְנָה"),
        "infc": "קַטֵּל", "infa": "קַטֹּל",
        "ptca": T("מְקַטֵּל", "מְקַטֶּלֶת", "מְקַטְּלִים", "מְקַטְּלוֹת"),
    },
    {
        "id": "pual", "name": "Pual", "he": "פֻּעַל", "voice": "Intensive passive",
        "desc": "Passive of the Piel.",
        "diag": [
            "Qibbuts (u) under R1 plus dagesh forte in R2: קֻטַּל",
            "Patah theme vowel in Perfect and Imperfect: קֻטַּל, יְקֻטַּל",
            "Participle with מְ prefix and qamets: מְקֻטָּל",
            "No imperative (passive)",
        ],
        "perf": T("קֻטַּל", "קֻטְּלָה", "קֻטַּלְתָּ", "קֻטַּלְתְּ", "קֻטַּלְתִּי", "קֻטְּלוּ", "קֻטַּלְתֶּם", "קֻטַּלְתֶּן", "קֻטַּלְנוּ"),
        "impf": T("יְקֻטַּל", "תְּקֻטַּל", "תְּקֻטַּל", "תְּקֻטְּלִי", "אֲקֻטַּל", "יְקֻטְּלוּ", "תְּקֻטַּלְנָה", "תְּקֻטְּלוּ", "תְּקֻטַּלְנָה", "נְקֻטַּל"),
        "infc": "קֻטַּל", "infa": "קֻטֹּל",
        "ptca": T("מְקֻטָּל", "מְקֻטֶּלֶת", "מְקֻטָּלִים", "מְקֻטָּלוֹת"),
    },
    {
        "id": "hif", "name": "Hiphil", "he": "הִפְעִיל", "voice": "Causative active",
        "desc": "Causative of the Qal (“cause to …”); also declarative.",
        "diag": [
            "ה preformative in the Perfect: הִקְטִיל",
            "Hireq-yod (ִי) theme vowel between R2 and R3: הִקְטִיל, יַקְטִיל",
            "Patah under the imperfect preformative: יַקְטִיל",
            "Participle with מַ prefix: מַקְטִיל",
            "Jussive / wayyiqtol shorten to tsere: וַיַּקְטֵל",
        ],
        "perf": T("הִקְטִיל", "הִקְטִילָה", "הִקְטַלְתָּ", "הִקְטַלְתְּ", "הִקְטַלְתִּי", "הִקְטִילוּ", "הִקְטַלְתֶּם", "הִקְטַלְתֶּן", "הִקְטַלְנוּ"),
        "impf": T("יַקְטִיל", "תַּקְטִיל", "תַּקְטִיל", "תַּקְטִילִי", "אַקְטִיל", "יַקְטִילוּ", "תַּקְטֵלְנָה", "תַּקְטִילוּ", "תַּקְטֵלְנָה", "נַקְטִיל"),
        "impv": T("הַקְטֵל", "הַקְטִילִי", "הַקְטִילוּ", "הַקְטֵלְנָה"),
        "infc": "הַקְטִיל", "infa": "הַקְטֵל",
        "ptca": T("מַקְטִיל", "מַקְטֶלֶת", "מַקְטִילִים", "מַקְטִילוֹת"),
    },
    {
        "id": "hof", "name": "Hophal", "he": "הָפְעַל", "voice": "Causative passive",
        "desc": "Passive of the Hiphil (“be caused to …”).",
        "diag": [
            "Qamets hatuf (o) or qibbuts (u) under the preformative: הָקְטַל / הֻקְטַל",
            "Patah theme vowel: הָקְטַל, יָקְטַל",
            "Participle with מָ prefix and qamets: מָקְטָל",
            "No imperative (passive)",
        ],
        "perf": T("הָקְטַל", "הָקְטְלָה", "הָקְטַלְתָּ", "הָקְטַלְתְּ", "הָקְטַלְתִּי", "הָקְטְלוּ", "הָקְטַלְתֶּם", "הָקְטַלְתֶּן", "הָקְטַלְנוּ"),
        "impf": T("יָקְטַל", "תָּקְטַל", "תָּקְטַל", "תָּקְטְלִי", "אָקְטַל", "יָקְטְלוּ", "תָּקְטַלְנָה", "תָּקְטְלוּ", "תָּקְטַלְנָה", "נָקְטַל"),
        "infc": "הָקְטַל", "infa": "הָקְטֵל",
        "ptca": T("מָקְטָל", "מָקְטֶלֶת", "מָקְטָלִים", "מָקְטָלוֹת"),
    },
    {
        "id": "hit", "name": "Hithpael", "he": "הִתְפַּעֵל", "voice": "Reflexive / reciprocal",
        "desc": "Reflexive or reciprocal of the Piel; also iterative (“walk about”).",
        "diag": [
            "הִתְ / יִתְ / מִתְ prefix: הִתְקַטֵּל, יִתְקַטֵּל, מִתְקַטֵּל",
            "Dagesh forte in R2, like the Piel",
            "ת swaps places with a sibilant R1: הִשְׁתַּמֵּר (metathesis)",
            "ת assimilates to ד, ט, ת: הִטַּהֵר",
        ],
        "perf": T("הִתְקַטֵּל", "הִתְקַטְּלָה", "הִתְקַטַּלְתָּ", "הִתְקַטַּלְתְּ", "הִתְקַטַּלְתִּי", "הִתְקַטְּלוּ", "הִתְקַטַּלְתֶּם", "הִתְקַטַּלְתֶּן", "הִתְקַטַּלְנוּ"),
        "impf": T("יִתְקַטֵּל", "תִּתְקַטֵּל", "תִּתְקַטֵּל", "תִּתְקַטְּלִי", "אֶתְקַטֵּל", "יִתְקַטְּלוּ", "תִּתְקַטֵּלְנָה", "תִּתְקַטְּלוּ", "תִּתְקַטֵּלְנָה", "נִתְקַטֵּל"),
        "impv": T("הִתְקַטֵּל", "הִתְקַטְּלִי", "הִתְקַטְּלוּ", "הִתְקַטֵּלְנָה"),
        "infc": "הִתְקַטֵּל", "infa": "הִתְקַטֵּל",
        "ptca": T("מִתְקַטֵּל", "מִתְקַטֶּלֶת", "מִתְקַטְּלִים", "מִתְקַטְּלוֹת"),
    },
]

# Hophal: transliterate qamets under the preformative as qamets-hatuf
HOPHAL_TR = lambda f: re.sub("^(וַ?.?ּ?)?([הימתנא]ּ?)ָ", lambda m: (m.group(1) or "") + m.group(2) + QQ, f)

SUFFIX_PGN = ["1cs", "2ms", "2fs", "3ms", "3fs", "1cp", "2mp", "2fp", "3mp", "3fp"]
SUFFIXES = [
    {"id": "sg", "name": "Singular noun", "base": "סוּס", "gloss": "horse", "note": "Pronominal suffixes on a masculine singular noun (base סוּס, “horse”).",
     "forms": ["סוּסִי", "סוּסְךָ", "סוּסֵךְ", "סוּסוֹ", "סוּסָהּ", "סוּסֵנוּ", "סוּסְכֶם", "סוּסְכֶן", "סוּסָם", "סוּסָן"]},
    {"id": "pl", "name": "Plural noun", "base": "סוּסִים", "gloss": "horses", "note": "Plural nouns take suffixes with a connecting yod: סוּסַי, סוּסָיו …",
     "forms": ["סוּסַי", "סוּסֶיךָ", "סוּסַיִךְ", "סוּסָיו", "סוּסֶיהָ", "סוּסֵינוּ", "סוּסֵיכֶם", "סוּסֵיכֶן", "סוּסֵיהֶם", "סוּסֵיהֶן"]},
    {"id": "fsg", "name": "Feminine noun", "base": "תּוֹרָה", "gloss": "law", "note": "Feminine nouns in ־ָה show the old ת ending before suffixes: תּוֹרָתִי.",
     "forms": ["תּוֹרָתִי", "תּוֹרָֽתְךָ", "תּוֹרָתֵךְ", "תּוֹרָתוֹ", "תּוֹרָתָהּ", "תּוֹרָתֵנוּ", "תּוֹרַתְכֶם", "תּוֹרַתְכֶן", "תּוֹרָתָם", "תּוֹרָתָן"]},
    {"id": "do", "name": "Object marker", "base": "אֵת", "gloss": "DO marker", "note": "The definite direct object marker takes the form אֹת־ with suffixes.",
     "forms": ["אֹתִי", "אֹתְךָ", "אֹתָךְ", "אֹתוֹ", "אֹתָהּ", "אֹתָנוּ", "אֶתְכֶם", "אֶתְכֶן", "אֹתָם", "אֹתָן"]},
    {"id": "le", "name": "לְ", "base": "לְ", "gloss": "to, for", "note": "Inseparable preposition לְ.",
     "forms": ["לִי", "לְךָ", "לָךְ", "לוֹ", "לָהּ", "לָנוּ", "לָכֶם", "לָכֶן", "לָהֶם", "לָהֶן"]},
    {"id": "be", "name": "בְּ", "base": "בְּ", "gloss": "in, with", "note": "Inseparable preposition בְּ (3mp also בָּם).",
     "forms": ["בִּי", "בְּךָ", "בָּךְ", "בּוֹ", "בָּהּ", "בָּנוּ", "בָּכֶם", "בָּכֶן", "בָּהֶם", "בָּהֶן"]},
    {"id": "ke", "name": "כְּ", "base": "כְּ", "gloss": "like, as", "note": "כְּ uses the longer base כָּמוֹ־ in the singular.",
     "forms": ["כָּמוֹנִי", "כָּמוֹךָ", "—", "כָּמֹהוּ", "כָּמוֹהָ", "כָּמֹנוּ", "כָּכֶם", "—", "כָּהֶם", "כָּהֵנָּה"]},
    {"id": "min", "name": "מִן", "base": "מִן", "gloss": "from", "note": "מִן doubles itself (מִמֶּ־) before many suffixes; 3ms and 1cp are identical (מִמֶּנּוּ).",
     "forms": ["מִמֶּנִּי", "מִמְּךָ", "מִמֵּךְ", "מִמֶּנּוּ", "מִמֶּנָּה", "מִמֶּנּוּ", "מִכֶּם", "—", "מֵהֶם", "מֵהֵנָּה"]},
    {"id": "im", "name": "עִם", "base": "עִם", "gloss": "with", "note": "עִם doubles the מ before suffixes.",
     "forms": ["עִמִּי", "עִמְּךָ", "עִמָּךְ", "עִמּוֹ", "עִמָּהּ", "עִמָּנוּ", "עִמָּכֶם", "—", "עִמָּם", "—"]},
    {"id": "et", "name": "אֵת (with)", "base": "אֵת", "gloss": "with", "note": "The preposition אֵת “with” becomes אִתּ־ — compare the object marker אֹת־.",
     "forms": ["אִתִּי", "אִתְּךָ", "אִתָּךְ", "אִתּוֹ", "אִתָּהּ", "אִתָּנוּ", "אִתְּכֶם", "—", "אִתָּם", "—"]},
    {"id": "al", "name": "עַל", "base": "עַל", "gloss": "upon, over", "note": "עַל takes the plural-type suffixes: עָלַי, עָלָיו.",
     "forms": ["עָלַי", "עָלֶיךָ", "עָלַיִךְ", "עָלָיו", "עָלֶיהָ", "עָלֵינוּ", "עֲלֵיכֶם", "עֲלֵיכֶן", "עֲלֵיהֶם", "עֲלֵיהֶן"]},
    {"id": "el", "name": "אֶל", "base": "אֶל", "gloss": "to, toward", "note": "אֶל takes the plural-type suffixes: אֵלַי, אֵלָיו.",
     "forms": ["אֵלַי", "אֵלֶיךָ", "אֵלַיִךְ", "אֵלָיו", "אֵלֶיהָ", "אֵלֵינוּ", "אֲלֵיכֶם", "אֲלֵיכֶן", "אֲלֵיהֶם", "אֲלֵיהֶן"]},
    {"id": "tahat", "name": "תַּחַת", "base": "תַּחַת", "gloss": "under, instead of", "note": "תַּחַת takes the plural-type suffixes.",
     "forms": ["תַּחְתַּי", "תַּחְתֶּיךָ", "תַּחְתַּיִךְ", "תַּחְתָּיו", "תַּחְתֶּיהָ", "תַּחְתֵּינוּ", "תַּחְתֵּיכֶם", "—", "תַּחְתֵּיהֶם", "תַּחְתֵּיהֶן"]},
    {"id": "ahare", "name": "אַחֲרֵי", "base": "אַחֲרֵי", "gloss": "after, behind", "note": "אַחֲרֵי takes the plural-type suffixes.",
     "forms": ["אַחֲרַי", "אַחֲרֶיךָ", "אַחֲרַיִךְ", "אַחֲרָיו", "אַחֲרֶיהָ", "אַחֲרֵינוּ", "אַחֲרֵיכֶם", "—", "אַחֲרֵיהֶם", "אַחֲרֵיהֶן"]},
]
PRONOUNS = {
    "name": "Independent pronouns", "pgn": SUFFIX_PGN,
    "forms": ["אֲנִי", "אַתָּה", "אַתְּ", "הוּא", "הִיא", "אֲנַחְנוּ", "אַתֶּם", "אַתֵּנָה", "הֵם", "הֵנָּה"],
    "alt": ["אָנֹכִי", "", "", "", "", "", "", "אַתֵּן", "הֵמָּה", ""],
}


def strip_meteg(s):
    return s.replace(MET, "")


def cell(f, hophal=False):
    if f == "—":
        return None
    tr = translit(HOPHAL_TR(f) if hophal else f)
    return [strip_meteg(f), tr]


out_stems = []
for s in STEMS:
    hop = s["id"] == "hof"
    st = {k: s[k] for k in ("id", "name", "he", "voice", "desc", "diag")}
    conj = {}
    conj["perf"] = {p: cell(f, hop) for p, f in zip(PGN, s["perf"])}
    conj["impf"] = {p: cell(f, hop) for p, f in zip(PGN_IMPF, s["impf"])}
    conj["wayq"] = {p: cell(f, hop) for p, f in zip(PGN_IMPF, wayq(s["impf"], hiphil=s["id"] == "hif"))}
    if "impv" in s:
        conj["impv"] = {p: cell(f, hop) for p, f in zip(PGN_IMPV, s["impv"])}
    conj["infc"] = {"-": cell(s["infc"], hop)}
    conj["infa"] = {"-": cell(s["infa"], hop)}
    conj["ptca"] = {p: cell(f, hop) for p, f in zip(PGN_PTC, s["ptca"])}
    if "ptcp" in s:
        conj["ptcp"] = {p: cell(f, hop) for p, f in zip(PGN_PTC, s["ptcp"])}
    st["conj"] = conj
    out_stems.append(st)

out_suf = []
for t in SUFFIXES:
    rec = {k: t[k] for k in ("id", "name", "base", "gloss", "note")}
    rec["rows"] = {p: cell(f) for p, f in zip(SUFFIX_PGN, t["forms"])}
    out_suf.append(rec)

pron = {"name": PRONOUNS["name"], "rows": {p: cell(f) for p, f in zip(SUFFIX_PGN, PRONOUNS["forms"])},
        "alt": {p: cell(a) for p, a in zip(SUFFIX_PGN, PRONOUNS["alt"]) if a}}

with open(OUT, "w", encoding="utf8") as f:
    json.dump({"stems": out_stems, "suffixes": out_suf, "pronouns": pron}, f, ensure_ascii=False, separators=(",", ":"))
print("wrote", OUT)

# ------------------------------------------------------------------ attestation check
if len(sys.argv) > 1:
    from tf import load_feature
    from translit import strip_accents
    g = load_feature(sys.argv[1], "g_word_utf8")
    tr = load_feature(sys.argv[1], "trailer_utf8")
    HOLEM_FIX = re.compile("ֹו(?![ְ-ׇּׁׂ])")
    seen = set()
    cur = ""
    for n in sorted(g):
        w = HOLEM_FIX.sub("וֹ", strip_accents(g[n]))
        seen.add(w)
        cur += w
        if tr.get(n, "") != "":
            seen.add(cur)
            cur = ""
    import unicodedata as ud
    norm = lambda s: ud.normalize("NFD", strip_meteg(s))
    seen = {norm(x) for x in seen}
    print("\nsuffix forms NOT found verbatim in BHSA:")
    for t in out_suf:
        miss = [v[0] for v in t["rows"].values() if v and norm(v[0]) not in seen]
        print(" ", t["name"], miss)
    print("pronouns missing:", [v[0] for v in pron["rows"].values() if norm(v[0]) not in seen])
