"""raw*/ (Whisper word times) + ocr/ (book pages) -> out/transcripts/NNN.json and js/listen-communication.js.

The audio says what the book prints, apart from small liberties of the actors. So the words come from the book
(names, agreement, punctuation, speaker turns) and the times from Whisper. Where the actor drops a "ne" or adds an
"Ah,", the transcript follows the voice. fixes.json holds what still needs a hand.

  python3 build.py            build everything
  python3 build.py --report   list every place where book and voice differ
"""
import difflib, glob, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ["LISTEN_SRC"]  # folder with p008_ch01_dial01.mp3 … p194_act_com09.mp3
FIRST_TRACK, FIRST_LESSON = 101, 101  # ids shared with the other book, which uses 1–88 and 0–27
load = lambda f, d=None: json.load(open(os.path.join(HERE, f), encoding="utf-8")) if os.path.exists(os.path.join(HERE, f)) else d
BOOK, FIX, EN = load("chapters.json"), load("fixes.json", {}), load("en.json", {})
ACT = 43  # « Activités communicatives » is stored as a last chapter


def norm(s):
    return "".join(ch for ch in s.lower().replace("’", "'").replace("œ", "oe") if ch.isalnum())


# ---------- the two sources ----------
def whisper(k):
    use = os.path.join(HERE, "raw2" if k in FIX["second_pass"] else "raw", k + ".json")
    words = []
    for s in json.load(open(use))["segments"]:
        for i, (a, b, t) in enumerate(s["w"]):
            t = t.replace("’", "'")
            if words and i and not t.startswith(" "): words[-1][2] += t; words[-1][1] = b
            elif norm(t): words.append([a, b, t.strip()])
            elif words: words[-1][2] += " " + t.strip()
    return words


TURN = re.compile(r"^\s*((?:M\.|Mme|Mlle)?\s?[A-ZÉÈÀÂÊÎÔÇ][^:?!.\n]{1,45}?)\s?:\s*(.*)$")
def page(p):
    """[norm, text, starts a turn] for each word of a scanned page."""
    out, turn = [], False
    for ln in open(os.path.join(HERE, "ocr", f"{p:03d}.txt"), encoding="utf-8").read().replace("’", "'").split("\n"):
        m = TURN.match(ln)
        if m: turn, ln = True, m[2]
        ln = re.sub(r"\([^)]*\)", "", ln).replace("*", "").replace("€", "euros")
        for tok in ln.split():
            if not norm(tok):
                if tok == "«": out.append(["", "«", turn]); turn = False
                elif out and tok not in "•—–-_": out[-1][1] += " " + tok
                continue
            if out and out[-1][0] == "": out[-1] = [norm(tok), "« " + tok, out[-1][2]]
            elif out and re.search(r"\w-$", out[-1][1]): out[-1][1] += tok; out[-1][0] = norm(out[-1][1])
            else: out.append([norm(tok), tok, turn])
            turn = False
    return out


PAGES = {}
def best_page(k, ws):
    """The scan repeats a page, so the file's page number may be one off."""
    a, n, found = [norm(w[2]) for w in ws], int(k[1:4]), []
    for p in range(max(8, n - 1), n + 3):
        bk = PAGES.setdefault(p, page(p))
        sm = difflib.SequenceMatcher(None, a, [x[0] for x in bk], autojunk=False)
        blocks = [x for x in sm.get_matching_blocks() if x.size >= 3]
        found.append((sum(x.size for x in blocks), -p, bk, blocks))
    return max(found, key=lambda x: x[:2])[2:]


# ---------- merge ----------
NE = [("C'est", "Ce n'est"), ("c'est", "ce n'est"), ("j'ai", "je n'ai"), ("j'ai", "mais je n'ai"), ("J'arrive", "Je n'arrive"),
      ("il est", "il n'est"), ("T'as", "Tu n'as"), ("t'as", "tu n'as"), ("Bah t'as", "Tu n'as"), ("T'as", "Tu as"), ("t'as", "tu as"),
      ("T'es", "Tu es"), ("t'es", "tu es"), ("t'en", "tu en")]
