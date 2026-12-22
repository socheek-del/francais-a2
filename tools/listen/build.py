"""raw/NN.json (Whisper) -> out/transcripts/NN.json (cues) + listen-data.js (lesson index)."""
import glob, json, os, re, subprocess, sys
from english import attach

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ["LISTEN_SRC"]  # folder with the CD tracks "NN Piste NN.mp3"
FIX = json.load(open(os.path.join(HERE, "fixes.json"))) if os.path.exists(os.path.join(HERE, "fixes.json")) else {}
OUT = os.path.join(HERE, "out", "transcripts")
os.makedirs(OUT, exist_ok=True)

UNITS = [("L'identité", [1, 2]), ("L'être humain", [3, 4, 5]), ("La santé", [6, 7]),
         ("L'éducation et le travail", [8, 9]), ("Les loisirs", [10, 11, 12]), ("Le logement", [13]),
         ("La vie quotidienne", [14, 15]), ("Les transports et les voyages", [16, 17]),
         ("La restauration", [18, 19]), ("Les commerces", [20, 21]), ("L'environnement", [22, 23, 24]),
         ("Les services publics", [25]), ("L'information et la communication", [26, 27])]
TITLES = {1: "L'état civil, la nationalité", 2: "La famille", 3: "Le corps humain, les sens",
          4: "Les caractéristiques physiques", 5: "Les caractéristiques morales et les sentiments",
          6: "Les maladies et les accidents", 7: "Se soigner, guérir", 8: "L'école, les études et la formation",
          9: "Les professions et l'emploi", 10: "Les loisirs et les goûts", 11: "Les activités culturelles",
          12: "Les sports", 13: "La maison et le mobilier", 14: "La vie quotidienne", 15: "Les relations sociales",
          16: "Les moyens de transport et les itinéraires", 17: "Les voyages, le tourisme et l'hôtellerie",
          18: "Les aliments et les boissons", 19: "La restauration et les repas", 20: "Les commerces et les courses",
          21: "Les vêtements", 22: "La ville et la campagne", 23: "La géographie et la nature",
          24: "La météo et le climat", 25: "Les services publics et l'administration",
          26: "Les médias et les informations", 27: "La communication"}
UNIT_OF = {l: u for u, ls in UNITS for l in ls}

DECL = re.compile(r"^\s*le[çc]on\s+(\d+)\s*[,.]?\s*pages?\s+(\d+)(?:\s*et\s*\d+)?\s*[,.]?\s*(?:(exercices?)\s+(\d+(?:\s*(?:et|,)\s*\d+)*)|(observez))\s*[.,!]?", re.I)
ITEM = re.compile(r"^[A-Ha-h1-9][.)]$")


def dur(n):
    f = glob.glob(os.path.join(SRC, f"{n:02d} *.mp3"))[0]
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))


def cue_from(words, h=0):
    t = "".join(w[2] for w in words).strip()
    c = {"s": words[0][0], "e": words[-1][1], "t": t,
         "w": [[w[0], w[1], (w[2].strip() if i == 0 else w[2])] for i, w in enumerate(words)]}
    if h: c["h"] = 1
    return c


