import glob, json, os, sys
import mlx_whisper

SRC = os.environ["LISTEN_SRC"]  # folder with the CD tracks "NN Piste NN.mp3"
OUT = os.path.join(os.path.dirname(__file__), "raw")
os.makedirs(OUT, exist_ok=True)
MODEL = "mlx-community/whisper-large-v3-turbo"

for f in sorted(glob.glob(os.path.join(SRC, "*.mp3"))):
    n = int(os.path.basename(f).split()[0])
    dst = os.path.join(OUT, f"{n:02d}.json")
    if os.path.exists(dst):
        continue
    r = mlx_whisper.transcribe(f, path_or_hf_repo=MODEL, language="fr",
                               word_timestamps=True, condition_on_previous_text=False,
                               initial_prompt="Vocabulaire essentiel du français. Leçon. Piste.")
    segs = [{"s": round(s["start"], 2), "e": round(s["end"], 2), "t": s["text"].strip(),
             "w": [[round(w["start"], 2), round(w["end"], 2), w["word"]] for w in s.get("words", [])]}
            for s in r["segments"]]
    json.dump({"n": n, "segments": segs}, open(dst, "w"), ensure_ascii=False)
    print(n, segs[0]["t"] if segs else "", flush=True)
