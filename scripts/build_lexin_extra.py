#!/usr/bin/env python3
"""Build public/data/lexin-extra.json from official Lexin XML (ISOF, CC BY 4.0).

Matching: Swedish headword + category/Arabic/definition/inflection/example scoring,
exactly as validated in the 2026-12-17 dry run. Only auto-clean matches
(sole candidate both sides >=65, or >=80 with margin >=20, no row conflicts)
are written. Wave 2 (2026-12-18) adds the 1,050 review lexemes classified
in scripts/lexin_wave2_pairs.csv (score >=90 & margin >=10, or >=85 &
margin >=20, or >=80 & margin >=15 with a shared Arabic translation;
clean new rows only). That CSV is the decisive selection reference.
Remaining review/weak lexemes are excluded.

No-match addition (2026-12-18, user-approved ALL 4,104 despite the analysis
recommending 2,112): every no-match lexeme (headword absent from the
original data.json) becomes a NEW data.json row LexinX<lexemeId> with full
fields 0-13 plus a sidecar entry, appended by --fill-gaps after the old
rows. This knowingly includes ~1,992 duplicate/competing rows (207 spelling
variants, 1,141 derivatives already inside an existing row's forms, 644
phrasal/reflexive verbs whose base row exists). Gender (field 13) is
inferred from best.f.sing. ending -en/-et (~95% accurate where decidable).
Regeneration must start from the pre-wave-1 backup data.json as documented
below; running against data that already contains LexinX rows fails the
4,104 assertion by design.

Multisense merge (2026-12-18, user-approved incl. B3): the remaining
review/conflict lexemes classified in scripts/lexin_multisense_pairs.csv
(tiers C/A1/A2/B1/B2/B3 = 968 senses; 250 human-tier excluded) are merged
as senses[] inside the row entry. Top-level fields stay the primary sense
(old readers ignore senses); additional senses are labeled by their Swedish
definition (def) and confidence tier (conf; B3 = lower confidence). No
gap-filling in data.json from multisense senses. That CSV is the decisive
selection reference, in accepted order (rest classification order, then
conflict), which also fixes entry insertion order.

Order matters: generate the sidecar from the ORIGINAL data.json first.
--fill-gaps then fills empty arabic_ext/idiom/example fields in data.json
(add-only, never replaces) and unifies rows to 14 fields. Re-running the
sidecar build after gap-filling would exclude the just-filled translations/
examples/idioms from tr/ex/idm (they are then "existing"), so do not
regenerate the sidecar from a gap-filled data.json without restoring the
original first (see backup). To regenerate both waves after gap-filling,
pass the pre-wave-1 backup as --data-json and --fill-out for the filled
result, e.g. --data-json ~/Developer/backups/snabba-data-2026-12-18-lexin-enrichment/data.json
--fill-gaps --fill-out /tmp/data.json, then verify and install.

Manual Arabic additions (2026-12-18, user-approved): MANUAL_ARABIC_EXT_ADDITIONS
below is the decisive record of hand-added synonyms appended to a row's
arabic_ext (field 4) by --fill-gaps, add-only and idempotent, so regeneration
from the pre-wave-1 backup reproduces them exactly. Edit that dict, never
data.json directly, or the addition is lost on regeneration.

TypeSafe wave (2026-12-20, user-approved): the 366 remaining human/weak
lexemes judged by TypeSafe Jev on 2026-12-18 and cleared by a stratified
audit (359 accepts + 7 reassignments; the two unclean A3 accepts eftersom
and c are held back) are classified in scripts/lexin_typesafe_pairs.csv
and merged exactly like the multisense wave: a new primary entry when the
row has none, otherwise an additional senses[] item labeled by its Swedish
definition with conf="TypeSafe" and score = same-sense probability x100.
No gap-filling in data.json from this wave. That CSV is the decisive
selection reference.

Search index: the same run also writes public/data/lexin-search.json
(--search-out), a compact {rowId: "tr | tr | ..."} map of sidecar tr plus
senses[].tr only (~1.4 MB vs the 8.6 MB sidecar), which the search worker
fetches lazily so Lexin translations are searchable at a lower weight.
"""
import argparse, collections, csv, gzip, json, pathlib, re, unicodedata
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
_ap = argparse.ArgumentParser()
_ap.add_argument("--fill-gaps", action="store_true", help="also fill empty fields in data.json (add-only) and unify rows to 14 fields")
_ap.add_argument("--data-json", default=str(ROOT / "public/data/data.json"))
_ap.add_argument("--swe-swe", default=str(ROOT / "sources/lexin/svenska/swe_swe.xml"))
_ap.add_argument("--swe-ara", default=str(ROOT / "sources/lexin/arabiska/swe_ara.xml"))
_ap.add_argument("--out", default=str(ROOT / "public/data/lexin-extra.json"))
_ap.add_argument("--wave2-pairs", default=str(ROOT / "scripts/lexin_wave2_pairs.csv"),
                 help="CSV of wave-2 lexin_id,data_id pairs; empty string disables wave 2")
_ap.add_argument("--fill-out", default="", help="where --fill-gaps writes (default: --data-json)")
_ap.add_argument("--multisense-pairs", default=str(ROOT / "scripts/lexin_multisense_pairs.csv"),
                 help="CSV of multisense lexin_id,data_id,tier,score,margin; empty string disables the merge")
_ap.add_argument("--typesafe-pairs", default=str(ROOT / "scripts/lexin_typesafe_pairs.csv"),
                 help="CSV of TypeSafe-wave lexin_id,data_id pairs; empty string disables the wave")