def build(n):
    p3 = os.path.join(HERE, "raw3", f"{n:02d}.json")  # re-run after the declaration (Whisper skipped the first window)
    raw = json.load(open(p3 if os.path.exists(p3) else os.path.join(HERE, "raw", f"{n:02d}.json")))
    segs = [s for s in raw["segments"] if s["w"]]
    words = []
    for s in segs:
        words += [list(w) + [k == 0] for k, w in enumerate(s["w"])]
    # corrections checked against the book: {"NN": [["wrong words", "right words"], ...]}.
    # The matched words merge into one timed word; punctuation is compared loosely and kept from the last word
    # unless the replacement ends with its own.
    core = lambda s: re.sub(r"[^\w'’-]", "", s.strip()).lower()
    for a, b in FIX.get(f"{n:02d}", []) if isinstance(FIX.get(f"{n:02d}"), list) else []:
        toks = [core(x) for x in a.split()]
        i, hit = 0, False
        while i + len(toks) <= len(words):
            if [core(w[2]) for w in words[i:i + len(toks)]] == toks:
                last = words[i + len(toks) - 1][2].rstrip()
                tail = "" if re.search(r"[.,!?…;:]$", b) else re.search(r"[.,!?…;:»\s]*$", last).group(0)
                lead = " " if words[i][2].startswith(" ") else ""
                words[i:i + len(toks)] = [[words[i][0], words[i + len(toks) - 1][1], lead + b + tail, words[i][3]]]
                hit = True
            i += 1
        if not hit: print(f"  fix not applied in {n:02d}: {a!r}")
    text, ends = "", []
    for w in words:
        text += w[2]; ends.append(len(text))
    meta, cut = {}, 0
    m = DECL.match(text)
    if m:
        meta = {"lesson": int(m.group(1)), "page": int(m.group(2)),
                "label": (("Exercices " if re.search(r"\D", m.group(4)) else "Exercice ") + re.sub(r"\s*,\s*", ", ", m.group(4))) if m.group(3) else "Observez"}
        cut = next(i + 1 for i, e in enumerate(ends) if e >= m.end() - 1)
    cues = [cue_from(words[:cut], 1)] if cut else []
    cur = []
    for i in range(cut, len(words)):
        w = words[i]
        lone = len(cur) == 1 and ITEM.match(cur[0][2].strip())
        brk = cur and not lone and (w[3] or ITEM.match(w[2].strip()) or
                       (re.search(r"[.?!…]$", cur[-1][2].strip()) and w[0] - cur[-1][1] > 0.6))
        if brk:
            cues.append(cue_from(cur)); cur = []
        cur.append(w)
    if cur: cues.append(cue_from(cur))
    # Whisper sometimes repeats an earlier line at the very end of a track; drop trailing repeats.
    key = lambda c: re.sub(r"\W", "", c["t"].lower())
    while len(cues) > 2 and key(cues[-1]) in {key(c) for c in cues[1:-1][-3:]}:
        cues.pop()
    # Known Whisper hallucinations on trailing music/silence, plus tails checked by ear against the book page.
    while cues and (not key(cues[-1]) or re.search(r"sous-titr|radio-canada|amara\.org|merci d'avoir", cues[-1]["t"], re.I)):
        cues.pop()
    if n in FIX.get("drop_last", []) and len(cues) > 2:
        cues.pop()
    attach(n, cues)
    json.dump({"n": n, "cues": cues}, open(os.path.join(OUT, f"{n:02d}.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    return meta, cues


lessons = {0: {"id": 0, "unit": "Présentation", "title": "Présentation du CD", "tracks": []}}
problems = []
for f in sorted(glob.glob(os.path.join(HERE, "raw", "*.json"))):
    n = int(os.path.basename(f)[:2])
    meta, cues = build(n)
    if n == 1:
        lessons[0]["tracks"].append({"n": 1, "label": "Générique", "d": round(dur(n), 1)})
        continue
    if not meta:
        problems.append((n, cues[0]["t"][:80] if cues else "")); continue
    L = meta["lesson"]
    lessons.setdefault(L, {"id": L, "unit": UNIT_OF[L], "title": TITLES[L], "tracks": []})
    lessons[L]["tracks"].append({"n": n, "label": meta["label"], "page": meta["page"], "d": round(dur(n), 1)})

data = {"base": "https://audio-fr.beanroti.com", "v": sys.argv[1] if len(sys.argv) > 1 else "1",
        "lessons": [lessons[k] for k in sorted(lessons)]}
open(os.path.join(HERE, "out", "listen-data.js"), "w").write(
    "// Écoute: lesson index for the CD of « Vocabulaire essentiel du français A1/A2 » (Didier).\n"
    "// Generated from the Whisper transcripts; each track announces « Leçon N, page P, exercice X ».\n"
    "// Audio: <base>/audio/NN.mp3, transcripts: <base>/transcripts/NN.json (Cloudflare R2).\n"
    "const LISTEN = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
print("lessons", len(data["lessons"]), "tracks", sum(len(l["tracks"]) for l in data["lessons"]))
print("missing lessons", [k for k in range(1, 28) if k not in lessons])
print("no declaration", problems)