SAID = {(norm(a), norm(b)) for a, b in NE} | {("oh", "ah"), ("ah", "oh"), ("ouais", "oui")}


def header(k):
    c, d = chapter(k)
    t = BOOK["chapters"][str(c)]
    end = lambda s: s if re.search(r"[.!?]$", s) else s + "."
    return (f"Chapitre {c}. {end(t[0])} " if d == 1 and c != ACT else "") + f"{d}. {end(t[d])}"


def chapter(k):
    m = re.search(r"(?:ch(\d+)_dial|act_com)(\d+)", k)
    return int(m[1] or ACT), int(m[2])


def header_len(k, ws):
    """How many of the first Whisper words are the announcement."""
    want, best = norm(header(k)), (0.72, 0)
    title = norm(BOOK["chapters"][str(chapter(k)[0])][chapter(k)[1]])
    for e in range(1, min(40, len(ws))):
        for s in range(0, e):
            got = norm(" ".join(w[2] for w in ws[s:e]))
            r = max(difflib.SequenceMatcher(None, got, x, autojunk=False).ratio() for x in (want, title))
            if r > best[0] + 0.001: best = (r, e)
    return best[1]


def merge(k, report):
    ws = whisper(k); bk, blocks = best_page(k, ws)
    a0 = FIX["header"].get(k, header_len(k, ws))
    a, b = [norm(w[2]) for w in ws], [x[0] for x in bk]
    # the book turn nearest to the first spoken word, then the end of the last matching passage
    x0 = next(x for x in blocks if x.a + x.size > a0 + 1)
    guess = x0.b + max(0, a0 - x0.a) - max(0, x0.a - a0)
    b0 = min((j for j, x in enumerate(bk) if x[2] and abs(j - guess) < 9), key=lambda j: abs(j - guess), default=max(0, guess))
    e = blocks[-1].b + blocks[-1].size
    if not re.search(r"[.!?…»]$", bk[e - 1][1]):
        e = next((j + 1 for j in range(e, min(e + 5, len(bk))) if re.search(r"[.!?…]\W*$", bk[j][1])), e)
    out, skip = [], FIX["not_said"]
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a[a0:], b[b0:e], autojunk=False).get_opcodes():
        W, B = ws[a0 + i1:a0 + i2], bk[b0 + j1:b0 + j2]
        wt, bt = " ".join(w[2] for w in W), " ".join(x[1] for x in B)
        turn = any(x[2] for x in B)
        if op == "equal":
            out += [[w[0], w[1], x[1], x[2]] for w, x in zip(W, B)]; continue
        voice = op == "delete" or (norm(wt), norm(bt)) in SAID
        if op == "insert" and (len(B) > 2 or norm(bt) == "ne" or bt in skip): voice = True
        if op == "delete" and re.search(r"sous-titrage|cough", wt, re.I): W = []
        report.append(f"   {'voice' if voice else 'BOOK '} …{out[-1][2] if out else '^'} | {wt[:150]} | {bt[:150]}")
        if voice:
            out += [[w[0], w[1], w[2], turn and i == 0] for i, w in enumerate(W)]
            continue
        t0 = W[0][0] if W else out[-1][1] if out else ws[a0][0]
        t1 = W[-1][1] if W else ws[a0 + i1][0] if a0 + i1 < len(ws) else t0 + 0.5
        total, c = sum(len(x[0]) + 1 for x in B), 0
        for x in B:
            n = len(x[0]) + 1
            out.append([round(t0 + (t1 - t0) * c / total, 2), round(t0 + (t1 - t0) * (c + n) / total, 2), x[1], x[2]]); c += n
    # an added "Ah," opens the turn it introduces
    for i in range(1, len(out)):
        if out[i][3] and not out[i - 1][3] and re.fullmatch(r"(Ah|Oh|Euh|Bah|Eh|Hum|Waouh|Oula)[,.… ]*", out[i - 1][2]): out[i - 1][3], out[i][3] = True, False
    return ws[:a0], out


