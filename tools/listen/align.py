"""Align each Whisper transcript with the book text (space-free, lowercase) and print the differences."""
import difflib, json, os, re, sys, unicodedata
from collections import Counter
HERE = os.path.dirname(os.path.abspath(__file__))
pages = re.split(r"=====PAGE (\d+)=====", open(os.path.join(HERE, "book.txt")).read())
P = {int(pages[i]): pages[i + 1] for i in range(1, len(pages), 2)}
KEEP = "abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöùûüœæ0123456789"


def norm(s):
    return "".join(ch for ch in unicodedata.normalize("NFC", s).lower().replace("’", "'") if ch in KEEP)


only = set(int(a) for a in sys.argv[1:])
for f in sorted(os.listdir(os.path.join(HERE, "out", "transcripts"))):
    d = json.load(open(os.path.join(HERE, "out", "transcripts", f)))
    n = d["n"]
    if only and n not in only: continue
    m = re.match(r"le[çc]on (\d+)", d["cues"][0]["t"] if d["cues"] else "", re.I)
    if not m: continue
    L = int(m.group(1)); b = 11 + 6 * (L - 1) - 2
    R = norm(" ".join(P.get(p, "") for p in range(b, b + 6))) + "|" + norm(" ".join(P[p] for p in range(200, 231)))
    T = norm(" ".join(c["t"] for c in d["cues"] if not c.get("h")))
    if len(T) < 15: continue
    hits = [R.find(T[i:i + 14]) for i in range(0, len(T) - 14, 7)]
    hits = [h - i * 7 for i, h in enumerate(hits) if h >= 0]
    if not hits:
        print(f"{n:02d}: NOT FOUND IN BOOK"); continue
    pos = Counter(h // 40 for h in hits).most_common(1)[0][0] * 40
    W = R[max(0, pos - 60): pos + len(T) + 200]
    sm = difflib.SequenceMatcher(None, T, W, autojunk=False)
    blocks = sm.get_matching_blocks()
    cov = sum(b.size for b in blocks) / len(T)
    # trim the window to the matched span
    first = next(b for b in blocks if b.size >= 6); last = [b for b in blocks if b.size >= 6][-1]
    W = W[first.b - first.a if first.b >= first.a else 0: last.b + last.size + (len(T) - last.a - last.size)]
    sm = difflib.SequenceMatcher(None, T, W, autojunk=False)
    diffs = [f"[{T[i1:i2]}→{W[j1:j2]}]" for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal" and (i2 - i1 or j2 - j1) and max(i2 - i1, j2 - j1) < 40]
    big = [op for op in sm.get_opcodes() if op[0] != "equal" and max(op[2] - op[1], op[4] - op[3]) >= 40]
    print(f"{n:02d} L{L} cov={cov:.2f} big={len(big)}: " + " ".join(diffs))
