# Transcribe the audio after the spoken declaration on its own, then shift times back and prepend the declaration.
import json, os, sys, glob, subprocess
import mlx_whisper
SRC = os.environ["LISTEN_SRC"]  # folder with the CD tracks "NN Piste NN.mp3"
HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = sys.argv[1]; out = os.path.join(HERE, "raw3"); os.makedirs(out, exist_ok=True); os.makedirs(os.path.join(HERE, "clips"), exist_ok=True)
for n in map(int, sys.argv[2:]):
    base = json.load(open(os.path.join(HERE, "raw", f"{n:02d}.json")))
    decl = base["segments"][0]; t0 = decl["e"] + 0.2
    f = glob.glob(os.path.join(SRC, f"{n:02d} *.mp3"))[0]
    c = os.path.join(HERE, "clips", f"{n:02d}.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(t0), "-i", f, "-ar", "16000", "-ac", "1", c], check=True)
    r = mlx_whisper.transcribe(c, path_or_hf_repo=MODEL, language="fr", word_timestamps=True, condition_on_previous_text=True,
                               no_speech_threshold=None, logprob_threshold=None, compression_ratio_threshold=None)
    sh = lambda x: round(x + t0, 2)
    segs = [decl] + [{"s": sh(s["start"]), "e": sh(s["end"]), "t": s["text"].strip(),
             "w": [[sh(w["start"]), sh(w["end"]), w["word"]] for w in s.get("words", [])]} for s in r["segments"]]
    json.dump({"n": n, "segments": segs}, open(os.path.join(out, f"{n:02d}.json"), "w"), ensure_ascii=False)
    print(n, " / ".join(s["t"] for s in segs)[:700], flush=True)