# Ordinary words the book capitalises after a speaker's name, and that follow an added "Ah,".
LOWER = set("Alors Oui Non Zut Merci Je J C Ce Ça Vous Tu T On Il Elle D Bon Tiens Qu Quel Quelle Si Et Mais Une Un Le La Les Décidément Excuse Félicitations Tout".split())


def tidy(t):
    t = re.sub(r"\s*([?!;:»])", r" \1", t.replace("…", "...").replace('"', "»"))
    t = re.sub(r"([?!]) (?=[?!])", r"\1", t)
    t = re.sub(r"\.{4,}", "...", t)
    t = re.sub(r" (?=[.,])", "", t)
    return re.sub(r"^([Cc])a(?=\W*$)", lambda m: "Ç" * (m[1] == "C") + "ç" * (m[1] == "c") + "a", t).strip()


def fix(k, words):
    """fixes.json "words": {"track": [["wrong words", "right words"], …]}; "" removes them."""
    for old, new in FIX["words"].get(k, []):
        toks, hit = [norm(x) for x in old.split() if norm(x)], False
        for i in range(len(words) - len(toks) + 1):
            if [norm(w[2]) for w in words[i:i + len(toks)]] != toks: continue
            grp, hit = words[i:i + len(toks)], True
            t0, t1, parts = grp[0][0], grp[-1][1], new.split(" ") if new else []
            for q in range(len(parts) - 1, 0, -1):  # keep French spaced punctuation on its word
                if not norm(parts[q]): parts[q - 1] += " " + parts.pop(q)
            span = (t1 - t0) / max(1, len(parts))
            words[i:i + len(toks)] = [[round(t0 + span * q, 2), round(t0 + span * (q + 1), 2), p, q == 0 and any(g[3] for g in grp)] for q, p in enumerate(parts)]
            break
        if not hit: print(f"fix not applied in {k}: {old!r}")
    return words


# ---------- lines ----------
def cue(words, h=0):
    w = [[round(a, 2), round(b, 2), (" " if i else "") + t] for i, (a, b, t, *_) in enumerate(words)]
    c = {"s": w[0][0], "e": w[-1][1], "t": "".join(x[2] for x in w), "w": w}
    if h: c["h"] = 1
    return c


def build(k, report):
    head, words = merge(k, report)
    words = fix(k, [w for w in words])
    for w in words: w[2] = tidy(w[2])
    for x, y in zip(words, words[1:]):
        if re.fullmatch(r"(Ah|Oh|Eh|Hum|Oula|Waouh)[ ,]*", x[2]) and x[2] != y[2] and y[2][0].isupper() and re.split(r"\W", y[2])[0] in LOWER: y[2] = y[2][0].lower() + y[2][1:]
        if norm(x[2]) == "1" and norm(y[2]) == "euros": y[2] = y[2].replace("euros", "euro")
        if re.search(r"[.!?]$", x[2]) and not x[2].endswith("...") and x[2] not in ("M.",) and y[2][0].islower(): y[2] = y[2][0].upper() + y[2][1:]
    for x, y in zip(words, words[1:]):  # times never run backwards
        y[0] = max(y[0], x[0]); x[1] = min(max(x[1], x[0]), max(y[0], x[0])); y[1] = max(y[1], y[0])
    # track 1 opens with the title and copyright of the recording: light up the announcement when it starts
    h0 = next((w[0] for w in head if norm(w[2]) == "chapitre"), head[0][0]) if head else 0
    h1 = head[-1][1] if head else max(0.3, words[0][0] - 0.3)
    ht = header(k).split(" "); q = 1
    while q < len(ht):
        if not norm(ht[q]): ht[q - 1] += " " + ht.pop(q)
        else: q += 1
    n, c, hw = sum(len(t) for t in ht), 0, []
    for t in ht: hw.append([round(h0 + (h1 - h0) * c / n, 2), round(h0 + (h1 - h0) * (c + len(t)) / n, 2), t]); c += len(t)
    cues, cur = [cue(hw, 1)], []
    for i, w in enumerate(words):
        if cur:
            end = re.search(r"[.!?]\W*$", cur[-1][2]); size = sum(len(x[2]) + 1 for x in cur)
            j = next((j for j in range(i, len(words)) if j > i and words[j][3]), len(words))
            rest = sum(len(x[2]) + 1 for x in words[i:j])
            if w[3] and re.search(r"\w$", cur[-1][2]): cur[-1][2] += "."
            if w[3] or (end and w[2][:1] not in "»" and (w[0] - cur[-1][1] > 1.2 or (size >= 45 and rest >= 18))): cues.append(cue(cur)); cur = []
        cur.append(w)
    cues.append(cue(cur))
    return cues