_ap.add_argument("--search-out", default=str(ROOT / "public/data/lexin-search.json"),
                 help="compact tr+senses.tr search index for the search worker; empty string disables")
_ap.add_argument("--add-nomatch", action=argparse.BooleanOptionalAction, default=True,
                 help="append all 4,104 no-match lexemes as new LexinX rows + sidecar entries (user-approved 2026-12-18)")
ARGS = _ap.parse_args()
DATA_JSON, SWE_SWE, SWE_ARA = ARGS.data_json, ARGS.swe_swe, ARGS.swe_ara

# Hand-added Arabic synonyms (user-approved), keyed by row id, appended to
# arabic_ext by --fill-gaps. This dict is where the addition lives.
MANUAL_ARABIC_EXT_ADDITIONS = {
    "Lexin013011": ["استلهام"],  # Inspiration: إلهام | وحي | استلهام
}

def norm_sv(s):
    s = (s or "").replace("|", "").strip().lower()
    s = re.sub(r"\s+", " ", s)
    return s.strip(" .")

def norm_ar(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", s)
    s = s.translate(str.maketrans({"إ":"ا","أ":"ا","آ":"ا","ٱ":"ا","ى":"ي","ة":"ه","ؤ":"و","ئ":"ي"}))
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip().lower()

def tokens(s):
    return set(re.findall(r"[a-zåäöéàü]+", (s or "").lower()))

TYPE_MAP = {
    "subst.": "Substantiv.", "subst., ingen böjning": "Substantiv.",
    "subst. plural": "Substantiv.", "subst. bestämd form singular": "Substantiv.",
    "subst. bestämd form plural": "Substantiv.",
    "verb": "Verb.", "verb, ingen böjning": "Verb.",
    "adj.": "Adjektiv.", "adj., ingen böjning": "Adjektiv.", "adj. och adv.": "Adjektiv.",
    "adv.": "Adverb.", "namn": "Namn.", "pron.": "Pronomen.", "förled": "Förled.",
    "prep.": "Preposition.", "räkn.": "Räkning.", "interj.": "Interjektion.",
    "förk.": "Förkortning.", "konj.": "Konjunktion.",
    "bestämd artikel": "bestämd. artikel.", "obestämd artikel": "obestämd. artikel.",
    "infinitivmärke": "infinitivmärke.",
}
GRAMMAR_CATS = set(TYPE_MAP.values()) | {"Efterled.", "Se.", ""}

# --- paired Lexin ---
ara = {}
for lex in ET.parse(SWE_ARA).getroot().iter("Lexeme"):
    ara[lex.get("ID")] = {
        "translations": [t.text.strip() for t in lex.findall("Translation") if t.text],
        "examples": {e.get("ID","").rsplit("_",1)[0]: (e.text or "").strip() for e in lex.findall("Example")},
        "compounds": {c.get("ID","").rsplit("_",1)[0]: (c.text or "").strip() for c in lex.findall("Compound")},
        "idioms": {i.get("ID"): [t.text.strip() for t in i.findall("Translation") if t.text] for i in lex.findall("Idiom")},
    }
lexin = []
for lemma in ET.parse(SWE_SWE).getroot().iter("Lemma"):
    infl = [(i.get("Form"), (i.text or "").strip()) for i in lemma.findall("Inflection")]
    for lex in lemma.findall("Lexeme"):
        lid = lex.get("ID")
        if lid not in ara:
            continue
        d = lex.find("Definition")
        lexin.append({
            "id": lid, "headword": lemma.get("Value"), "type": lemma.get("Type"),
            "cat": TYPE_MAP.get((lemma.get("Type") or "").strip()),
            "inflections": [v for _, v in infl if v],
            "definition": (d.text or "").strip() if d is not None else "",
            "examples_sv": {e.get("ID"): (e.text or "").strip() for e in lex.findall("Example")},
            "compounds_sv": {c.get("ID"): (c.text or "").strip() for c in lex.findall("Compound")},
            "idioms_sv": {i.get("ID"): (i.text or "").strip().split("\n")[0].strip() for i in lex.findall("Idiom")},
            "ara": ara[lid],
        })

# --- data.json ---
data = json.load(open(DATA_JSON, encoding="utf-8"))
rows = []
for i, r in enumerate(data):
    r = list(r) + [""] * (14 - len(r))
    rows.append({"idx": i, "id": r[0], "cat": r[1].strip(), "headword": r[2],
                 "ar3": r[3], "ar4": r[4], "def": r[5], "forms": r[6],
                 "ex_sv": r[7], "ex_ar": r[8], "idiom_sv": r[9], "idiom_ar": r[10],
                 "gender": r[13] if len(r) > 13 else ""})

# indexes by normalized headword (also first comma-part as alias)
def headword_keys(hw):
    keys = {norm_sv(hw)}
    if "," in hw:
        keys.add(norm_sv(hw.split(",")[0]))
    return {k for k in keys if k}

data_by_hw = collections.defaultdict(list)
for row in rows:
    for k in headword_keys(row["headword"]):
        data_by_hw[k].append(row)
lexin_by_hw = collections.defaultdict(list)
for lx in lexin:
    lexin_by_hw[norm_sv(lx["headword"])].append(lx)

def ar_components(row):
    out = set()
    for v in (row["ar3"], row["ar4"]):
        for part in re.split(r"[|؛;،,/]| - | – | — ", v):
            if part.strip():
                out.add(norm_ar(part))
    return out

def score(lx, row):
    """Return (score, reasons). Headword equality is the entry condition."""
    s, why = 40, ["كلمة"]
    if lx["cat"] and row["cat"] == lx["cat"]:
        s += 25; why.append("تصنيف")
    elif row["cat"] in GRAMMAR_CATS:
        s -= 25; why.append("تصنيف-مختلف")
    else:
        s += 5; why.append("تصنيف-متخصص")
    # Arabic translation overlap
    lx_ar = {norm_ar(t) for t in lx["ara"]["translations"]}
    if lx_ar & ar_components(row):
        s += 25; why.append("ترجمة-عربية")
    # definition token overlap (Jaccard-ish)
    dt, lt = tokens(row["def"]), tokens(lx["definition"])
    if dt and lt:
        j = len(dt & lt) / max(1, len(dt | lt))
        if j >= 0.3:
            s += 15; why.append("تعريف")
        elif j >= 0.12:
            s += 7; why.append("تعريف-جزئي")
    # forms / inflections overlap
    forms = {norm_sv(f) for f in re.split(r"[,/]", row["forms"]) if f.strip()}
    infl = {norm_sv(f.replace(":", "")) for f in lx["inflections"]}
    if forms & infl:
        s += 10; why.append("تصريفات")
    # Swedish example overlap
    if row["ex_sv"] and any(norm_sv(row["ex_sv"]) == norm_sv(v) for v in lx["examples_sv"].values()):
        s += 15; why.append("مثال")
    return s, "+".join(why)

# --- match each Lexin lexeme to candidate data rows ---
results = []  # per lexeme: status, best row, score, margin, candidates
for lx in lexin:
    cand_rows = {}
    for row in data_by_hw.get(norm_sv(lx["headword"]), []):
        cand_rows[row["idx"]] = row
    scored = sorted(((score(lx, row)[0], score(lx, row)[1], row) for row in cand_rows.values()),
                    key=lambda x: -x[0])
    if not scored:
        results.append({"lx": lx, "status": "no_match", "best": None, "score": 0, "margin": 0, "ncand": 0})
        continue
    top = scored[0]
    margin = top[0] - scored[1][0] if len(scored) > 1 else 999
    # reverse uniqueness: how many lexin lexemes share this headword+cat key
    same_key = [x for x in lexin_by_hw[norm_sv(lx["headword"])] if x["cat"] == lx["cat"]]
    if len(scored) == 1 and len(same_key) == 1 and top[0] >= 65:
        status = "auto"
    elif top[0] >= 80 and margin >= 20:
        status = "auto_scored"
    elif top[0] >= 55:
        status = "review"
    else:
        status = "weak"
    results.append({"lx": lx, "status": status, "best": top[2], "score": top[0],
                    "why": top[1], "margin": margin, "ncand": len(scored)})

counts = collections.Counter(r["status"] for r in results)
# data rows covered by auto matches; conflicts (same row claimed by 2+ auto lexemes)
auto = [r for r in results if r["status"] in ("auto", "auto_scored")]
claims = collections.Counter(r["best"]["idx"] for r in auto)
conflict_rows = {i for i, c in claims.items() if c > 1}
auto_clean = [r for r in auto if r["best"]["idx"] not in conflict_rows]

# --- wave 2: decisive pair list from the review classification ---
wave2 = []
if ARGS.wave2_pairs:
    lexin_by_id = {lx["id"]: lx for lx in lexin}
    row_by_id = {row["id"]: row for row in rows}
    auto_rows = {r["best"]["idx"] for r in auto_clean}
    auto_lex = {r["lx"]["id"] for r in auto_clean}
    seen_rows, seen_lex = set(), set()
    with open(ARGS.wave2_pairs, encoding="utf-8") as f:
        for rec in csv.DictReader(f):
            lx, row = lexin_by_id[rec["lexin_id"]], row_by_id[rec["data_id"]]
            assert row["idx"] not in auto_rows and lx["id"] not in auto_lex, rec
            assert row["idx"] not in seen_rows and lx["id"] not in seen_lex, rec
            seen_rows.add(row["idx"]); seen_lex.add(lx["id"])
            wave2.append({"lx": lx, "status": "wave2", "best": row,
                          "score": int(rec["score"]), "margin": int(rec["margin"])})
    assert len(wave2) == 1050, len(wave2)
combined = auto_clean + wave2
print(json.dumps({"wave1_auto_clean": len(auto_clean), "wave2": len(wave2),
                  "combined": len(combined)}, ensure_ascii=False))

# --- v2 extra official fields keyed by Lexeme ID ---
ara_extra = {}
for _lex in ET.parse(SWE_ARA).getroot().iter("Lexeme"):
    ara_extra[_lex.get("ID")] = {
        "expl_ar": [(x.text or "").strip() for x in _lex.findall("Explanation") if (x.text or "").strip()],
        "abbr_ar": [(x.text or "").strip() for x in _lex.findall("Abbreviate") if (x.text or "").strip()],
    }
extra_src = {}
for lemma in ET.parse(SWE_SWE).getroot().iter("Lemma"):
    ph = lemma.find("Phonetic")
    lemma_extra = {
        "p": (ph.text or "").strip() if ph is not None else "",
        "a": ph.get("File", "") if ph is not None else "",
        "infl": [[i.get("Form", ""), (i.text or "").strip()] for i in lemma.findall("Inflection") if (i.text or "").strip()],
        "rank": lemma.get("Rank", ""), "variant": lemma.get("Variant", ""),
        "altp": [[(x.text or "").strip(), x.get("File", "")] for x in (ph.findall("Alternate") if ph is not None else [])],
        "alt": [(x.text or "").strip() for x in lemma.findall("Alternate") if (x.text or "").strip()],
    }
    for lex in lemma.findall("Lexeme"):
        e = dict(lemma_extra)
        e["gi"] = [(x.text or "").strip() for x in lex.findall("Graminfo") if (x.text or "").strip()]
        e["cm"] = [(x.text or "").strip() for x in lex.findall("Comment") + lex.findall("Gramcom") if (x.text or "").strip()]
        e["ref"] = [[x.get("Type", ""), x.get("Value", "")] for x in lex.findall("Reference") if x.get("Value")]
        th = lex.find("Theme")
        e["theme"] = th.get("Tema", "") if th is not None else ""
        e["ill"] = [x.get("Value", "") for x in lex.findall("Illustration") if x.get("Value")]
        e["expl_sv"] = [(x.text or "").strip() for x in lex.findall("Explanation") if (x.text or "").strip()]
        e["abbr_sv"] = [(x.text or "").strip() for x in lex.findall("Abbreviate") if (x.text or "").strip()]
        e["cyc"] = [[x.get("CycleID", ""), [(c.text or "").strip() for c in x.findall("Comment") if (c.text or "").strip()]] for x in lex.findall("Cycle")]
        e["idm_def"] = {x.get("ID", ""): ((x.find("Definition").text or "").strip() if x.find("Definition") is not None else "") for x in lex.findall("Idiom")}
        e.update(ara_extra.get(lex.get("ID"), {}))
        extra_src[lex.get("ID")] = e

sidecar = {}
stats = collections.Counter()
for r in combined:
    lx, row = r["lx"], r["best"]
    src_e = extra_src.get(lx["id"], {})
    existing_ar = ar_components(row) | {norm_ar(row["ex_ar"]), norm_ar(row["idiom_ar"])}
    tr = [t for t in lx["ara"]["translations"] if norm_ar(t) not in existing_ar]
    ex = [[lx["examples_sv"][k], v] for k, v in lx["ara"]["examples"].items() if k in lx["examples_sv"] and norm_sv(lx["examples_sv"][k]) != norm_sv(row["ex_sv"])]
    cp = [[lx["compounds_sv"][k], v] for k, v in lx["ara"]["compounds"].items() if k in lx["compounds_sv"]]
    idm = [[lx["idioms_sv"][k], v] for k, v in lx["ara"]["idioms"].items() if k in lx["idioms_sv"] and norm_sv(lx["idioms_sv"][k]) != norm_sv(row["idiom_sv"])]
    entry = {"lx": lx["id"]}
    if src_e.get("p"): entry["p"] = src_e["p"]
    if src_e.get("a"): entry["a"] = src_e["a"]
    if tr: entry["tr"] = tr
    if ex: entry["ex"] = ex
    if cp: entry["cp"] = cp
    if idm: entry["idm"] = idm
    if src_e.get("infl"): entry["infl"] = src_e["infl"]
    if src_e.get("gi"): entry["gi"] = src_e["gi"]
    if src_e.get("cm"): entry["cm"] = src_e["cm"]
    if src_e.get("ref"): entry["ref"] = src_e["ref"]
    if src_e.get("theme"): entry["theme"] = src_e["theme"]
    if src_e.get("rank"): entry["rank"] = src_e["rank"]
    if src_e.get("variant"): entry["variant"] = src_e["variant"]
    if src_e.get("ill"): entry["ill"] = src_e["ill"]
    if src_e.get("expl_sv") or src_e.get("expl_ar"): entry["expl"] = [src_e.get("expl_sv", []), src_e.get("expl_ar", [])]
    if src_e.get("abbr_sv") or src_e.get("abbr_ar"): entry["abbr"] = [src_e.get("abbr_sv", []), src_e.get("abbr_ar", [])]
    if src_e.get("cyc"): entry["cyc"] = src_e["cyc"]
    if src_e.get("altp"): entry["altp"] = src_e["altp"]
    if src_e.get("alt"): entry["alt"] = src_e["alt"]
    idm_def = {k: v for k, v in src_e.get("idm_def", {}).items() if v}
    if idm_def: entry["idm_def"] = idm_def
    sidecar[row["id"]] = entry
    for k in entry:
        if k != "lx":
            stats[k + "_rows"] += 1
            stats[k + "_items"] += len(entry[k]) if isinstance(entry[k], (list, dict)) else 1

# --- multisense merge: remaining review/conflict senses as senses[] ---
ms_summary = None
if ARGS.multisense_pairs:
    lexin_by_id = {lx["id"]: lx for lx in lexin}
    row_by_id = {row["id"]: row for row in rows}
    combined_lex = {r["lx"]["id"] for r in combined}
    ms_pairs = []
    with open(ARGS.multisense_pairs, encoding="utf-8") as f:
        for rec in csv.DictReader(f):
            assert rec["lexin_id"] in lexin_by_id and rec["data_id"] in row_by_id, rec
            assert rec["lexin_id"] not in combined_lex, rec
            ms_pairs.append(rec)
    assert len(ms_pairs) == 968, len(ms_pairs)
    assert len({r["lexin_id"] for r in ms_pairs}) == 968
    tier_counts = collections.Counter(r["tier"] for r in ms_pairs)
    assert tier_counts == {"C-conflict": 61, "A1": 38, "A2": 233,
                           "B1": 214, "B2": 104, "B3": 318}, tier_counts

    def sense_payload(rec, existing_ar, existing_ex_sv, existing_idm_sv, full=False):
        lx = lexin_by_id[rec["lexin_id"]]
        e = extra_src.get(lx["id"], {})
        tr = [t for t in lx["ara"]["translations"] if norm_ar(t) not in existing_ar]
        ex = [[lx["examples_sv"][k], v] for k, v in lx["ara"]["examples"].items()
              if k in lx["examples_sv"] and norm_sv(lx["examples_sv"][k]) not in existing_ex_sv]
        cp = [[lx["compounds_sv"][k], v] for k, v in lx["ara"]["compounds"].items() if k in lx["compounds_sv"]]
        idm = [[lx["idioms_sv"][k], v] for k, v in lx["ara"]["idioms"].items()
               if k in lx["idioms_sv"] and norm_sv(lx["idioms_sv"][k]) not in existing_idm_sv]
        out = {"lx": lx["id"], "def": lx["definition"], "conf": rec["tier"],
               "score": int(rec["score"]), "margin": int(rec["margin"])}
        if full:
            for k in ["p", "a", "infl", "rank", "variant", "altp", "alt"]:
                if e.get(k): out[k] = e[k]
        if tr: out["tr"] = tr
        if ex: out["ex"] = ex
        if cp: out["cp"] = cp
        if idm: out["idm"] = idm
        for k in ["gi", "cm", "ref", "theme", "ill", "cyc"]:
            if e.get(k): out[k] = e[k]
        idm_def = {k: v for k, v in e.get("idm_def", {}).items() if v}
        if idm_def: out["idm_def"] = idm_def
        if e.get("expl_sv") or e.get("expl_ar"): out["expl"] = [e.get("expl_sv", []), e.get("expl_ar", [])]
        if e.get("abbr_sv") or e.get("abbr_ar"): out["abbr"] = [e.get("abbr_sv", []), e.get("abbr_ar", [])]
        return out

    gain = collections.Counter(); new_primaries = 0
    by_row = collections.defaultdict(list)
    for rec in ms_pairs:
        by_row[rec["data_id"]].append(rec)
    for data_id, recs in by_row.items():
        row = row_by_id[data_id]
        recs.sort(key=lambda r: (-int(r["score"]), int(r["lexin_id"])))
        existing_ar = ar_components(row) | {norm_ar(row["ex_ar"]), norm_ar(row["idiom_ar"])}
        existing_ex = {norm_sv(row["ex_sv"])} if row["ex_sv"] else set()
        existing_idm = {norm_sv(row["idiom_sv"])} if row["idiom_sv"] else set()
        if data_id in sidecar:
            prim = sidecar[data_id]
            existing_ar |= {norm_ar(t) for t in prim.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in prim.get("ex", [])}
            existing_idm |= {norm_sv(x[0]) for x in prim.get("idm", [])}
            start = 0
        else:
            # highest-scoring sense becomes the top-level (primary) entry
            prim = sense_payload(recs[0], existing_ar, existing_ex, existing_idm, full=True)
            sidecar[data_id] = prim; new_primaries += 1
            for k in ["tr", "ex", "cp", "idm"]: gain[k] += len(prim.get(k, []))
            existing_ar |= {norm_ar(t) for t in prim.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in prim.get("ex", [])}
            existing_idm |= {norm_sv(x[0]) for x in prim.get("idm", [])}
            start = 1
        for rec in recs[start:]:
            sense = sense_payload(rec, existing_ar, existing_ex, existing_idm, full=False)
            sidecar[data_id].setdefault("senses", []).append(sense)
            for k in ["tr", "ex", "cp", "idm"]: gain[k] += len(sense.get(k, []))
            existing_ar |= {norm_ar(t) for t in sense.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in sense.get("ex", [])}
    ms_summary = {"accepted_senses": len(ms_pairs), "tiers": dict(tier_counts),
                  "rows_touched": len(by_row), "new_primary_entries": new_primaries,
                  "entries_with_senses": sum(1 for e in sidecar.values() if e.get("senses")),
                  "gain": dict(gain)}
    assert new_primaries == 627 and ms_summary["entries_with_senses"] == 323, ms_summary
    assert gain == {"tr": 1768, "ex": 817, "cp": 472, "idm": 268}, gain
    print(json.dumps({"multisense": ms_summary}, ensure_ascii=False))


# --- TypeSafe wave: 366 Jev-judged human/weak senses (user-approved) ---
ts_summary = None
if ARGS.typesafe_pairs:
    lexin_by_id = {lx["id"]: lx for lx in lexin}
    row_by_id = {row["id"]: row for row in rows}
    taken_lex = {r["lx"]["id"] for r in combined}
    if ARGS.multisense_pairs:
        with open(ARGS.multisense_pairs, encoding="utf-8") as f:
            taken_lex |= {rec["lexin_id"] for rec in csv.DictReader(f)}
    ts_pairs = []
    with open(ARGS.typesafe_pairs, encoding="utf-8") as f:
        for rec in csv.DictReader(f):
            assert rec["lexin_id"] in lexin_by_id and rec["data_id"] in row_by_id, rec
            assert rec["lexin_id"] not in taken_lex, rec
            row_hw = norm_sv(row_by_id[rec["data_id"]]["headword"])
            assert norm_sv(rec["headword"]) in {norm_sv(x) for x in re.split(r"[,;]", row_hw)} | {row_hw.rstrip(".")}, rec
            ts_pairs.append(rec)
    assert len(ts_pairs) == 366, len(ts_pairs)
    assert len({r["lexin_id"] for r in ts_pairs}) == 366
    assert not ({r["headword"] for r in ts_pairs} & {"eftersom", "c"}), "held-back A3 accept leaked in"
    kind_counts = collections.Counter(r["kind"] for r in ts_pairs)
    assert kind_counts == {"accept": 359, "reassign": 7}, kind_counts

    def ts_payload(rec, existing_ar, existing_ex_sv, existing_idm_sv, full=False):
        lx = lexin_by_id[rec["lexin_id"]]
        e = extra_src.get(lx["id"], {})
        tr = [t for t in lx["ara"]["translations"] if norm_ar(t) not in existing_ar]
        ex = [[lx["examples_sv"][k], v] for k, v in lx["ara"]["examples"].items()
              if k in lx["examples_sv"] and norm_sv(lx["examples_sv"][k]) not in existing_ex_sv]
        cp = [[lx["compounds_sv"][k], v] for k, v in lx["ara"]["compounds"].items() if k in lx["compounds_sv"]]
        idm = [[lx["idioms_sv"][k], v] for k, v in lx["ara"]["idioms"].items()
               if k in lx["idioms_sv"] and norm_sv(lx["idioms_sv"][k]) not in existing_idm_sv]
        out = {"lx": lx["id"], "def": lx["definition"], "conf": "TypeSafe",
               "score": round(float(rec["same_sense"]) * 100), "margin": 0}
        if full:
            for k in ["p", "a", "infl", "rank", "variant", "altp", "alt"]:
                if e.get(k): out[k] = e[k]
        if tr: out["tr"] = tr
        if ex: out["ex"] = ex
        if cp: out["cp"] = cp
        if idm: out["idm"] = idm
        for k in ["gi", "cm", "ref", "theme", "ill", "cyc"]:
            if e.get(k): out[k] = e[k]
        idm_def = {k: v for k, v in e.get("idm_def", {}).items() if v}
        if idm_def: out["idm_def"] = idm_def
        if e.get("expl_sv") or e.get("expl_ar"): out["expl"] = [e.get("expl_sv", []), e.get("expl_ar", [])]
        if e.get("abbr_sv") or e.get("abbr_ar"): out["abbr"] = [e.get("abbr_sv", []), e.get("abbr_ar", [])]
        return out

    ts_gain = collections.Counter(); ts_new_primaries = 0; ts_senses_added = 0
    by_row = collections.defaultdict(list)
    for rec in ts_pairs:
        by_row[rec["data_id"]].append(rec)
    for data_id, recs in by_row.items():
        row = row_by_id[data_id]
        recs.sort(key=lambda r: (-float(r["same_sense"]), int(r["lexin_id"])))
        existing_ar = ar_components(row) | {norm_ar(row["ex_ar"]), norm_ar(row["idiom_ar"])}
        existing_ex = {norm_sv(row["ex_sv"])} if row["ex_sv"] else set()
        existing_idm = {norm_sv(row["idiom_sv"])} if row["idiom_sv"] else set()
        if data_id in sidecar:
            prim = sidecar[data_id]
            existing_ar |= {norm_ar(t) for t in prim.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in prim.get("ex", [])}
            existing_idm |= {norm_sv(x[0]) for x in prim.get("idm", [])}
            for sense in prim.get("senses") or []:
                existing_ar |= {norm_ar(t) for t in sense.get("tr", [])}
                existing_ex |= {norm_sv(x[0]) for x in sense.get("ex", [])}
                existing_idm |= {norm_sv(x[0]) for x in sense.get("idm", [])}
            start = 0
        else:
            prim = ts_payload(recs[0], existing_ar, existing_ex, existing_idm, full=True)
            sidecar[data_id] = prim; ts_new_primaries += 1
            for k in ["tr", "ex", "cp", "idm"]: ts_gain[k] += len(prim.get(k, []))
            existing_ar |= {norm_ar(t) for t in prim.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in prim.get("ex", [])}
            existing_idm |= {norm_sv(x[0]) for x in prim.get("idm", [])}
            start = 1
        for rec in recs[start:]:
            sense = ts_payload(rec, existing_ar, existing_ex, existing_idm, full=False)
            sidecar[data_id].setdefault("senses", []).append(sense)
            ts_senses_added += 1
            for k in ["tr", "ex", "cp", "idm"]: ts_gain[k] += len(sense.get(k, []))
            existing_ar |= {norm_ar(t) for t in sense.get("tr", [])}
            existing_ex |= {norm_sv(x[0]) for x in sense.get("ex", [])}
    ts_summary = {"accepted_senses": len(ts_pairs), "kinds": dict(kind_counts),
                  "rows_touched": len(by_row), "new_primary_entries": ts_new_primaries,
                  "senses_added": ts_senses_added, "gain": dict(ts_gain)}
    assert ts_new_primaries == 362 and ts_senses_added == 4, ts_summary
    assert ts_gain == {"tr": 594, "ex": 183, "cp": 60, "idm": 38}, ts_gain
    print(json.dumps({"typesafe": ts_summary}, ensure_ascii=False))


# --- no-match addition: all 4,104 as new LexinX rows (user-approved) ---
new_rows = []
nm_summary = None
if ARGS.add_nomatch:
    nm = [r["lx"] for r in results if r["status"] == "no_match"]
    assert len(nm) == 4104, len(nm)

    def gender_of(lx):
        if not (lx["type"] or "").startswith("subst"):
            return ""
        for form, val in extra_src[lx["id"]]["infl"]:
            if form == "best.f.sing.":
                v = norm_sv(val)
                if v.endswith("et"):
                    return "ett"
                if v.endswith("en"):
                    return "en"
        return ""

    def clean_ar(t):
        return re.sub(r"^\([^)]*\)\s*", "", t).strip()

    def make_row(lx):
        hw = lx["headword"].replace("|", "")
        tr = lx["ara"]["translations"]
        ex = [(lx["examples_sv"][k], v) for k, v in lx["ara"]["examples"].items() if k in lx["examples_sv"]]
        idm = [(lx["idioms_sv"][k], v) for k, v in lx["ara"]["idioms"].items() if k in lx["idioms_sv"]]
        infl = [v for _, v in extra_src[lx["id"]]["infl"]]
        forms = ", ".join(dict.fromkeys([hw] + [i for i in infl if norm_sv(i) != norm_sv(hw)]))
        return [f"LexinX{lx['id']}", lx["cat"] or "", hw, clean_ar(tr[0]) if tr else "",
                " | ".join(tr[1:]), lx["definition"], forms,
                ex[0][0] if ex else "", ex[0][1] if ex else "",
                idm[0][0] if idm else "", (idm[0][1][0] if idm and idm[0][1] else ""), "", "", gender_of(lx)]

    def make_entry(lx, row):
        e = extra_src[lx["id"]]
        out = {"lx": lx["id"]}
        for k in ["p", "a", "infl", "rank", "variant", "altp", "alt"]:
            if e.get(k):
                out[k] = e[k]
        # The new row already carries every translation (field 3 = first,
        # field 4 = the rest joined), so sidecar tr must exclude anything
        # already in the row or the section repeats the row's own meaning
        # (visual fix 2026-12-18, e.g. mobil). Deterministic: depends only
        # on the lexeme's translations and its own generated row.
        existing_ar = ar_components({"ar3": row[3], "ar4": row[4]})
        # ar_components splits on punctuation, so also exclude the full
        # field texts and each " | "-joined segment verbatim (long
        # translations containing ، or / would otherwise slip back in).
        existing_ar |= {norm_ar(row[3]), norm_ar(clean_ar(row[3]))}
        existing_ar |= {norm_ar(seg) for seg in str(row[4]).split(" | ")}
        tr = [t for t in lx["ara"]["translations"]
              if norm_ar(t) not in existing_ar and norm_ar(clean_ar(t)) not in existing_ar]
        if tr:
            out["tr"] = tr
        ex = [[lx["examples_sv"][k], v] for k, v in lx["ara"]["examples"].items() if k in lx["examples_sv"]][1:]
        if ex:
            out["ex"] = ex
        cp = [[lx["compounds_sv"][k], v] for k, v in lx["ara"]["compounds"].items() if k in lx["compounds_sv"]]
        if cp:
            out["cp"] = cp
        idm = [[lx["idioms_sv"][k], v] for k, v in lx["ara"]["idioms"].items() if k in lx["idioms_sv"]][1:]
        if idm:
            out["idm"] = idm
        for k in ["gi", "cm", "ref", "theme", "ill", "cyc", "idm_def"]:
            v = e.get(k)
            if k == "idm_def":
                v = {kk: vv for kk, vv in (v or {}).items() if vv}
            if v:
                out[k] = v
        if e.get("expl_sv") or e.get("expl_ar"):
            out["expl"] = [e.get("expl_sv", []), e.get("expl_ar", [])]
        if e.get("abbr_sv") or e.get("abbr_ar"):
            out["abbr"] = [e.get("abbr_sv", []), e.get("abbr_ar", [])]
        return out

    new_rows = [make_row(lx) for lx in nm]
    new_ids = [r[0] for r in new_rows]
    assert len(set(new_ids)) == 4104
    assert not (set(new_ids) & {row["id"] for row in rows}), "LexinX id collides with existing row"
    assert not (set(new_ids) & set(sidecar)), "LexinX id collides with sidecar entry"
    assert all(len(r) == 14 for r in new_rows)
    for lx, r in zip(nm, new_rows):
        sidecar[r[0]] = make_entry(lx, r)
    assert len(sidecar) == 24207 + (ts_summary["new_primary_entries"] if ts_summary else 0), len(sidecar)
    nm_summary = {"new_rows": len(new_rows),
                  "with_example": sum(bool(r[7]) for r in new_rows),
                  "with_idiom": sum(bool(r[9]) for r in new_rows),
                  "with_gender": sum(bool(r[13]) for r in new_rows),
                  "with_ar4": sum(bool(r[4]) for r in new_rows),
                  "empty_arabic": sum(not r[3] for r in new_rows),
                  "tr_deduped_entries": sum(
                      1 for lx, r in zip(nm, new_rows)
                      if max(0, len(lx["ara"]["translations"]) - 1)
                      != len(sidecar[r[0]].get("tr", []))),
                  "tr_deduped_items": sum(
                      max(0, len(lx["ara"]["translations"]) - 1)
                      - len(sidecar[r[0]].get("tr", []))
                      for lx, r in zip(nm, new_rows)),
                  "tr_remaining_entries": sum(
                      1 for r in new_rows if sidecar[r[0]].get("tr")),
                  "tr_remaining_items": sum(
                      len(sidecar[r[0]].get("tr", [])) for r in new_rows),
                  "entries_total": len(sidecar)}
    # No LexinX sidecar tr may repeat a component of its own row's meaning.
    for r in new_rows:
        row_ar = ar_components({"ar3": r[3], "ar4": r[4]})
        assert all(norm_ar(t) not in row_ar
                   for t in sidecar[r[0]].get("tr", [])), r[0]
    print(json.dumps({"nomatch_add": nm_summary}, ensure_ascii=False))


doc = {"meta": {"version": 4 if nm_summary else (3 if ms_summary else 2), "source": "Lexin swe_swe+swe_ara (ISOF, CC BY 4.0)",
                "scope": ("wave1+wave2 + multisense + TypeSafe 366 + all 4,104 no-match as new LexinX rows (user-approved)"
                          if nm_summary else
                          "wave1+wave2 + multisense (A1/A2/B1/B2/B3/C; human tiers excluded)"
                          if ms_summary else
                          "auto-clean matches + wave2 review pairs (scripts/lexin_wave2_pairs.csv)"),
                "legend": {"lx": "Lexin Lexeme ID", "p": "phonetic", "a": "audio file ref (not bundled)",
                           "tr": "new Arabic translations", "ex": "new [sv,ar] examples",
                           "cp": "[sv,ar] compounds", "idm": "[sv,[ar...]] idioms",
                           "infl": "[[form,value]]", "gi": "graminfo", "cm": "comment/gramcom",
                           "ref": "[[type,value]]", "theme": "Lexin theme code", "rank": "lemma rank",
                           "variant": "lemma variant", "ill": "illustration refs (not bundled)",
                           "expl": "[[sv...],[ar...]] explanation", "abbr": "[[sv...],[ar...]] abbreviation",
                           "cyc": "[[cycleId,[comments]]]", "altp": "alternate phonetic [text,audioRef]",
                           "alt": "alternate lemma forms", "idm_def": "{idiomId: Swedish definition}",
                           **({"def": "Swedish definition of this sense", "conf": "acceptance tier",
                               "score": "match score", "margin": "margin over 2nd candidate row",
                               "senses": "additional senses of same row, each labeled by def; top-level fields = primary sense (old readers ignore senses)"}
                              if ms_summary else {})}},
       "entries": sidecar}
raw = json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode()
pathlib.Path(ARGS.out).write_bytes(raw)
if ARGS.search_out:
    search_index = {}
    for row_id, entry in sidecar.items():
        trs = list(entry.get("tr") or [])
        for sense in entry.get("senses") or []:
            trs += list(sense.get("tr") or [])
        if trs:
            search_index[row_id] = " | ".join(trs)
    search_raw = json.dumps(search_index, ensure_ascii=False,
                            separators=(",", ":")).encode()
    pathlib.Path(ARGS.search_out).write_bytes(search_raw)
    print(json.dumps({"lexin_search_index": {
        "entries": len(search_index), "bytes": len(search_raw),
        "gzip_bytes": len(gzip.compress(search_raw, 9))}},
        ensure_ascii=False))
print(json.dumps({"entries": len(sidecar), "bytes": len(raw),
                  "gzip_bytes": len(gzip.compress(raw, 9)), "stats": dict(stats)},
                 ensure_ascii=False, indent=1))

if ARGS.fill_gaps:
    filled = collections.Counter()
    out_rows = []
    by_idx = {r["best"]["idx"]: r for r in combined}
    for i, orig in enumerate(data):
        row = (list(orig) + [""] * 14)[:14]
        r = by_idx.get(i)
        if r:
            lx, mrow = r["lx"], r["best"]
            existing_ar = ar_components(mrow) | {norm_ar(mrow["ex_ar"]), norm_ar(mrow["idiom_ar"])}
            new_trans = [t for t in lx["ara"]["translations"] if norm_ar(t) not in existing_ar]
            if not str(row[4]).strip() and new_trans:
                row[4] = " | ".join(new_trans); filled["arabic_ext"] += 1
            paired_id = [(lx["idioms_sv"][k], v) for k, v in lx["ara"]["idioms"].items() if k in lx["idioms_sv"]]
            if not str(row[9]).strip() and paired_id:
                row[9] = paired_id[0][0]
                if not str(row[10]).strip():
                    row[10] = " | ".join(paired_id[0][1])
                filled["idiom"] += 1
            paired_ex = [(lx["examples_sv"][k], v) for k, v in lx["ara"]["examples"].items() if k in lx["examples_sv"]]
            if not str(row[7]).strip() and paired_ex:
                row[7] = paired_ex[0][0]
                if not str(row[8]).strip():
                    row[8] = paired_ex[0][1]
                filled["example"] += 1
        for addition in MANUAL_ARABIC_EXT_ADDITIONS.get(row[0], []):
            segments = [seg.strip() for seg in str(row[4]).split(" | ") if seg.strip()]
            if norm_ar(addition) not in {norm_ar(seg) for seg in segments}:
                segments.append(addition)
                row[4] = " | ".join(segments)
                filled["manual_arabic_ext"] += 1
        out_rows.append(row)
    if new_rows:
        assert len(out_rows) == 34094, len(out_rows)
        out_rows = out_rows + new_rows
        assert len(out_rows) == 38198, len(out_rows)
        assert len({r[0] for r in out_rows}) == 38198
    pathlib.Path(ARGS.fill_out or DATA_JSON).write_text(
        json.dumps(out_rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"filled_gaps": dict(filled), "rows": len(out_rows),
                      "row_lengths": dict(collections.Counter(len(x) for x in out_rows))},
                     ensure_ascii=False, indent=1))
