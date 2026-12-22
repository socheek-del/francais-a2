"""Adds the English translations in en.json to transcripts: each cue gets an "en" field.

en.json holds, per track, one string per line after the announcement, in order
("" when there is nothing to translate, such as a street address or a lone item letter).

build.py calls attach(). To update already built transcripts: python3 english.py <in folder> <out folder>
"""
import glob, json, os, sys

EN = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "en.json"), encoding="utf-8"))


def attach(n, cues):
    lines = [c for c in cues if not c.get("h")]
    en = EN.get(f"{n:02d}", [])
    if len(en) != len(lines):
        sys.exit(f"en.json {n:02d}: {len(en)} translations for {len(lines)} lines")
    for c, t in zip(lines, en):
        c.pop("en", None)
        if t: c["en"] = t


if __name__ == "__main__":
    src, out = sys.argv[1:3]
    os.makedirs(out, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(src, "[0-9][0-9].json"))):
        d = json.load(open(f, encoding="utf-8"))
        attach(d["n"], d["cues"])
        with open(os.path.join(out, os.path.basename(f)), "w", encoding="utf-8") as o:
            json.dump(d, o, ensure_ascii=False, separators=(",", ":"))