def main():
    os.makedirs(os.path.join(HERE, "out", "transcripts"), exist_ok=True)
    os.makedirs(os.path.join(HERE, "out", "audio"), exist_ok=True)
    unit = {c: u for u, a, b in BOOK["units"] for c in range(a, b + 1)}
    lessons, dump = {}, {}
    for i, f in enumerate(sorted(glob.glob(os.path.join(SRC, "p*.mp3")))):
        k, n, rep = os.path.basename(f)[:-4], FIRST_TRACK + i, []
        c, d = chapter(k); cues = build(k, rep); lines = [x for x in cues if not x.get("h")]
        dump[k] = [x["t"] for x in lines]
        en = EN.get(k)
        if en is not None:
            if len(en) != len(lines): sys.exit(f"en.json {k}: {len(en)} translations for {len(lines)} lines")
            for x, t in zip(lines, en):
                if t: x["en"] = t
        elif EN: sys.exit(f"en.json: {k} is missing")
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
        json.dump({"n": n, "cues": cues}, open(os.path.join(HERE, "out", "transcripts", f"{n}.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        link = os.path.join(HERE, "out", "audio", f"{n}.mp3")
        if not os.path.lexists(link): os.symlink(f, link)
        l = lessons.setdefault(c, {"id": FIRST_LESSON - 1 + c, "no": c, "book": "c", "unit": unit[c], "title": BOOK["chapters"][str(c)][0], "tracks": []})
        if c == ACT: l["no"] = 0
        l["tracks"].append({"n": n, "no": i + 1, "label": BOOK["chapters"][str(c)][d], "page": int(k[1:4]), "d": round(dur, 1)})
        if "--report" in sys.argv: print(f"## {k} {' '.join(w[2] for w in merge(k, [])[0])!r}", *rep, sep="\n")
    json.dump(dump, open(os.path.join(HERE, "out", "lines.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    rows = ",\n".join(" " + json.dumps(lessons[c], ensure_ascii=False) for c in sorted(lessons))
    open(os.path.join(HERE, "..", "..", "..", "js", "listen-communication.js"), "w", encoding="utf-8").write(
        "// Écoute: lesson index for « Communication progressive du français, niveau intermédiaire A2–B1 » (CLE International).\n"
        "// Generated by tools/listen/communication/build.py. Only this index is in the repository: the app fetches\n"
        "// <base>/audio/NNN.mp3 and <base>/transcripts/NNN.json from Cloudflare R2 when a track is opened.\n"
        "LISTEN.books = [\n"
        ' { id: "v", name: "Vocabulaire", level: "A1–A2", title: "Vocabulaire essentiel du français A1/A2", unit: "Leçon" },\n'
        ' { id: "c", name: "Communication", level: "A2–B1", title: "Communication progressive du français, niveau intermédiaire", unit: "Chapitre" }\n'
        "];\nLISTEN.lessons.push(\n" + rows + "\n);\n")
    print("chapters", len(lessons), "tracks", sum(len(l["tracks"]) for l in lessons.values()), "lines", sum(map(len, dump.values())))


if __name__ == "__main__":
    main()
